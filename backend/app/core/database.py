"""SQLAlchemy 2.0 engine, session factory and declarative base.

Sessions are exposed to the app through the ``get_db`` FastAPI dependency.
We use synchronous SQLAlchemy; DB-touching path operations are declared as
plain ``def`` so FastAPI runs them in its threadpool (no event-loop blocking).
"""
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session

from app.core.config import settings

# pool_pre_ping avoids stale connections (important on Supabase/managed PG that
# drop idle connections). pool_recycle keeps connections under provider limits.
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    echo=settings.debug and not settings.is_production,
    future=True,
)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    class_=Session,
)


class Base(DeclarativeBase):
    """Declarative base shared by every ORM model."""
    pass


def get_db() -> Generator[Session, None, None]:
    """Yield a request-scoped database session and always close it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
