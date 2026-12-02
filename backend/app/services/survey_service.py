import uuid
import secrets
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.models.survey import (
    Survey,
    SurveyVersion,
    SurveySection,
    Question,
    QuestionOption,
    SurveyPublicLink,
    SurveyVersionStatus,
    QuestionType,
    QuestionLibraryItem,
)
from app.models.team import Team
from app.models.user import User
from app.schemas.survey import (
    SurveyCreate,
    SurveyUpdate,
    SurveySectionCreate,
    QuestionLibraryItemCreate,
    QuestionLibraryItemUpdate,
)


class SurveyService:
    @staticmethod
    def assert_survey_read_access(db: Session, survey: Survey, user: User) -> None:
        if user.role.name == "ADMIN":
            return
        if user.role.name == "SUPERVISOR":
            # Supervisors can view surveys they created, surveys scoped to their teams,
            # or surveys that have at least one published version.
            if survey.created_by == user.id:
                return
            if survey.team_id:
                team = db.query(Team).filter(Team.id == survey.team_id, Team.supervisor_id == user.id).first()
                if team:
                    return
            if any(v.status == SurveyVersionStatus.PUBLISHED.value for v in (survey.versions or [])):
                return
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: cannot view another supervisor's private draft survey",
            )
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    @staticmethod
    def assert_survey_edit_access(db: Session, survey: Survey, user: User) -> None:
        if user.role.name == "ADMIN":
            return
        if user.role.name == "SUPERVISOR" and user.can_create_surveys:
            if survey.created_by == user.id:
                return
            if survey.team_id:
                team = db.query(Team).filter(Team.id == survey.team_id, Team.supervisor_id == user.id).first()
                if team:
                    return
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operation not permitted: you can only edit surveys within your authorized scope",
        )

    @staticmethod
    def create_survey(db: Session, survey_in: SurveyCreate, user_id: uuid.UUID) -> Survey:
        """Create a new survey with an initial Draft version."""
        survey = Survey(
            title=survey_in.title.strip(),
            description=survey_in.description.strip() if survey_in.description else None,
            created_by=user_id,
            team_id=survey_in.team_id,
            is_archived=False,
        )
        db.add(survey)
        db.flush()

        # Create initial Version 1 as DRAFT
        version = SurveyVersion(
            survey_id=survey.id,
            version_number=1,
            status=SurveyVersionStatus.DRAFT.value,
        )
        db.add(version)
        db.flush()

        # Build initial sections & questions if provided
        if survey_in.sections:
            for s_idx, sec_in in enumerate(survey_in.sections):
                section = SurveySection(
                    version_id=version.id,
                    title=sec_in.title.strip(),
                    description=sec_in.description.strip() if sec_in.description else None,
                    display_order=sec_in.display_order if sec_in.display_order else s_idx,
                )
                db.add(section)
                db.flush()

                for q_idx, q_in in enumerate(sec_in.questions):
                    question = Question(
                        section_id=section.id,
                        question_text=q_in.question_text.strip(),
                        description=q_in.description.strip() if q_in.description else None,
                        question_type=q_in.question_type.value if hasattr(q_in.question_type, 'value') else str(q_in.question_type),
                        is_required=q_in.is_required,
                        display_order=q_in.display_order if q_in.display_order else q_idx,
                        validation_rules=q_in.validation_rules,
                        conditional_logic=q_in.conditional_logic,
                    )
                    db.add(question)
                    db.flush()

                    for o_idx, opt_in in enumerate(q_in.options):
                        option = QuestionOption(
                            question_id=question.id,
                            option_text=opt_in.option_text.strip(),
                            option_value=opt_in.option_value.strip(),
                            display_order=opt_in.display_order if opt_in.display_order else o_idx,
                        )
                        db.add(option)

        db.commit()
        db.refresh(survey)
        return survey

    @staticmethod
    def get_survey(db: Session, survey_id: uuid.UUID) -> Survey:
        """Get survey by ID with all versions and sections."""
        survey = (
            db.query(Survey)
            .options(
                joinedload(Survey.versions).joinedload(SurveyVersion.sections).joinedload(SurveySection.questions).joinedload(Question.options),
                joinedload(Survey.creator),
            )
            .filter(Survey.id == survey_id)
            .first()
        )
        if not survey:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Survey not found")
        return survey

    @staticmethod
    def list_surveys(db: Session, include_archived: bool = False, current_user: User | None = None) -> list[Survey]:
        """List surveys with their latest versions, scoped by user role."""
        query = db.query(Survey).options(
            joinedload(Survey.versions).joinedload(SurveyVersion.sections).joinedload(SurveySection.questions).joinedload(Question.options)
        )
        if not include_archived:
            query = query.filter(Survey.is_archived.is_(False))
        surveys = query.order_by(Survey.created_at.desc()).all()
        if current_user and current_user.role and current_user.role.name == "SUPERVISOR":
            supervised_team_ids = {
                t.id for t in db.query(Team.id).filter(Team.supervisor_id == current_user.id).all()
            }
            filtered: list[Survey] = []
            for s in surveys:
                if (
                    s.created_by == current_user.id
                    or (s.team_id and s.team_id in supervised_team_ids)
                    or any(v.status == SurveyVersionStatus.PUBLISHED.value for v in (s.versions or []))
                ):
                    filtered.append(s)
            return filtered
        return surveys

    @staticmethod
    def update_survey_metadata(db: Session, survey_id: uuid.UUID, update_in: SurveyUpdate) -> Survey:
        """Update top-level survey metadata (title, description, team_id, archive flag)."""
        survey = db.query(Survey).filter(Survey.id == survey_id).first()
        if not survey:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Survey not found")

        if update_in.title is not None:
            survey.title = update_in.title.strip()
        if update_in.description is not None:
            survey.description = update_in.description.strip()
        if update_in.team_id is not None:
            survey.team_id = update_in.team_id
        if update_in.is_archived is not None:
            survey.is_archived = update_in.is_archived

        db.commit()
        db.refresh(survey)
        return survey

    @staticmethod
    def duplicate_survey(db: Session, survey_id: uuid.UUID, user_id: uuid.UUID) -> Survey:
        """Duplicate a survey and its latest version into a brand-new DRAFT survey."""
        original = SurveyService.get_survey(db, survey_id)
        latest_v = original.versions[0] if original.versions else None

        new_survey = Survey(
            title=f"{original.title} (Copy)"[:200],
            description=original.description,
            created_by=user_id,
            team_id=original.team_id,
            is_archived=False,
        )
        db.add(new_survey)
        db.flush()

        new_version = SurveyVersion(
            survey_id=new_survey.id,
            version_number=1,
            status=SurveyVersionStatus.DRAFT.value,
        )
        db.add(new_version)
        db.flush()

        if latest_v and latest_v.sections:
            for sec in latest_v.sections:
                new_sec = SurveySection(
                    version_id=new_version.id,
                    title=sec.title,
                    description=sec.description,
                    display_order=sec.display_order,
                )
                db.add(new_sec)
                db.flush()
                for q in sec.questions:
                    new_q = Question(
                        section_id=new_sec.id,
                        question_text=q.question_text,
                        description=q.description,
                        question_type=q.question_type,
                        is_required=q.is_required,
                        display_order=q.display_order,
                        validation_rules=q.validation_rules,
                        conditional_logic=q.conditional_logic,
                    )
                    db.add(new_q)
                    db.flush()
                    for opt in q.options:
                        db.add(
                            QuestionOption(
                                question_id=new_q.id,
                                option_text=opt.option_text,
                                option_value=opt.option_value,
                                display_order=opt.display_order,
                            )
                        )

        db.commit()
        return SurveyService.get_survey(db, new_survey.id)

    @staticmethod
    def set_archive_status(db: Session, survey_id: uuid.UUID, is_archived: bool) -> Survey:
        survey = db.query(Survey).filter(Survey.id == survey_id).first()
        if not survey:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Survey not found")
        survey.is_archived = is_archived
        db.commit()
        return SurveyService.get_survey(db, survey_id)

    @staticmethod
    def get_version(db: Session, version_id: uuid.UUID) -> SurveyVersion:
        """Get survey version with sections, questions, and options."""
        version = (
            db.query(SurveyVersion)
            .options(
                joinedload(SurveyVersion.sections).joinedload(SurveySection.questions).joinedload(Question.options),
                joinedload(SurveyVersion.survey),
            )
            .filter(SurveyVersion.id == version_id)
            .first()
        )
        if not version:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Survey version not found")
        return version

    @staticmethod
    def save_version_draft(db: Session, survey_id: uuid.UUID, sections_in: list[SurveySectionCreate]) -> SurveyVersion:
        """
        Save changes to survey structure:
        - If latest version is DRAFT: updates it in place.
        - If latest version is PUBLISHED: creates a new immutable version (latest + 1) in DRAFT state,
          preserving the published version without altering assigned tasks or existing data!
        """
        survey = db.query(Survey).filter(Survey.id == survey_id).first()
        if not survey:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Survey not found")

        latest_version = (
            db.query(SurveyVersion)
            .filter(SurveyVersion.survey_id == survey_id)
            .order_by(SurveyVersion.version_number.desc())
            .first()
        )

        target_version: SurveyVersion
        if latest_version and latest_version.status == SurveyVersionStatus.DRAFT.value:
            # Update existing draft
            target_version = latest_version
            # Remove existing sections (cascade deletes questions and options)
            db.query(SurveySection).filter(SurveySection.version_id == target_version.id).delete()
            db.flush()
        else:
            # Published or archived: clone into new version
            next_version_num = (latest_version.version_number + 1) if latest_version else 1
            target_version = SurveyVersion(
                survey_id=survey_id,
                version_number=next_version_num,
                status=SurveyVersionStatus.DRAFT.value,
            )
            db.add(target_version)
            db.flush()

        # Insert updated sections and questions
        for s_idx, sec_in in enumerate(sections_in):
            section = SurveySection(
                version_id=target_version.id,
                title=sec_in.title.strip(),
                description=sec_in.description.strip() if sec_in.description else None,
                display_order=sec_in.display_order if sec_in.display_order else s_idx,
            )
            db.add(section)
            db.flush()

            for q_idx, q_in in enumerate(sec_in.questions):
                q_type_str = q_in.question_type.value if hasattr(q_in.question_type, 'value') else str(q_in.question_type)
                question = Question(
                    section_id=section.id,
                    question_text=q_in.question_text.strip(),
                    description=q_in.description.strip() if q_in.description else None,
                    question_type=q_type_str,
                    is_required=q_in.is_required,
                    display_order=q_in.display_order if q_in.display_order else q_idx,
                    validation_rules=q_in.validation_rules,
                    conditional_logic=q_in.conditional_logic,
                )
                db.add(question)
                db.flush()

                for o_idx, opt_in in enumerate(q_in.options):
                    option = QuestionOption(
                        question_id=question.id,
                        option_text=opt_in.option_text.strip(),
                        option_value=opt_in.option_value.strip(),
                        display_order=opt_in.display_order if opt_in.display_order else o_idx,
                    )
                    db.add(option)

        db.commit()
        return SurveyService.get_version(db, target_version.id)

    @staticmethod
    def publish_version(db: Session, version_id: uuid.UUID) -> SurveyVersion:
        """
        Publish a survey version.
        Validates completeness and ensures published versions become immutable.
        """
        version = (
            db.query(SurveyVersion)
            .options(joinedload(SurveyVersion.sections).joinedload(SurveySection.questions).joinedload(Question.options))
            .filter(SurveyVersion.id == version_id)
            .first()
        )
        if not version:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Survey version not found")

        if version.status == SurveyVersionStatus.PUBLISHED.value:
            return version  # Already published

        # Validation rules: at least one section and one question
        if not version.sections:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot publish a survey with no sections",
            )

        has_questions = any(len(s.questions) > 0 for s in version.sections)
        if not has_questions:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot publish a survey with no questions",
            )

        # Validate choice options and conditional logic
        ordered_questions: list[tuple[int, Question]] = []
        section_indices: dict[str, int] = {}
        for s_idx, section in enumerate(version.sections):
            section_indices[str(section.id)] = s_idx
            section_indices[section.title.strip().lower()] = s_idx
            for q in section.questions:
                ordered_questions.append((s_idx, q))
                if q.question_type in [
                    QuestionType.SINGLE_CHOICE.value,
                    QuestionType.MULTIPLE_CHOICE.value,
                    QuestionType.DROPDOWN.value,
                ]:
                    if not q.options or len(q.options) < 2:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"Question '{q.question_text}' requires at least 2 options",
                        )

        # Conditional logic integrity validation (references, circularity, inaccessible required fields)
        question_pos_by_key: dict[str, int] = {}
        for idx, (_, q) in enumerate(ordered_questions):
            question_pos_by_key[str(q.id)] = idx
            question_pos_by_key[q.question_text.strip().lower()] = idx

        for idx, (s_idx, q) in enumerate(ordered_questions):
            logic = q.conditional_logic
            if not logic:
                continue
            if not isinstance(logic, dict):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Invalid conditional logic format on question '{q.question_text}'",
                )

            rules = logic.get("conditions") if isinstance(logic.get("conditions"), list) else [logic]
            valid_conditions = [r for r in rules if isinstance(r, dict) and r.get("field")]

            if logic.get("action") == "hide" and not valid_conditions and q.is_required:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Required question '{q.question_text}' cannot be unconditionally hidden",
                )

            for rule in valid_conditions:
                ref_field = str(rule.get("field", "")).strip()
                ref_pos = question_pos_by_key.get(ref_field)
                if ref_pos is None:
                    ref_pos = question_pos_by_key.get(ref_field.lower())
                if ref_pos is None:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Conditional logic on '{q.question_text}' references an unknown question '{ref_field}'",
                    )
                if ref_pos >= idx:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Conditional logic on '{q.question_text}' cannot reference itself or a later question (circular/forward reference)",
                    )

            skip_target = logic.get("skip_to_section")
            if skip_target:
                target_idx = section_indices.get(str(skip_target).strip())
                if target_idx is None:
                    target_idx = section_indices.get(str(skip_target).strip().lower())
                if target_idx is None:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Skip target section '{skip_target}' on '{q.question_text}' does not exist",
                    )
                if target_idx <= s_idx:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Skip target section '{skip_target}' on '{q.question_text}' must be a later section to prevent circular navigation",
                    )

        version.status = SurveyVersionStatus.PUBLISHED.value
        version.published_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(version)
        return version

    @staticmethod
    def create_public_link(
        db: Session, version_id: uuid.UUID, custom_slug: str | None = None, expires_at: datetime | None = None
    ) -> SurveyPublicLink:
        """Create a public respondent link pointing to a published survey version."""
        version = db.query(SurveyVersion).filter(SurveyVersion.id == version_id).first()
        if not version:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Survey version not found")

        if version.status != SurveyVersionStatus.PUBLISHED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Public links can only be created for published survey versions",
            )

        slug = custom_slug.strip().lower() if custom_slug else secrets.token_urlsafe(12).lower()

        # Check slug uniqueness
        existing = db.query(SurveyPublicLink).filter(SurveyPublicLink.slug == slug).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This custom link slug is already taken",
            )

        link = SurveyPublicLink(
            version_id=version_id,
            slug=slug,
            is_active=True,
            expires_at=expires_at,
        )
        db.add(link)
        db.commit()
        db.refresh(link)
        return link

    @staticmethod
    def get_by_public_slug(db: Session, slug: str) -> SurveyVersion:
        """Retrieve the immutable published survey version by its public slug."""
        link = (
            db.query(SurveyPublicLink)
            .options(
                joinedload(SurveyPublicLink.version)
                .joinedload(SurveyVersion.sections)
                .joinedload(SurveySection.questions)
                .joinedload(Question.options),
                joinedload(SurveyPublicLink.version).joinedload(SurveyVersion.survey),
            )
            .filter(SurveyPublicLink.slug == slug.lower().strip(), SurveyPublicLink.is_active.is_(True))
            .first()
        )
        if not link:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Survey link not found or inactive")

        if link.expires_at and link.expires_at < datetime.now(timezone.utc):
            raise HTTPException(status_code=status.HTTP_410_GONE, detail="This survey link has expired")

        return link.version


