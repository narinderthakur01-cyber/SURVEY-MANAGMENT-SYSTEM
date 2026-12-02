import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from app.core.rate_limit import assistant_rate_limiter, client_ip_key
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.models.v2_platform import AssistantConversation, AssistantMessage
from app.services.terrain_assistant_service import TerrainAssistantService

router = APIRouter(prefix="/assistant", tags=["TERRAIN Assistant"])


class AssistantAskRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_id: uuid.UUID | None = None
    current_route: str | None = None
    preferred_language: str | None = None


class AssistantEscalateRequest(BaseModel):
    subject: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5, max_length=4000)
    category: str = Field(default="ASSISTANT_ESCALATION", max_length=60)
    priority: str = Field(default="MEDIUM", max_length=20)
    related_route: str | None = None


class AssistantMessageRead(BaseModel):
    id: uuid.UUID
    sender: str
    content: str
    citations_json: list | None = None
    confidence: str | None = None
    escalated_ticket_id: uuid.UUID | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class AssistantConversationRead(BaseModel):
    id: uuid.UUID
    role_name: str
    title: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


@router.get("/conversations", response_model=list[AssistantConversationRead])
def list_conversations(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    return (
        db.query(AssistantConversation)
        .filter(AssistantConversation.user_id == current_user.id)
        .order_by(AssistantConversation.updated_at.desc())
        .limit(20)
        .all()
    )


@router.get("/conversations/{conversation_id}/messages", response_model=list[AssistantMessageRead])
def get_conversation_messages(
    conversation_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    conv = (
        db.query(AssistantConversation)
        .options(joinedload(AssistantConversation.messages))
        .filter(
            AssistantConversation.id == conversation_id,
            AssistantConversation.user_id == current_user.id,
        )
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return conv.messages


@router.post("/ask")
def ask_assistant(
    req: AssistantAskRequest,
    http_request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    assistant_rate_limiter.check(client_ip_key(http_request, "assistant"))
    try:
        result = TerrainAssistantService.ask(
            db,
            current_user,
            message=req.message,
            conversation_id=req.conversation_id,
            current_route=req.current_route,
            preferred_language=req.preferred_language,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    conv: AssistantConversation = result["conversation"]
    msg: AssistantMessage = result["assistant_message"]
    return {
        "conversation_id": str(conv.id),
        "conversation_title": conv.title,
        "reply": {
            "id": str(msg.id),
            "sender": msg.sender,
            "content": msg.content,
            "citations": msg.citations_json or [],
            "confidence": msg.confidence,
            "created_at": msg.created_at.isoformat(),
        },
        "suggest_escalation": result["suggest_escalation"],
        "language": result.get("language", "en"),
    }


@router.post("/conversations/{conversation_id}/escalate", status_code=status.HTTP_201_CREATED)
def escalate_conversation(
    conversation_id: uuid.UUID,
    req: AssistantEscalateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    try:
        ticket = TerrainAssistantService.escalate_to_ticket(
            db,
            current_user,
            conversation_id=conversation_id,
            subject=req.subject,
            description=req.description,
            category=req.category,
            priority=req.priority,
            related_route=req.related_route,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

    return {
        "ticket_id": str(ticket.id),
        "ticket_number": ticket.ticket_number,
        "status": ticket.status,
        "subject": ticket.subject,
    }
