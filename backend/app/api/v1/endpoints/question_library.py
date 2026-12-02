import uuid
from typing import Annotated
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.api.deps import get_db, require_supervisor_or_admin, require_survey_creator
from app.models.user import User
from app.schemas.survey import (
    QuestionLibraryItemCreate,
    QuestionLibraryItemUpdate,
    QuestionLibraryItemRead,
)
from app.services.survey_service import QuestionLibraryService

router = APIRouter(prefix="/question-library", tags=["Question Library"])


@router.get("", response_model=list[QuestionLibraryItemRead])
def list_library_questions(
    _: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    category: str | None = Query(None),
    search: str | None = Query(None),
):
    """List reusable question templates with optional category & search filter."""
    return QuestionLibraryService.list_items(db, category=category, search=search)


@router.post("", response_model=QuestionLibraryItemRead, status_code=status.HTTP_201_CREATED)
def create_library_question(
    item_in: QuestionLibraryItemCreate,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Save a reusable question template to the Question Library."""
    return QuestionLibraryService.create_item(db, item_in, current_creator.id)


@router.patch("/{item_id}", response_model=QuestionLibraryItemRead)
def update_library_question(
    item_id: uuid.UUID,
    update_in: QuestionLibraryItemUpdate,
    _: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Update a question template in the library (does not mutate existing surveys)."""
    return QuestionLibraryService.update_item(db, item_id, update_in)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_library_question(
    item_id: uuid.UUID,
    _: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Delete a question template from the library."""
    QuestionLibraryService.delete_item(db, item_id)
    return None
