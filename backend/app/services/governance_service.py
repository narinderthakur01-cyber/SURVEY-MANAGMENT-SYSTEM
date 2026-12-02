import uuid
from datetime import datetime, timezone
from typing import Any
from sqlalchemy.orm import Session

from app.models.governance import AuditLog, Notification, SystemSetting
from app.models.user import User


class GovernanceService:
    @staticmethod
    def log_audit(
        db: Session,
        actor: User | None,
        action: str,
        resource_type: str,
        resource_id: str | None = None,
        metadata_json: dict[str, Any] | None = None,
        ip_address: str | None = None,
    ) -> None:
        # Never persist secrets in audit metadata
        safe_meta = None
        if metadata_json:
            safe_meta = {
                k: v
                for k, v in metadata_json.items()
                if not any(secret in k.lower() for secret in ("password", "token", "secret", "api_key"))
            }
        entry = AuditLog(
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else None,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            metadata_json=safe_meta,
            ip_address=ip_address,
        )
        db.add(entry)
        db.commit()

    @staticmethod
    def create_notification(
        db: Session,
        user_id: uuid.UUID,
        title: str,
        message: str,
        category: str = "SYSTEM",
        link_url: str | None = None,
    ) -> Notification:
        n = Notification(
            user_id=user_id,
            title=title[:200],
            message=message,
            category=category,
            link_url=link_url,
        )
        db.add(n)
        db.commit()
        db.refresh(n)
        return n

    @staticmethod
    def get_setting(db: Session, key: str, default: dict[str, Any]) -> dict[str, Any]:
        s = db.query(SystemSetting).filter(SystemSetting.key == key).first()
        if s and isinstance(s.value_json, dict):
            return s.value_json
        return default

    @staticmethod
    def upsert_setting(
        db: Session, key: str, value_json: dict[str, Any], user_id: uuid.UUID
    ) -> SystemSetting:
        s = db.query(SystemSetting).filter(SystemSetting.key == key).first()
        if s:
            s.value_json = value_json
            s.updated_by_id = user_id
        else:
            s = SystemSetting(key=key, value_json=value_json, updated_by_id=user_id)
            db.add(s)
        db.commit()
        db.refresh(s)
        return s
