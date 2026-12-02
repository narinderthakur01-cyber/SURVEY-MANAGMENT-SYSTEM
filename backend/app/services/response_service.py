import csv
import io
import math
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any
from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.governance import Notification, SystemSetting
from app.models.response import (
    FlagReviewStatus,
    FlagSeverity,
    ResponseQualityFlag,
    ResponseReviewStatus,
    ResponseSource,
    ResponseStatus,
    SurveyResponse,
)
from app.models.survey import Question, QuestionType, Survey, SurveyPublicLink, SurveySection, SurveyVersion
from app.models.task import Task
from app.models.team import Team
from app.models.user import User


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


class ResponseService:
    @staticmethod
    def get_quality_thresholds(db: Session) -> dict[str, Any]:
        setting = db.query(SystemSetting).filter(SystemSetting.key == "quality_thresholds").first()
        defaults = {
            "min_completion_seconds": 5,
            "max_submissions_per_10min": 5,
            "gps_mismatch_km": 5.0,
            "repeated_answer_threshold": 4,
        }
        if setting and isinstance(setting.value_json, dict):
            defaults.update(setting.value_json)
        return defaults

    @staticmethod
    def _evaluate_quality_flags(
        db: Session,
        response: SurveyResponse,
        version: SurveyVersion,
        task: Task | None = None,
    ) -> list[ResponseQualityFlag]:
        thresholds = ResponseService.get_quality_thresholds(db)
        flags: list[ResponseQualityFlag] = []
        answers = response.answers or {}

        # Load questions for version
        questions: list[Question] = []
        for sec in version.sections or []:
            questions.extend(sec.questions or [])

        # 1. Missing required answers & 2. Invalid values
        missing_q: list[str] = []
        invalid_q: list[str] = []
        non_empty_vals: list[str] = []

        for q in questions:
            val = answers.get(str(q.id))
            if val is None or val == "" or val == []:
                # Fallback lookup by question text
                val = answers.get(q.question_text)
            is_blank = val is None or val == "" or val == []

            if q.is_required and is_blank and not q.conditional_logic:
                missing_q.append(q.question_text)

            if not is_blank:
                non_empty_vals.append(str(val).strip().lower())
                if q.question_type == QuestionType.NUMBER.value:
                    try:
                        float(val)
                    except (TypeError, ValueError):
                        invalid_q.append(f"{q.question_text} (expected number)")
                elif q.question_type == QuestionType.RATING.value:
                    try:
                        r_val = float(val)
                        if r_val < 1 or r_val > 5:
                            invalid_q.append(f"{q.question_text} (rating out of 1-5)")
                    except (TypeError, ValueError):
                        invalid_q.append(f"{q.question_text} (expected numeric rating)")

        if missing_q:
            response.status = ResponseStatus.INCOMPLETE.value
            flags.append(
                ResponseQualityFlag(
                    response_id=response.id,
                    rule_code="MISSING_REQUIRED_ANSWERS",
                    reason=f"Missing required answer(s) for {len(missing_q)} question(s).",
                    severity=FlagSeverity.HIGH.value,
                    evidence={"questions": missing_q[:10]},
                )
            )

        if invalid_q:
            flags.append(
                ResponseQualityFlag(
                    response_id=response.id,
                    rule_code="INVALID_VALUES",
                    reason="One or more answers do not match the expected question data type or range.",
                    severity=FlagSeverity.MEDIUM.value,
                    evidence={"fields": invalid_q[:10]},
                )
            )

        # 3. Repeated answer pattern
        rep_thresh = int(thresholds["repeated_answer_threshold"])
        if len(non_empty_vals) >= rep_thresh:
            most_common_val = max(set(non_empty_vals), key=non_empty_vals.count)
            freq = non_empty_vals.count(most_common_val)
            if freq >= rep_thresh and freq == len(non_empty_vals):
                flags.append(
                    ResponseQualityFlag(
                        response_id=response.id,
                        rule_code="REPEATED_ANSWER_PATTERN",
                        reason=f"Identical answer '{most_common_val}' repeated across all {freq} answered questions.",
                        severity=FlagSeverity.LOW.value,
                        evidence={"repeated_value": most_common_val, "count": freq},
                    )
                )

        # 4. Suspiciously short completion time
        min_sec = int(thresholds["min_completion_seconds"])
        if response.duration_seconds is not None and response.duration_seconds >= 0 and response.duration_seconds < min_sec and len(questions) >= 2:
            flags.append(
                ResponseQualityFlag(
                    response_id=response.id,
                    rule_code="SHORT_COMPLETION_TIME",
                    reason=f"Completed in {response.duration_seconds}s (threshold: {min_sec}s).",
                    severity=FlagSeverity.MEDIUM.value,
                    evidence={"duration_seconds": response.duration_seconds, "threshold_seconds": min_sec},
                )
            )

        # 5. Timestamp inconsistency
        if response.started_at and response.submitted_at and response.submitted_at < response.started_at:
            flags.append(
                ResponseQualityFlag(
                    response_id=response.id,
                    rule_code="TIMESTAMP_INCONSISTENCY",
                    reason="Submission timestamp precedes recorded start timestamp.",
                    severity=FlagSeverity.HIGH.value,
                    evidence={
                        "started_at": response.started_at.isoformat(),
                        "submitted_at": response.submitted_at.isoformat(),
                    },
                )
            )

        # 6. Duplicate submission (same survey + identical answers within 30 mins)
        thirty_mins_ago = response.submitted_at - timedelta(minutes=30)
        recent_same_survey = (
            db.query(SurveyResponse)
            .filter(
                SurveyResponse.survey_id == response.survey_id,
                SurveyResponse.id != response.id,
                SurveyResponse.submitted_at >= thirty_mins_ago,
            )
            .all()
        )
        for prev in recent_same_survey:
            if prev.answers == answers and answers:
                flags.append(
                    ResponseQualityFlag(
                        response_id=response.id,
                        rule_code="DUPLICATE_SUBMISSION",
                        reason="Identical answer payload submitted recently for the same survey.",
                        severity=FlagSeverity.HIGH.value,
                        evidence={"matching_response_id": str(prev.id)},
                    )
                )
                break

        # 7. Unusual submission frequency for same worker
        if response.worker_id:
            ten_mins_ago = response.submitted_at - timedelta(minutes=10)
            recent_worker_count = (
                db.query(SurveyResponse)
                .filter(
                    SurveyResponse.worker_id == response.worker_id,
                    SurveyResponse.id != response.id,
                    SurveyResponse.submitted_at >= ten_mins_ago,
                )
                .count()
            )
            max_10m = int(thresholds["max_submissions_per_10min"])
            if recent_worker_count >= max_10m:
                flags.append(
                    ResponseQualityFlag(
                        response_id=response.id,
                        rule_code="UNUSUAL_SUBMISSION_FREQUENCY",
                        reason=f"{recent_worker_count + 1} submissions within 10 minutes (threshold: {max_10m}).",
                        severity=FlagSeverity.MEDIUM.value,
                        evidence={"count_10m": recent_worker_count + 1, "threshold": max_10m},
                    )
                )

        # 8. GPS inconsistency (when consented coordinates & target task coordinates both exist)
        if (
            task
            and task.target_latitude is not None
            and task.target_longitude is not None
            and response.latitude is not None
            and response.longitude is not None
        ):
            dist_km = haversine_km(
                response.latitude, response.longitude, task.target_latitude, task.target_longitude
            )
            max_km = float(thresholds["gps_mismatch_km"])
            if dist_km > max_km:
                flags.append(
                    ResponseQualityFlag(
                        response_id=response.id,
                        rule_code="GPS_INCONSISTENCY",
                        reason=f"Submitted location is {dist_km:.2f} km from assigned task target (threshold: {max_km} km).",
                        severity=FlagSeverity.MEDIUM.value,
                        evidence={"distance_km": round(dist_km, 2), "threshold_km": max_km},
                    )
                )

        if flags:
            response.review_status = ResponseReviewStatus.FLAGGED.value
            for f in flags:
                db.add(f)

            # Notify supervisor if team has one
            if task and task.team and task.team.supervisor_id:
                db.add(
                    Notification(
                        user_id=task.team.supervisor_id,
                        title="Response Quality Flag Raised",
                        message=f"{len(flags)} quality indicator(s) detected on a submission for '{task.title}'.",
                        category="QUALITY",
                        link_url="/admin/responses",
                    )
                )

        return flags

    @staticmethod
    def record_task_response(
        db: Session,
        task: Task,
        answers: dict[str, Any],
        client_submission_id: str | None = None,
        latitude: float | None = None,
        longitude: float | None = None,
        source: str = ResponseSource.WORKER_TASK.value,
    ) -> SurveyResponse:
        if client_submission_id:
            existing = (
                db.query(SurveyResponse)
                .filter(SurveyResponse.client_submission_id == client_submission_id)
                .first()
            )
            if existing:
                return existing

        version = (
            db.query(SurveyVersion)
            .options(joinedload(SurveyVersion.sections).joinedload(SurveySection.questions))
            .filter(SurveyVersion.id == task.survey_version_id)
            .first()
        )
        now = datetime.now(timezone.utc)
        duration = None
        if task.started_at:
            duration = int((now - task.started_at).total_seconds())

        resp = SurveyResponse(
            survey_id=version.survey_id,
            survey_version_id=version.id,
            task_id=task.id,
            worker_id=task.assigned_worker_id,
            team_id=task.team_id,
            client_submission_id=client_submission_id,
            source=source,
            status=ResponseStatus.COMPLETE.value,
            review_status=ResponseReviewStatus.PENDING.value,
            answers=answers,
            location_name=task.location_name,
            latitude=latitude,
            longitude=longitude,
            started_at=task.started_at,
            submitted_at=now,
            duration_seconds=duration,
        )
        db.add(resp)
        db.flush()
        ResponseService._evaluate_quality_flags(db, resp, version, task=task)
        return resp

    @staticmethod
    def submit_public_response(
        db: Session,
        slug: str,
        answers: dict[str, Any],
        started_at: datetime | None = None,
        client_submission_id: str | None = None,
        location_name: str | None = None,
        latitude: float | None = None,
        longitude: float | None = None,
    ) -> SurveyResponse:
        if client_submission_id:
            existing = (
                db.query(SurveyResponse)
                .filter(SurveyResponse.client_submission_id == client_submission_id)
                .first()
            )
            if existing:
                return existing

        link = (
            db.query(SurveyPublicLink)
            .options(
                joinedload(SurveyPublicLink.version)
                .joinedload(SurveyVersion.sections)
                .joinedload(SurveySection.questions)
            )
            .filter(SurveyPublicLink.slug == slug.lower().strip(), SurveyPublicLink.is_active.is_(True))
            .first()
        )
        if not link:
            raise HTTPException(status_code=404, detail="Survey link not found or inactive")
        if link.expires_at and link.expires_at < datetime.now(timezone.utc):
            raise HTTPException(status_code=410, detail="This survey link has expired")

        now = datetime.now(timezone.utc)
        duration = int((now - started_at).total_seconds()) if started_at else None

        resp = SurveyResponse(
            survey_id=link.version.survey_id,
            survey_version_id=link.version.id,
            public_link_id=link.id,
            client_submission_id=client_submission_id,
            source=ResponseSource.PUBLIC_LINK.value,
            status=ResponseStatus.COMPLETE.value,
            review_status=ResponseReviewStatus.PENDING.value,
            answers=answers,
            location_name=location_name,
            latitude=latitude,
            longitude=longitude,
            started_at=started_at,
            submitted_at=now,
            duration_seconds=duration,
        )
        db.add(resp)
        db.flush()
        ResponseService._evaluate_quality_flags(db, resp, link.version, task=None)
        db.commit()
        db.refresh(resp)
        return resp

    @staticmethod
    def _scoped_query(db: Session, current_user: User):
        query = db.query(SurveyResponse).options(
            joinedload(SurveyResponse.survey),
            joinedload(SurveyResponse.worker),
            joinedload(SurveyResponse.team),
            joinedload(SurveyResponse.quality_flags).joinedload(ResponseQualityFlag.reviewed_by),
        )
        role = current_user.role.name if current_user.role else ""
        if role == "ADMIN":
            return query
        if role == "SUPERVISOR":
            team_ids = [t.id for t in db.query(Team.id).filter(Team.supervisor_id == current_user.id).all()]
            own_survey_ids = [s.id for s in db.query(Survey.id).filter(Survey.created_by == current_user.id).all()]
            from sqlalchemy import or_
            filters = []
            if team_ids:
                filters.append(SurveyResponse.team_id.in_(team_ids))
            if own_survey_ids:
                filters.append(SurveyResponse.survey_id.in_(own_survey_ids))
            if not filters:
                return query.filter(False)
            return query.filter(or_(*filters))
        if role == "WORKER":
            return query.filter(SurveyResponse.worker_id == current_user.id)
        raise HTTPException(status_code=403, detail="Unauthorized")

    @staticmethod
    def list_responses(
        db: Session,
        current_user: User,
        survey_id: uuid.UUID | None = None,
        worker_id: uuid.UUID | None = None,
        status_filter: str | None = None,
        review_status: str | None = None,
        location: str | None = None,
        search: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[SurveyResponse]:
        query = ResponseService._scoped_query(db, current_user)
        if survey_id:
            query = query.filter(SurveyResponse.survey_id == survey_id)
        if worker_id:
            query = query.filter(SurveyResponse.worker_id == worker_id)
        if status_filter and status_filter != "ALL":
            query = query.filter(SurveyResponse.status == status_filter)
        if review_status and review_status != "ALL":
            query = query.filter(SurveyResponse.review_status == review_status)
        if location and location.strip():
            query = query.filter(SurveyResponse.location_name.ilike(f"%{location.strip()}%"))
        if date_from:
            query = query.filter(SurveyResponse.submitted_at >= date_from)
        if date_to:
            query = query.filter(SurveyResponse.submitted_at <= date_to)
        rows = query.order_by(SurveyResponse.submitted_at.desc()).offset(offset).limit(limit).all()
        if search and search.strip():
            term = search.strip().lower()
            rows = [
                r
                for r in rows
                if term in (r.survey.title.lower() if r.survey else "")
                or term in (r.worker.full_name.lower() if r.worker else "")
                or term in (r.location_name or "").lower()
                or term in str(r.answers).lower()
            ]
        return rows

    @staticmethod
    def get_response(db: Session, response_id: uuid.UUID, current_user: User) -> SurveyResponse:
        resp = ResponseService._scoped_query(db, current_user).filter(SurveyResponse.id == response_id).first()
        if not resp:
            raise HTTPException(status_code=404, detail="Response not found or access denied")
        return resp

    @staticmethod
    def review_response(
        db: Session, response_id: uuid.UUID, review_status: str, current_user: User
    ) -> SurveyResponse:
        if current_user.role.name not in {"ADMIN", "SUPERVISOR"}:
            raise HTTPException(status_code=403, detail="Only Admin or Supervisor can review responses")
        resp = ResponseService.get_response(db, response_id, current_user)
        resp.review_status = review_status
        db.commit()
        return ResponseService.get_response(db, response_id, current_user)

    @staticmethod
    def list_quality_flags(
        db: Session, current_user: User, review_status: str | None = None
    ) -> list[ResponseQualityFlag]:
        if current_user.role.name not in {"ADMIN", "SUPERVISOR"}:
            raise HTTPException(status_code=403, detail="Only Admin or Supervisor can view quality flags")
        scoped_resp_ids = [r.id for r in ResponseService.list_responses(db, current_user, limit=500)]
        if not scoped_resp_ids:
            return []
        query = (
            db.query(ResponseQualityFlag)
            .options(joinedload(ResponseQualityFlag.reviewed_by), joinedload(ResponseQualityFlag.response))
            .filter(ResponseQualityFlag.response_id.in_(scoped_resp_ids))
        )
        if review_status and review_status != "ALL":
            query = query.filter(ResponseQualityFlag.review_status == review_status)
        return query.order_by(ResponseQualityFlag.detected_at.desc()).all()

    @staticmethod
    def review_quality_flag(
        db: Session,
        flag_id: uuid.UUID,
        review_status: str,
        review_notes: str | None,
        current_user: User,
    ) -> ResponseQualityFlag:
        if current_user.role.name not in {"ADMIN", "SUPERVISOR"}:
            raise HTTPException(status_code=403, detail="Only Admin or Supervisor can review quality flags")
        if review_status not in {s.value for s in FlagReviewStatus}:
            raise HTTPException(status_code=400, detail="Invalid flag review status")

        flag = db.query(ResponseQualityFlag).filter(ResponseQualityFlag.id == flag_id).first()
        if not flag:
            raise HTTPException(status_code=404, detail="Quality flag not found")
        # Enforce team/survey scope
        ResponseService.get_response(db, flag.response_id, current_user)

        flag.review_status = review_status
        flag.review_notes = review_notes.strip() if review_notes else None
        flag.reviewed_by_id = current_user.id
        flag.reviewed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(flag)
        return flag

    @staticmethod
    def export_responses_csv(
        db: Session, current_user: User, survey_id: uuid.UUID | None = None
    ) -> bytes:
        if current_user.role.name not in {"ADMIN", "SUPERVISOR"}:
            raise HTTPException(status_code=403, detail="Only Admin or Supervisor can export responses")
        rows = ResponseService.list_responses(db, current_user, survey_id=survey_id, limit=2000)
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "response_id",
            "survey_title",
            "source",
            "status",
            "review_status",
            "worker_name",
            "team_name",
            "location_name",
            "duration_seconds",
            "submitted_at",
            "flags_count",
            "answers_json",
        ])
        for r in rows:
            writer.writerow([
                str(r.id),
                r.survey.title if r.survey else "",
                r.source,
                r.status,
                r.review_status,
                r.worker.full_name if r.worker else "",
                r.team.name if r.team else "",
                r.location_name or "",
                r.duration_seconds if r.duration_seconds is not None else "",
                r.submitted_at.isoformat(),
                len(r.quality_flags or []),
                str(r.answers),
            ])
        return buf.getvalue().encode("utf-8")
