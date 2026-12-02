import uuid
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.api.deps import (
    get_db,
    get_current_user,
    require_admin,
    require_supervisor_or_admin,
    require_survey_creator,
    require_survey_publisher,
)
from app.models.user import User
from app.schemas.survey import (
    SurveyCreate,
    SurveyUpdate,
    SurveyRead,
    SurveyVersionRead,
    SurveySectionCreate,
    SurveyPublicLinkCreate,
    SurveyPublicLinkRead,
    CopyFromLibraryRequest,
)
from app.services.survey_service import SurveyService, QuestionLibraryService

router = APIRouter(prefix="/surveys", tags=["Surveys"])


@router.post("", response_model=SurveyRead, status_code=status.HTTP_201_CREATED)
def create_survey(
    survey_in: SurveyCreate,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Create a new survey with initial Draft version (Admin or authorized Supervisor).
    """
    survey = SurveyService.create_survey(db, survey_in, current_creator.id)
    latest_v = survey.versions[0] if survey.versions else None
    return SurveyRead(
        id=survey.id,
        title=survey.title,
        description=survey.description,
        team_id=survey.team_id,
        is_archived=survey.is_archived,
        created_by=survey.created_by,
        created_at=survey.created_at,
        updated_at=survey.updated_at,
        versions=survey.versions,
        latest_version=latest_v,
    )


@router.get("", response_model=list[SurveyRead])
def list_surveys(
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
    include_archived: bool = False,
):
    """
    List surveys with their versions (Admin: all; Supervisor: own/team/published).
    """
    surveys = SurveyService.list_surveys(db, include_archived=include_archived, current_user=current_user)
    results = []
    for s in surveys:
        latest_v = s.versions[0] if s.versions else None
        results.append(
            SurveyRead(
                id=s.id,
                title=s.title,
                description=s.description,
                team_id=s.team_id,
                is_archived=s.is_archived,
                created_by=s.created_by,
                created_at=s.created_at,
                updated_at=s.updated_at,
                versions=s.versions,
                latest_version=latest_v,
            )
        )
    return results


@router.get("/{survey_id}", response_model=SurveyRead)
def get_survey_by_id(
    survey_id: uuid.UUID,
    current_user: Annotated[User, Depends(require_supervisor_or_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Get survey details and version history.
    """
    survey = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_read_access(db, survey, current_user)
    latest_v = survey.versions[0] if survey.versions else None
    return SurveyRead(
        id=survey.id,
        title=survey.title,
        description=survey.description,
        team_id=survey.team_id,
        is_archived=survey.is_archived,
        created_by=survey.created_by,
        created_at=survey.created_at,
        updated_at=survey.updated_at,
        versions=survey.versions,
        latest_version=latest_v,
    )


@router.patch("/{survey_id}", response_model=SurveyRead)
def update_survey(
    survey_id: uuid.UUID,
    update_in: SurveyUpdate,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Update survey metadata (Admin or authorized Supervisor within scope).
    """
    existing = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_edit_access(db, existing, current_creator)
    survey = SurveyService.update_survey_metadata(db, survey_id, update_in)
    survey_full = SurveyService.get_survey(db, survey.id)
    latest_v = survey_full.versions[0] if survey_full.versions else None
    return SurveyRead(
        id=survey_full.id,
        title=survey_full.title,
        description=survey_full.description,
        team_id=survey_full.team_id,
        is_archived=survey_full.is_archived,
        created_by=survey_full.created_by,
        created_at=survey_full.created_at,
        updated_at=survey_full.updated_at,
        versions=survey_full.versions,
        latest_version=latest_v,
    )


@router.post("/{survey_id}/duplicate", response_model=SurveyRead, status_code=status.HTTP_201_CREATED)
def duplicate_survey(
    survey_id: uuid.UUID,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Duplicate a survey and its latest version into a new Draft survey."""
    existing = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_read_access(db, existing, current_creator)
    dup = SurveyService.duplicate_survey(db, survey_id, current_creator.id)
    latest_v = dup.versions[0] if dup.versions else None
    return SurveyRead(
        id=dup.id,
        title=dup.title,
        description=dup.description,
        team_id=dup.team_id,
        is_archived=dup.is_archived,
        created_by=dup.created_by,
        created_at=dup.created_at,
        updated_at=dup.updated_at,
        versions=dup.versions,
        latest_version=latest_v,
    )


@router.post("/{survey_id}/archive", response_model=SurveyRead)
def archive_survey(
    survey_id: uuid.UUID,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Archive a survey."""
    existing = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_edit_access(db, existing, current_creator)
    s = SurveyService.set_archive_status(db, survey_id, True)
    latest_v = s.versions[0] if s.versions else None
    return SurveyRead(
        id=s.id,
        title=s.title,
        description=s.description,
        team_id=s.team_id,
        is_archived=s.is_archived,
        created_by=s.created_by,
        created_at=s.created_at,
        updated_at=s.updated_at,
        versions=s.versions,
        latest_version=latest_v,
    )


@router.post("/{survey_id}/restore", response_model=SurveyRead)
def restore_survey(
    survey_id: uuid.UUID,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Restore an archived survey."""
    existing = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_edit_access(db, existing, current_creator)
    s = SurveyService.set_archive_status(db, survey_id, False)
    latest_v = s.versions[0] if s.versions else None
    return SurveyRead(
        id=s.id,
        title=s.title,
        description=s.description,
        team_id=s.team_id,
        is_archived=s.is_archived,
        created_by=s.created_by,
        created_at=s.created_at,
        updated_at=s.updated_at,
        versions=s.versions,
        latest_version=latest_v,
    )


@router.get("/versions/{version_id}", response_model=SurveyVersionRead)
def get_version_details(
    version_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Get full question tree for a specific survey version.
    """
    return SurveyService.get_version(db, version_id)


@router.post("/{survey_id}/draft", response_model=SurveyVersionRead)
def save_survey_draft(
    survey_id: uuid.UUID,
    sections: list[SurveySectionCreate],
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Save survey questions & sections.
    If the latest version is already published, this automatically creates a new version
    in DRAFT status, strictly preserving the published version as immutable.
    """
    existing = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_edit_access(db, existing, current_creator)
    return SurveyService.save_version_draft(db, survey_id, sections)


@router.post("/{survey_id}/copy-from-library", response_model=SurveyVersionRead)
def copy_library_question_to_survey(
    survey_id: uuid.UUID,
    req: CopyFromLibraryRequest,
    current_creator: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """Copy a reusable question template from the Question Library into a draft survey."""
    existing = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_edit_access(db, existing, current_creator)
    return QuestionLibraryService.copy_to_survey_draft(
        db, survey_id, req.library_item_id, req.section_index
    )


@router.post("/versions/{version_id}/publish", response_model=SurveyVersionRead)
def publish_version(
    version_id: uuid.UUID,
    current_publisher: Annotated[User, Depends(require_survey_publisher)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Publish a survey version. Published versions become immutable.
    """
    version = SurveyService.get_version(db, version_id)
    if current_publisher.role.name != "ADMIN":
        SurveyService.assert_survey_edit_access(db, version.survey, current_publisher)
    published = SurveyService.publish_version(db, version_id)
    from app.services.governance_service import GovernanceService
    GovernanceService.log_audit(
        db,
        current_publisher,
        "SURVEY_PUBLISHED",
        "survey_version",
        str(published.id),
        {"survey_id": str(published.survey_id), "version_number": published.version_number},
    )
    return published


@router.post("/versions/{version_id}/public-link", response_model=SurveyPublicLinkRead)
def create_public_link(
    version_id: uuid.UUID,
    link_in: SurveyPublicLinkCreate,
    _: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Generate a public respondent link pointing to a published survey version.
    """
    link = SurveyService.create_public_link(db, version_id, link_in.custom_slug, link_in.expires_at)
    version = SurveyService.get_version(db, version_id)
    return SurveyPublicLinkRead(
        id=link.id,
        version_id=link.version_id,
        slug=link.slug,
        is_active=link.is_active,
        expires_at=link.expires_at,
        created_at=link.created_at,
        survey_title=version.survey.title if version.survey else None,
        version_number=version.version_number,
    )


@router.delete("/{survey_id}", status_code=status.HTTP_200_OK)
def delete_draft_survey(
    survey_id: uuid.UUID,
    current_user: Annotated[User, Depends(require_survey_creator)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Permanently delete a draft survey that has no published versions, tasks, or responses.
    """
    from app.models.survey import Survey, SurveyVersion, SurveyVersionStatus
    from app.models.task import Task
    from app.models.response import SurveyResponse
    from app.services.governance_service import GovernanceService

    survey = SurveyService.get_survey(db, survey_id)
    SurveyService.assert_survey_edit_access(db, survey, current_user)

    version_ids = [v.id for v in survey.versions]
    has_published = any(v.status == SurveyVersionStatus.PUBLISHED.value for v in survey.versions)
    if has_published:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Published surveys cannot be deleted. Archive the survey instead.",
        )

    if version_ids:
        task_count = db.query(Task).filter(Task.survey_version_id.in_(version_ids)).count()
        if task_count > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete a survey linked to existing field tasks.",
            )
        resp_count = db.query(SurveyResponse).filter(SurveyResponse.survey_version_id.in_(version_ids)).count()
        if resp_count > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete a survey with submitted responses.",
            )

    title = survey.title
    db.delete(survey)
    db.commit()
    GovernanceService.log_audit(
        db,
        current_user,
        "SURVEY_DRAFT_DELETED",
        "survey",
        str(survey_id),
        {"title": title},
    )
    return {"deleted": True, "survey_id": str(survey_id)}


@router.get("/public/{slug}", response_model=SurveyVersionRead)
def get_survey_by_public_link(
    slug: str,
    db: Annotated[Session, Depends(get_db)],
):
    """
    Public respondent endpoint to fetch a published survey version by its link slug.
    No authentication required.
    """
    return SurveyService.get_by_public_slug(db, slug)
