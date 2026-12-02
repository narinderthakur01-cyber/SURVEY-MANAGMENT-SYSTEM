import csv
import io
import re
import uuid
from typing import Any
from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session
from openpyxl import Workbook, load_workbook
from docx import Document
from pypdf import PdfReader

from app.core.config import settings
from app.models.governance import ImportJob
from app.models.survey import (
    Question,
    QuestionOption,
    QuestionType,
    SurveySection,
    SurveyVersion,
    SurveyVersionStatus,
)
from app.services.survey_service import SurveyService

VALID_QUESTION_TYPES = {qt.value for qt in QuestionType}
CHOICE_TYPES = {
    QuestionType.SINGLE_CHOICE.value,
    QuestionType.MULTIPLE_CHOICE.value,
    QuestionType.DROPDOWN.value,
}

TYPE_ALIASES = {
    "TEXT": "SHORT_TEXT",
    "SHORT TEXT": "SHORT_TEXT",
    "LONG TEXT": "LONG_TEXT",
    "PARAGRAPH": "LONG_TEXT",
    "RADIO": "SINGLE_CHOICE",
    "SINGLE CHOICE": "SINGLE_CHOICE",
    "CHECKBOX": "MULTIPLE_CHOICE",
    "MULTI CHOICE": "MULTIPLE_CHOICE",
    "MULTIPLE CHOICE": "MULTIPLE_CHOICE",
    "SELECT": "DROPDOWN",
    "BOOLEAN": "YES_NO",
    "YES/NO": "YES_NO",
    "YES NO": "YES_NO",
    "INT": "NUMBER",
    "INTEGER": "NUMBER",
    "DECIMAL": "NUMBER",
    "STAR": "RATING",
    "GPS": "GPS_CAPTURE",
    "LOCATION": "GPS_CAPTURE",
    "FILE": "FILE_UPLOAD",
    "PHOTO": "IMAGE_UPLOAD",
    "IMAGE": "IMAGE_UPLOAD",
}


def normalize_question_type(raw: str | None) -> tuple[str, list[str]]:
    warnings: list[str] = []
    if not raw or not raw.strip():
        return QuestionType.SHORT_TEXT.value, ["Missing question_type; defaulted to SHORT_TEXT"]
    cleaned = raw.strip().upper().replace("-", "_")
    if cleaned in VALID_QUESTION_TYPES:
        return cleaned, warnings
    spaced = cleaned.replace("_", " ")
    if spaced in TYPE_ALIASES:
        return TYPE_ALIASES[spaced], warnings
    if cleaned in TYPE_ALIASES:
        return TYPE_ALIASES[cleaned], warnings
    return cleaned, [f"Unsupported question_type '{raw}'"]


def parse_bool(raw: Any) -> bool:
    if isinstance(raw, bool):
        return raw
    s = str(raw or "").strip().lower()
    return s in {"true", "1", "yes", "y", "required"}


def parse_options(raw: Any) -> list[str]:
    if not raw:
        return []
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    text = str(raw).strip()
    if not text:
        return []
    sep = "|" if "|" in text else (";" if ";" in text else ",")
    return [part.strip() for part in text.split(sep) if part.strip()]


