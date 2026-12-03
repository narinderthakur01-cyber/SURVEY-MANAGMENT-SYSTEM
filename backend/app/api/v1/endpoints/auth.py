from datetime import datetime, timedelta, timezone
import secrets
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session, joinedload
from app.api.deps import get_db, get_current_user
from app.core.config import settings
from app.core.rate_limit import auth_rate_limiter, client_ip_key
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    generate_refresh_token,
    hash_token,
)
from app.models.user import User
from app.models.refresh_token import RefreshToken
from app.models.v2_platform import PasswordResetToken
from app.schemas.auth import (
    LoginRequest,
    RefreshTokenRequest,
    TokenResponse,
    ChangePasswordRequest,
)
from app.schemas.user import UserRead

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=TokenResponse)
def login(request: LoginRequest, http_request: Request, db: Annotated[Session, Depends(get_db)]):
    """
    Authenticate user and issue access and refresh tokens.
    """
    auth_rate_limiter.check(client_ip_key(http_request, "login"))
    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.email == request.email.lower().strip())
        .first()
    )

    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    if getattr(user, "account_status", "APPROVED") == "PENDING":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account request is pending administrator approval.",
        )

    if getattr(user, "account_status", "APPROVED") == "REJECTED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account request was declined. Contact an administrator.",
        )

    if getattr(user, "account_status", "APPROVED") == "SUSPENDED" or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is suspended or inactive. Contact an administrator.",
        )

    # Generate tokens
    access_token = create_access_token(subject=str(user.id))
    raw_refresh_token = generate_refresh_token()
    token_hash = hash_token(raw_refresh_token)

    # Store hashed refresh token in DB
    refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        is_revoked=False,
    )
    db.add(refresh_record)
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserRead.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(request: RefreshTokenRequest, db: Annotated[Session, Depends(get_db)]):
    """
    Rotate refresh token: revoke current token and issue a fresh pair.
    Detects and rejects reuse of revoked tokens.
    """
    token_hash = hash_token(request.refresh_token)
    # Row-level lock to prevent concurrent refresh race conditions
    stored_token = (
        db.query(RefreshToken)
        .filter(RefreshToken.token_hash == token_hash)
        .with_for_update()
        .first()
    )

    if not stored_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    # Token reuse detection / revocation check
    if stored_token.is_revoked:
        # Revoke all tokens for this user for security
        db.query(RefreshToken).filter(RefreshToken.user_id == stored_token.user_id).update(
            {"is_revoked": True, "revoked_at": datetime.now(timezone.utc)}
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Revoked token reuse detected. All sessions terminated.",
        )

    # Check expiration
    if stored_token.expires_at < datetime.now(timezone.utc):
        stored_token.is_revoked = True
        stored_token.revoked_at = datetime.now(timezone.utc)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has expired",
        )

    # Revoke current refresh token
    stored_token.is_revoked = True
    stored_token.revoked_at = datetime.now(timezone.utc)

    # Fetch user
    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.id == stored_token.user_id)
        .first()
    )
    if not user or not user.is_active:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive or not found",
        )

    # Issue new token pair (Rotation)
    new_access_token = create_access_token(subject=str(user.id))
    new_raw_refresh_token = generate_refresh_token()
    new_token_hash = hash_token(new_raw_refresh_token)

    new_refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=new_token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        is_revoked=False,
    )
    db.add(new_refresh_record)
    db.commit()

    return TokenResponse(
        access_token=new_access_token,
        refresh_token=new_raw_refresh_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserRead.model_validate(user),
    )


