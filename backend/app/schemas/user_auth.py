"""Customer authentication schemas (register / login / tokens / reset / google).

Identity rules (per design):
- `email` is required and is the canonical account identifier.
- `phone` is an optional second login identifier.
- `full_name` is required at registration.
- The DB primary key remains the surrogate `id`.
"""
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


def _normalize_phone(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    cleaned = v.strip()
    if not cleaned:
        return None
    digits = cleaned.replace("+", "").replace(" ", "").replace("-", "")
    if not digits.isdigit() or not (8 <= len(digits) <= 15):
        raise ValueError("Enter a valid phone number")
    return cleaned


class UserRegister(BaseModel):
    email: EmailStr
    phone: Optional[str] = None
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=255)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_phone(v)


class UserLogin(BaseModel):
    identifier: str = Field(min_length=3, description="Email or phone number")
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    email: EmailStr
    phone: Optional[str] = None
    full_name: Optional[str] = None
    is_verified: bool
    model_config = {"from_attributes": True}


class UserToken(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut


class TokenRefreshRequest(BaseModel):
    refresh_token: str


class AccessToken(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class GoogleLoginRequest(BaseModel):
    credential: str = Field(description="Google ID token (JWT) from the frontend")


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    phone: Optional[str] = None

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_phone(v)


class ChangePasswordRequest(BaseModel):
    # Optional because Google-only accounts have no current password to verify.
    current_password: Optional[str] = None
    new_password: str = Field(min_length=8, max_length=128)


class UserOrderItemOut(BaseModel):
    title: str
    quantity: int
    unit_price: int
    line_total: int


class UserOrderEvent(BaseModel):
    status: str
    note: Optional[str] = None
    created_at: datetime


class UserOrderTracking(BaseModel):
    awb_code: Optional[str] = None
    courier_name: Optional[str] = None
    tracking_url: Optional[str] = None


class UserOrderOut(BaseModel):
    order_number: str
    status: str
    total_amount: int
    created_at: datetime
    items: List[UserOrderItemOut]
    history: List[UserOrderEvent] = []
    tracking: Optional[UserOrderTracking] = None
