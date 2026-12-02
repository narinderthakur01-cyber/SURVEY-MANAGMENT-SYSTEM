import uuid
from datetime import datetime
from typing import Annotated
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_supervisor_or_admin
from app.models.user import User
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics & Reporting"])


@router.get("/overview")
def get_analytics_overview(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    survey_id: uuid.UUID | None = Query(None),
    date_from: datetime | None = Query(None),
    date_to: datetime | None = Query(None),
    location: str | None = Query(None),
):
    """Get scoped, real-time analytics from PostgreSQL responses, tasks, and quality flags."""
    return AnalyticsService.get_overview(
        db, current_user, survey_id=survey_id, date_from=date_from, date_to=date_to, location=location
    )


@router.get("/compare")
def compare_surveys(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    survey_a_id: uuid.UUID = Query(...),
    survey_b_id: uuid.UUID = Query(...),
):
    """Compare two surveys where schemas share compatible questions."""
    return AnalyticsService.compare_surveys(db, current_user, survey_a_id, survey_b_id)


@router.post("/ai-insights")
def generate_ai_insights(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    survey_id: uuid.UUID = Query(...),
    date_from: datetime | None = Query(None),
    date_to: datetime | None = Query(None),
    location: str | None = Query(None),
):
    """Generate grounded AI survey summary, theme detection, and follow-up actions from real stats."""
    return AnalyticsService.get_ai_insights(
        db, current_user, survey_id=survey_id, date_from=date_from, date_to=date_to, location=location
    )


@router.get("/export")
def export_analytics_report(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    fmt: str = Query("csv", alias="format"),
    survey_id: uuid.UUID | None = Query(None),
):
    """Export scoped operational report in CSV, XLSX, or PDF format."""
    data, media_type, filename = AnalyticsService.export_report(
        db, current_user, fmt=fmt, survey_id=survey_id
    )
    return Response(
        content=data,
        media_type=media_type,
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
