import uuid
from datetime import datetime
from typing import Annotated, Any
from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_supervisor_or_admin
from app.models.response import ResponseSource
from app.models.user import User
from app.services.response_service import ResponseService
from app.services.task_service import TaskService
from app.schemas.task import TaskComplete

router = APIRouter(tags=["Responses & Quality Intelligence"])


class PublicSurveySubmitRequest(BaseModel):
    answers: dict[str, Any]
    started_at: datetime | None = None
    client_submission_id: str | None = None
    location_name: str | None = None
    latitude: float | None = None
    longitude: float | None = None


class OfflineSyncItem(BaseModel):
    task_id: uuid.UUID
    client_submission_id: str
    answers: dict[str, Any]
    completion_notes: str | None = None
    latitude: float | None = None
    longitude: float | None = None


class OfflineSyncBatchRequest(BaseModel):
    items: list[OfflineSyncItem]


class ResponseReviewUpdate(BaseModel):
    review_status: str


class QualityFlagReviewUpdate(BaseModel):
    review_status: str
    review_notes: str | None = None


def _serialize_flag(f) -> dict[str, Any]:
    return {
        "id": str(f.id),
        "response_id": str(f.response_id),
        "rule_code": f.rule_code,
        "reason": f.reason,
        "severity": f.severity,
        "evidence": f.evidence,
        "review_status": f.review_status,
        "review_notes": f.review_notes,
        "reviewed_by_name": f.reviewed_by.full_name if f.reviewed_by else None,
        "detected_at": f.detected_at.isoformat(),
        "reviewed_at": f.reviewed_at.isoformat() if f.reviewed_at else None,
    }


def _serialize_response(r) -> dict[str, Any]:
    return {
        "id": str(r.id),
        "survey_id": str(r.survey_id),
        "survey_title": r.survey.title if r.survey else None,
        "survey_version_id": str(r.survey_version_id),
        "version_number": r.survey_version.version_number if r.survey_version else None,
        "task_id": str(r.task_id) if r.task_id else None,
        "worker_id": str(r.worker_id) if r.worker_id else None,
        "worker_name": r.worker.full_name if r.worker else None,
        "team_id": str(r.team_id) if r.team_id else None,
        "team_name": r.team.name if r.team else None,
        "source": r.source,
        "status": r.status,
        "review_status": r.review_status,
        "answers": r.answers,
        "location_name": r.location_name,
        "latitude": r.latitude,
        "longitude": r.longitude,
        "started_at": r.started_at.isoformat() if r.started_at else None,
        "submitted_at": r.submitted_at.isoformat(),
        "duration_seconds": r.duration_seconds,
        "quality_flags": [_serialize_flag(f) for f in (r.quality_flags or [])],
    }


@router.post("/surveys/public/{slug}/submit", status_code=status.HTTP_201_CREATED)
def submit_public_survey(
    slug: str,
    payload: PublicSurveySubmitRequest,
    db: Annotated[Session, Depends(get_db)],
):
    """Public respondent endpoint to submit answers for a published survey link."""
    resp = ResponseService.submit_public_response(
        db=db,
        slug=slug,
        answers=payload.answers,
        started_at=payload.started_at,
        client_submission_id=payload.client_submission_id,
        location_name=payload.location_name,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    return {
        "id": str(resp.id),
        "status": resp.status,
        "submitted_at": resp.submitted_at.isoformat(),
    }


@router.post("/responses/offline-sync")
def sync_offline_submissions(
    payload: OfflineSyncBatchRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    """Idempotent offline queue sync for field workers returning online."""
    results = []
    for item in payload.items:
        try:
            task = TaskService.get_task(db, item.task_id, current_user)
            if task.status == "COMPLETED":
                results.append({
                    "client_submission_id": item.client_submission_id,
                    "task_id": str(item.task_id),
                    "sync_status": "CONFLICT_ALREADY_COMPLETED",
                })
                continue
            if task.status == "ACCEPTED":
                TaskService.start_task(db, item.task_id, current_user)
            TaskService.complete_task(
                db,
                item.task_id,
                TaskComplete(
                    survey_response_data=item.answers,
                    completion_notes=item.completion_notes,
                ),
                current_user,
                client_submission_id=item.client_submission_id,
                latitude=item.latitude,
                longitude=item.longitude,
                source=ResponseSource.OFFLINE_SYNC.value,
            )
            results.append({
                "client_submission_id": item.client_submission_id,
                "task_id": str(item.task_id),
                "sync_status": "SYNCED",
            })
        except Exception as exc:
            results.append({
                "client_submission_id": item.client_submission_id,
                "task_id": str(item.task_id),
                "sync_status": "FAILED",
                "error": str(exc),
            })
    return {"results": results}


@router.get("/responses")
def list_responses(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    survey_id: uuid.UUID | None = Query(None),
    worker_id: uuid.UUID | None = Query(None),
    status_filter: str | None = Query(None, alias="status"),
    review_status: str | None = Query(None),
    location: str | None = Query(None),
    search: str | None = Query(None),
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
):
    rows = ResponseService.list_responses(
        db=db,
        current_user=current_user,
        survey_id=survey_id,
        worker_id=worker_id,
        status_filter=status_filter,
        review_status=review_status,
        location=location,
        search=search,
        limit=limit,
        offset=offset,
    )
    return [_serialize_response(r) for r in rows]


@router.get("/responses/export")
def export_responses_csv(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    survey_id: uuid.UUID | None = Query(None),
):
    data = ResponseService.export_responses_csv(db, current_user, survey_id=survey_id)
    return Response(
        content=data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=terrain_responses_export.csv"},
    )


@router.get("/responses/{response_id}")
def get_response_detail(
    response_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    return _serialize_response(ResponseService.get_response(db, response_id, current_user))


@router.patch("/responses/{response_id}/review")
def update_response_review(
    response_id: uuid.UUID,
    payload: ResponseReviewUpdate,
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    r = ResponseService.review_response(db, response_id, payload.review_status, current_user)
    return _serialize_response(r)


@router.get("/quality-flags")
def list_quality_flags(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    review_status: str | None = Query(None),
):
    flags = ResponseService.list_quality_flags(db, current_user, review_status=review_status)
    return [_serialize_flag(f) for f in flags]


@router.patch("/quality-flags/{flag_id}/review")
def review_quality_flag(
    flag_id: uuid.UUID,
    payload: QualityFlagReviewUpdate,
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    f = ResponseService.review_quality_flag(
        db, flag_id, payload.review_status, payload.review_notes, current_user
    )
    return _serialize_flag(f)
