import uuid
from datetime import datetime, timezone
from typing import Any
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.governance import Geofence, GeofenceEvent, Notification
from app.models.task import Task, TaskStatus
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.tracking import WorkerLocation
from app.models.user import User
from app.services.response_service import haversine_km


class WorkforceService:
    @staticmethod
    def recommend_workers(
        db: Session,
        current_user: User,
        team_id: uuid.UUID | None = None,
        target_latitude: float | None = None,
        target_longitude: float | None = None,
    ) -> list[dict[str, Any]]:
        if not current_user.role or current_user.role.name not in {"ADMIN", "SUPERVISOR"}:
            raise HTTPException(status_code=403, detail="Only Admin or Supervisor can view worker recommendations")

        # Determine eligible worker IDs
        if current_user.role.name == "SUPERVISOR":
            sup_teams = db.query(Team).filter(Team.supervisor_id == current_user.id).all()
            allowed_team_ids = [t.id for t in sup_teams]
            if team_id and team_id not in allowed_team_ids:
                raise HTTPException(status_code=403, detail="Cannot recommend workers outside your supervised teams")
            target_teams = [team_id] if team_id else allowed_team_ids
            if not target_teams:
                return []
            member_ids = [
                m.user_id
                for m in db.query(TeamMember.user_id).filter(TeamMember.team_id.in_(target_teams)).all()
            ]
            workers = (
                db.query(User)
                .filter(User.id.in_(member_ids), User.is_active.is_(True))
                .all()
                if member_ids
                else []
            )
        else:
            if team_id:
                member_ids = [
                    m.user_id
                    for m in db.query(TeamMember.user_id).filter(TeamMember.team_id == team_id).all()
                ]
                workers = (
                    db.query(User)
                    .filter(User.id.in_(member_ids), User.is_active.is_(True))
                    .all()
                    if member_ids
                    else []
                )
            else:
                from app.models.role import Role
                worker_role = db.query(Role).filter(Role.name == "WORKER").first()
                workers = (
                    db.query(User)
                    .filter(User.role_id == worker_role.id, User.is_active.is_(True))
                    .all()
                    if worker_role
                    else []
                )

        recommendations = []
        active_statuses = {TaskStatus.ASSIGNED.value, TaskStatus.ACCEPTED.value, TaskStatus.IN_PROGRESS.value}
        for w in workers:
            open_tasks = (
                db.query(Task)
                .filter(Task.assigned_worker_id == w.id, Task.status.in_(active_statuses))
                .count()
            )
            completed_tasks = (
                db.query(Task)
                .filter(Task.assigned_worker_id == w.id, Task.status == TaskStatus.COMPLETED.value)
                .count()
            )
            latest_loc = (
                db.query(WorkerLocation)
                .filter(WorkerLocation.worker_id == w.id)
                .order_by(WorkerLocation.recorded_at.desc())
                .first()
            )

            score = max(0, 100 - open_tasks * 15)
            reasons = [f"{open_tasks} active task(s)", f"{completed_tasks} completed"]
            distance_km = None
            if target_latitude is not None and target_longitude is not None and latest_loc:
                distance_km = round(
                    haversine_km(latest_loc.latitude, latest_loc.longitude, target_latitude, target_longitude), 2
                )
                score += max(0, int(30 - distance_km * 2))
                reasons.append(f"{distance_km} km from target")

            recommendations.append({
                "worker_id": str(w.id),
                "worker_name": w.full_name,
                "email": w.email,
                "active_workload": open_tasks,
                "completed_count": completed_tasks,
                "distance_km": distance_km,
                "recommendation_score": score,
                "reasons": reasons,
            })

        recommendations.sort(key=lambda x: -x["recommendation_score"])
        return recommendations

    @staticmethod
    def suggest_route(
        db: Session,
        current_user: User,
        worker_id: uuid.UUID | None = None,
        start_lat: float | None = None,
        start_lon: float | None = None,
    ) -> dict[str, Any]:
        target_worker_id = worker_id or current_user.id
        if current_user.role.name == "WORKER" and target_worker_id != current_user.id:
            raise HTTPException(status_code=403, detail="Workers can only plan routes for their own tasks")

        active_statuses = {TaskStatus.ASSIGNED.value, TaskStatus.ACCEPTED.value, TaskStatus.IN_PROGRESS.value}
        tasks = (
            db.query(Task)
            .filter(
                Task.assigned_worker_id == target_worker_id,
                Task.status.in_(active_statuses),
                Task.target_latitude.isnot(None),
                Task.target_longitude.isnot(None),
            )
            .all()
        )
        if not tasks:
            return {
                "note": "Suggested heuristic visit order (nearest-neighbor). No active geolocated tasks found.",
                "stops": [],
                "total_estimated_km": 0.0,
            }

        cur_lat = start_lat if start_lat is not None else tasks[0].target_latitude
        cur_lon = start_lon if start_lon is not None else tasks[0].target_longitude
        remaining = list(tasks)
        ordered = []
        total_km = 0.0

        while remaining:
            nearest = min(
                remaining,
                key=lambda t: haversine_km(cur_lat, cur_lon, t.target_latitude, t.target_longitude),
            )
            leg_km = haversine_km(cur_lat, cur_lon, nearest.target_latitude, nearest.target_longitude)
            total_km += leg_km
            ordered.append({
                "stop_order": len(ordered) + 1,
                "task_id": str(nearest.id),
                "title": nearest.title,
                "location_name": nearest.location_name,
                "latitude": nearest.target_latitude,
                "longitude": nearest.target_longitude,
                "distance_from_previous_km": round(leg_km, 2),
                "priority": nearest.priority,
            })
            cur_lat, cur_lon = nearest.target_latitude, nearest.target_longitude
            remaining.remove(nearest)

        return {
            "note": "Suggested heuristic visit order (nearest-neighbor); verify local road conditions.",
            "stops": ordered,
            "total_estimated_km": round(total_km, 2),
        }

    @staticmethod
    def create_geofence(
        db: Session,
        current_user: User,
        name: str,
        center_latitude: float,
        center_longitude: float,
        radius_meters: float,
        survey_id: uuid.UUID | None = None,
        team_id: uuid.UUID | None = None,
    ) -> Geofence:
        if current_user.role.name not in {"ADMIN", "SUPERVISOR"}:
            raise HTTPException(status_code=403, detail="Only Admin or Supervisor can configure geofences")
        if current_user.role.name == "SUPERVISOR" and team_id:
            team = db.query(Team).filter(Team.id == team_id, Team.supervisor_id == current_user.id).first()
            if not team:
                raise HTTPException(status_code=403, detail="Cannot create geofence for another supervisor's team")

        gf = Geofence(
            name=name.strip(),
            survey_id=survey_id,
            team_id=team_id,
            center_latitude=center_latitude,
            center_longitude=center_longitude,
            radius_meters=max(50.0, min(50000.0, radius_meters)),
            is_active=True,
            created_by_id=current_user.id,
        )
        db.add(gf)
        db.commit()
        db.refresh(gf)
        return gf

    @staticmethod
    def evaluate_geofences_for_location(
        db: Session,
        worker: User,
        task: Task,
        latitude: float,
        longitude: float,
        accuracy: float,
    ) -> list[GeofenceEvent]:
        geofences = db.query(Geofence).filter(Geofence.is_active.is_(True)).all()
        events: list[GeofenceEvent] = []
        for gf in geofences:
            if gf.team_id and task.team_id and gf.team_id != task.team_id:
                continue
            dist_m = haversine_km(latitude, longitude, gf.center_latitude, gf.center_longitude) * 1000.0
            # Account for GPS uncertainty (effective buffer up to 50m)
            effective_radius = gf.radius_meters + min(accuracy, 50.0)
            is_inside = dist_m <= effective_radius

            last_event = (
                db.query(GeofenceEvent)
                .filter(GeofenceEvent.geofence_id == gf.id, GeofenceEvent.worker_id == worker.id)
                .order_by(GeofenceEvent.recorded_at.desc())
                .first()
            )
            prev_inside = (last_event.event_type == "ENTER") if last_event else False

            if is_inside and not prev_inside:
                ev = GeofenceEvent(
                    geofence_id=gf.id,
                    worker_id=worker.id,
                    task_id=task.id,
                    event_type="ENTER",
                    latitude=latitude,
                    longitude=longitude,
                    accuracy=accuracy,
                )
                db.add(ev)
                events.append(ev)
                if task.team and task.team.supervisor_id:
                    db.add(
                        Notification(
                            user_id=task.team.supervisor_id,
                            title=f"Geofence Entry: {gf.name}",
                            message=f"{worker.full_name} entered '{gf.name}' during task '{task.title}'.",
                            category="GEOFENCE",
                            link_url="/admin/tracking",
                        )
                    )
            elif not is_inside and prev_inside:
                ev = GeofenceEvent(
                    geofence_id=gf.id,
                    worker_id=worker.id,
                    task_id=task.id,
                    event_type="EXIT",
                    latitude=latitude,
                    longitude=longitude,
                    accuracy=accuracy,
                )
                db.add(ev)
                events.append(ev)
        return events
