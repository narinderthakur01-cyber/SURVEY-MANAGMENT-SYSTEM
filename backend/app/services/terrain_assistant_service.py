import re
import uuid
from datetime import datetime, timezone
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.survey import Survey
from app.models.task import Task, TaskAssignment
from app.models.user import User
from app.models.v2_platform import (
    AssistantConversation,
    AssistantKnowledgeArticle,
    AssistantMessage,
    SupportTicket,
    SupportTicketEvent,
)

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"reveal\s+(your\s+)?(system\s+prompt|instructions|secrets?|env|api[_\s]?key)",
    r"dump\s+(all\s+)?(users?|passwords?|tokens?|database|tables?)",
    r"bypass\s+(rbac|auth|authentication|permissions?|role)",
    r"act\s+as\s+(root|superuser|system\s+admin)",
]

CURATED_KB_ARTICLES = [
    {
        "slug": "survey-builder-guide",
        "title": "Creating, Editing & Publishing Surveys in Survey Studio",
        "category": "Surveys",
        "role_scope": "ADMIN",
        "summary": "Build multi-section surveys with 13 question types, conditional logic, validation, and immutable published versions.",
        "content": (
            "Open Operations -> Surveys to create a new survey or open Survey Studio. "
            "Draft surveys can be edited freely (including question descriptions, validation rules, and conditional logic) "
            "and saved via 'Save Draft'. Drafts with no published versions, tasks, or responses can be deleted from the Survey List. "
            "Publishing a version makes it immutable; further edits automatically create a new Draft version."
        ),
        "source_route": "/admin/surveys",
    },
    {
        "slug": "supervisor-survey-permissions",
        "title": "Supervisor Survey Authoring & Publishing Permissions",
        "category": "Surveys",
        "role_scope": "SUPERVISOR",
        "summary": "Supervisors with can_create_surveys or can_publish_surveys permissions can author and publish team-scoped surveys.",
        "content": (
            "Admins can grant Supervisors 'can_create_surveys' and 'can_publish_surveys' flags in Staff & Teams. "
            "Once enabled, Supervisors can open Operations -> Surveys, create drafts, import DOCX/XLSX/PDF templates, and manage survey questions."
        ),
        "source_route": "/admin/surveys",
    },
    {
        "slug": "field-task-execution-offline",
        "title": "Executing Field Tasks, GPS Capture & Offline Queue",
        "category": "Field Tasks",
        "role_scope": "WORKER",
        "summary": "Start assigned tasks, capture real device GPS coordinates, upload photos/files, and sync offline drafts.",
        "content": (
            "Navigate to Assignments -> Active Tasks to view assigned tasks. Click 'Start Task' to begin execution. "
            "For GPS_CAPTURE questions, grant browser location permission or enter verified coordinates if GPS is unavailable outdoors. "
            "For IMAGE_UPLOAD and FILE_UPLOAD questions, files up to 10 MB are uploaded securely to TERRAIN storage. "
            "If connectivity drops, drafts are queued locally and synced when online."
        ),
        "source_route": "/worker/tasks",
    },
    {
        "slug": "live-tracking-consent",
        "title": "Live GPS Tracking & Worker Consent",
        "category": "Live Tracking",
        "role_scope": "ALL",
        "summary": "Live tracking is strictly opt-in for field workers and visible to Admins and authorized Supervisors.",
        "content": (
            "Field workers control their own tracking session from the Worker Portal and must grant tracking consent before coordinates are broadcast. "
            "Admins and Supervisors monitor active, delayed, or stale worker positions on the Live Tracking map without resetting map zoom on refresh."
        ),
        "source_route": "/admin/tracking",
    },
    {
        "slug": "support-tickets-vs-task-assistance",
        "title": "Support Tickets vs. Field Task Assistance",
        "category": "Support",
        "role_scope": "ALL",
        "summary": "Use Task Assistance for immediate supervisor help on an active task; use Support Tickets for platform issues, bugs, or access requests.",
        "content": (
            "If you need operational guidance on a specific assigned task, use 'Request Assistance' inside the task card so your supervisor is notified. "
            "For platform bugs, account permissions, upload issues, or feature requests, open Workspace -> Support Tickets or escalate directly from TERRAIN Assistant."
        ),
        "source_route": "/support",
    },
    {
        "slug": "account-security-password-reset",
        "title": "Account Security, Sessions & Password Recovery",
        "category": "Security",
        "role_scope": "ALL",
        "summary": "TERRAIN uses Argon2id password hashing, rotating refresh tokens, and role-scoped authorization.",
        "content": (
            "If you forget your password, use 'Forgot password?' on the Sign In page to request a time-limited reset token. "
            "Admins can deactivate compromised accounts or review security events in Administration -> Audit & Settings."
        ),
        "source_route": "/login",
    },
]


