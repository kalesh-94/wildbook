"""password reset single-use: add users.password_changed_at

Revision ID: 0003_pwd_reset
Revises: 0002_user_auth
Create Date: 2026-08-23

Additive only (no data loss):
- ADD users.password_changed_at (timestamptz, NULLABLE).
Existing rows stay NULL (treated as "never changed"), so their first password
reset still works. Used to make password-reset links single-use.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003_pwd_reset"
down_revision: Union[str, None] = "0002_user_auth"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("password_changed_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "password_changed_at")
