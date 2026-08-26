"""add shipments table (Shiprocket courier tracking, 1:1 with orders)

Revision ID: 0004_shipments
Revises: 0003_pwd_reset
Create Date: 2026-08-24

Additive only (no data loss): creates the `shipments` table. No existing table is
touched. Dormant until the Shiprocket integration is enabled.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0004_shipments"
down_revision: Union[str, None] = "0003_pwd_reset"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_NOW = sa.text("now()")


def upgrade() -> None:
    op.create_table(
        "shipments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "order_id",
            sa.Integer(),
            sa.ForeignKey("orders.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("shiprocket_order_id", sa.String(64), nullable=True),
        sa.Column("shipment_id", sa.String(64), nullable=True),
        sa.Column("awb_code", sa.String(64), nullable=True),
        sa.Column("courier_name", sa.String(128), nullable=True),
        sa.Column("label_url", sa.String(512), nullable=True),
        sa.Column("tracking_url", sa.String(512), nullable=True),
        sa.Column("status", sa.String(64), nullable=True),
        sa.Column("raw_response", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=_NOW, nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=_NOW, nullable=False),
    )
    # One shipment per order.
    op.create_unique_constraint("uq_shipments_order_id", "shipments", ["order_id"])
    op.create_index("ix_shipments_awb_code", "shipments", ["awb_code"])


def downgrade() -> None:
    op.drop_index("ix_shipments_awb_code", table_name="shipments")
    op.drop_constraint("uq_shipments_order_id", "shipments", type_="unique")
    op.drop_table("shipments")
