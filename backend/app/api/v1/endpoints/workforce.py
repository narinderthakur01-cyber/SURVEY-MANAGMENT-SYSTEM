import uuid
from typing import Annotated
from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_supervisor_or_admin
from app.models.governance import Geofence, GeofenceEvent
from app.models.user import User
from app.services.workforce_service import WorkforceService

router = APIRouter(tags=["Workforce Enhancements & Geofencing"])


class GeofenceCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    center_latitude: float = Field(..., ge=-90, le=90)
    center_longitude: float = Field(..., ge=-180, le=180)
    radius_meters: float = Field(default=200.0, ge=50, le=50000)
    survey_id: uuid.UUID | None = None
    team_id: uuid.UUID | None = None


@router.get("/workforce/recommendations")
def get_worker_recommendations(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    team_id: uuid.UUID | None = Query(None),
    target_latitude: float | None = Query(None),
    target_longitude: float | None = Query(None),
):
    """Recommend workers for task assignment based on workload, availability, and proximity."""
    return WorkforceService.recommend_workers(
        db, current_user, team_id=team_id, target_latitude=target_latitude, target_longitude=target_longitude
    )


@router.get("/workforce/route-plan")
def get_route_plan(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    worker_id: uuid.UUID | None = Query(None),
    start_lat: float | None = Query(None),
    start_lon: float | None = Query(None),
):
    """Return a suggested visit order for geolocated active tasks."""
    return WorkforceService.suggest_route(
        db, current_user, worker_id=worker_id, start_lat=start_lat, start_lon=start_lon
    )


@router.post("/geofences", status_code=status.HTTP_201_CREATED)
def create_geofence(
    payload: GeofenceCreate,
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    gf = WorkforceService.create_geofence(
        db=db,
        current_user=current_user,
        name=payload.name,
        center_latitude=payload.center_latitude,
        center_longitude=payload.center_longitude,
        radius_meters=payload.radius_meters,
        survey_id=payload.survey_id,
        team_id=payload.team_id,
    )
    return {
        "id": str(gf.id),
        "name": gf.name,
        "center_latitude": gf.center_latitude,
        "center_longitude": gf.center_longitude,
        "radius_meters": gf.radius_meters,
        "team_id": str(gf.team_id) if gf.team_id else None,
        "survey_id": str(gf.survey_id) if gf.survey_id else None,
        "is_active": gf.is_active,
    }


@router.get("/geofences")
def list_geofences(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    rows = db.query(Geofence).filter(Geofence.is_active.is_(True)).order_by(Geofence.created_at.desc()).all()
    return [
        {
            "id": str(g.id),
            "name": g.name,
            "center_latitude": g.center_latitude,
            "center_longitude": g.center_longitude,
            "radius_meters": g.radius_meters,
            "team_id": str(g.team_id) if g.team_id else None,
            "survey_id": str(g.survey_id) if g.survey_id else None,
            "is_active": g.is_active,
        }
        for g in rows
    ]


@router.get("/geofences/events")
def list_geofence_events(
    _: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    limit: int = Query(50, ge=1, le=200),
):
    events = db.query(GeofenceEvent).order_by(GeofenceEvent.recorded_at.desc()).limit(limit).all()
    return [
        {
            "id": str(e.id),
            "geofence_id": str(e.geofence_id),
            "worker_id": str(e.worker_id),
            "task_id": str(e.task_id) if e.task_id else None,
            "event_type": e.event_type,
            "latitude": e.latitude,
            "longitude": e.longitude,
            "accuracy": e.accuracy,
            "recorded_at": e.recorded_at.isoformat(),
        }
        for e in events
    ]