class QuestionImportService:
    @staticmethod
    def _validate_and_read_file(file: UploadFile) -> tuple[str, bytes]:
        filename = (file.filename or "").strip()
        lower = filename.lower()
        if lower.endswith(".csv"):
            fmt = "CSV"
        elif lower.endswith(".xlsx"):
            fmt = "XLSX"
        elif lower.endswith(".docx"):
            fmt = "DOCX"
        elif lower.endswith(".pdf"):
            fmt = "PDF"
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported file extension. Supported formats: .csv, .xlsx, .docx, .pdf",
            )

        max_bytes = settings.MAX_IMPORT_FILE_SIZE_MB * 1024 * 1024
        content = file.file.read(max_bytes + 1)
        if not content:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty")
        if len(content) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {settings.MAX_IMPORT_FILE_SIZE_MB} MB",
            )

        # Magic-byte / structural sanity checks
        if fmt in {"XLSX", "DOCX"} and not content.startswith(b"PK\x03\x04"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Malformed {fmt} file: invalid archive signature",
            )
        if fmt == "PDF" and not content.lstrip().startswith(b"%PDF-"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Malformed PDF file: invalid PDF header",
            )
        if fmt == "CSV" and b"\x00" in content:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Malformed CSV file: binary null bytes detected",
            )
        return fmt, content

    @staticmethod
    def _extract_raw_rows(fmt: str, content: bytes) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        if fmt == "CSV":
            try:
                text = content.decode("utf-8-sig")
            except UnicodeDecodeError:
                text = content.decode("latin-1")
            reader = csv.DictReader(io.StringIO(text))
            if not reader.fieldnames:
                raise HTTPException(status_code=400, detail="CSV file has no header row")
            for idx, r in enumerate(reader, start=2):
                norm = {str(k).strip().lower(): (v or "").strip() for k, v in r.items() if k is not None}
                rows.append({"row_number": idx, **norm})

        elif fmt == "XLSX":
            try:
                wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
                ws = wb.active
                it = ws.iter_rows(values_only=True)
                headers_raw = next(it, None)
                if not headers_raw:
                    raise HTTPException(status_code=400, detail="Excel sheet is empty")
                headers = [str(h or "").strip().lower() for h in headers_raw]
                for idx, vals in enumerate(it, start=2):
                    if not any(vals):
                        continue
                    row_dict = {
                        headers[i]: (str(vals[i]).strip() if i < len(vals) and vals[i] is not None else "")
                        for i in range(len(headers))
                        if headers[i]
                    }
                    rows.append({"row_number": idx, **row_dict})
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(status_code=400, detail=f"Failed to parse Excel workbook: {exc}")

        elif fmt == "DOCX":
            try:
                doc = Document(io.BytesIO(content))
                # Prefer structured tables if present
                if doc.tables:
                    row_num = 1
                    for table in doc.tables:
                        if len(table.rows) < 2:
                            continue
                        headers = [c.text.strip().lower() for c in table.rows[0].cells]
                        for r in table.rows[1:]:
                            row_num += 1
                            vals = [c.text.strip() for c in r.cells]
                            if not any(vals):
                                continue
                            row_dict = {
                                headers[i]: vals[i] if i < len(vals) else ""
                                for i in range(len(headers))
                                if headers[i]
                            }
                            rows.append({"row_number": row_num, **row_dict})
                if not rows:
                    # Fallback to line-based parsing from paragraphs
                    lines = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
                    rows = QuestionImportService._parse_text_lines(lines)
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(status_code=400, detail=f"Failed to parse Word document: {exc}")

        elif fmt == "PDF":
            try:
                reader = PdfReader(io.BytesIO(content))
                extracted_pages = [(page.extract_text() or "").strip() for page in reader.pages]
                full_text = "\n".join(extracted_pages).strip()
                if len(full_text) < 15:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail=(
                            "Scanned or image-only PDF detected (no extractable text found). "
                            "OCR is required for scanned PDFs; please upload a text-based PDF, DOCX, XLSX, or CSV."
                        ),
                    )
                lines = [ln.strip() for ln in full_text.splitlines() if ln.strip()]
                rows = QuestionImportService._parse_text_lines(lines)
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(status_code=400, detail=f"Failed to parse PDF document: {exc}")

        return rows

    @staticmethod
    def _parse_text_lines(lines: list[str]) -> list[dict[str, Any]]:
        """
        Parse structured text lines from DOCX/PDF into question rows.
        Supports:
          - `Section: <title>`
          - `1. Question text [TYPE] (Options: a | b | c) *`
          - `Q: Question text | Type: SINGLE_CHOICE | Options: Yes | No | Required: true`
        """
        rows: list[dict[str, Any]] = []
        current_section = "Imported Questions"
        row_idx = 0
        for line in lines:
            if line.lower().startswith("section:"):
                current_section = line.split(":", 1)[1].strip() or current_section
                continue
            if "|" in line and ("question" in line.lower() or "type:" in line.lower() or line.lower().startswith("q:")):
                parts = [p.strip() for p in line.split("|")]
                q_text = re.sub(r"^(q:|question:)\s*", "", parts[0], flags=re.IGNORECASE).strip()
                q_type = "SHORT_TEXT"
                opts = ""
                req = "false"
                for p in parts[1:]:
                    if p.lower().startswith("type:"):
                        q_type = p.split(":", 1)[1].strip()
                    elif p.lower().startswith("options:"):
                        opts = p.split(":", 1)[1].strip()
                    elif p.lower().startswith("required:"):
                        req = p.split(":", 1)[1].strip()
                if q_text:
                    row_idx += 1
                    rows.append({
                        "row_number": row_idx,
                        "section": current_section,
                        "question_text": q_text,
                        "question_type": q_type,
                        "options": opts,
                        "is_required": req,
                    })
                continue

            # Numbered question pattern: `1. What is your age? [NUMBER] *`
            m = re.match(r"^(?:\d+[\.\)]\s*|Q\d+[\.\):]\s*)(.+)$", line, flags=re.IGNORECASE)
            if m:
                body = m.group(1).strip()
                is_req = body.endswith("*")
                if is_req:
                    body = body[:-1].strip()
                q_type = "SHORT_TEXT"
                type_match = re.search(r"\[([A-Za-z_ ]+)\]", body)
                if type_match:
                    q_type = type_match.group(1).strip()
                    body = body.replace(type_match.group(0), "").strip()
                opts = ""
                opt_match = re.search(r"\((?:options?:)\s*([^)]+)\)", body, flags=re.IGNORECASE)
                if opt_match:
                    opts = opt_match.group(1).strip()
                    body = body.replace(opt_match.group(0), "").strip()
                if body:
                    row_idx += 1
                    rows.append({
                        "row_number": row_idx,
                        "section": current_section,
                        "question_text": body,
                        "question_type": q_type,
                        "options": opts,
                        "is_required": str(is_req).lower(),
                    })
        return rows

    @staticmethod
    def preview_import(
        db: Session, survey_id: uuid.UUID, file: UploadFile, user_id: uuid.UUID
    ) -> dict[str, Any]:
        survey = SurveyService.get_survey(db, survey_id)
        fmt, content = QuestionImportService._validate_and_read_file(file)
        raw_rows = QuestionImportService._extract_raw_rows(fmt, content)

        # Collect existing question texts in latest version for duplicate warnings
        existing_texts: set[str] = set()
        if survey.versions:
            for sec in survey.versions[0].sections or []:
                for q in sec.questions or []:
                    existing_texts.add(q.question_text.strip().lower())

        seen_in_file: set[str] = set()
        preview_rows: list[dict[str, Any]] = []
        valid_count = 0
        error_count = 0

        for r in raw_rows:
            q_text = (
                r.get("question_text")
                or r.get("question")
                or r.get("title")
                or r.get("prompt")
                or ""
            ).strip()
            sec_title = (r.get("section") or r.get("section_title") or "Imported Section").strip()
            desc = (r.get("description") or r.get("instructions") or "").strip() or None
            raw_type = r.get("question_type") or r.get("type") or ""
            q_type, type_warnings = normalize_question_type(raw_type)
            is_req = parse_bool(r.get("is_required") or r.get("required"))
            options = parse_options(r.get("options") or r.get("choices"))

            errors: list[str] = []
            warnings: list[str] = list(type_warnings)

            if not q_text:
                errors.append("Missing question_text")
            if q_type not in VALID_QUESTION_TYPES:
                errors.append(f"Invalid question_type '{q_type}'")
            if q_type in CHOICE_TYPES and len(options) < 2:
                errors.append(f"Question type '{q_type}' requires at least 2 options")

            norm_key = q_text.lower()
            is_duplicate = False
            if norm_key and (norm_key in existing_texts or norm_key in seen_in_file):
                is_duplicate = True
                warnings.append("Duplicate question detected")
            if norm_key:
                seen_in_file.add(norm_key)

            if errors:
                error_count += 1
            else:
                valid_count += 1

            preview_rows.append({
                "row_number": r.get("row_number", len(preview_rows) + 1),
                "section_title": sec_title,
                "question_text": q_text,
                "description": desc,
                "question_type": q_type,
                "is_required": is_req,
                "options": options,
                "is_duplicate": is_duplicate,
                "selected": len(errors) == 0 and not is_duplicate,
                "errors": errors,
                "warnings": warnings,
            })

        job = ImportJob(
            survey_id=survey_id,
            uploaded_by_id=user_id,
            filename=(file.filename or "upload")[:255],
            file_format=fmt,
            status="PARSED",
            total_rows=len(preview_rows),
            imported_count=0,
            skipped_count=0,
            failed_count=error_count,
            warnings=[w for row in preview_rows for w in row["warnings"]][:50],
        )
        db.add(job)
        db.commit()
        db.refresh(job)

        return {
            "job_id": str(job.id),
            "survey_id": str(survey_id),
            "filename": job.filename,
            "file_format": fmt,
            "total_rows": len(preview_rows),
            "valid_rows": valid_count,
            "error_rows": error_count,
            "rows": preview_rows,
        }

    @staticmethod
    def confirm_import(
        db: Session,
        survey_id: uuid.UUID,
        rows: list[dict[str, Any]],
        user_id: uuid.UUID,
        job_id: uuid.UUID | None = None,
    ) -> dict[str, Any]:
        survey = SurveyService.get_survey(db, survey_id)
        latest = survey.versions[0] if survey.versions else None

        if latest and latest.status == SurveyVersionStatus.DRAFT.value:
            target_version = latest
        else:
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

        sections_by_title: dict[str, SurveySection] = {}
        existing_sections = (
            db.query(SurveySection)
            .filter(SurveySection.version_id == target_version.id)
            .order_by(SurveySection.display_order)
            .all()
        )
        for sec in existing_sections:
            sections_by_title[sec.title.strip().lower()] = sec

        imported_count = 0
        skipped_count = 0
        failed_count = 0
        errors_report: list[str] = []

        for r in rows:
            if not r.get("selected", True):
                skipped_count += 1
                continue

            q_text = str(r.get("question_text") or "").strip()
            q_type, _ = normalize_question_type(r.get("question_type"))
            options = parse_options(r.get("options"))

            if not q_text or q_type not in VALID_QUESTION_TYPES or (q_type in CHOICE_TYPES and len(options) < 2):
                failed_count += 1
                errors_report.append(f"Row {r.get('row_number', '?')}: invalid question data")
                continue

            sec_title = str(r.get("section_title") or "Imported Section").strip()[:200]
            sec_key = sec_title.lower()
            if sec_key not in sections_by_title:
                sec = SurveySection(
                    version_id=target_version.id,
                    title=sec_title,
                    display_order=len(sections_by_title),
                )
                db.add(sec)
                db.flush()
                sections_by_title[sec_key] = sec
            sec = sections_by_title[sec_key]

            q_order = db.query(Question).filter(Question.section_id == sec.id).count()
            new_q = Question(
                section_id=sec.id,
                question_text=q_text,
                description=str(r.get("description") or "").strip() or None,
                question_type=q_type,
                is_required=bool(r.get("is_required", False)),
                display_order=q_order,
            )
            db.add(new_q)
            db.flush()

            for o_idx, opt_text in enumerate(options):
                db.add(
                    QuestionOption(
                        question_id=new_q.id,
                        option_text=opt_text[:255],
                        option_value=opt_text.lower().replace(" ", "_")[:255],
                        display_order=o_idx,
                    )
                )
            imported_count += 1

        if job_id:
            job = db.query(ImportJob).filter(ImportJob.id == job_id).first()
            if job:
                job.status = "IMPORTED"
                job.imported_count = imported_count
                job.skipped_count = skipped_count
                job.failed_count = failed_count

        db.commit()
        return {
            "survey_id": str(survey_id),
            "version_id": str(target_version.id),
            "version_status": target_version.status,
            "imported_count": imported_count,
            "skipped_count": skipped_count,
            "failed_count": failed_count,
            "errors": errors_report,
        }

    @staticmethod
    def build_csv_template() -> bytes:
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["section", "question_text", "question_type", "is_required", "options", "description"])
        writer.writerow([
            "Household Demographics",
            "How many people reside in this household?",
            "NUMBER",
            "true",
            "",
            "Enter total count including children",
        ])
        writer.writerow([
            "Water & Sanitation",
            "What is your primary source of drinking water?",
            "SINGLE_CHOICE",
            "true",
            "Piped Water | Borehole | Protected Well | Tanker",
            "Select the main source used daily",
        ])
        writer.writerow([
            "Water & Sanitation",
            "Is drinking water available year-round?",
            "YES_NO",
            "false",
            "",
            "",
        ])
        return buf.getvalue().encode("utf-8")

    @staticmethod
    def build_xlsx_template() -> bytes:
        wb = Workbook()
        ws = wb.active
        ws.title = "Survey Questions"
        ws.append(["section", "question_text", "question_type", "is_required", "options", "description"])
        ws.append([
            "Household Demographics",
            "How many people reside in this household?",
            "NUMBER",
            "true",
            "",
            "Enter total count including children",
        ])
        ws.append([
            "Water & Sanitation",
            "What is your primary source of drinking water?",
            "SINGLE_CHOICE",
            "true",
            "Piped Water | Borehole | Protected Well | Tanker",
            "Select the main source used daily",
        ])
        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()
