"""Schemas for editable content: gallery, videos, testimonials, FAQ."""
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator


# ---------------- Gallery ----------------
class GalleryOut(BaseModel):
    id: int
    title: Optional[str] = None
    location: Optional[str] = None
    category: Optional[str] = None
    image_url: str
    sort_order: int
    is_active: bool
    model_config = {"from_attributes": True}


class GalleryCreate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)
    location: Optional[str] = Field(default=None, max_length=255)
    category: Optional[str] = Field(default=None, max_length=100)
    image_url: str = Field(max_length=512)
    sort_order: int = 0
    is_active: bool = True


class GalleryUpdate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)
    location: Optional[str] = Field(default=None, max_length=255)
    category: Optional[str] = Field(default=None, max_length=100)
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


# ---------------- Videos ----------------
class VideoOut(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    url: str
    thumbnail_url: Optional[str] = None
    sort_order: int
    is_active: bool
    model_config = {"from_attributes": True}


class VideoCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    url: str = Field(min_length=1, max_length=512)
    thumbnail_url: Optional[str] = Field(default=None, max_length=512)
    sort_order: int = 0
    is_active: bool = True


class VideoUpdate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)
    description: Optional[str] = None
    url: Optional[str] = Field(default=None, max_length=512)
    thumbnail_url: Optional[str] = Field(default=None, max_length=512)
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


# ---------------- Testimonials ----------------
class TestimonialOut(BaseModel):
    id: int
    name: str
    role: Optional[str] = None
    quote: str
    avatar_url: Optional[str] = None
    rating: int
    sort_order: int
    is_active: bool
    model_config = {"from_attributes": True}


class TestimonialCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    role: Optional[str] = Field(default=None, max_length=255)
    quote: str = Field(min_length=1)
    avatar_url: Optional[str] = Field(default=None, max_length=512)
    rating: int = Field(default=5, ge=1, le=5)
    sort_order: int = 0
    is_active: bool = True


class TestimonialUpdate(BaseModel):
    """Admin edit. Omit a field to leave it unchanged."""
    model_config = {"str_strip_whitespace": True}

    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    role: Optional[str] = Field(default=None, max_length=255)
    quote: Optional[str] = Field(default=None, min_length=1, max_length=5000)
    avatar_url: Optional[str] = Field(default=None, max_length=512)
    rating: Optional[int] = Field(default=None, ge=1, le=5)
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None

    @field_validator("name", "quote", "rating", "sort_order", "is_active")
    @classmethod
    def _not_null(cls, v):
        # These columns are NOT NULL; an explicit null would crash the save.
        if v is None:
            raise ValueError("must not be empty")
        return v

    @field_validator("role")
    @classmethod
    def _blank_role_is_none(cls, v):
        return v or None


class TestimonialReorder(BaseModel):
    """Admin: desired website display order, as review ids (first = shown first)."""
    ids: List[int] = Field(min_length=1, max_length=1000)


class TestimonialSubmit(BaseModel):
    """Public review submission from a website visitor.

    Deliberately narrow: visitors can only set name/role/quote/rating. Fields
    like avatar_url, sort_order and is_active are server-controlled so a visitor
    can't self-promote or hide a review.
    """
    name: str = Field(min_length=1, max_length=120)
    role: Optional[str] = Field(default=None, max_length=120)
    quote: str = Field(min_length=4, max_length=1000)
    rating: int = Field(default=5, ge=1, le=5)


# ---------------- FAQ ----------------
class FAQOut(BaseModel):
    id: int
    question: str
    answer: str
    sort_order: int
    is_active: bool
    model_config = {"from_attributes": True}


class FAQCreate(BaseModel):
    question: str = Field(min_length=1)
    answer: str = Field(min_length=1)
    sort_order: int = 0
    is_active: bool = True


class FAQUpdate(BaseModel):
    question: Optional[str] = None
    answer: Optional[str] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None
