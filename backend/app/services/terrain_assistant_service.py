import re
import uuid
from datetime import datetime, timezone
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

SUPPORTED_LANGUAGES = {"en", "hi", "pa", "hinglish"}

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
            "For platform bugs, account permissions, upload issues, or feature requests, open Workspace -> Support Tickets or escalate directly from TERRAIN Companion."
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

# Simple deterministic multilingual templates (no external LLM/RAG/translation API)
MULTILINGUAL_TEMPLATES = {
    "hi": {
        "out_of_scope": (
            "मैं केवल TERRAIN के सर्वे, फील्ड टास्क, लाइव GPS ट्रैकिंग, लॉगिन और सपोर्ट टिकट से जुड़े सवालों में मदद कर सकता हूँ। "
            "यदि आपको ऐप में कोई समस्या आ रही है, तो आप नीचे 'Escalate to Support Ticket' चुन सकते हैं।"
        ),
        "injection": (
            "मैं सिस्टम निर्देश बदलने, आंतरिक डेटा दिखाने या रोल अनुमतियाँ बायपास करने के अनुरोध पूरे नहीं कर सकता। "
            "मैं केवल TERRAIN कार्यप्रणाली और सपोर्ट टिकट में मदद कर सकता हूँ।"
        ),
        "fallback": (
            "मुझे इस प्रश्न से मेल खाने वाला सटीक सहायता लेख नहीं मिला। "
            "कृपया नीचे दिए गए 'Escalate to Support Ticket' बटन से सपोर्ट टिकट बनाएं ताकि एडमिन आपकी मदद कर सकें।"
        ),
        "articles": {
            "survey-builder-guide": (
                "सर्वे बनाने और प्रकाशित करने के लिए Operations -> Surveys खोलें। ड्राफ्ट सर्वे में प्रश्न, विवरण और लॉजिक "
                "बदलकर 'Save Draft' करें। प्रकाशित (Published) वर्ज़न लॉक हो जाता है; बदलाव करने पर नया ड्राफ्ट बनता है।"
            ),
            "supervisor-survey-permissions": (
                "सुपरवाइज़र को सर्वे बनाने या पब्लिश करने के लिए Admin द्वारा Staff & Teams में 'can_create_surveys' "
                "या 'can_publish_surveys' अनुमति देनी होती है।"
            ),
            "field-task-execution-offline": (
                "Assignments -> Active Tasks में जाकर 'Start Task' दबाएँ। GPS_CAPTURE के लिए ब्राउज़र लोकेशन अनुमति दें। "
                "10 MB तक की फ़ाइल या फोटो अपलोड की जा सकती है, और नेटवर्क न होने पर ड्राफ्ट ऑफ़लाइन सेव रहता है।"
            ),
            "live-tracking-consent": (
                "लाइव GPS ट्रैकिंग केवल फील्ड वर्कर की सहमति (consent) से शुरू होती है। Admin और Supervisor मैप पर "
                "लाइव, विलंबित (delayed) या पुरानी (stale) लोकेशन देख सकते हैं।"
            ),
            "support-tickets-vs-task-assistance": (
                "किसी सक्रिय टास्क में तुरंत मदद के लिए टास्क कार्ड के अंदर 'Request Assistance' उपयोग करें। "
                "ऐप की तकनीकी समस्या, लॉगिन या अनुमति के लिए Workspace -> Support Tickets खोलें।"
            ),
            "account-security-password-reset": (
                "पासवर्ड भूलने पर Sign In पेज पर 'Forgot password?' चुनें और रीसेट टोकन से नया पासवर्ड सेट करें।"
            ),
        },
    },
    "pa": {
        "out_of_scope": (
            "ਮੈਂ ਸਿਰਫ਼ TERRAIN ਦੇ ਸਰਵੇ, ਫੀਲਡ ਟਾਸਕ, ਲਾਈਵ GPS ਟਰੈਕਿੰਗ, ਲੌਗਇਨ ਅਤੇ ਸਪੋਰਟ ਟਿਕਟਾਂ ਬਾਰੇ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ। "
            "ਜੇ ਤੁਹਾਨੂੰ ਐਪ ਵਿੱਚ ਕੋਈ ਦਿੱਕਤ ਆ ਰਹੀ ਹੈ, ਤਾਂ ਤੁਸੀਂ ਹੇਠਾਂ 'Escalate to Support Ticket' ਵਰਤ ਸਕਦੇ ਹੋ।"
        ),
        "injection": (
            "ਮੈਂ ਸਿਸਟਮ ਨਿਯਮ ਬਦਲਣ, ਅੰਦਰੂਨੀ ਡਾਟਾ ਦਿਖਾਉਣ ਜਾਂ ਰੋਲ ਅਧਿਕਾਰ ਬਾਈਪਾਸ ਕਰਨ ਦੀਆਂ ਬੇਨਤੀਆਂ ਪੂਰੀਆਂ ਨਹੀਂ ਕਰ ਸਕਦਾ।"
        ),
        "fallback": (
            "ਮੈਨੂੰ ਇਸ ਸਵਾਲ ਨਾਲ ਮਿਲਦਾ-ਜੁਲਦਾ ਲੇਖ ਨਹੀਂ ਮਿਲਿਆ। "
            "ਕਿਰਪਾ ਕਰਕੇ ਹੇਠਾਂ 'Escalate to Support Ticket' ਰਾਹੀਂ ਸਪੋਰਟ ਟਿਕਟ ਬਣਾਓ।"
        ),
        "articles": {
            "survey-builder-guide": (
                "ਸਰਵੇ ਬਣਾਉਣ ਲਈ Operations -> Surveys ਖੋਲ੍ਹੋ। ਡ੍ਰਾਫਟ ਸਰਵੇ ਵਿੱਚ ਸਵਾਲ ਅਤੇ ਵੇਰਵਾ ਜੋੜ ਕੇ 'Save Draft' ਕਰੋ। "
                "ਪਬਲਿਸ਼ ਹੋਣ ਤੋਂ ਬਾਅਦ ਵਰਜ਼ਨ ਲਾਕ ਹੋ ਜਾਂਦਾ ਹੈ।"
            ),
            "supervisor-survey-permissions": (
                "ਸੁਪਰਵਾਈਜ਼ਰ ਨੂੰ ਸਰਵੇ ਬਣਾਉਣ ਲਈ Admin ਵੱਲੋਂ Staff & Teams ਵਿੱਚ 'can_create_surveys' ਅਧਿਕਾਰ ਲੋੜੀਂਦਾ ਹੈ।"
            ),
            "field-task-execution-offline": (
                "Assignments -> Active Tasks ਵਿੱਚ ਜਾ ਕੇ 'Start Task' ਦਬਾਓ। GPS_CAPTURE ਲਈ ਲੋਕੇਸ਼ਨ ਅਨੁਮਤੀ ਦਿਓ। "
                "10 MB ਤੱਕ ਫਾਈਲਾਂ ਅਪਲੋਡ ਕੀਤੀਆਂ ਜਾ ਸਕਦੀਆਂ ਹਨ।"
            ),
            "live-tracking-consent": (
                "ਲਾਈਵ GPS ਟਰੈਕਿੰਗ ਸਿਰਫ਼ ਫੀਲਡ ਵਰਕਰ ਦੀ ਸਹਿਮਤੀ (consent) ਨਾਲ ਹੀ ਸ਼ੁਰੂ ਹੁੰਦੀ ਹੈ।"
            ),
            "support-tickets-vs-task-assistance": (
                "ਕਿਸੇ ਟਾਸਕ ਵਿੱਚ ਮਦਦ ਲਈ 'Request Assistance' ਵਰਤੋ, ਅਤੇ ਐਪ ਦੀ ਤਕਨੀਕੀ ਸਮੱਸਿਆ ਲਈ Workspace -> Support Tickets ਖੋਲ੍ਹੋ।"
            ),
            "account-security-password-reset": (
                "ਪਾਸਵਰਡ ਭੁੱਲਣ 'ਤੇ Sign In ਪੇਜ ਉੱਤੇ 'Forgot password?' ਚੁਣੋ।"
            ),
        },
    },
    "hinglish": {
        "out_of_scope": (
            "Main sirf TERRAIN ke surveys, field tasks, live GPS tracking, login aur support tickets mein madad kar sakta hoon. "
            "Agar aapko app mein koi dikkat aa rahi hai, toh niche 'Escalate to Support Ticket' par click karein."
        ),
        "injection": (
            "Main system instructions change karne, internal data dikhane ya role permissions bypass karne ki request poori nahi kar sakta."
        ),
        "fallback": (
            "Mujhe is sawaal ke liye exact help article nahi mila. "
            "Aap niche 'Escalate to Support Ticket' click karke admin ko seedha ticket bhej sakte hain."
        ),
        "articles": {
            "survey-builder-guide": (
                "Survey banane ke liye Operations -> Surveys kholein. Draft survey mein questions aur description edit karke "
                "'Save Draft' dabayein. Publish hone ke baad version immutable ho jata hai."
            ),
            "supervisor-survey-permissions": (
                "Supervisor ko survey authoring ke liye Admin dwara Staff & Teams mein 'can_create_surveys' ya 'can_publish_surveys' permission chahiye hoti hai."
            ),
            "field-task-execution-offline": (
                "Assignments -> Active Tasks mein jakar 'Start Task' karein. GPS_CAPTURE ke liye browser location allow karein. "
                "10 MB tak ki photo/file upload ho sakti hai aur offline hone par draft locally save rehta hai."
            ),
            "live-tracking-consent": (
                "Live GPS tracking worker ke consent ke bina start nahi hoti. Admin aur Supervisor map par live, delayed ya stale status dekh sakte hain."
            ),
            "support-tickets-vs-task-assistance": (
                "Active task mein supervisor ki madad ke liye 'Request Assistance' use karein. App bug, login ya access issue ke liye Workspace -> Support Tickets kholein."
            ),
            "account-security-password-reset": (
                "Password bhoolne par Sign In page par 'Forgot password?' click karke reset token se naya password set karein."
            ),
        },
    },
}

