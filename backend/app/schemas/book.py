"""Book schemas."""
from typing import Optional

from pydantic import BaseModel, Field


class BookOut(BaseModel):
    id: int
    title: str
    subtitle: Optional[str] = None
    description: Optional[str] = None
    price: int
    original_price: Optional[int] = None
    currency: str
    stock: int
    isbn: Optional[str] = None
    pages: Optional[int] = None
    edition: Optional[str] = None
    cover_image_url: Optional[str] = None
    is_active: bool

    model_config = {"from_attributes": True}


class BookUpdate(BaseModel):
    """All-optional partial update used by the admin book-management endpoint."""
    title: Optional[str] = Field(default=None, max_length=255)
    subtitle: Optional[str] = Field(default=None, max_length=255)
    description: Optional[str] = None
    price: Optional[int] = Field(default=None, ge=0)
    original_price: Optional[int] = Field(default=None, ge=0)
    stock: Optional[int] = Field(default=None, ge=0)
    isbn: Optional[str] = Field(default=None, max_length=20)
    pages: Optional[int] = Field(default=None, ge=0)
    edition: Optional[str] = Field(default=None, max_length=100)
    cover_image_url: Optional[str] = Field(default=None, max_length=512)
    is_active: Optional[bool] = None
