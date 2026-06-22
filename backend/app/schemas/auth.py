"""Auth-related schemas."""
from pydantic import BaseModel, EmailStr


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenRefreshRequest(BaseModel):
    refresh_token: str


class AccessToken(BaseModel):
    access_token: str
    token_type: str = "bearer"


class AdminProfile(BaseModel):
    id: int
    username: str
    email: EmailStr
    full_name: str | None = None
    role: str

    model_config = {"from_attributes": True}