class QuestionLibraryService:
    @staticmethod
    def create_item(db: Session, item_in: QuestionLibraryItemCreate, user_id: uuid.UUID) -> QuestionLibraryItem:
        q_type = item_in.question_type.value if hasattr(item_in.question_type, "value") else str(item_in.question_type)
        opts = [o.model_dump() for o in item_in.options_json] if item_in.options_json else None
        item = QuestionLibraryItem(
            question_text=item_in.question_text.strip(),
            description=item_in.description.strip() if item_in.description else None,
            question_type=q_type,
            category=item_in.category.strip(),
            is_required=item_in.is_required,
            validation_rules=item_in.validation_rules,
            options_json=opts,
            created_by=user_id,
        )
        db.add(item)
        db.commit()
        db.refresh(item)
        return item

    @staticmethod
    def list_items(
        db: Session, category: str | None = None, search: str | None = None
    ) -> list[QuestionLibraryItem]:
        query = db.query(QuestionLibraryItem)
        if category and category.upper() != "ALL":
            query = query.filter(QuestionLibraryItem.category.ilike(category.strip()))
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                QuestionLibraryItem.question_text.ilike(term)
                | QuestionLibraryItem.category.ilike(term)
            )
        return query.order_by(QuestionLibraryItem.created_at.desc()).all()

    @staticmethod
    def update_item(
        db: Session, item_id: uuid.UUID, update_in: QuestionLibraryItemUpdate
    ) -> QuestionLibraryItem:
        item = db.query(QuestionLibraryItem).filter(QuestionLibraryItem.id == item_id).first()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Library question not found")
        if update_in.question_text is not None:
            item.question_text = update_in.question_text.strip()
        if update_in.description is not None:
            item.description = update_in.description.strip()
        if update_in.question_type is not None:
            item.question_type = (
                update_in.question_type.value
                if hasattr(update_in.question_type, "value")
                else str(update_in.question_type)
            )
        if update_in.category is not None:
            item.category = update_in.category.strip()
        if update_in.is_required is not None:
            item.is_required = update_in.is_required
        if update_in.validation_rules is not None:
            item.validation_rules = update_in.validation_rules
        if update_in.options_json is not None:
            item.options_json = [o.model_dump() for o in update_in.options_json]
        db.commit()
        db.refresh(item)
        return item

    @staticmethod
    def delete_item(db: Session, item_id: uuid.UUID) -> None:
        item = db.query(QuestionLibraryItem).filter(QuestionLibraryItem.id == item_id).first()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Library question not found")
        db.delete(item)
        db.commit()

    @staticmethod
    def copy_to_survey_draft(
        db: Session, survey_id: uuid.UUID, library_item_id: uuid.UUID, section_index: int = 0
    ) -> SurveyVersion:
        """Copy a library question into the survey's draft version without sharing mutable records."""
        item = db.query(QuestionLibraryItem).filter(QuestionLibraryItem.id == library_item_id).first()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Library question not found")

        survey = SurveyService.get_survey(db, survey_id)
        latest = survey.versions[0] if survey.versions else None

        if latest and latest.status == SurveyVersionStatus.DRAFT.value:
            target_version = latest
        else:
            # Clone published version into new draft first
            next_num = (latest.version_number + 1) if latest else 1
            target_version = SurveyVersion(
                survey_id=survey_id,
                version_number=next_num,
                status=SurveyVersionStatus.DRAFT.value,
            )
            db.add(target_version)
            db.flush()
            if latest and latest.sections:
                for sec in latest.sections:
                    new_sec = SurveySection(
                        version_id=target_version.id,
                        title=sec.title,
                        description=sec.description,
                        display_order=sec.display_order,
                    )
                    db.add(new_sec)
                    db.flush()
                    for q in sec.questions:
                        new_q = Question(
                            section_id=new_sec.id,
                            question_text=q.question_text,
                            description=q.description,
                            question_type=q.question_type,
                            is_required=q.is_required,
                            display_order=q.display_order,
                            validation_rules=q.validation_rules,
                            conditional_logic=q.conditional_logic,
                        )
                        db.add(new_q)
                        db.flush()
                        for opt in q.options:
                            db.add(
                                QuestionOption(
                                    question_id=new_q.id,
                                    option_text=opt.option_text,
                                    option_value=opt.option_value,
                                    display_order=opt.display_order,
                                )
                            )
            db.flush()

        # Reload sections for target_version
        sections = (
            db.query(SurveySection)
            .filter(SurveySection.version_id == target_version.id)
            .order_by(SurveySection.display_order)
            .all()
        )
        if not sections:
            sec = SurveySection(version_id=target_version.id, title="General Information", display_order=0)
            db.add(sec)
            db.flush()
            sections = [sec]

        target_sec = sections[min(max(section_index, 0), len(sections) - 1)]
        max_order = (
            db.query(Question)
            .filter(Question.section_id == target_sec.id)
            .count()
        )
        copied_q = Question(
            section_id=target_sec.id,
            question_text=item.question_text,
            description=item.description,
            question_type=item.question_type,
            is_required=item.is_required,
            display_order=max_order,
            validation_rules=dict(item.validation_rules) if item.validation_rules else None,
        )
        db.add(copied_q)
        db.flush()

        if item.options_json:
            for idx, opt in enumerate(item.options_json):
                db.add(
                    QuestionOption(
                        question_id=copied_q.id,
                        option_text=str(opt.get("option_text", "")),
                        option_value=str(opt.get("option_value", opt.get("option_text", ""))),
                        display_order=opt.get("display_order", idx),
                    )
                )

        db.commit()
        return SurveyService.get_version(db, target_version.id)
