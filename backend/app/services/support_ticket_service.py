import uuid
from datetime import datetime, timezone
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.models.governance import Notification
from app.models.user import User
from app.models.v2_platform import (
    SupportTicket,
    SupportTicketEvent,
    SupportTicketMessage,
)


VALID_TICKET_STATUSES = {"OPEN", "IN_PROGRESS", "WAITING_ON_USER", "RESOLVED", "CLOSED"}
VALID_TICKET_PRIORITIES = {"LOW", "MEDIUM", "HIGH", "URGENT"}


class SupportTicketService:
    @staticmethod
    def create_ticket(
        db: Session,
        creator: User,
        subject: str,
        description: str,
        category: str = "GENERAL",
        priority: str = "MEDIUM",
        related_route: str | None = None,
        related_task_id: uuid.UUID | None = None,
        related_survey_id: uuid.UUID | None = None,
    ) -> SupportTicket:
        clean_priority = priority.upper() if priority.upper() in VALID_TICKET_PRIORITIES else "MEDIUM"
        ticket_number = f"TRN-{uuid.uuid4().hex[:6].upper()}"

        ticket = SupportTicket(
            ticket_number=ticket_number,
            created_by=creator.id,
            category=category.upper()[:60],
            priority=clean_priority,
            status="OPEN",
            subject=subject.strip()[:200],
            description=description.strip(),
            related_route=related_route,
            related_task_id=related_task_id,
            related_survey_id=related_survey_id,
        )
        db.add(ticket)
        db.flush()

        db.add(
            SupportTicketEvent(
                ticket_id=ticket.id,
                actor_id=creator.id,
                event_type="CREATED",
                new_value="OPEN",
                note=f"Ticket {ticket_number} submitted by {creator.full_name}",
            )
        )
        db.commit()
        db.refresh(ticket)
        return ticket

    @staticmethod
    def list_tickets(
        db: Session,
        user: User,
        status_filter: str | None = None,
        priority_filter: str | None = None,
        category_filter: str | None = None,
        search: str | None = None,
        skip: int = 0,
        limit: int = 50,
    ) -> tuple[list[SupportTicket], int]:
        query = db.query(SupportTicket).options(
            joinedload(SupportTicket.creator),
            joinedload(SupportTicket.assignee),
        )
        if user.role.name != "ADMIN":
            query = query.filter(SupportTicket.created_by == user.id)

        if status_filter and status_filter != "ALL":
            query = query.filter(SupportTicket.status == status_filter.upper())
        if priority_filter and priority_filter != "ALL":
            query = query.filter(SupportTicket.priority == priority_filter.upper())
        if category_filter and category_filter != "ALL":
            query = query.filter(SupportTicket.category == category_filter.upper())
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    SupportTicket.ticket_number.ilike(term),
                    SupportTicket.subject.ilike(term),
                    SupportTicket.description.ilike(term),
                )
            )

        total = query.count()
        items = (
            query.order_by(SupportTicket.updated_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
        return items, total

    @staticmethod
    def get_ticket_detail(db: Session, user: User, ticket_id: uuid.UUID) -> SupportTicket:
        ticket = (
            db.query(SupportTicket)
            .options(
                joinedload(SupportTicket.creator),
                joinedload(SupportTicket.assignee),
                joinedload(SupportTicket.messages).joinedload(SupportTicketMessage.sender),
                joinedload(SupportTicket.events).joinedload(SupportTicketEvent.actor),
            )
            .filter(SupportTicket.id == ticket_id)
            .first()
        )
        if not ticket:
            raise LookupError("Support ticket not found")
        if user.role.name != "ADMIN" and ticket.created_by != user.id:
            raise PermissionError("Not authorized to view this support ticket")
        return ticket

    @staticmethod
    def add_message(
        db: Session,
        user: User,
        ticket_id: uuid.UUID,
        body: str,
        is_internal_note: bool = False,
    ) -> SupportTicketMessage:
        ticket = SupportTicketService.get_ticket_detail(db, user, ticket_id)
        if is_internal_note and user.role.name != "ADMIN":
            raise PermissionError("Only admins can add internal notes")

        msg = SupportTicketMessage(
            ticket_id=ticket.id,
            sender_id=user.id,
            is_internal_note=is_internal_note,
            body=body.strip(),
        )
        db.add(msg)

        ticket.updated_at = datetime.now(timezone.utc)
        if user.role.name == "ADMIN" and not is_internal_note and ticket.created_by != user.id:
            db.add(
                Notification(
                    user_id=ticket.created_by,
                    title=f"Reply on Ticket {ticket.ticket_number}",
                    message=f"Admin replied to '{ticket.subject}'.",
                    category="SUPPORT",
                    link_url=f"/support?ticket={ticket.id}",
                )
            )
        db.commit()
        db.refresh(msg)
        return msg

    @staticmethod
    def update_ticket_admin(
        db: Session,
        admin: User,
        ticket_id: uuid.UUID,
        new_status: str | None = None,
        new_priority: str | None = None,
        assigned_to: uuid.UUID | None = None,
        clear_assignee: bool = False,
    ) -> SupportTicket:
        ticket = SupportTicketService.get_ticket_detail(db, admin, ticket_id)
        now = datetime.now(timezone.utc)

        if new_status:
            up_status = new_status.upper()
            if up_status not in VALID_TICKET_STATUSES:
                raise ValueError(f"Invalid status '{new_status}'")
            if up_status != ticket.status:
                db.add(
                    SupportTicketEvent(
                        ticket_id=ticket.id,
                        actor_id=admin.id,
                        event_type="STATUS_CHANGED",
                        old_value=ticket.status,
                        new_value=up_status,
                    )
                )
                ticket.status = up_status
                if up_status == "RESOLVED":
                    ticket.resolved_at = now
                elif up_status == "CLOSED":
                    ticket.closed_at = now
                if ticket.created_by != admin.id:
                    db.add(
                        Notification(
                            user_id=ticket.created_by,
                            title=f"Ticket {ticket.ticket_number} -> {up_status}",
                            message=f"Status updated for '{ticket.subject}'.",
                            category="SUPPORT",
                            link_url=f"/support?ticket={ticket.id}",
                        )
                    )

        if new_priority:
            up_prio = new_priority.upper()
            if up_prio not in VALID_TICKET_PRIORITIES:
                raise ValueError(f"Invalid priority '{new_priority}'")
            if up_prio != ticket.priority:
                db.add(
                    SupportTicketEvent(
                        ticket_id=ticket.id,
                        actor_id=admin.id,
                        event_type="PRIORITY_CHANGED",
                        old_value=ticket.priority,
                        new_value=up_prio,
                    )
                )
                ticket.priority = up_prio

        if clear_assignee:
            if ticket.assigned_to is not None:
                db.add(
                    SupportTicketEvent(
                        ticket_id=ticket.id,
                        actor_id=admin.id,
                        event_type="UNASSIGNED",
                        old_value=str(ticket.assigned_to),
                    )
                )
                ticket.assigned_to = None
        elif assigned_to is not None and assigned_to != ticket.assigned_to:
            assignee = db.query(User).filter(User.id == assigned_to).first()
            if not assignee:
                raise ValueError("Assignee user not found")
            db.add(
                SupportTicketEvent(
                    ticket_id=ticket.id,
                    actor_id=admin.id,
                    event_type="ASSIGNED",
                    old_value=str(ticket.assigned_to) if ticket.assigned_to else None,
                    new_value=assignee.full_name,
                )
            )
            ticket.assigned_to = assigned_to

        ticket.updated_at = now
        db.commit()
        db.refresh(ticket)
        return ticket

    @staticmethod
    def get_analytics(db: Session) -> dict:
        total = db.query(SupportTicket).count()
        status_rows = (
            db.query(SupportTicket.status, func.count(SupportTicket.id))
            .group_by(SupportTicket.status)
            .all()
        )
        priority_rows = (
            db.query(SupportTicket.priority, func.count(SupportTicket.id))
            .group_by(SupportTicket.priority)
            .all()
        )
        category_rows = (
            db.query(SupportTicket.category, func.count(SupportTicket.id))
            .group_by(SupportTicket.category)
            .all()
        )
        resolved_tickets = (
            db.query(SupportTicket)
            .filter(SupportTicket.resolved_at.isnot(None))
            .all()
        )
        avg_hours = None
        if resolved_tickets:
            durations = [
                (t.resolved_at - t.created_at).total_seconds() / 3600.0
                for t in resolved_tickets
                if t.resolved_at and t.created_at
            ]
            if durations:
                avg_hours = round(sum(durations) / len(durations), 2)

        return {
            "total_tickets": total,
            "by_status": {k: v for k, v in status_rows},
            "by_priority": {k: v for k, v in priority_rows},
            "by_category": {k: v for k, v in category_rows},
            "avg_resolution_hours": avg_hours,
        }
