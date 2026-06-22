"""Checkout / payment request & response schemas.

These intentionally mirror the shapes the existing React frontend already
sends (see Checkout.tsx) so the contract is preserved. Note that the server
treats client-supplied prices as *advisory only* — the authoritative amount is
always recomputed from the book row.
"""
from typing import List

from pydantic import BaseModel, EmailStr, Field, field_validator


class CartItemIn(BaseModel):
    id: str
    title: str
    price: int = Field(ge=0)
    quantity: int = Field(gt=0, le=100)
    image: str | None = None


class ShippingIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    phone: str = Field(min_length=6, max_length=20)
    address: str = Field(min_length=1, max_length=500)
    city: str = Field(min_length=1, max_length=120)
    state: str = Field(min_length=1, max_length=120)
    pincode: str = Field(min_length=4, max_length=12)

    @field_validator("phone")
    @classmethod
    def _digits_only_phone(cls, v: str) -> str:
        cleaned = v.strip()
        digits = cleaned.replace("+", "").replace(" ", "").replace("-", "")
        if not digits.isdigit():
            raise ValueError("phone must contain only digits, spaces, +, or -")
        return cleaned

    @field_validator("pincode")
    @classmethod
    def _pincode_digits(cls, v: str) -> str:
        if not v.strip().isdigit():
            raise ValueError("pincode must be numeric")
        return v.strip()


class CreateOrderRequest(BaseModel):
    items: List[CartItemIn] = Field(min_length=1)
    shipping: ShippingIn
    total_price: int = Field(ge=0)   # advisory; server recomputes


class CreateOrderResponse(BaseModel):
    order_id: str          # razorpay order id (frontend opens checkout with this)
    amount: int            # paise
    currency: str
    key_id: str            # razorpay public key id, so frontend needn't hardcode it
    order_number: str      # our internal order reference


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    # Frontend still sends these; retained for contract compatibility but NOT trusted.
    shipping: ShippingIn | None = None
    items: List[CartItemIn] | None = None
    total_price: int | None = None
