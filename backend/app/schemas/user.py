import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr, ConfigDict, Field
from app.schemas.role import RoleRead


class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=150)
    phone_number: str | None = None


class UserCreate(UserBase):
    password: str = Field(..., min_length=8, max_length=128)
    role_id: uuid.UUID
    can_create_surveys: bool = False
    can_publish_surveys: bool = False


class UserUpdate(BaseModel):
    full_name: str | None = Field(None, min_length=2, max_length=150)
    phone_number: str | None = None
    role_id: uuid.UUID | None = None
    can_create_surveys: bool | None = None
    can_publish_surveys: bool | None = None


class UserStatusUpdate(BaseModel):
    is_active: bool


class UserRead(UserBase):
    id: uuid.UUID
    role_id: uuid.UUID
    role: RoleRead | None = None
    is_active: bool
    can_create_surveys: bool = False
    can_publish_surveys: bool = False
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
