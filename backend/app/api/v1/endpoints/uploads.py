import hashlib
import uuid
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile, status
from app.core.rate_limit import client_ip_key, public_upload_rate_limiter
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.survey import SurveyPublicLink
from app.models.user import User
from app.models.v2_platform import SurveyAttachment

router = APIRouter(prefix="/uploads", tags=["Uploads"])

UPLOAD_ROOT = Path(__file__).resolve().parents[4] / "uploads"
UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

ALLOWED_EXTENSIONS = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".csv": "text/csv",
    ".txt": "text/plain",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def _validate_magic_bytes(ext: str, data: bytes) -> bool:
    if ext == ".png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if ext in (".jpg", ".jpeg"):
        return data.startswith(b"\xff\xd8\xff")
    if ext == ".webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    if ext == ".pdf":
        return data.startswith(b"%PDF")
    if ext in (".xlsx", ".docx"):
        return data.startswith(b"PK\x03\x04")
    if ext in (".csv", ".txt"):
        return b"\x00" not in data[:2048]
    return False


class UploadResponse(BaseModel):
    attachment_id: uuid.UUID
    original_filename: str
    content_type: str
    file_size: int
    download_url: str


async def _store_upload(
    db: Session,
    file: UploadFile,
    uploaded_by: uuid.UUID | None = None,
    public_slug: str | None = None,
) -> SurveyAttachment:
    original_name = Path(file.filename or "upload.bin").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 10 MB limit",
        )
    if not _validate_magic_bytes(ext, data):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content does not match its declared extension",
        )

    stored_name = f"{uuid.uuid4().hex}{ext}"
    dest = (UPLOAD_ROOT / stored_name).resolve()
    if dest.parent != UPLOAD_ROOT.resolve():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file path")

    dest.write_bytes(data)
    digest = hashlib.sha256(data).hexdigest()

    record = SurveyAttachment(
        uploaded_by=uploaded_by,
        public_slug=public_slug,
        original_filename=original_name[:255],
        stored_filename=stored_name,
        content_type=ALLOWED_EXTENSIONS[ext],
        file_size=len(data),
        sha256=digest,
        file_data=data,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.post("", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_authenticated_file(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    file: UploadFile = File(...),
):
    record = await _store_upload(db, file, uploaded_by=current_user.id)
    return UploadResponse(
        attachment_id=record.id,
        original_filename=record.original_filename,
        content_type=record.content_type,
        file_size=record.file_size,
        download_url=f"/api/v1/uploads/{record.id}",
    )


@router.post("/public/{slug}", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_public_survey_file(
    slug: str,
    http_request: Request,
    db: Annotated[Session, Depends(get_db)],
    file: UploadFile = File(...),
):
    public_upload_rate_limiter.check(client_ip_key(http_request, "public_upload"))
    link = (
        db.query(SurveyPublicLink)
        .filter(SurveyPublicLink.slug == slug, SurveyPublicLink.is_active == True)
        .first()
    )
    if not link:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Public survey link not found")
    record = await _store_upload(db, file, public_slug=slug)
    return UploadResponse(
        attachment_id=record.id,
        original_filename=record.original_filename,
        content_type=record.content_type,
        file_size=record.file_size,
        download_url=f"/api/v1/uploads/{record.id}",
    )


@router.get("/{attachment_id}")
def download_attachment(
    attachment_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    record = db.query(SurveyAttachment).filter(SurveyAttachment.id == attachment_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attachment not found")

    if current_user.role.name not in ("ADMIN", "SUPERVISOR") and record.uploaded_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this attachment")

    if record.file_data is not None:
        return Response(
            content=record.file_data,
            media_type=record.content_type,
            headers={"Content-Disposition": f'attachment; filename="{record.original_filename}"'},
        )

    file_path = (UPLOAD_ROOT / record.stored_filename).resolve()
    if not file_path.exists() or file_path.parent != UPLOAD_ROOT.resolve():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored file missing")

    return FileResponse(
        path=file_path,
        media_type=record.content_type,
        filename=record.original_filename,
    )
