"""Shared response schemas."""
from pydantic import BaseModel


class Message(BaseModel):
    message: str


class StatusMessage(BaseModel):
    status: str
    message: str
