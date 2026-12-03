import uuid
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload
from app.api.deps import get_db, get_current_user, require_admin
from app.core.security import get_password_hash
from app.models.user import User
from app.models.role import Role
from app.models.team import Team
from app.models.team_member import TeamMember
from app.schemas.user import UserCreate, UserUpdate, UserStatusUpdate, UserRead

router = APIRouter(prefix="/users", tags=["Users"])


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(
    user_in: UserCreate,
    current_admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Create a new staff user (Admin only).
    """
    # Normalize email
    normalized_email = user_in.email.lower().strip()

    # Check email uniqueness
    existing_user = db.query(User).filter(User.email == normalized_email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email address already exists",
        )

    # Validate role_id exists
    role = db.query(Role).filter(Role.id == user_in.role_id).first()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role_id specified",
        )

    new_user = User(
        email=normalized_email,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name.strip(),
        phone_number=user_in.phone_number.strip() if user_in.phone_number else None,
        role_id=user_in.role_id,
        is_active=True,
        can_create_surveys=user_in.can_create_surveys if role.name in ("ADMIN", "SUPERVISOR") else False,
        can_publish_surveys=user_in.can_publish_surveys if role.name in ("ADMIN", "SUPERVISOR") else False,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


@router.get("", response_model=list[UserRead])
def list_users(
    response: Response,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    role_name: str | None = None,
    search: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
):
    """
    List users:
    - Admin: can view all users with optional role/search filtering and pagination.
    - Supervisor: can view workers in their authorized teams.
    - Worker: unauthorized.
    """
    if current_user.role.name == "ADMIN":
        query = db.query(User).options(joinedload(User.role))
        if role_name:
            query = query.join(Role).filter(Role.name == role_name.upper())
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(User.full_name.ilike(term), User.email.ilike(term))
            )
        total = query.count()
        response.headers["X-Total-Count"] = str(total)
        return query.order_by(User.created_at.desc()).offset(skip).limit(limit).all()

    if current_user.role.name == "SUPERVISOR":
        # Supervisor can only view workers belonging to teams they supervise
        supervised_team_ids = [
            t.id for t in db.query(Team.id).filter(Team.supervisor_id == current_user.id).all()
        ]
        worker_ids = [
            m.user_id
            for m in db.query(TeamMember.user_id)
            .filter(TeamMember.team_id.in_(supervised_team_ids))
            .all()
        ]
        # Include the supervisor themselves and their team workers
        allowed_ids = set(worker_ids + [current_user.id])
        query = (
            db.query(User)
            .options(joinedload(User.role))
            .filter(User.id.in_(allowed_ids))
        )
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(User.full_name.ilike(term), User.email.ilike(term))
            )
        total = query.count()
        response.headers["X-Total-Count"] = str(total)
        return query.order_by(User.created_at.desc()).offset(skip).limit(limit).all()

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have permission to view users list",
    )


@router.get("/registrations", response_model=list[UserRead])
def list_registration_requests(
    response: Response,
    _: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    account_status: str = "PENDING",
    requested_role: str | None = None,
    search: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    """List registration requests filtered by status and requested role (Admin only)."""
    query = db.query(User).options(joinedload(User.role))
    if account_status and account_status.upper() != "ALL":
        query = query.filter(User.account_status == account_status.upper())
    if requested_role and requested_role.upper() != "ALL":
        query = query.filter(User.requested_role == requested_role.upper())
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(or_(User.full_name.ilike(term), User.email.ilike(term)))

    total = query.count()
    response.headers["X-Total-Count"] = str(total)
    return query.order_by(User.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/{user_id}", response_model=UserRead)
def get_user_by_id(
    user_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Get user details by ID:
    - Admin can view any user.
    - User can view their own profile.
    - Supervisor can view workers in their teams.
    """
    target_user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.id == user_id)
        .first()
    )
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    if current_user.role.name == "ADMIN" or current_user.id == user_id:
        return target_user

    if current_user.role.name == "SUPERVISOR":
        # Check if target_user is a member of any team this supervisor leads
        is_member = (
            db.query(TeamMember)
            .join(Team, Team.id == TeamMember.team_id)
            .filter(Team.supervisor_id == current_user.id, TeamMember.user_id == user_id)
            .first()
        )
        if is_member:
            return target_user

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have authorization to view this user",
    )