@router.post("/logout", status_code=status.HTTP_200_OK)
def logout(
    request: RefreshTokenRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Revoke a refresh token on logout.
    """
    token_hash = hash_token(request.refresh_token)
    stored_token = (
        db.query(RefreshToken)
        .filter(RefreshToken.token_hash == token_hash, RefreshToken.user_id == current_user.id)
        .first()
    )

    if stored_token and not stored_token.is_revoked:
        stored_token.is_revoked = True
        stored_token.revoked_at = datetime.now(timezone.utc)
        db.commit()

    return {"message": "Successfully logged out"}


@router.get("/me", response_model=UserRead)
def get_me(current_user: Annotated[User, Depends(get_current_user)]):
    """
    Get profile information of the currently authenticated user.
    """
    return current_user


@router.post("/change-password", status_code=status.HTTP_200_OK)
def change_password(
    request: ChangePasswordRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Change user password and revoke all existing refresh tokens.
    """
    if not verify_password(request.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    current_user.hashed_password = get_password_hash(request.new_password)
    # Revoke all existing sessions
    db.query(RefreshToken).filter(RefreshToken.user_id == current_user.id).update(
        {"is_revoked": True, "revoked_at": datetime.now(timezone.utc)}
    )
    db.commit()

    return {"message": "Password changed successfully. Please log in again."}


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=16)
    new_password: str = Field(..., min_length=8, max_length=128)


@router.post("/forgot-password", status_code=status.HTTP_200_OK)
def forgot_password(
    payload: ForgotPasswordRequest,
    http_request: Request,
    db: Annotated[Session, Depends(get_db)],
):
    """
    Request a time-limited password reset token without leaking whether the email exists.
    """
    auth_rate_limiter.check(client_ip_key(http_request, "forgot_pw"))
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()

    dev_token = None
    if user and user.is_active:
        raw_token = secrets.token_urlsafe(32)
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hash_token(raw_token),
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
            )
        )
        db.commit()
        if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD:
            import smtplib
            from email.message import EmailMessage

            reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/forgot-password?token={raw_token}"
            msg = EmailMessage()
            msg["Subject"] = "TERRAIN Password Reset"
            msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
            msg["To"] = user.email
            msg.set_content(
                f"Use the following link within 30 minutes to reset your TERRAIN password:\n\n{reset_url}\n"
            )
            try:
                with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                    server.starttls()
                    server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                    server.send_message(msg)
            except Exception:
                pass
        if settings.ENVIRONMENT.lower() != "production":
            dev_token = raw_token

    res: dict = {
        "message": "If an active account matches that email, password reset instructions have been generated.",
    }
    if dev_token:
        res["dev_reset_token"] = dev_token
    return res


@router.post("/reset-password", status_code=status.HTTP_200_OK)
def reset_password(
    payload: ResetPasswordRequest,
    http_request: Request,
    db: Annotated[Session, Depends(get_db)],
):
    """
    Verify reset token, update password, and revoke all active refresh sessions.
    """
    auth_rate_limiter.check(client_ip_key(http_request, "reset_pw"))
    t_hash = hash_token(payload.token.strip())
    record = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == t_hash).first()

    now = datetime.now(timezone.utc)
    if not record or record.used_at is not None or record.expires_at < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token",
        )

    user = db.query(User).filter(User.id == record.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Account unavailable")

    user.hashed_password = get_password_hash(payload.new_password)
    record.used_at = now
    db.query(RefreshToken).filter(RefreshToken.user_id == user.id).update(
        {"is_revoked": True, "revoked_at": now}
    )
    db.commit()
    return {"message": "Password reset successfully. You may now sign in."}


class PublicRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    requested_role: str = Field(default="WORKER", max_length=20)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def public_register(
    payload: PublicRegisterRequest,
    http_request: Request,
    db: Annotated[Session, Depends(get_db)],
):
    """
    Public registration endpoint. Creates a PENDING account that cannot sign in
    or access any operational resources until approved by an administrator.
    """
    from app.models.role import Role
    from app.services.governance_service import GovernanceService

    auth_rate_limiter.check(client_ip_key(http_request, "register"))

    req_role = payload.requested_role.strip().upper()
    if req_role == "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator role cannot be requested via public registration.",
        )
    if req_role not in ("SUPERVISOR", "WORKER"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Requested role must be SUPERVISOR or WORKER.",
        )

    if payload.password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match.",
        )

    if not (
        any(c.isalpha() for c in payload.password)
        and any(c.isdigit() for c in payload.password)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must contain both letters and numbers.",
        )

    normalized_email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    # Always assign minimal base WORKER role until admin explicitly approves
    base_worker_role = db.query(Role).filter(Role.name == "WORKER").first()
    if not base_worker_role:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="System roles are not initialized.",
        )

    pending_user = User(
        email=normalized_email,
        hashed_password=get_password_hash(payload.password),
        full_name=payload.full_name.strip(),
        role_id=base_worker_role.id,
        is_active=False,
        account_status="PENDING",
        requested_role=req_role,
        can_create_surveys=False,
        can_publish_surveys=False,
    )
    db.add(pending_user)
    db.commit()
    db.refresh(pending_user)

    GovernanceService.log_audit(
        db,
        None,
        "USER_REGISTRATION_REQUESTED",
        "user",
        str(pending_user.id),
        {"requested_role": req_role},
    )

    return {
        "message": "Your account request has been submitted. An administrator must approve your account before you can sign in.",
        "account_status": "PENDING",
        "requested_role": req_role,
    }
