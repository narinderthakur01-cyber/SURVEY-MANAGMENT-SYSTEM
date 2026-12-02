import uuid
from datetime import datetime, timezone
from typing import Annotated, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin, require_supervisor_or_admin
from app.models.governance import AuditLog, Notification, SystemSetting
from app.models.user import User
from app.services.governance_service import GovernanceService

router = APIRouter(tags=["Notifications, Audit & Settings"])


class SettingUpdateRequest(BaseModel):
    value_json: dict[str, Any]


@router.get("/notifications")
def list_notifications(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    unread_only: bool = Query(False),
    limit: int = Query(40, ge=1, le=200),
):
    query = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        query = query.filter(Notification.is_read.is_(False))
    rows = query.order_by(Notification.created_at.desc()).limit(limit).all()
    unread_count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read.is_(False))
        .count()
    )
    return {
        "unread_count": unread_count,
        "items": [
            {
                "id": str(n.id),
                "title": n.title,
                "message": n.message,
                "category": n.category,
                "link_url": n.link_url,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
                "read_at": n.read_at.isoformat() if n.read_at else None,
            }
            for n in rows
        ],
    }


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    n = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == current_user.id)
        .first()
    )
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    n.read_at = datetime.now(timezone.utc)
    db.commit()
    return {"id": str(n.id), "is_read": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    now = datetime.now(timezone.utc)
    db.query(Notification).filter(
        Notification.user_id == current_user.id, Notification.is_read.is_(False)
    ).update({"is_read": True, "read_at": now})
    db.commit()
    return {"status": "ok"}


@router.get("/audit-logs")
def list_audit_logs(
    _: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    action: str | None = Query(None),
    resource_type: str | None = Query(None),
    limit: int = Query(100, ge=1, le=500),
):
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action.strip()}%"))
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type.strip())
    rows = query.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": str(a.id),
            "actor_email": a.actor_email,
            "action": a.action,
            "resource_type": a.resource_type,
            "resource_id": a.resource_id,
            "metadata_json": a.metadata_json,
            "created_at": a.created_at.isoformat(),
        }
        for a in rows
    ]


@router.get("/activity-timeline")
def get_activity_timeline(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    limit: int = Query(30, ge=1, le=100),
):
    query = db.query(AuditLog)
    if current_user.role.name == "SUPERVISOR":
        query = query.filter(AuditLog.actor_id == current_user.id)
    rows = query.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": str(a.id),
            "actor_email": a.actor_email,
            "action": a.action,
            "resource_type": a.resource_type,
            "resource_id": a.resource_id,
            "metadata_json": a.metadata_json,
            "created_at": a.created_at.isoformat(),
        }
        for a in rows
    ]


@router.get("/settings")
def get_system_settings(
    _: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    rows = db.query(SystemSetting).all()
    result = {r.key: r.value_json for r in rows}
    if "quality_thresholds" not in result:
        result["quality_thresholds"] = {
            "min_completion_seconds": 5,
            "max_submissions_per_10min": 5,
            "gps_mismatch_km": 5.0,
            "repeated_answer_threshold": 4,
        }
    return result


@router.put("/settings/{key}")
def update_system_setting(
    key: str,
    payload: SettingUpdateRequest,
    current_admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    allowed_keys = {"quality_thresholds", "retention_policy", "general"}
    if key not in allowed_keys:
        raise HTTPException(status_code=400, detail=f"Unknown setting key '{key}'")
    s = GovernanceService.upsert_setting(db, key, payload.value_json, current_admin.id)
    GovernanceService.log_audit(
        db,
        current_admin,
        "SETTING_UPDATED",
        "system_setting",
        key,
        {"keys": list(payload.value_json.keys())},
    )
    return {"key": s.key, "value_json": s.value_json}
