from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth,
    users,
    teams,
    roles,
    surveys,
    tasks,
    tracking,
    question_library,
    imports,
    ai,
    responses,
    analytics,
    workforce,
    governance,
    uploads,
    assistant,
    support,
)

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(teams.router)
api_router.include_router(roles.router)
api_router.include_router(surveys.router)
api_router.include_router(question_library.router)
api_router.include_router(imports.router)
api_router.include_router(ai.router)
api_router.include_router(tasks.router)
api_router.include_router(tracking.router)
api_router.include_router(responses.router)
api_router.include_router(analytics.router)
api_router.include_router(workforce.router)
api_router.include_router(governance.router)
api_router.include_router(uploads.router)
api_router.include_router(assistant.router)
api_router.include_router(support.router)
