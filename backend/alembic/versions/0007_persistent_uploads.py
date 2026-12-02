"""Persist uploaded attachment bytes in PostgreSQL for ephemeral hosting compatibility

Revision ID: 0007_persistent_uploads
Revises: 0006_v2_platform
Create Date: 2026-12-03 01:35:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '0007_persistent_uploads'
down_revision: Union[str, None] = '0006_v2_platform'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('survey_attachments', sa.Column('file_data', sa.LargeBinary(), nullable=True))


def downgrade() -> None:
    op.drop_column('survey_attachments', 'file_data')
