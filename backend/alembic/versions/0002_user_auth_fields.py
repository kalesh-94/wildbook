"""user auth fields: phone, google_id, is_verified; nullable username & password

Revision ID: 0002_user_auth
Revises: 0001_initial
Create Date: 2026-06-25

Additive + widening only (no data loss):
- ADD users.phone (unique, nullable), users.google_id (unique, nullable),
  users.is_verified (NOT NULL default false).
- WIDEN users.username and users.hashed_password to NULLABLE (customers /
  Google-only accounts). Existing admin row keeps its values.
- Mark existing admin account(s) as verified.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002_user_auth"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("phone", sa.String(20), nullable=True))
    op.add_column("users", sa.Column("google_id", sa.String(255), nullable=True))
    op.add_column(
        "users",
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
    )

    op.create_index("ix_users_phone", "users", ["phone"], unique=True)
    op.create_index("ix_users_google_id", "users", ["google_id"], unique=True)

    op.alter_column("users", "username", existing_type=sa.String(100), nullable=True)
    op.alter_column("users", "hashed_password", existing_type=sa.String(255), nullable=True)

    # Existing admin accounts are trusted/verified.
    op.execute(
        "UPDATE users SET is_verified = true "
        "WHERE role_id IN (SELECT id FROM roles WHERE name = 'admin')"
    )


def downgrade() -> None:
    op.alter_column("users", "hashed_password", existing_type=sa.String(255), nullable=False)
    op.alter_column("users", "username", existing_type=sa.String(100), nullable=False)
    op.drop_index("ix_users_google_id", table_name="users")
    op.drop_index("ix_users_phone", table_name="users")
    op.drop_column("users", "is_verified")
    op.drop_column("users", "google_id")
    op.drop_column("users", "phone")
