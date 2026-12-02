import uuid
from typing import Annotated, Any
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_supervisor_or_admin, require_survey_creator
from app.models.user import User
from app.services.ai_service import AIProviderService

router = APIRouter(prefix="/ai", tags=["AI Survey Assistant"])


class GenerateQuestionsRequest(BaseModel):
    survey_id: uuid.UUID | None = None
    topic: str = Field(..., min_length=2, max_length=300)
    objective: str = Field(..., min_length=2, max_length=500)
    target_audience: str = Field(default="General respondents", max_length=200)
    num_questions: int = Field(default=6, ge=1, le=30)
    language: str = Field(default="English", max_length=50)
    complexity: str = Field(default="Standard", max_length=50)
    context: str | None = Field(default=None, max_length=1500)


class ReviewQuestionsRequest(BaseModel):
    survey_id: uuid.UUID | None = None
    questions: list[dict[str, Any]] = Field(..., min_length=1)


class TranslateQuestionsRequest(BaseModel):
    survey_id: uuid.UUID | None = None
    target_language: str
    questions: list[dict[str, Any]] = Field(..., min_length=1)


class FormAssistRequest(BaseModel):
    survey_id: uuid.UUID | None = None
    instruction: str = Field(..., min_length=3, max_length=1000)
    current_sections: list[dict[str, Any]]


@router.get("/status")
def get_ai_status(
    _: Annotated[User, Depends(require_supervisor_or_admin)],
):
    """Return whether an AI provider is configured (never exposes API keys)."""
    return AIProviderService.get_status()


@router.post("/generate-questions")
def generate_questions(
    payload: GenerateQuestionsRequest,
    current_user: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Generate editable draft survey questions using the configured AI provider."""
    return AIProviderService.generate_questions(
        db=db,
        user_id=current_user.id,
        topic=payload.topic,
        objective=payload.objective,
        target_audience=payload.target_audience,
        num_questions=payload.num_questions,
        language=payload.language,
        complexity=payload.complexity,
        context=payload.context,
        survey_id=payload.survey_id,
    )


@router.post("/review-questions")
def review_questions(
    payload: ReviewQuestionsRequest,
    current_user: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Analyze questions for bias, ambiguity, duplicates, and type mismatches."""
    return AIProviderService.review_questions(
        db=db, user_id=current_user.id, questions=payload.questions, survey_id=payload.survey_id
    )


@router.post("/translate-questions")
def translate_questions(
    payload: TranslateQuestionsRequest,
    current_user: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Translate questions into English, Hindi, or Punjabi without overwriting originals."""
    return AIProviderService.translate_questions(
        db=db,
        user_id=current_user.id,
        questions=payload.questions,
        target_language=payload.target_language,
        survey_id=payload.survey_id,
    )


@router.post("/form-assist")
def form_assist(
    payload: FormAssistRequest,
    current_user: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Propose a draft change set from natural-language editing instructions."""
    return AIProviderService.form_assist(
        db=db,
        user_id=current_user.id,
        instruction=payload.instruction,
        current_sections=payload.current_sections,
        survey_id=payload.survey_id,
    )
