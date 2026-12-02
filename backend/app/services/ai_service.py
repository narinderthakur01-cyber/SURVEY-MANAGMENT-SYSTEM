import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any
import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.governance import AIInteractionLog


class AIProviderService:
    @staticmethod
    def get_status() -> dict[str, Any]:
        configured = bool(settings.AI_PROVIDER.strip() and settings.AI_API_KEY.strip())
        return {
            "configured": configured,
            "provider": settings.AI_PROVIDER.strip().lower() if configured else None,
            "model": settings.AI_MODEL.strip() or None if configured else None,
            "max_requests_per_hour": settings.AI_MAX_REQUESTS_PER_HOUR,
        }

    @staticmethod
    def _ensure_configured_and_rate_limit(db: Session, user_id: uuid.UUID) -> tuple[str, str, str]:
        provider = settings.AI_PROVIDER.strip().lower()
        api_key = settings.AI_API_KEY.strip()
        if not provider or not api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="AI provider is not configured. Set AI_PROVIDER and AI_API_KEY environment variables to enable AI features.",
            )

        one_hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
        recent_count = (
            db.query(AIInteractionLog)
            .filter(
                AIInteractionLog.user_id == user_id,
                AIInteractionLog.created_at >= one_hour_ago,
                AIInteractionLog.status == "SUCCESS",
            )
            .count()
        )
        if recent_count >= settings.AI_MAX_REQUESTS_PER_HOUR:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"AI hourly rate limit reached ({settings.AI_MAX_REQUESTS_PER_HOUR} requests/hour).",
            )

        model = settings.AI_MODEL.strip()
        if not model:
            if provider == "gemini":
                model = "gemini-2.0-flash"
            elif provider == "anthropic":
                model = "claude-3-5-sonnet-latest"
            else:
                model = "gpt-4o-mini"
        return provider, api_key, model

    @staticmethod
    def _call_provider_json(
        provider: str,
        api_key: str,
        model: str,
        system_prompt: str,
        user_prompt: str,
    ) -> dict[str, Any]:
        timeout = float(settings.AI_TIMEOUT_SECONDS or 30)
        try:
            with httpx.Client(timeout=timeout) as client:
                if provider in {"openai", "openai_compatible"}:
                    base_url = settings.AI_BASE_URL.strip() or "https://api.openai.com/v1"
                    resp = client.post(
                        f"{base_url.rstrip('/')}/chat/completions",
                        headers={
                            "Authorization": f"Bearer {api_key}",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": model,
                            "response_format": {"type": "json_object"},
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                            "temperature": 0.3,
                        },
                    )
                    if resp.status_code == 429:
                        raise HTTPException(status_code=429, detail="AI provider rate limit exceeded")
                    resp.raise_for_status()
                    raw_text = resp.json()["choices"][0]["message"]["content"]

                elif provider == "gemini":
                    base_url = settings.AI_BASE_URL.strip() or "https://generativelanguage.googleapis.com/v1beta"
                    resp = client.post(
                        f"{base_url.rstrip('/')}/models/{model}:generateContent",
                        params={"key": api_key},
                        headers={"Content-Type": "application/json"},
                        json={
                            "systemInstruction": {"parts": [{"text": system_prompt}]},
                            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                            "generationConfig": {
                                "responseMimeType": "application/json",
                                "temperature": 0.3,
                            },
                        },
                    )
                    if resp.status_code == 429:
                        raise HTTPException(status_code=429, detail="AI provider rate limit exceeded")
                    resp.raise_for_status()
                    raw_text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]

                elif provider == "anthropic":
                    base_url = settings.AI_BASE_URL.strip() or "https://api.anthropic.com/v1"
                    resp = client.post(
                        f"{base_url.rstrip('/')}/messages",
                        headers={
                            "x-api-key": api_key,
                            "anthropic-version": "2023-06-01",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": model,
                            "max_tokens": 4096,
                            "system": system_prompt + " Respond ONLY with valid JSON.",
                            "messages": [{"role": "user", "content": user_prompt}],
                        },
                    )
                    if resp.status_code == 429:
                        raise HTTPException(status_code=429, detail="AI provider rate limit exceeded")
                    resp.raise_for_status()
                    raw_text = resp.json()["content"][0]["text"]

                else:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Unsupported AI_PROVIDER '{provider}'. Supported: openai, gemini, anthropic.",
                    )

            # Strip optional markdown code fences if returned
            cleaned = raw_text.strip()
            if cleaned.startswith("```"):
                cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned
                if cleaned.endswith("```"):
                    cleaned = cleaned[:-3]
            return json.loads(cleaned.strip())

        except HTTPException:
            raise
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="AI provider request timed out")
        except httpx.HTTPStatusError as exc:
            raise HTTPException(status_code=502, detail=f"AI provider error: HTTP {exc.response.status_code}")
        except (KeyError, IndexError, json.JSONDecodeError) as exc:
            raise HTTPException(status_code=502, detail=f"AI provider returned invalid structured response: {exc}")
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"AI provider communication failed: {exc}")

    @staticmethod
    def _log_interaction(
        db: Session,
        user_id: uuid.UUID,
        action_type: str,
        provider: str | None,
        model: str | None,
        prompt_summary: str,
        status_str: str,
        survey_id: uuid.UUID | None = None,
    ) -> None:
        log = AIInteractionLog(
            user_id=user_id,
            survey_id=survey_id,
            action_type=action_type,
            provider=provider,
            model=model,
            prompt_summary=prompt_summary[:500],
            status=status_str,
        )
        db.add(log)
        db.commit()

    @staticmethod
    def generate_questions(
        db: Session,
        user_id: uuid.UUID,
        topic: str,
        objective: str,
        target_audience: str,
        num_questions: int,
        language: str,
        complexity: str,
        context: str | None = None,
        survey_id: uuid.UUID | None = None,
    ) -> dict[str, Any]:
        provider, api_key, model = AIProviderService._ensure_configured_and_rate_limit(db, user_id)
        system_prompt = (
            "You are an expert survey methodologist. Generate a structured survey draft in JSON with keys: "
            "suggested_title (string), suggested_introduction (string), sections (array of {title, description, "
            "questions: [{question_text, description, question_type (one of SHORT_TEXT, LONG_TEXT, NUMBER, "
            "SINGLE_CHOICE, MULTIPLE_CHOICE, DROPDOWN, RATING, DATE, TIME, YES_NO, GPS_CAPTURE), is_required (bool), "
            "options (array of {option_text, option_value}), validation_rules (object or null)}]})."
        )
        user_prompt = (
            f"Topic: {topic}\nObjective: {objective}\nTarget Audience: {target_audience}\n"
            f"Number of Questions: {num_questions}\nLanguage: {language}\nComplexity: {complexity}\n"
            f"Additional Context: {context or 'None'}"
        )
        try:
            result = AIProviderService._call_provider_json(provider, api_key, model, system_prompt, user_prompt)
            AIProviderService._log_interaction(db, user_id, "GENERATE", provider, model, topic, "SUCCESS", survey_id)
            return result
        except Exception:
            AIProviderService._log_interaction(db, user_id, "GENERATE", provider, model, topic, "ERROR", survey_id)
            raise

    @staticmethod
    def review_questions(
        db: Session, user_id: uuid.UUID, questions: list[dict[str, Any]], survey_id: uuid.UUID | None = None
    ) -> dict[str, Any]:
        provider, api_key, model = AIProviderService._ensure_configured_and_rate_limit(db, user_id)
        system_prompt = (
            "You are a survey quality reviewer. Analyze the supplied questions for ambiguous wording, leading/biased "
            "wording, double-barrelled questions, duplicates, missing answer options, inappropriate question types, "
            "unnecessary complexity, or inconsistent language. Return JSON with key 'issues': array of "
            "{original_question, issue_category, explanation, suggested_revision, severity (LOW|MEDIUM|HIGH)}."
        )
        user_prompt = json.dumps({"questions": questions}, ensure_ascii=False)
        try:
            result = AIProviderService._call_provider_json(provider, api_key, model, system_prompt, user_prompt)
            AIProviderService._log_interaction(db, user_id, "REVIEW", provider, model, f"{len(questions)} questions", "SUCCESS", survey_id)
            return result
        except Exception:
            AIProviderService._log_interaction(db, user_id, "REVIEW", provider, model, f"{len(questions)} questions", "ERROR", survey_id)
            raise

    @staticmethod
    def translate_questions(
        db: Session,
        user_id: uuid.UUID,
        questions: list[dict[str, Any]],
        target_language: str,
        survey_id: uuid.UUID | None = None,
    ) -> dict[str, Any]:
        if target_language not in {"English", "Hindi", "Punjabi"}:
            raise HTTPException(
                status_code=400,
                detail="Supported target languages are: English, Hindi, Punjabi.",
            )
        provider, api_key, model = AIProviderService._ensure_configured_and_rate_limit(db, user_id)
        system_prompt = (
            f"Translate survey questions into {target_language}. Preserve exact question ids, option_value codes, "
            "validation_rules, and conditional_logic references untouched; only translate human-facing text "
            "(question_text, description, option_text). Return JSON with key 'translations': array of "
            "{id, original_question_text, translated_question_text, translated_description, "
            "options: [{option_value, original_option_text, translated_option_text}]}."
        )
        user_prompt = json.dumps({"target_language": target_language, "questions": questions}, ensure_ascii=False)
        try:
            result = AIProviderService._call_provider_json(provider, api_key, model, system_prompt, user_prompt)
            AIProviderService._log_interaction(db, user_id, "TRANSLATE", provider, model, target_language, "SUCCESS", survey_id)
            return result
        except Exception:
            AIProviderService._log_interaction(db, user_id, "TRANSLATE", provider, model, target_language, "ERROR", survey_id)
            raise

    @staticmethod
    def form_assist(
        db: Session,
        user_id: uuid.UUID,
        instruction: str,
        current_sections: list[dict[str, Any]],
        survey_id: uuid.UUID | None = None,
    ) -> dict[str, Any]:
        provider, api_key, model = AIProviderService._ensure_configured_and_rate_limit(db, user_id)
        system_prompt = (
            "You are a survey form editing assistant. Given current_sections and a user instruction, return a proposed "
            "change set in JSON with keys: summary (string explaining changes), proposed_sections (full updated array "
            "of sections with title, description, display_order, and questions array). Do not drop existing questions "
            "unless explicitly instructed."
        )
        user_prompt = json.dumps(
            {"instruction": instruction, "current_sections": current_sections},
            ensure_ascii=False,
        )
        try:
            result = AIProviderService._call_provider_json(provider, api_key, model, system_prompt, user_prompt)
            AIProviderService._log_interaction(db, user_id, "FORM_ASSIST", provider, model, instruction, "SUCCESS", survey_id)
            return result
        except Exception:
            AIProviderService._log_interaction(db, user_id, "FORM_ASSIST", provider, model, instruction, "ERROR", survey_id)
            raise

    @staticmethod
    def generate_insights(
        db: Session,
        user_id: uuid.UUID,
        survey_id: uuid.UUID,
        structured_stats: dict[str, Any],
    ) -> dict[str, Any]:
        if structured_stats.get("total_responses", 0) == 0:
            return {
                "insufficient_data": True,
                "message": "Insufficient data: no submitted responses match the selected filters.",
                "summary": "No survey responses available to analyze for the selected scope.",
                "themes": [],
                "findings": [],
                "limitations": ["Sample size is 0."],
                "suggested_actions": ["Collect field or public responses before running AI insights."],
            }

        provider, api_key, model = AIProviderService._ensure_configured_and_rate_limit(db, user_id)
        system_prompt = (
            "You are a survey data analyst. Ground EVERY statement strictly in the supplied statistics and text "
            "samples. Never invent percentages, trends, or sample sizes. Return JSON with keys: "
            "summary (string), common_patterns (array of strings), frequent_problems (array of strings), "
            "positive_feedback (array of strings), negative_feedback (array of strings), "
            "themes (array of {theme, count, supporting_response_ids: [string], sample_quotes: [string]}), "
            "findings (array of strings), limitations (array of strings), suggested_actions (array of strings)."
        )
        user_prompt = json.dumps(structured_stats, ensure_ascii=False)
        try:
            result = AIProviderService._call_provider_json(provider, api_key, model, system_prompt, user_prompt)
            AIProviderService._log_interaction(db, user_id, "INSIGHTS", provider, model, f"survey:{survey_id}", "SUCCESS", survey_id)
            return {"insufficient_data": False, **result}
        except Exception:
            AIProviderService._log_interaction(db, user_id, "INSIGHTS", provider, model, f"survey:{survey_id}", "ERROR", survey_id)
            raise
