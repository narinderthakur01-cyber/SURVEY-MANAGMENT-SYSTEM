import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import (
    String,
    Text,
    Float,
    Integer,
    DateTime,
    ForeignKey,
    JSON,
    Index,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database.base import Base


class ResponseSource(str, enum.Enum):
    WORKER_TASK = "WORKER_TASK"
    PUBLIC_LINK = "PUBLIC_LINK"
    OFFLINE_SYNC = "OFFLINE_SYNC"


class ResponseStatus(str, enum.Enum):
    COMPLETE = "COMPLETE"
    INCOMPLETE = "INCOMPLETE"
    DRAFT = "DRAFT"


class ResponseReviewStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    FLAGGED = "FLAGGED"
    DISMISSED = "DISMISSED"


class FlagSeverity(str, enum.Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class FlagReviewStatus(str, enum.Enum):
    PENDING_REVIEW = "PENDING_REVIEW"
    INVESTIGATING = "INVESTIGATING"
    CONFIRMED_ISSUE = "CONFIRMED_ISSUE"
    DISMISSED = "DISMISSED"


class SurveyResponse(Base):
    __tablename__ = "survey_responses"
    __table_args__ = (
        Index("ix_survey_responses_survey_submitted", "survey_id", "submitted_at"),
        Index("ix_survey_responses_worker_submitted", "worker_id", "submitted_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    survey_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("surveys.id", ondelete="CASCADE"), nullable=False, index=True
    )
    survey_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("survey_versions.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    task_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True
    )
    worker_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    team_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("teams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    public_link_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("survey_public_links.id", ondelete="SET NULL"), nullable=True, index=True
    )
    client_submission_id: Mapped[str | None] = mapped_column(
        String(128), unique=True, nullable=True, index=True
    )

    source: Mapped[str] = mapped_column(
        String(30), default=ResponseSource.WORKER_TASK.value, nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(20), default=ResponseStatus.COMPLETE.value, nullable=False, index=True
    )
    review_status: Mapped[str] = mapped_column(
        String(20), default=ResponseReviewStatus.PENDING.value, nullable=False, index=True
    )

    answers: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    location_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)

    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True
    )
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    survey: Mapped["Survey"] = relationship("Survey", lazy="joined")
    survey_version: Mapped["SurveyVersion"] = relationship("SurveyVersion", lazy="joined")
    worker: Mapped["User | None"] = relationship("User", foreign_keys=[worker_id], lazy="joined")
    team: Mapped["Team | None"] = relationship("Team", foreign_keys=[team_id], lazy="joined")
    quality_flags: Mapped[list["ResponseQualityFlag"]] = relationship(
        "ResponseQualityFlag",
        back_populates="response",
        cascade="all, delete-orphan",
        order_by="desc(ResponseQualityFlag.detected_at)",
    )


class ResponseQualityFlag(Base):
    __tablename__ = "response_quality_flags"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    response_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("survey_responses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rule_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(20), default=FlagSeverity.MEDIUM.value, nullable=False)
    evidence: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    review_status: Mapped[str] = mapped_column(
        String(30), default=FlagReviewStatus.PENDING_REVIEW.value, nullable=False, index=True
    )
    reviewed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    response: Mapped["SurveyResponse"] = relationship("SurveyResponse", back_populates="quality_flags")
    reviewed_by: Mapped["User | None"] = relationship("User", foreign_keys=[reviewed_by_id], lazy="joined")
