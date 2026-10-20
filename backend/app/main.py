"""FastAPI application factory and global middleware/handlers."""
import logging
import os

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.router import api_router
from app.core.config import settings
from app.core.rate_limit import limiter

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("app")


def _check_production_secrets() -> None:
    """Fail fast in production if insecure defaults are still in place."""
    if not settings.is_production:
        return
    insecure = []
    if settings.jwt_secret_key in ("", "dev-only-insecure-secret-change-me") or len(settings.jwt_secret_key) < 32:
        insecure.append("JWT_SECRET_KEY")
    if settings.razorpay_key_secret in ("", "replace_me"):
        insecure.append("RAZORPAY_KEY_SECRET")
    if settings.razorpay_webhook_secret in ("", "replace_me"):
        insecure.append("RAZORPAY_WEBHOOK_SECRET")
    if insecure:
        raise RuntimeError(f"Refusing to start in production with insecure config: {', '.join(insecure)}")


def create_app() -> FastAPI:
    _check_production_secrets()

    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None if settings.is_production else "/redoc",
    )

    # ---- Rate limiting ----
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
    app.add_middleware(SlowAPIMiddleware)

    # ---- CORS (explicit origins; credentials allowed) ----
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ---- Security headers ----
    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        if settings.is_production:
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response

    # ---- Consistent validation error shape (keeps frontend's `detail` reads working) ----
    @app.exception_handler(RequestValidationError)
    async def validation_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            # jsonable_encoder: custom validators put the raised ValueError in
            # each error's ctx, which plain JSON can't serialise (was a 500).
            content={"detail": "Validation failed", "errors": jsonable_encoder(exc.errors())},
        )

    # ---- Static files (local storage backend serves uploads here) ----
    upload_dir = settings.upload_dir
    os.makedirs(upload_dir, exist_ok=True)
    app.mount("/static", StaticFiles(directory=upload_dir), name="static")

    # ---- Routes ----
    app.include_router(api_router)

    @app.get("/", tags=["health"])
    def root():
        return {"message": "Welcome to Echoes of the Wild API", "status": "ok"}

    @app.get("/health", tags=["health"])
    def health():
        return {"status": "healthy", "environment": settings.environment}

    logger.info("Application initialised (environment=%s)", settings.environment)
    return app


app = create_app()