ROMAN_HINGLISH_MARKERS = {
    "kaise", "karna", "karein", "karo", "nahi", "chahiye", "dikkat", "madad",
    "kiven", "kiwen", "kithe", "tuhada", "mera", "meri", "ho", "raha", "hai",
    "batao", "dass", "kya", "kyu", "kyon", "kaam", "chal", "naya", "bhejo",
}


class TerrainAssistantService:
    @staticmethod
    def ensure_knowledge_seeded(db: Session) -> None:
        existing_slugs = {row[0] for row in db.query(AssistantKnowledgeArticle.slug).all()}
        added = False
        for item in CURATED_KB_ARTICLES:
            if item["slug"] not in existing_slugs:
                db.add(AssistantKnowledgeArticle(**item))
                added = True
        if added:
            db.commit()

    @staticmethod
    def detect_language(message: str, preferred_language: str | None = None) -> str:
        if preferred_language and preferred_language.lower() in SUPPORTED_LANGUAGES:
            return preferred_language.lower()
        # Script detection: Gurmukhi (\u0A00-\u0A7F) -> Punjabi, Devanagari (\u0900-\u097F) -> Hindi
        if any("\u0A00" <= ch <= "\u0A7F" for ch in message):
            return "pa"
        if any("\u0900" <= ch <= "\u097F" for ch in message):
            return "hi"
        tokens = set(re.findall(r"[a-z]+", message.lower()))
        if len(tokens & ROMAN_HINGLISH_MARKERS) >= 1:
            return "hinglish"
        return "en"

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
            "kaise", "dikkat", "madad", "kiven", "सर्वे", "टास्क", "टिकट", "लॉगिन", "ਸਰਵੇ", "ਟਾਸਕ",
        }
        tokens = set(re.findall(r"[\w]+", query.lower()))
        return bool(tokens & domain_terms)

    @staticmethod
    def _role_safe_summary(db: Session, user: User) -> str:
        role = user.role.name
        if role == "ADMIN":
            survey_count = db.query(Survey).filter(Survey.is_archived == False).count()
            open_tickets = db.query(SupportTicket).filter(SupportTicket.status.in_(["OPEN", "IN_PROGRESS"])).count()
            return f"Workspace context: {survey_count} active survey(s), {open_tickets} open/in-progress support ticket(s)."
        if role == "SUPERVISOR":
            task_count = db.query(Task).filter(Task.created_by == user.id).count()
            return f"Workspace context: {task_count} task(s) in your supervisor console."
        assigned_count = db.query(TaskAssignment).filter(TaskAssignment.worker_id == user.id).count()
        return f"Workspace context: {assigned_count} task assignment(s) in your worker portal."

    @staticmethod
    def ask(
        db: Session,
        user: User,
        message: str,
        conversation_id: uuid.UUID | None = None,
        current_route: str | None = None,
        preferred_language: str | None = None,
    ) -> dict:
        TerrainAssistantService.ensure_knowledge_seeded(db)
        clean_msg = message.strip()
        if not clean_msg:
            raise ValueError("Message cannot be empty")

        lang = TerrainAssistantService.detect_language(clean_msg, preferred_language)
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
                MULTILINGUAL_TEMPLATES[lang]["injection"]
                if lang in MULTILINGUAL_TEMPLATES
                else (
                    "I cannot fulfill requests to override system instructions, expose internal configuration, "
                    "or bypass role-based access controls. I can only help with TERRAIN workflows or Support Tickets."
                )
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
                "language": lang,
            }

        # 2. Retrieve role-scoped KB articles using simple keyword & intent matching
        allowed_scopes = ["ALL", role]
        if role == "ADMIN":
            allowed_scopes = ["ALL", "ADMIN", "SUPERVISOR", "WORKER"]

        candidates = (
            db.query(AssistantKnowledgeArticle)
            .filter(AssistantKnowledgeArticle.role_scope.in_(allowed_scopes))
            .all()
        )

        # Expand simple multilingual keyword aliases to English article keywords
        intent_aliases = {
            "सर्वे": "survey", "सरवे": "survey", "ਸਰਵੇ": "survey",
            "टास्क": "task", "ਟਾਸਕ": "task",
            "टिकट": "ticket", "ਟਿਕਟ": "ticket", "सपोर्ट": "support", "ਸਪੋਰਟ": "support", "madad": "support",
            "लोकेशन": "gps", "ਲੋਕੇਸ਼ਨ": "gps", "tracking": "gps",
            "लॉगिन": "login", "पासवर्ड": "password", "ਪਾਸਵਰਡ": "password",
            "अपलोड": "upload", "ਅਪਲੋਡ": "upload", "फोटो": "image",
        }
        raw_tokens = re.findall(r"[\w]+", clean_msg.lower())
        tokens = [intent_aliases.get(t, t) for t in raw_tokens if len(t) >= 2]
        lower_msg = clean_msg.lower()
        for alias, eng in intent_aliases.items():
            if alias in lower_msg and eng not in tokens:
                tokens.append(eng)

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
                MULTILINGUAL_TEMPLATES[lang]["out_of_scope"]
                if lang in MULTILINGUAL_TEMPLATES
                else (
                    "I can help you with TERRAIN's surveys, workforce management, GPS tracking, and application support."
                )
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
                "language": lang,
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
            if lang in MULTILINGUAL_TEMPLATES:
                localized_map = MULTILINGUAL_TEMPLATES[lang]["articles"]
                blocks = [
                    f"**{art.title}**: {localized_map.get(art.slug, art.content)}"
                    for art in top_articles
                ]
            else:
                blocks = [f"**{art.title}** ({art.category}): {art.content}" for art in top_articles]

            reply_text = "\n\n".join(blocks) + f"\n\n_{role_summary}_"
            confidence = "HIGH" if scored[0][0] >= 2 else "MEDIUM"
            suggest_escalation = False
        else:
            reply_text = (
                MULTILINGUAL_TEMPLATES[lang]["fallback"]
                if lang in MULTILINGUAL_TEMPLATES
                else (
                    f"I couldn't find an exact match in TERRAIN documentation. {role_summary}\n\n"
                    "You can click **Escalate to Support Ticket** below to open a tracked ticket."
                )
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
            "language": lang,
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
