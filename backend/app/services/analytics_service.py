import csv
import io
import uuid
from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Any
from fastapi import HTTPException
from openpyxl import Workbook
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from app.models.response import ResponseQualityFlag, ResponseStatus, SurveyResponse
from app.models.survey import Question, Survey, SurveySection, SurveyVersion
from app.models.task import Task, TaskStatus
from app.models.team import Team
from app.models.user import User
from app.services.ai_service import AIProviderService
from app.services.response_service import ResponseService


class AnalyticsService:
    @staticmethod
    def _ensure_authorized(current_user: User) -> None:
        if not current_user.role or current_user.role.name not in {"ADMIN", "SUPERVISOR"}:
            raise HTTPException(
                status_code=403,
                detail="Access denied. Analytics and reports require Admin or Supervisor role.",
            )

    @staticmethod
    def get_overview(
        db: Session,
        current_user: User,
        survey_id: uuid.UUID | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        location: str | None = None,
    ) -> dict[str, Any]:
        AnalyticsService._ensure_authorized(current_user)
        responses = ResponseService.list_responses(
            db,
            current_user,
            survey_id=survey_id,
            location=location,
            date_from=date_from,
            date_to=date_to,
            limit=2000,
        )

        # Scoped tasks
        task_query = db.query(Task)
        if current_user.role.name == "SUPERVISOR":
            team_ids = [t.id for t in db.query(Team.id).filter(Team.supervisor_id == current_user.id).all()]
            if not team_ids:
                tasks = []
            else:
                tasks = task_query.filter(Task.team_id.in_(team_ids)).all()
        else:
            tasks = task_query.all()

        if survey_id:
            version_ids = {
                v.id for v in db.query(SurveyVersion.id).filter(SurveyVersion.survey_id == survey_id).all()
            }
            tasks = [t for t in tasks if t.survey_version_id in version_ids]

        total_responses = len(responses)
        complete_count = sum(1 for r in responses if r.status == ResponseStatus.COMPLETE.value)
        completion_rate = round((complete_count / total_responses) * 100, 1) if total_responses else 0.0

        # Trends over time
        trends_map: dict[str, int] = defaultdict(int)
        location_map: dict[str, int] = defaultdict(int)
        geo_points: list[dict[str, Any]] = []
        flag_severity_counts: dict[str, int] = defaultdict(int)
        flag_status_counts: dict[str, int] = defaultdict(int)

        for r in responses:
            day_key = r.submitted_at.strftime("%Y-%m-%d")
            trends_map[day_key] += 1
            loc_key = (r.location_name or "Unspecified").strip()
            location_map[loc_key] += 1
            if r.latitude is not None and r.longitude is not None:
                geo_points.append({
                    "response_id": str(r.id),
                    "latitude": r.latitude,
                    "longitude": r.longitude,
                    "location_name": r.location_name,
                    "survey_title": r.survey.title if r.survey else None,
                    "submitted_at": r.submitted_at.isoformat(),
                })
            for f in r.quality_flags or []:
                flag_severity_counts[f.severity] += 1
                flag_status_counts[f.review_status] += 1

        trends = [{"date": d, "count": trends_map[d]} for d in sorted(trends_map.keys())]
        location_distribution = [
            {"location": loc, "count": cnt}
            for loc, cnt in sorted(location_map.items(), key=lambda x: -x[1])
        ]

        # Question-wise breakdown (when a survey_id is selected or from latest survey)
        question_charts: list[dict[str, Any]] = []
        target_survey_id = survey_id or (responses[0].survey_id if responses else None)
        if target_survey_id:
            latest_ver = (
                db.query(SurveyVersion)
                .filter(SurveyVersion.survey_id == target_survey_id)
                .order_by(SurveyVersion.version_number.desc())
                .first()
            )
            if latest_ver:
                sections = (
                    db.query(SurveySection)
                    .filter(SurveySection.version_id == latest_ver.id)
                    .order_by(SurveySection.display_order)
                    .all()
                )
                for sec in sections:
                    qs = (
                        db.query(Question)
                        .filter(Question.section_id == sec.id)
                        .order_by(Question.display_order)
                        .all()
                    )
                    for q in qs:
                        counts: Counter[str] = Counter()
                        numeric_vals: list[float] = []
                        answered = 0
                        for r in responses:
                            ans = (r.answers or {}).get(str(q.id))
                            if ans is None:
                                ans = (r.answers or {}).get(q.question_text)
                            if ans is None or ans == "" or ans == []:
                                continue
                            answered += 1
                            if isinstance(ans, list):
                                for item in ans:
                                    counts[str(item)] += 1
                            else:
                                counts[str(ans)] += 1
                                try:
                                    numeric_vals.append(float(ans))
                                except (TypeError, ValueError):
                                    pass
                        question_charts.append({
                            "question_id": str(q.id),
                            "question_text": q.question_text,
                            "question_type": q.question_type,
                            "answered_count": answered,
                            "sample_size": total_responses,
                            "distribution": [
                                {"label": k, "count": v} for k, v in counts.most_common(12)
                            ],
                            "numeric_avg": round(sum(numeric_vals) / len(numeric_vals), 2) if numeric_vals else None,
                        })

        # Workforce task performance
        now = datetime.now(timezone.utc)
        task_status_counts: dict[str, int] = defaultdict(int)
        overdue_tasks = 0
        worker_perf: dict[str, dict[str, Any]] = {}
        team_perf: dict[str, dict[str, Any]] = {}

        for t in tasks:
            task_status_counts[t.status] += 1
            if (
                t.due_date
                and t.due_date < now
                and t.status not in {TaskStatus.COMPLETED.value, TaskStatus.CANCELLED.value}
            ):
                overdue_tasks += 1
            if t.assigned_worker_id:
                wid = str(t.assigned_worker_id)
                if wid not in worker_perf:
                    worker_perf[wid] = {
                        "worker_id": wid,
                        "worker_name": t.assigned_worker.full_name if t.assigned_worker else wid,
                        "assigned": 0,
                        "completed": 0,
                        "in_progress": 0,
                    }
                worker_perf[wid]["assigned"] += 1
                if t.status == TaskStatus.COMPLETED.value:
                    worker_perf[wid]["completed"] += 1
                elif t.status == TaskStatus.IN_PROGRESS.value:
                    worker_perf[wid]["in_progress"] += 1
            if t.team_id:
                tid = str(t.team_id)
                if tid not in team_perf:
                    team_perf[tid] = {
                        "team_id": tid,
                        "team_name": t.team.name if t.team else tid,
                        "total_tasks": 0,
                        "completed_tasks": 0,
                    }
                team_perf[tid]["total_tasks"] += 1
                if t.status == TaskStatus.COMPLETED.value:
                    team_perf[tid]["completed_tasks"] += 1

        return {
            "summary": {
                "total_responses": total_responses,
                "complete_responses": complete_count,
                "incomplete_responses": total_responses - complete_count,
                "completion_rate_percent": completion_rate,
                "total_tasks": len(tasks),
                "overdue_tasks": overdue_tasks,
                "total_quality_flags": sum(flag_severity_counts.values()),
            },
            "response_trends": trends,
            "location_distribution": location_distribution,
            "question_breakdown": question_charts,
            "task_status_breakdown": dict(task_status_counts),
            "worker_performance": list(worker_perf.values()),
            "team_performance": list(team_perf.values()),
            "quality_flags_by_severity": dict(flag_severity_counts),
            "quality_flags_by_status": dict(flag_status_counts),
            "geo_points": geo_points[:500],
        }

    @staticmethod
    def compare_surveys(
        db: Session, current_user: User, survey_a_id: uuid.UUID, survey_b_id: uuid.UUID
    ) -> dict[str, Any]:
        AnalyticsService._ensure_authorized(current_user)
        ov_a = AnalyticsService.get_overview(db, current_user, survey_id=survey_a_id)
        ov_b = AnalyticsService.get_overview(db, current_user, survey_id=survey_b_id)
        s_a = db.query(Survey).filter(Survey.id == survey_a_id).first()
        s_b = db.query(Survey).filter(Survey.id == survey_b_id).first()
        if not s_a or not s_b:
            raise HTTPException(status_code=404, detail="One or both surveys not found")

        q_b_map = {q["question_text"].strip().lower(): q for q in ov_b["question_breakdown"]}
        shared_questions = []
        for qa in ov_a["question_breakdown"]:
            key = qa["question_text"].strip().lower()
            if key in q_b_map:
                shared_questions.append({
                    "question_text": qa["question_text"],
                    "survey_a": qa,
                    "survey_b": q_b_map[key],
                })

        return {
            "survey_a": {"id": str(s_a.id), "title": s_a.title, "summary": ov_a["summary"]},
            "survey_b": {"id": str(s_b.id), "title": s_b.title, "summary": ov_b["summary"]},
            "schema_compatible": len(shared_questions) > 0,
            "shared_questions": shared_questions,
        }

    @staticmethod
    def get_ai_insights(
        db: Session,
        current_user: User,
        survey_id: uuid.UUID,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        location: str | None = None,
    ) -> dict[str, Any]:
        AnalyticsService._ensure_authorized(current_user)
        survey = db.query(Survey).filter(Survey.id == survey_id).first()
        if not survey:
            raise HTTPException(status_code=404, detail="Survey not found")

        overview = AnalyticsService.get_overview(
            db, current_user, survey_id=survey_id, date_from=date_from, date_to=date_to, location=location
        )
        responses = ResponseService.list_responses(
            db, current_user, survey_id=survey_id, date_from=date_from, date_to=date_to, location=location, limit=150
        )

        text_samples: list[dict[str, str]] = []
        for r in responses[:60]:
            for k, v in (r.answers or {}).items():
                if isinstance(v, str) and len(v.strip()) > 12:
                    text_samples.append({
                        "response_id": str(r.id),
                        "question_key": str(k),
                        "text": v.strip()[:300],
                    })

        structured_stats = {
            "survey_title": survey.title,
            "survey_objective": survey.description or "Field survey",
            "total_responses": overview["summary"]["total_responses"],
            "completion_rate_percent": overview["summary"]["completion_rate_percent"],
            "location_distribution": overview["location_distribution"][:15],
            "question_breakdown": overview["question_breakdown"][:25],
            "text_samples": text_samples[:80],
        }
        return AIProviderService.generate_insights(db, current_user.id, survey_id, structured_stats)

    @staticmethod
    def export_report(
        db: Session, current_user: User, fmt: str, survey_id: uuid.UUID | None = None
    ) -> tuple[bytes, str, str]:
        overview = AnalyticsService.get_overview(db, current_user, survey_id=survey_id)
        fmt_lower = fmt.lower().strip()

        if fmt_lower == "csv":
            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(["Metric", "Value"])
            for k, v in overview["summary"].items():
                writer.writerow([k, v])
            writer.writerow([])
            writer.writerow(["Question", "Type", "Answered", "Sample Size", "Top Answers"])
            for q in overview["question_breakdown"]:
                top = "; ".join(f"{d['label']} ({d['count']})" for d in q["distribution"][:5])
                writer.writerow([q["question_text"], q["question_type"], q["answered_count"], q["sample_size"], top])
            return buf.getvalue().encode("utf-8"), "text/csv", "terrain_analytics_report.csv"

        if fmt_lower == "xlsx":
            wb = Workbook()
            ws1 = wb.active
            ws1.title = "Executive Summary"
            ws1.append(["Metric", "Value"])
            for k, v in overview["summary"].items():
                ws1.append([k, v])

            ws2 = wb.create_sheet("Question Breakdown")
            ws2.append(["Question", "Type", "Answered", "Sample Size", "Numeric Avg", "Distribution"])
            for q in overview["question_breakdown"]:
                dist = "; ".join(f"{d['label']}: {d['count']}" for d in q["distribution"][:8])
                ws2.append([
                    q["question_text"],
                    q["question_type"],
                    q["answered_count"],
                    q["sample_size"],
                    q["numeric_avg"] if q["numeric_avg"] is not None else "",
                    dist,
                ])

            ws3 = wb.create_sheet("Worker Performance")
            ws3.append(["Worker", "Assigned", "In Progress", "Completed"])
            for wp in overview["worker_performance"]:
                ws3.append([wp["worker_name"], wp["assigned"], wp["in_progress"], wp["completed"]])

            out = io.BytesIO()
            wb.save(out)
            return (
                out.getvalue(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "terrain_analytics_report.xlsx",
            )

        if fmt_lower == "pdf":
            out = io.BytesIO()
            doc = SimpleDocTemplate(out, pagesize=letter)
            styles = getSampleStyleSheet()
            elements = [
                Paragraph("TERRAIN — Operational Survey & Workforce Report", styles["Title"]),
                Spacer(1, 12),
                Paragraph(f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}", styles["Normal"]),
                Spacer(1, 14),
                Paragraph("Summary Metrics", styles["Heading2"]),
            ]
            summary_rows = [["Metric", "Value"]] + [
                [k.replace("_", " ").title(), str(v)] for k, v in overview["summary"].items()
            ]
            t1 = Table(summary_rows, colWidths=[260, 160])
            t1.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14201C")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]))
            elements.append(t1)
            elements.append(Spacer(1, 16))

            if overview["question_breakdown"]:
                elements.append(Paragraph("Question Results", styles["Heading2"]))
                q_rows = [["Question", "Answered / N", "Top Responses"]]
                for q in overview["question_breakdown"][:20]:
                    top = ", ".join(f"{d['label']} ({d['count']})" for d in q["distribution"][:3]) or "—"
                    q_rows.append([q["question_text"][:55], f"{q['answered_count']} / {q['sample_size']}", top[:45]])
                t2 = Table(q_rows, colWidths=[220, 90, 170])
                t2.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14201C")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]))
                elements.append(t2)

            doc.build(elements)
            return out.getvalue(), "application/pdf", "terrain_analytics_report.pdf"

        raise HTTPException(status_code=400, detail="Unsupported export format. Use csv, xlsx, or pdf.")
