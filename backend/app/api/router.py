"""Aggregate every route module into a single API router."""
from fastapi import APIRouter

from app.api.routes import (
    admin_book,
    admin_content,
    admin_dashboard,
    admin_gallery,
    admin_orders,
    admin_users,
    admin_videos,
    auth,
    checkout,
    public,
    shipping,
    track,
    user_auth,
)

api_router = APIRouter()

# Public + checkout
api_router.include_router(public.router)
api_router.include_router(checkout.router)
api_router.include_router(shipping.router)
api_router.include_router(track.router)

# Customer auth
api_router.include_router(user_auth.router)

# Admin
api_router.include_router(auth.router)
api_router.include_router(admin_dashboard.router)
api_router.include_router(admin_orders.router)
api_router.include_router(admin_book.router)
api_router.include_router(admin_gallery.router)
api_router.include_router(admin_videos.router)
api_router.include_router(admin_content.router)
api_router.include_router(admin_users.router)