@router.patch("/{user_id}", response_model=UserRead)
def update_user(
    user_id: uuid.UUID,
    user_update: UserUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Update user profile:
    - Admin can update any user (including changing role).
    - Regular users can update their own name/phone (cannot change role).
    """
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    is_admin = current_user.role.name == "ADMIN"
    if not is_admin and current_user.id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update this user",
        )

    if user_update.role_id is not None:
        if not is_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only administrators can modify user roles",
            )
        role = db.query(Role).filter(Role.id == user_update.role_id).first()
        if not role:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Specified role_id does not exist",
            )
        target_user.role_id = user_update.role_id

    if user_update.can_create_surveys is not None or user_update.can_publish_surveys is not None:
        if not is_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only administrators can modify survey permissions",
            )
        if user_update.can_create_surveys is not None:
            target_user.can_create_surveys = user_update.can_create_surveys
        if user_update.can_publish_surveys is not None:
            target_user.can_publish_surveys = user_update.can_publish_surveys

    if user_update.full_name is not None:
        target_user.full_name = user_update.full_name.strip()
    if user_update.phone_number is not None:
        target_user.phone_number = user_update.phone_number.strip()

    db.commit()
    db.refresh(target_user)
    return target_user


@router.patch("/{user_id}/status", response_model=UserRead)
def update_user_status(
    user_id: uuid.UUID,
    status_update: UserStatusUpdate,
    current_admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Activate or deactivate user account (Admin only).
    Prevents self-deactivation by an admin.
    """
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    if target_user.id == current_admin.id and not status_update.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot deactivate their own account",
        )

    target_user.is_active = status_update.is_active
    if status_update.is_active:
        target_user.account_status = "APPROVED"
    else:
        target_user.account_status = "SUSPENDED"
        from datetime import datetime, timezone
        from app.models.refresh_token import RefreshToken
        db.query(RefreshToken).filter(RefreshToken.user_id == target_user.id).update(
            {"is_revoked": True, "revoked_at": datetime.now(timezone.utc)}
        )
    db.commit()
    db.refresh(target_user)
    return target_user


from pydantic import BaseModel


class ApproveRegistrationRequest(BaseModel):
    role_id: uuid.UUID
    team_id: uuid.UUID | None = None
    review_note: str | None = None


class RejectRegistrationRequest(BaseModel):
    review_note: str | None = None


@router.post("/{user_id}/approve", response_model=UserRead)
def approve_registration(
    user_id: uuid.UUID,
    payload: ApproveRegistrationRequest,
    current_admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    """Approve a pending registration, assign authorized role and optional team (Admin only)."""
    from datetime import datetime, timezone
    from app.services.governance_service import GovernanceService

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    role = db.query(Role).filter(Role.id == payload.role_id).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role_id")

    target.role_id = role.id
    target.account_status = "APPROVED"
    target.is_active = True
    target.reviewed_by = current_admin.id
    target.reviewed_at = datetime.now(timezone.utc)
    target.review_note = payload.review_note.strip() if payload.review_note else None

    if payload.team_id:
        team = db.query(Team).filter(Team.id == payload.team_id).first()
        if not team:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid team_id")
        if role.name == "SUPERVISOR" and team.supervisor_id is None:
            team.supervisor_id = target.id
        else:
            existing_member = (
                db.query(TeamMember)
                .filter(TeamMember.team_id == team.id, TeamMember.user_id == target.id)
                .first()
            )
            if not existing_member:
                db.add(TeamMember(team_id=team.id, user_id=target.id))

    db.commit()
    db.refresh(target)

    GovernanceService.log_audit(
        db,
        current_admin,
        "USER_REGISTRATION_APPROVED",
        "user",
        str(target.id),
        {"assigned_role": role.name, "team_id": str(payload.team_id) if payload.team_id else None},
    )
    return target


@router.post("/{user_id}/reject", response_model=UserRead)
def reject_registration(
    user_id: uuid.UUID,
    payload: RejectRegistrationRequest,
    current_admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    """Reject a pending registration and keep account disabled (Admin only)."""
    from datetime import datetime, timezone
    from app.models.refresh_token import RefreshToken
    from app.services.governance_service import GovernanceService

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if target.id == current_admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot reject your own account")

    target.account_status = "REJECTED"
    target.is_active = False
    target.reviewed_by = current_admin.id
    target.reviewed_at = datetime.now(timezone.utc)
    target.review_note = payload.review_note.strip() if payload.review_note else None
    db.query(RefreshToken).filter(RefreshToken.user_id == target.id).update(
        {"is_revoked": True, "revoked_at": datetime.now(timezone.utc)}
    )
    db.commit()
    db.refresh(target)

    GovernanceService.log_audit(
        db,
        current_admin,
        "USER_REGISTRATION_REJECTED",
        "user",
        str(target.id),
        {"review_note": target.review_note},
    )
    return target


@router.post("/{user_id}/revoke-sessions", status_code=status.HTTP_200_OK)
def revoke_user_sessions(
    user_id: uuid.UUID,
    current_admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    """Revoke all active refresh tokens for a user (Admin only)."""
    from datetime import datetime, timezone
    from app.models.refresh_token import RefreshToken
    from app.services.governance_service import GovernanceService

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    now = datetime.now(timezone.utc)
    revoked_count = (
        db.query(RefreshToken)
        .filter(RefreshToken.user_id == target.id, RefreshToken.is_revoked == False)
        .update({"is_revoked": True, "revoked_at": now})
    )
    db.commit()
    GovernanceService.log_audit(
        db,
        current_admin,
        "USER_SESSIONS_REVOKED",
        "user",
        str(target.id),
        {"revoked_count": revoked_count},
    )
    return {"revoked": revoked_count}
