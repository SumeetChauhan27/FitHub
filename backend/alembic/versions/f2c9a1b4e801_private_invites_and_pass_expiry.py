"""private_invites_and_pass_expiry

Revision ID: f2c9a1b4e801
Revises: d716f86ad5e5
Create Date: 2026-12-21 15:00:00.000000
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = "f2c9a1b4e801"
down_revision = "d716f86ad5e5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "beta_invitations",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("code_hash", sa.String(length=64), nullable=False),
        sa.Column("code_hint", sa.String(length=32), nullable=False),
        sa.Column("invited_email", sa.String(length=255), nullable=True),
        sa.Column("note", sa.String(length=160), nullable=False),
        sa.Column("max_uses", sa.Integer(), nullable=False),
        sa.Column("uses_count", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("created_by_user_id", sa.String(length=64), nullable=True),
        sa.Column("used_by_user_id", sa.String(length=64), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("beta_invitations", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_beta_invitations_code_hash"), ["code_hash"], unique=True)

    with op.batch_alter_table("gym_member_passes", schema=None) as batch_op:
        batch_op.add_column(sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("gym_member_passes", schema=None) as batch_op:
        batch_op.drop_column("expires_at")

    with op.batch_alter_table("beta_invitations", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_beta_invitations_code_hash"))

    op.drop_table("beta_invitations")
