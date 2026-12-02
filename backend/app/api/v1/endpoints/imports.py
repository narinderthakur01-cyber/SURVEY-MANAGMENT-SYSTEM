import uuid
from typing import Annotated, Any
from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_survey_creator, require_supervisor_or_admin
from app.models.user import User
from app.services.import_service import QuestionImportService
from app.services.survey_service import SurveyService

router = APIRouter(tags=["Question Import"])


class ImportConfirmRow(BaseModel):
    row_number: int | None = None
    section_title: str = "Imported Section"
    question_text: str
    description: str | None = None
    question_type: str = "SHORT_TEXT"
    is_required: bool = False
    options: list[str] = []
    selected: bool = True


class ImportConfirmRequest(BaseModel):
    job_id: uuid.UUID | None = None
    rows: list[ImportConfirmRow]


@router.post("/surveys/{survey_id}/import/preview")
def preview_question_import(
    survey_id: uuid.UUID,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
    file: UploadFile = File(...),
):
    """Upload and parse CSV, XLSX, DOCX, or text-based PDF into an editable import preview."""
    existing = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_edit_access(db, existing, current_creator)
    return QuestionImportService.preview_import(db, survey_id, file, current_creator.id)


@router.post("/surveys/{survey_id}/import/confirm")
def confirm_question_import(
    survey_id: uuid.UUID,
    payload: ImportConfirmRequest,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Confirm and import selected/edited rows into the survey's draft version."""
    existing = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_edit_access(db, existing, current_creator)
    return QuestionImportService.confirm_import(
        db,
        survey_id,
        [r.model_dump() for r in payload.rows],
        current_creator.id,
        job_id=payload.job_id,
    )


@router.get("/imports/templates/{fmt}")
def download_import_template(
    fmt: str,
    _: Annotated[User, Depends(require_supervisor_or_admin)],
):
    """Download a documented CSV or XLSX question import template."""
    fmt_lower = fmt.lower().strip()
    if fmt_lower == "xlsx":
        data = QuestionImportService.build_xlsx_template()
        return Response(
            content=data,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=terrain_question_import_template.xlsx"},
        )
    data = QuestionImportService.build_csv_template()
    return Response(
        content=data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=terrain_question_import_template.csv"},
    )
