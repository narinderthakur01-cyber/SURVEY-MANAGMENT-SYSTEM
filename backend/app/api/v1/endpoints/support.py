import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, require_admin
from app.models.user import User
from app.services.support_ticket_service import SupportTicketService

router = APIRouter(prefix="/support", tags=["Support Tickets"])


class SupportTicketCreateRequest(BaseModel):
    subject: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5, max_length=5000)
    category: str = Field(default="GENERAL", max_length=60)
    priority: str = Field(default="MEDIUM", max_length=20)
    related_route: str | None = None
    related_task_id: uuid.UUID | None = None
    related_survey_id: uuid.UUID | None = None


class SupportTicketUpdateRequest(BaseModel):
    status: str | None = None
    priority: str | None = None
    assigned_to: uuid.UUID | None = None
    clear_assignee: bool = False


class SupportTicketMessageCreateRequest(BaseModel):
    body: str = Field(..., min_length=1, max_length=4000)
    is_internal_note: bool = False


def _serialize_ticket(t) -> dict:
    return {
        "id": str(t.id),
        "ticket_number": t.ticket_number,
        "created_by": str(t.created_by),
        "creator_name": t.creator.full_name if t.creator else None,
        "creator_email": t.creator.email if t.creator else None,
        "assigned_to": str(t.assigned_to) if t.assigned_to else None,
        "assignee_name": t.assignee.full_name if t.assignee else None,
        "category": t.category,
        "priority": t.priority,
        "status": t.status,
        "subject": t.subject,
        "description": t.description,
        "related_route": t.related_route,
        "related_task_id": str(t.related_task_id) if t.related_task_id else None,
        "related_survey_id": str(t.related_survey_id) if t.related_survey_id else None,
        "assistant_conversation_id": str(t.assistant_conversation_id) if t.assistant_conversation_id else None,
        "resolved_at": t.resolved_at.isoformat() if t.resolved_at else None,
        "closed_at": t.closed_at.isoformat() if t.closed_at else None,
        "created_at": t.created_at.isoformat(),
        "updated_at": t.updated_at.isoformat(),
    }


@router.post("/tickets", status_code=status.HTTP_201_CREATED)
def create_support_ticket(
    req: SupportTicketCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    ticket = SupportTicketService.create_ticket(
        db,
        current_user,
        subject=req.subject,
        description=req.description,
        category=req.category,
        priority=req.priority,
        related_route=req.related_route,
        related_task_id=req.related_task_id,
        related_survey_id=req.related_survey_id,
    )
    return _serialize_ticket(ticket)


@router.get("/tickets")
def list_support_tickets(
    response: Response,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    status_filter: str | None = None,
    priority_filter: str | None = None,
    category_filter: str | None = None,
    search: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    items, total = SupportTicketService.list_tickets(
        db,
        current_user,
        status_filter=status_filter,
        priority_filter=priority_filter,
        category_filter=category_filter,
        search=search,
        skip=skip,
        limit=limit,
    )
    response.headers["X-Total-Count"] = str(total)
    return [_serialize_ticket(t) for t in items]


@router.get("/analytics")
def support_analytics(
    _: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    return SupportTicketService.get_analytics(db)


@router.get("/tickets/{ticket_id}")
def get_support_ticket(
    ticket_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    try:
        ticket = SupportTicketService.get_ticket_detail(db, current_user, ticket_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))

    is_admin = current_user.role.name == "ADMIN"
    visible_messages = [
        {
            "id": str(m.id),
            "sender_id": str(m.sender_id),
            "sender_name": m.sender.full_name if m.sender else "User",
            "is_internal_note": m.is_internal_note,
            "body": m.body,
            "created_at": m.created_at.isoformat(),
        }
        for m in ticket.messages
        if is_admin or not m.is_internal_note
    ]
    events = [
        {
            "id": str(e.id),
            "event_type": e.event_type,
            "old_value": e.old_value,
            "new_value": e.new_value,
            "note": e.note,
            "actor_name": e.actor.full_name if e.actor else "System",
            "created_at": e.created_at.isoformat(),
        }
        for e in ticket.events
    ]
    data = _serialize_ticket(ticket)
    data["messages"] = visible_messages
    data["events"] = events
    return data


@router.post("/tickets/{ticket_id}/messages", status_code=status.HTTP_201_CREATED)
def post_ticket_message(
    ticket_id: uuid.UUID,
    req: SupportTicketMessageCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    try:
        msg = SupportTicketService.add_message(
            db,
            current_user,
            ticket_id,
            body=req.body,
            is_internal_note=req.is_internal_note,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))

    return {
        "id": str(msg.id),
        "ticket_id": str(msg.ticket_id),
        "sender_id": str(msg.sender_id),
        "is_internal_note": msg.is_internal_note,
        "body": msg.body,
        "created_at": msg.created_at.isoformat(),
    }


@router.patch("/tickets/{ticket_id}")
def update_support_ticket(
    ticket_id: uuid.UUID,
    req: SupportTicketUpdateRequest,
    current_admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    try:
        ticket = SupportTicketService.update_ticket_admin(
            db,
            current_admin,
            ticket_id,
            new_status=req.status,
            new_priority=req.priority,
            assigned_to=req.assigned_to,
            clear_assignee=req.clear_assignee,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    return _serialize_ticket(ticket)
