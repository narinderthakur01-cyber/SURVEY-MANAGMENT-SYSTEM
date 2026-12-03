"""Add account onboarding status, requested role, review audit fields, and activation tokens

Revision ID: 0008_account_onboarding
Revises: 0007_persistent_uploads
Create Date: 2026-12-03 03:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '0008_account_onboarding'
down_revision: Union[str, None] = '0007_persistent_uploads'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('account_status', sa.String(length=20), nullable=False, server_default='APPROVED'))
    op.add_column('users', sa.Column('requested_role', sa.String(length=20), nullable=True))
    op.add_column('users', sa.Column('reviewed_by', sa.UUID(), nullable=True))
    op.add_column('users', sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('users', sa.Column('review_note', sa.Text(), nullable=True))
    op.create_index(op.f('ix_users_account_status'), 'users', ['account_status'], unique=False)
    op.create_foreign_key('fk_users_reviewed_by', 'users', 'users', ['reviewed_by'], ['id'], ondelete='SET NULL')


def downgrade() -> None:
    op.drop_constraint('fk_users_reviewed_by', 'users', type_='foreignkey')
    op.drop_index(op.f('ix_users_account_status'), table_name='users')
    op.drop_column('users', 'review_note')
    op.drop_column('users', 'reviewed_at')
    op.drop_column('users', 'reviewed_by')
    op.drop_column('users', 'requested_role')
    op.drop_column('users', 'account_status')