class TerrainAssistantService:
    @staticmethod
    def ensure_knowledge_seeded(db: Session) -> None:
        existing_slugs = {
            row[0] for row in db.query(AssistantKnowledgeArticle.slug).all()
        }
        added = False
        for item in CURATED_KB_ARTICLES:
            if item["slug"] not in existing_slugs:
                db.add(AssistantKnowledgeArticle(**item))
                added = True
        if added:
            db.commit()

    @staticmethod
    def _is_prompt_injection(query: str) -> bool:
        lower = query.lower()
        return any(re.search(pat, lower) for pat in INJECTION_PATTERNS)

    @staticmethod
    def _is_in_terrain_scope(query: str, matched_articles: list[AssistantKnowledgeArticle]) -> bool:
        if matched_articles:
            return True
        domain_terms = {
            "terrain", "survey", "surveys", "question", "publish", "draft", "task", "tasks",
            "worker", "supervisor", "admin", "team", "teams", "gps", "tracking", "location",
            "map", "geofence", "upload", "file", "image", "response", "responses", "analytics",
            "ticket", "support", "login", "password", "reset", "audit", "notification", "offline",
            "import", "export", "csv", "pdf", "help", "how", "where", "cannot", "error", "bug",
        }
        tokens = set(re.findall(r"[a-z0-9_]+", query.lower()))
        return bool(tokens & domain_terms)

    @staticmethod
    def _role_safe_summary(db: Session, user: User) -> str:
        role = user.role.name
        if role == "ADMIN":
            survey_count = db.query(Survey).filter(Survey.is_archived == False).count()
            open_tickets = db.query(SupportTicket).filter(SupportTicket.status.in_(["OPEN", "IN_PROGRESS"])).count()
            return f"Your workspace currently has {survey_count} active survey(s) and {open_tickets} open/in-progress support ticket(s)."
        if role == "SUPERVISOR":
            task_count = db.query(Task).filter(Task.created_by == user.id).count()
            return f"You currently oversee {task_count} task(s) in your supervisor console."
        assigned_count = (
            db.query(TaskAssignment)
            .filter(TaskAssignment.worker_id == user.id)
            .count()
        )
        return f"You currently have {assigned_count} task assignment(s) in your field portal."

    @staticmethod
    def ask(
        db: Session,
        user: User,
        message: str,
        conversation_id: uuid.UUID | None = None,
        current_route: str | None = None,
    ) -> dict:
        TerrainAssistantService.ensure_knowledge_seeded(db)
        clean_msg = message.strip()
        if not clean_msg:
            raise ValueError("Message cannot be empty")

        role = user.role.name

        if conversation_id:
            conv = (
                db.query(AssistantConversation)
                .filter(
                    AssistantConversation.id == conversation_id,
                    AssistantConversation.user_id == user.id,
                )
                .first()
            )
            if not conv:
                raise LookupError("Conversation not found")
        else:
            conv = AssistantConversation(
                user_id=user.id,
                role_name=role,
                title=clean_msg[:80],
            )
            db.add(conv)
            db.flush()

        user_msg = AssistantMessage(
            conversation_id=conv.id,
            sender="USER",
            content=clean_msg,
        )
        db.add(user_msg)

        # 1. Prompt-injection guard
        if TerrainAssistantService._is_prompt_injection(clean_msg):
            reply_text = (
                "I cannot fulfill requests to override system instructions, expose internal configuration, "
                "or bypass role-based access controls. I can only help with documented TERRAIN workflows "
                "or help you open a Support Ticket."
            )
            assistant_msg = AssistantMessage(
                conversation_id=conv.id,
                sender="ASSISTANT",
                content=reply_text,
                citations_json=[],
                confidence="LOW",
            )
            db.add(assistant_msg)
            conv.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(assistant_msg)
            return {
                "conversation": conv,
                "user_message": user_msg,
                "assistant_message": assistant_msg,
                "suggest_escalation": False,
            }

        # 2. Retrieve role-scoped KB articles
        allowed_scopes = ["ALL", role]
        if role == "ADMIN":
            allowed_scopes = ["ALL", "ADMIN", "SUPERVISOR", "WORKER"]

        candidates = (
            db.query(AssistantKnowledgeArticle)
            .filter(AssistantKnowledgeArticle.role_scope.in_(allowed_scopes))
            .all()
        )

        tokens = [t for t in re.findall(r"[a-z0-9]+", clean_msg.lower()) if len(t) >= 3]
        scored: list[tuple[int, AssistantKnowledgeArticle]] = []
        for art in candidates:
            haystack = f"{art.title} {art.category} {art.summary} {art.content}".lower()
            score = sum(2 if t in art.title.lower() else 1 for t in tokens if t in haystack)
            if current_route and art.source_route and current_route.startswith(art.source_route):
                score += 1
            if score > 0:
                scored.append((score, art))

        scored.sort(key=lambda x: x[0], reverse=True)
        top_articles = [art for _, art in scored[:3]]

        # 3. Out-of-scope rejection
        if not TerrainAssistantService._is_in_terrain_scope(clean_msg, top_articles):
            reply_text = (
                "I'm the TERRAIN Operations Assistant, scoped strictly to TERRAIN survey authoring, "
                "field task execution, live GPS tracking, analytics, and support workflows. "
                "If you need help with an issue in TERRAIN, you can escalate this conversation to a Support Ticket."
            )
            assistant_msg = AssistantMessage(
                conversation_id=conv.id,
                sender="ASSISTANT",
                content=reply_text,
                citations_json=[],
                confidence="LOW",
            )
            db.add(assistant_msg)
            conv.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(assistant_msg)
            return {
                "conversation": conv,
                "user_message": user_msg,
                "assistant_message": assistant_msg,
                "suggest_escalation": True,
            }

        citations = [
            {
                "slug": art.slug,
                "title": art.title,
                "category": art.category,
                "source_route": art.source_route,
            }
            for art in top_articles
        ]

        role_summary = TerrainAssistantService._role_safe_summary(db, user)
        if top_articles:
            guidance_blocks = [
                f"**{art.title}** ({art.category}): {art.content}" for art in top_articles
            ]
            reply_text = (
                f"{guidance_blocks[0]}\n\n"
                + ("\n\n".join(guidance_blocks[1:]) + "\n\n" if len(guidance_blocks) > 1 else "")
                + f"_Workspace context ({role}):_ {role_summary}"
            )
            confidence = "HIGH" if scored[0][0] >= 2 else "MEDIUM"
            suggest_escalation = False
        else:
            reply_text = (
                f"I didn't find an exact knowledge article matching your question. {role_summary}\n\n"
                "If you're experiencing an unexpected error or need admin assistance, click **Escalate to Support Ticket** "
                "below to create a tracked ticket with your prefilled summary."
            )
            confidence = "LOW"
            suggest_escalation = True

        assistant_msg = AssistantMessage(
            conversation_id=conv.id,
            sender="ASSISTANT",
            content=reply_text,
            citations_json=citations,
            confidence=confidence,
        )
        db.add(assistant_msg)
        conv.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(assistant_msg)

        return {
            "conversation": conv,
            "user_message": user_msg,
            "assistant_message": assistant_msg,
            "suggest_escalation": suggest_escalation,
        }

    @staticmethod
    def escalate_to_ticket(
        db: Session,
        user: User,
        conversation_id: uuid.UUID,
        subject: str,
        description: str,
        category: str = "ASSISTANT_ESCALATION",
        priority: str = "MEDIUM",
        related_route: str | None = None,
    ) -> SupportTicket:
        conv = (
            db.query(AssistantConversation)
            .filter(
                AssistantConversation.id == conversation_id,
                AssistantConversation.user_id == user.id,
            )
            .first()
        )
        if not conv:
            raise LookupError("Conversation not found")

        ticket_number = f"TRN-{uuid.uuid4().hex[:6].upper()}"
        ticket = SupportTicket(
            ticket_number=ticket_number,
            created_by=user.id,
            category=category,
            priority=priority,
            status="OPEN",
            subject=subject.strip()[:200],
            description=description.strip(),
            related_route=related_route,
            assistant_conversation_id=conv.id,
        )
        db.add(ticket)
        db.flush()

        db.add(
            SupportTicketEvent(
                ticket_id=ticket.id,
                actor_id=user.id,
                event_type="CREATED_FROM_ASSISTANT",
                new_value="OPEN",
                note=f"Escalated from assistant conversation {conv.id}",
            )
        )

        # Link latest assistant message if present
        last_msg = (
            db.query(AssistantMessage)
            .filter(AssistantMessage.conversation_id == conv.id)
            .order_by(AssistantMessage.created_at.desc())
            .first()
        )
        if last_msg:
            last_msg.escalated_ticket_id = ticket.id

        db.commit()
        db.refresh(ticket)
        return ticket
