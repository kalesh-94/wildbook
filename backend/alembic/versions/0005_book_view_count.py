"""add book.view_count (website view counter shown in the footer)

Revision ID: 0005_book_view_count
Revises: 0004_shipments
Create Date: 2026-10-23

Additive only (no data loss): adds one number column to the existing `book`
table, defaulting to 0. No new table; no existing column is touched.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0005_book_view_count"
down_revision: Union[str, None] = "0004_shipments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "book",
        sa.Column("view_count", sa.BigInteger(), server_default="0", nullable=False),
    )


def downgrade() -> None:
    op.drop_column("book", "view_count")
