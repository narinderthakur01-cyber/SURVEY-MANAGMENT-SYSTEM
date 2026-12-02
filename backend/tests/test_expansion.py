import io
import json
from unittest.mock import patch
import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook
from docx import Document
from reportlab.pdfgen import canvas

from app.main import app
from app.core.config import settings
from app.database.connection import SessionLocal
from app.models.user import User

client = TestClient(app)


@pytest.fixture(scope="module")
def admin_token():
    res = client.post("/api/v1/auth/login", json={
        "email": settings.FIRST_SUPERUSER_EMAIL,
        "password": settings.FIRST_SUPERUSER_PASSWORD,
    })
    assert res.status_code == 200
    return res.json()["access_token"]


@pytest.fixture(scope="module")
def supervisor_token():
    res = client.post("/api/v1/auth/login", json={
        "email": "supervisor@survey.org",
        "password": "Supervisor123!",
    })
    assert res.status_code == 200
    return res.json()["access_token"]


@pytest.fixture(scope="module")
def worker_token():
    res = client.post("/api/v1/auth/login", json={
        "email": "worker@survey.org",
        "password": "Worker123!",
    })
    assert res.status_code == 200
    return res.json()["access_token"]


def _headers(tok: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {tok}"}


def test_granular_rbac_and_worker_restrictions(admin_token, supervisor_token, worker_token):
    # Worker cannot create survey, import, use AI, or access analytics/audit logs
    assert client.post("/api/v1/surveys", json={"title": "Blocked"}, headers=_headers(worker_token)).status_code == 403
    assert client.get("/api/v1/analytics/overview", headers=_headers(worker_token)).status_code == 403
    assert client.get("/api/v1/audit-logs", headers=_headers(worker_token)).status_code == 403
    assert client.get("/api/v1/ai/status", headers=_headers(worker_token)).status_code == 403

    # Supervisor without can_create_surveys cannot create a survey
    db = SessionLocal()
    sup = db.query(User).filter(User.email == "supervisor@survey.org").first()
    sup_id = str(sup.id)
    sup.can_create_surveys = False
    sup.can_publish_surveys = False
    db.commit()
    db.close()

    r_denied = client.post("/api/v1/surveys", json={"title": "Sup Denied"}, headers=_headers(supervisor_token))
    assert r_denied.status_code == 403

    # Admin grants can_create_surveys to supervisor
    r_grant = client.patch(
        f"/api/v1/users/{sup_id}",
        json={"can_create_surveys": True},
        headers=_headers(admin_token),
    )
    assert r_grant.status_code == 200
    assert r_grant.json()["can_create_surveys"] is True

    # Supervisor can now create a draft survey, but still cannot publish without can_publish_surveys
    r_sup_create = client.post(
        "/api/v1/surveys",
        json={
            "title": "Supervisor Scoped Survey",
            "sections": [{
                "title": "Sec 1",
                "display_order": 0,
                "questions": [{
                    "question_text": "Arrival time?",
                    "description": "Enter local time",
                    "question_type": "TIME",
                    "is_required": True,
                    "display_order": 0,
                }],
            }],
        },
        headers=_headers(supervisor_token),
    )
    assert r_sup_create.status_code == 201
    v_id = r_sup_create.json()["latest_version"]["id"]

    r_pub_denied = client.post(f"/api/v1/surveys/versions/{v_id}/publish", headers=_headers(supervisor_token))
    assert r_pub_denied.status_code == 403

    # Cleanup permission back to false
    client.patch(f"/api/v1/users/{sup_id}", json={"can_create_surveys": False}, headers=_headers(admin_token))


def test_survey_duplicate_archive_restore_conditional_logic_and_library(admin_token):
    # Create survey with invalid forward conditional logic -> publish must fail
    r_create = client.post(
        "/api/v1/surveys",
        json={
            "title": "Conditional Logic Survey",
            "sections": [{
                "title": "Main",
                "display_order": 0,
                "questions": [
                    {
                        "question_text": "Q1",
                        "question_type": "SHORT_TEXT",
                        "is_required": True,
                        "display_order": 0,
                        "conditional_logic": {"field": "Q2", "operator": "equals", "value": "Yes", "action": "show"},
                    },
                    {
                        "question_text": "Q2",
                        "question_type": "YES_NO",
                        "is_required": False,
                        "display_order": 1,
                    },
                ],
            }],
        },
        headers=_headers(admin_token),
    )
    assert r_create.status_code == 201
    survey_id = r_create.json()["id"]
    v_id = r_create.json()["latest_version"]["id"]

    r_bad_pub = client.post(f"/api/v1/surveys/versions/{v_id}/publish", headers=_headers(admin_token))
    assert r_bad_pub.status_code == 400
    assert "circular" in r_bad_pub.json()["detail"].lower() or "later" in r_bad_pub.json()["detail"].lower()

    # Duplicate, Archive, Restore
    r_dup = client.post(f"/api/v1/surveys/{survey_id}/duplicate", headers=_headers(admin_token))
    assert r_dup.status_code == 201
    assert "(Copy)" in r_dup.json()["title"]

    r_arch = client.post(f"/api/v1/surveys/{survey_id}/archive", headers=_headers(admin_token))
    assert r_arch.status_code == 200
    assert r_arch.json()["is_archived"] is True

    r_rest = client.post(f"/api/v1/surveys/{survey_id}/restore", headers=_headers(admin_token))
    assert r_rest.status_code == 200
    assert r_rest.json()["is_archived"] is False

    # Question Library CRUD + Copy to Survey
    r_lib = client.post(
        "/api/v1/question-library",
        json={
            "question_text": "Rate clean water reliability",
            "description": "1 = poor, 5 = excellent",
            "question_type": "RATING",
            "category": "Water",
            "is_required": True,
        },
        headers=_headers(admin_token),
    )
    assert r_lib.status_code == 201
    lib_id = r_lib.json()["id"]

    r_list_lib = client.get("/api/v1/question-library?category=Water&search=clean", headers=_headers(admin_token))
    assert r_list_lib.status_code == 200
    assert any(item["id"] == lib_id for item in r_list_lib.json())

    r_copy = client.post(
        f"/api/v1/surveys/{r_dup.json()['id']}/copy-from-library",
        json={"library_item_id": lib_id, "section_index": 0},
        headers=_headers(admin_token),
    )
    assert r_copy.status_code == 200
    copied_questions = r_copy.json()["sections"][0]["questions"]
    assert any(q["question_text"] == "Rate clean water reliability" for q in copied_questions)


def test_four_format_question_import_and_malformed_handling(admin_token):
    r_s = client.post("/api/v1/surveys", json={"title": "Import Target Survey"}, headers=_headers(admin_token))
    assert r_s.status_code == 201
    survey_id = r_s.json()["id"]

    # 1. Templates
    assert client.get("/api/v1/imports/templates/csv", headers=_headers(admin_token)).status_code == 200
    assert client.get("/api/v1/imports/templates/xlsx", headers=_headers(admin_token)).status_code == 200

    # 2. CSV Import Preview + Confirm
    csv_bytes = b"section,question_text,question_type,is_required,options\nDemographics,Household size?,NUMBER,true,\nWater,Water source?,SINGLE_CHOICE,true,Piped | Well\n"
    r_csv = client.post(
        f"/api/v1/surveys/{survey_id}/import/preview",
        files={"file": ("questions.csv", csv_bytes, "text/csv")},
        headers=_headers(admin_token),
    )
    assert r_csv.status_code == 200
    assert r_csv.json()["valid_rows"] == 2

    r_confirm = client.post(
        f"/api/v1/surveys/{survey_id}/import/confirm",
        json={"job_id": r_csv.json()["job_id"], "rows": r_csv.json()["rows"]},
        headers=_headers(admin_token),
    )
    assert r_confirm.status_code == 200
    assert r_confirm.json()["imported_count"] == 2

    # 3. XLSX Import Preview
    wb = Workbook()
    ws = wb.active
    ws.append(["section", "question_text", "question_type", "is_required", "options"])
    ws.append(["Health", "Clinic accessible?", "YES_NO", "true", ""])
    xlsx_buf = io.BytesIO()
    wb.save(xlsx_buf)
    r_xlsx = client.post(
        f"/api/v1/surveys/{survey_id}/import/preview",
        files={"file": ("questions.xlsx", xlsx_buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        headers=_headers(admin_token),
    )
    assert r_xlsx.status_code == 200
    assert r_xlsx.json()["valid_rows"] == 1

    # 4. DOCX Import Preview
    doc = Document()
    doc.add_paragraph("Section: Transport")
    doc.add_paragraph("1. Do you use public bus service? [YES_NO] *")
    docx_buf = io.BytesIO()
    doc.save(docx_buf)
    r_docx = client.post(
        f"/api/v1/surveys/{survey_id}/import/preview",
        files={"file": ("questions.docx", docx_buf.getvalue(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        headers=_headers(admin_token),
    )
    assert r_docx.status_code == 200
    assert r_docx.json()["valid_rows"] == 1

    # 5. Text-based PDF Import Preview
    pdf_buf = io.BytesIO()
    c = canvas.Canvas(pdf_buf)
    c.drawString(72, 750, "Section: Sanitation")
    c.drawString(72, 730, "1. Is waste collection weekly? [YES_NO] *")
    c.save()
    r_pdf = client.post(
        f"/api/v1/surveys/{survey_id}/import/preview",
        files={"file": ("questions.pdf", pdf_buf.getvalue(), "application/pdf")},
        headers=_headers(admin_token),
    )
    assert r_pdf.status_code == 200
    assert r_pdf.json()["valid_rows"] == 1

    # 6. Scanned/empty-text PDF rejection + Malformed XLSX rejection
    empty_pdf_buf = io.BytesIO()
    c2 = canvas.Canvas(empty_pdf_buf)
    c2.showPage()
    c2.save()
    r_scanned = client.post(
        f"/api/v1/surveys/{survey_id}/import/preview",
        files={"file": ("scanned.pdf", empty_pdf_buf.getvalue(), "application/pdf")},
        headers=_headers(admin_token),
    )
    assert r_scanned.status_code == 422
    assert "OCR" in r_scanned.json()["detail"]

    r_bad_xlsx = client.post(
        f"/api/v1/surveys/{survey_id}/import/preview",
        files={"file": ("fake.xlsx", b"not-a-zip", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        headers=_headers(admin_token),
    )
    assert r_bad_xlsx.status_code == 400


def test_ai_provider_unconfigured_and_mocked_flows(admin_token):
    # Unconfigured state must never fabricate responses (503) and never expose keys
    with patch.object(settings, "AI_PROVIDER", ""), patch.object(settings, "AI_API_KEY", ""):
        r_status = client.get("/api/v1/ai/status", headers=_headers(admin_token))
        assert r_status.status_code == 200
        assert r_status.json()["configured"] is False
        assert "AI_API_KEY" not in r_status.text

        r_gen = client.post(
            "/api/v1/ai/generate-questions",
            json={"topic": "Water", "objective": "Audit", "num_questions": 3},
            headers=_headers(admin_token),
        )
        assert r_gen.status_code == 503

    # Configured with mocked provider
    mock_gen = {
        "suggested_title": "Clean Water Audit",
        "suggested_introduction": "Please answer accurately.",
        "sections": [{"title": "Water", "description": None, "questions": [{"question_text": "Is water clean?", "question_type": "YES_NO", "is_required": True, "options": []}]}],
    }
    mock_review = {
        "issues": [{"original_question": "Do you like water and roads?", "issue_category": "Double-barrelled", "explanation": "Asks two things", "suggested_revision": "Split into two questions", "severity": "HIGH"}]
    }
    mock_trans = {
        "translations": [{"id": "q1", "original_question_text": "Is water clean?", "translated_question_text": "क्या पानी साफ है?", "translated_description": None, "options": []}]
    }
    with patch.object(settings, "AI_PROVIDER", "openai"), patch.object(settings, "AI_API_KEY", "sk-test-key"):
        r_status = client.get("/api/v1/ai/status", headers=_headers(admin_token))
        assert r_status.json()["configured"] is True
        assert "sk-test-key" not in r_status.text

        with patch("app.services.ai_service.AIProviderService._call_provider_json", return_value=mock_gen):
            r_g = client.post(
                "/api/v1/ai/generate-questions",
                json={"topic": "Water", "objective": "Audit", "num_questions": 3},
                headers=_headers(admin_token),
            )
            assert r_g.status_code == 200
            assert r_g.json()["suggested_title"] == "Clean Water Audit"

        with patch("app.services.ai_service.AIProviderService._call_provider_json", return_value=mock_review):
            r_rev = client.post(
                "/api/v1/ai/review-questions",
                json={"questions": [{"question_text": "Do you like water and roads?"}]},
                headers=_headers(admin_token),
            )
            assert r_rev.status_code == 200
            assert len(r_rev.json()["issues"]) == 1

        with patch("app.services.ai_service.AIProviderService._call_provider_json", return_value=mock_trans):
            r_tr = client.post(
                "/api/v1/ai/translate-questions",
                json={"target_language": "Hindi", "questions": [{"id": "q1", "question_text": "Is water clean?"}]},
                headers=_headers(admin_token),
            )
            assert r_tr.status_code == 200
            assert r_tr.json()["translations"][0]["translated_question_text"] == "क्या पानी साफ है?"


def test_response_quality_flags_analytics_exports_geofence_and_governance(admin_token, supervisor_token, worker_token):
    # Create & publish survey
    r_s = client.post(
        "/api/v1/surveys",
        json={
            "title": "Quality & Analytics Survey",
            "sections": [{
                "title": "Core",
                "display_order": 0,
                "questions": [
                    {"question_text": "Age", "question_type": "NUMBER", "is_required": True, "display_order": 0},
                    {"question_text": "Feedback", "question_type": "SHORT_TEXT", "is_required": False, "display_order": 1},
                ],
            }],
        },
        headers=_headers(admin_token),
    )
    assert r_s.status_code == 201
    survey_id = r_s.json()["id"]
    v_id = r_s.json()["latest_version"]["id"]
    q_age_id = r_s.json()["latest_version"]["sections"][0]["questions"][0]["id"]

    assert client.post(f"/api/v1/surveys/versions/{v_id}/publish", headers=_headers(admin_token)).status_code == 200
    r_link = client.post(
        f"/api/v1/surveys/versions/{v_id}/public-link",
        json={"version_id": v_id},
        headers=_headers(admin_token),
    )
    slug = r_link.json()["slug"]

    # Submit response with invalid value & missing required -> triggers quality flags
    r_sub = client.post(
        f"/api/v1/surveys/public/{slug}/submit",
        json={"answers": {q_age_id: "not-a-number"}, "location_name": "Sector 7B", "client_submission_id": f"cid-{survey_id}"},
    )
    assert r_sub.status_code == 201
    resp_id = r_sub.json()["id"]

    # Idempotent retry with same client_submission_id returns same id
    r_sub_dup = client.post(
        f"/api/v1/surveys/public/{slug}/submit",
        json={"answers": {q_age_id: "not-a-number"}, "client_submission_id": f"cid-{survey_id}"},
    )
    assert r_sub_dup.json()["id"] == resp_id

    # Admin checks flags & reviews
    r_flags = client.get("/api/v1/quality-flags", headers=_headers(admin_token))
    assert r_flags.status_code == 200
    matching_flags = [f for f in r_flags.json() if f["response_id"] == resp_id]
    assert len(matching_flags) >= 1

    r_rev_flag = client.patch(
        f"/api/v1/quality-flags/{matching_flags[0]['id']}/review",
        json={"review_status": "CONFIRMED_ISSUE", "review_notes": "Verified invalid number"},
        headers=_headers(admin_token),
    )
    assert r_rev_flag.status_code == 200
    assert r_rev_flag.json()["review_status"] == "CONFIRMED_ISSUE"

    # Analytics & CSV/XLSX/PDF Exports
    r_ov = client.get(f"/api/v1/analytics/overview?survey_id={survey_id}", headers=_headers(admin_token))
    assert r_ov.status_code == 200
    assert r_ov.json()["summary"]["total_responses"] >= 1

    for fmt in ("csv", "xlsx", "pdf"):
        r_exp = client.get(f"/api/v1/analytics/export?format={fmt}&survey_id={survey_id}", headers=_headers(admin_token))
        assert r_exp.status_code == 200
        assert len(r_exp.content) > 50

    # Workforce recommendations, route plan, geofence, notifications, audit logs, settings
    assert client.get("/api/v1/workforce/recommendations", headers=_headers(admin_token)).status_code == 200
    assert client.get("/api/v1/workforce/route-plan", headers=_headers(worker_token)).status_code == 200
    r_gf = client.post(
        "/api/v1/geofences",
        json={"name": "Sector 7 Geofence", "center_latitude": 30.7458, "center_longitude": 76.6587, "radius_meters": 300},
        headers=_headers(admin_token),
    )
    assert r_gf.status_code == 201
    assert client.get("/api/v1/notifications", headers=_headers(worker_token)).status_code == 200
    assert client.get("/api/v1/audit-logs", headers=_headers(admin_token)).status_code == 200
    assert client.get("/api/v1/settings", headers=_headers(admin_token)).status_code == 200
