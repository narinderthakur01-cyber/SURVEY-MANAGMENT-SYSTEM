"""Intelligent survey studio, response management, quality flags, AI logs, geofencing, notifications & audit schema

Revision ID: 0005_expansion
Revises: 0004_live_tracking
Create Date: 2026-12-01 14:50:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '0005_expansion'
down_revision: Union[str, None] = '0004_live_tracking'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Extend users with granular supervisor survey permissions
    op.add_column('users', sa.Column('can_create_surveys', sa.Boolean(), nullable=False, server_default=sa.text('false')))
    op.add_column('users', sa.Column('can_publish_surveys', sa.Boolean(), nullable=False, server_default=sa.text('false')))

    # 2. Extend surveys with optional team_id scoping
    op.add_column('surveys', sa.Column('team_id', sa.UUID(), nullable=True))
    op.create_foreign_key('fk_surveys_team_id', 'surveys', 'teams', ['team_id'], ['id'], ondelete='SET NULL')
    op.create_index(op.f('ix_surveys_team_id'), 'surveys', ['team_id'], unique=False)

    # 3. Extend questions with optional description/instructions
    op.add_column('questions', sa.Column('description', sa.Text(), nullable=True))

    # 4. question_library table
    op.create_table(
        'question_library',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('question_text', sa.Text(), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('question_type', sa.String(length=50), nullable=False),
        sa.Column('category', sa.String(length=100), nullable=False, server_default='General'),
        sa.Column('is_required', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('validation_rules', sa.JSON(), nullable=True),
        sa.Column('options_json', sa.JSON(), nullable=True),
        sa.Column('created_by', sa.UUID(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_question_library_category'), 'question_library', ['category'], unique=False)
    op.create_index(op.f('ix_question_library_created_by'), 'question_library', ['created_by'], unique=False)

    # 5. survey_responses table
    op.create_table(
        'survey_responses',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('survey_id', sa.UUID(), nullable=False),
        sa.Column('survey_version_id', sa.UUID(), nullable=False),
        sa.Column('task_id', sa.UUID(), nullable=True),
        sa.Column('worker_id', sa.UUID(), nullable=True),
        sa.Column('team_id', sa.UUID(), nullable=True),
        sa.Column('public_link_id', sa.UUID(), nullable=True),
        sa.Column('client_submission_id', sa.String(length=128), nullable=True),
        sa.Column('source', sa.String(length=30), nullable=False, server_default='WORKER_TASK'),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='COMPLETE'),
        sa.Column('review_status', sa.String(length=20), nullable=False, server_default='PENDING'),
        sa.Column('answers', sa.JSON(), nullable=False),
        sa.Column('location_name', sa.String(length=255), nullable=True),
        sa.Column('latitude', sa.Float(), nullable=True),
        sa.Column('longitude', sa.Float(), nullable=True),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('submitted_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('duration_seconds', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['survey_id'], ['surveys.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['survey_version_id'], ['survey_versions.id'], ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['task_id'], ['tasks.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['worker_id'], ['users.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['team_id'], ['teams.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['public_link_id'], ['survey_public_links.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_survey_responses_survey_id'), 'survey_responses', ['survey_id'], unique=False)
    op.create_index(op.f('ix_survey_responses_survey_version_id'), 'survey_responses', ['survey_version_id'], unique=False)
    op.create_index(op.f('ix_survey_responses_task_id'), 'survey_responses', ['task_id'], unique=False)
    op.create_index(op.f('ix_survey_responses_worker_id'), 'survey_responses', ['worker_id'], unique=False)
    op.create_index(op.f('ix_survey_responses_team_id'), 'survey_responses', ['team_id'], unique=False)
    op.create_index(op.f('ix_survey_responses_public_link_id'), 'survey_responses', ['public_link_id'], unique=False)
    op.create_index(op.f('ix_survey_responses_client_submission_id'), 'survey_responses', ['client_submission_id'], unique=True)
    op.create_index(op.f('ix_survey_responses_status'), 'survey_responses', ['status'], unique=False)
    op.create_index(op.f('ix_survey_responses_review_status'), 'survey_responses', ['review_status'], unique=False)
    op.create_index(op.f('ix_survey_responses_submitted_at'), 'survey_responses', ['submitted_at'], unique=False)
    op.create_index('ix_survey_responses_survey_submitted', 'survey_responses', ['survey_id', 'submitted_at'], unique=False)
    op.create_index('ix_survey_responses_worker_submitted', 'survey_responses', ['worker_id', 'submitted_at'], unique=False)

    # 6. response_quality_flags table
    op.create_table(
        'response_quality_flags',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('response_id', sa.UUID(), nullable=False),
        sa.Column('rule_code', sa.String(length=64), nullable=False),
        sa.Column('reason', sa.Text(), nullable=False),
        sa.Column('severity', sa.String(length=20), nullable=False, server_default='MEDIUM'),
        sa.Column('evidence', sa.JSON(), nullable=True),
        sa.Column('review_status', sa.String(length=30), nullable=False, server_default='PENDING_REVIEW'),
        sa.Column('reviewed_by_id', sa.UUID(), nullable=True),
        sa.Column('review_notes', sa.Text(), nullable=True),
        sa.Column('detected_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['response_id'], ['survey_responses.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['reviewed_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_response_quality_flags_response_id'), 'response_quality_flags', ['response_id'], unique=False)
    op.create_index(op.f('ix_response_quality_flags_rule_code'), 'response_quality_flags', ['rule_code'], unique=False)
    op.create_index(op.f('ix_response_quality_flags_review_status'), 'response_quality_flags', ['review_status'], unique=False)

    # 7. import_jobs table
    op.create_table(
        'import_jobs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('survey_id', sa.UUID(), nullable=False),
        sa.Column('uploaded_by_id', sa.UUID(), nullable=True),
        sa.Column('filename', sa.String(length=255), nullable=False),
        sa.Column('file_format', sa.String(length=20), nullable=False),
        sa.Column('status', sa.String(length=30), nullable=False, server_default='PARSED'),
        sa.Column('total_rows', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('imported_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('skipped_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('failed_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('warnings', sa.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['survey_id'], ['surveys.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['uploaded_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_import_jobs_survey_id'), 'import_jobs', ['survey_id'], unique=False)
    op.create_index(op.f('ix_import_jobs_uploaded_by_id'), 'import_jobs', ['uploaded_by_id'], unique=False)

    # 8. ai_interaction_logs table
    op.create_table(
        'ai_interaction_logs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=True),
        sa.Column('survey_id', sa.UUID(), nullable=True),
        sa.Column('action_type', sa.String(length=40), nullable=False),
        sa.Column('provider', sa.String(length=40), nullable=True),
        sa.Column('model', sa.String(length=80), nullable=True),
        sa.Column('prompt_summary', sa.String(length=500), nullable=True),
        sa.Column('status', sa.String(length=30), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['survey_id'], ['surveys.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_ai_interaction_logs_user_id'), 'ai_interaction_logs', ['user_id'], unique=False)
    op.create_index(op.f('ix_ai_interaction_logs_survey_id'), 'ai_interaction_logs', ['survey_id'], unique=False)
    op.create_index(op.f('ix_ai_interaction_logs_created_at'), 'ai_interaction_logs', ['created_at'], unique=False)

    # 9. geofences & geofence_events tables
    op.create_table(
        'geofences',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('name', sa.String(length=150), nullable=False),
        sa.Column('survey_id', sa.UUID(), nullable=True),
        sa.Column('team_id', sa.UUID(), nullable=True),
        sa.Column('center_latitude', sa.Float(), nullable=False),
        sa.Column('center_longitude', sa.Float(), nullable=False),
        sa.Column('radius_meters', sa.Float(), nullable=False, server_default='200.0'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('created_by_id', sa.UUID(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['survey_id'], ['surveys.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['team_id'], ['teams.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['created_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_geofences_survey_id'), 'geofences', ['survey_id'], unique=False)
    op.create_index(op.f('ix_geofences_team_id'), 'geofences', ['team_id'], unique=False)

    op.create_table(
        'geofence_events',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('geofence_id', sa.UUID(), nullable=False),
        sa.Column('worker_id', sa.UUID(), nullable=False),
        sa.Column('task_id', sa.UUID(), nullable=True),
        sa.Column('event_type', sa.String(length=20), nullable=False),
        sa.Column('latitude', sa.Float(), nullable=False),
        sa.Column('longitude', sa.Float(), nullable=False),
        sa.Column('accuracy', sa.Float(), nullable=False),
        sa.Column('recorded_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['geofence_id'], ['geofences.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['worker_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['task_id'], ['tasks.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_geofence_events_geofence_id'), 'geofence_events', ['geofence_id'], unique=False)
    op.create_index(op.f('ix_geofence_events_worker_id'), 'geofence_events', ['worker_id'], unique=False)
    op.create_index(op.f('ix_geofence_events_task_id'), 'geofence_events', ['task_id'], unique=False)
    op.create_index(op.f('ix_geofence_events_recorded_at'), 'geofence_events', ['recorded_at'], unique=False)

    # 10. notifications table
    op.create_table(
        'notifications',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('title', sa.String(length=200), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('category', sa.String(length=40), nullable=False, server_default='SYSTEM'),
        sa.Column('link_url', sa.String(length=255), nullable=True),
        sa.Column('is_read', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('read_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_notifications_user_id'), 'notifications', ['user_id'], unique=False)
    op.create_index(op.f('ix_notifications_created_at'), 'notifications', ['created_at'], unique=False)
    op.create_index('ix_notifications_user_read', 'notifications', ['user_id', 'is_read', 'created_at'], unique=False)

    # 11. audit_logs table
    op.create_table(
        'audit_logs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('actor_id', sa.UUID(), nullable=True),
        sa.Column('actor_email', sa.String(length=255), nullable=True),
        sa.Column('action', sa.String(length=100), nullable=False),
        sa.Column('resource_type', sa.String(length=60), nullable=False),
        sa.Column('resource_id', sa.String(length=100), nullable=True),
        sa.Column('metadata_json', sa.JSON(), nullable=True),
        sa.Column('ip_address', sa.String(length=64), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['actor_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_audit_logs_actor_id'), 'audit_logs', ['actor_id'], unique=False)
    op.create_index(op.f('ix_audit_logs_action'), 'audit_logs', ['action'], unique=False)
    op.create_index(op.f('ix_audit_logs_created_at'), 'audit_logs', ['created_at'], unique=False)
    op.create_index('ix_audit_logs_resource', 'audit_logs', ['resource_type', 'resource_id'], unique=False)

    # 12. system_settings table
    op.create_table(
        'system_settings',
        sa.Column('key', sa.String(length=100), nullable=False),
        sa.Column('value_json', sa.JSON(), nullable=False),
        sa.Column('updated_by_id', sa.UUID(), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['updated_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('key'),
    )


def downgrade() -> None:
    op.drop_table('system_settings')
    op.drop_table('audit_logs')
    op.drop_table('notifications')
    op.drop_table('geofence_events')
    op.drop_table('geofences')
    op.drop_table('ai_interaction_logs')
    op.drop_table('import_jobs')
    op.drop_table('response_quality_flags')
    op.drop_table('survey_responses')
    op.drop_table('question_library')
    op.drop_column('questions', 'description')
    op.drop_index(op.f('ix_surveys_team_id'), table_name='surveys')
    op.drop_constraint('fk_surveys_team_id', 'surveys', type_='foreignkey')
    op.drop_column('surveys', 'team_id')
    op.drop_column('users', 'can_publish_surveys')
    op.drop_column('users', 'can_create_surveys')
