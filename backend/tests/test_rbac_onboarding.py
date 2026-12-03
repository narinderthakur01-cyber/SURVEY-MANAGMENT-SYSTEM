import uuid
from fastapi.testclient import TestClient

from app.database.connection import SessionLocal
from app.main import app
from app.models.user import User

client = TestClient(app)


def _login(email: str, password: str):
    return client.post("/api/v1/auth/login", json={"email": email, "password": password})


def _cleanup_users(*emails: str):
    db = SessionLocal()
    try:
        db.query(User).filter(User.email.in_([e.lower() for e in emails])).delete(
            synchronize_session=False
        )
        db.commit()
    finally:
        db.close()


def test_public_register_rejects_admin_and_invalid_inputs():
    unique = uuid.uuid4().hex[:8]
    email = f"invalid-{unique}@example.com"

    # Rejects ADMIN role
    res_admin = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Attempted Admin",
            "email": email,
            "password": "ValidPassword123",
            "confirm_password": "ValidPassword123",
            "requested_role": "ADMIN",
        },
    )
    assert res_admin.status_code == 403

    # Rejects weak password (no numbers)
    res_weak = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Weak Password User",
            "email": email,
            "password": "OnlyLettersPassword",
            "confirm_password": "OnlyLettersPassword",
            "requested_role": "WORKER",
        },
    )
    assert res_weak.status_code == 400

    # Rejects mismatched passwords
    res_mismatch = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Mismatch User",
            "email": email,
            "password": "ValidPassword123",
            "confirm_password": "DifferentPassword123",
            "requested_role": "WORKER",
        },
    )
    assert res_mismatch.status_code == 400


def test_registration_pending_approval_login_and_rbac_lifecycle():
    unique = uuid.uuid4().hex[:8]
    worker_email = f"new-worker-{unique}@example.com"
    sup_email = f"new-sup-{unique}@example.com"
    reject_email = f"reject-{unique}@example.com"
    password = "FieldUser123!"

    try:
        # 1. Public registration for WORKER and SUPERVISOR creates PENDING accounts
        reg_w = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Pending Field Worker",
                "email": worker_email,
                "password": password,
                "confirm_password": password,
                "requested_role": "WORKER",
            },
        )
        assert reg_w.status_code == 201
        assert reg_w.json()["account_status"] == "PENDING"
        assert (
            reg_w.json()["message"]
            == "Your account request has been submitted. An administrator must approve your account before you can sign in."
        )

        # Duplicate email rejected with 409
        dup_w = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Duplicate Worker",
                "email": worker_email,
                "password": password,
                "confirm_password": password,
                "requested_role": "WORKER",
            },
        )
        assert dup_w.status_code == 409

        reg_s = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Pending Supervisor",
                "email": sup_email,
                "password": password,
                "confirm_password": password,
                "requested_role": "SUPERVISOR",
            },
        )
        assert reg_s.status_code == 201
        assert reg_s.json()["requested_role"] == "SUPERVISOR"

        reg_r = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Rejected Applicant",
                "email": reject_email,
                "password": password,
                "confirm_password": password,
                "requested_role": "WORKER",
            },
        )
        assert reg_r.status_code == 201

        # 2. Pending accounts cannot log in
        pending_login = _login(worker_email, password)
        assert pending_login.status_code == 403

        # 3. Admin signs in and lists pending registrations
        admin_login = _login("admin@survey.org", "ChangeThisPassword123!")
        assert admin_login.status_code == 200
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

        roles_res = client.get("/api/v1/roles", headers=admin_headers)
        assert roles_res.status_code == 200
        role_map = {r["name"]: r["id"] for r in roles_res.json()}

        regs_res = client.get(
            "/api/v1/users/registrations?account_status=PENDING",
            headers=admin_headers,
        )
        assert regs_res.status_code == 200
        pending_by_email = {u["email"]: u for u in regs_res.json()}
        assert worker_email in pending_by_email
        assert sup_email in pending_by_email
        assert reject_email in pending_by_email

        # 4. Non-admin cannot access registration approval endpoints
        existing_worker_login = _login("worker@survey.org", "Worker123!")
        assert existing_worker_login.status_code == 200
        worker_headers = {
            "Authorization": f"Bearer {existing_worker_login.json()['access_token']}"
        }
        assert (
            client.get("/api/v1/users/registrations", headers=worker_headers).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/users/{pending_by_email[worker_email]['id']}/approve",
                json={"role_id": role_map["WORKER"]},
                headers=worker_headers,
            ).status_code
            == 403
        )

        # 5. Admin approves worker and supervisor, rejects reject_email
        approve_w = client.post(
            f"/api/v1/users/{pending_by_email[worker_email]['id']}/approve",
            json={"role_id": role_map["WORKER"], "review_note": "Approved in test"},
            headers=admin_headers,
        )
        assert approve_w.status_code == 200
        assert approve_w.json()["account_status"] == "APPROVED"
        assert approve_w.json()["is_active"] is True
        assert approve_w.json()["role"]["name"] == "WORKER"

        approve_s = client.post(
            f"/api/v1/users/{pending_by_email[sup_email]['id']}/approve",
            json={"role_id": role_map["SUPERVISOR"], "review_note": "Lead approved"},
            headers=admin_headers,
        )
        assert approve_s.status_code == 200
        assert approve_s.json()["role"]["name"] == "SUPERVISOR"

        reject_res = client.post(
            f"/api/v1/users/{pending_by_email[reject_email]['id']}/reject",
            json={"review_note": "Insufficient info"},
            headers=admin_headers,
        )
        assert reject_res.status_code == 200
        assert reject_res.json()["account_status"] == "REJECTED"
        assert _login(reject_email, password).status_code == 403

        # 6. Approved worker & supervisor can now sign in and /auth/me reflects their roles
        approved_w_login = _login(worker_email, password)
        assert approved_w_login.status_code == 200
        assert approved_w_login.json()["user"]["role"]["name"] == "WORKER"
        w_headers = {
            "Authorization": f"Bearer {approved_w_login.json()['access_token']}"
        }
        assert client.get("/api/v1/users", headers=w_headers).status_code == 403

        approved_s_login = _login(sup_email, password)
        assert approved_s_login.status_code == 200
        assert approved_s_login.json()["user"]["role"]["name"] == "SUPERVISOR"
        s_headers = {
            "Authorization": f"Bearer {approved_s_login.json()['access_token']}"
        }
        assert (
            client.get("/api/v1/users/registrations", headers=s_headers).status_code
            == 403
        )
        assert (
            client.post(
                "/api/v1/users",
                json={
                    "email": f"blocked-{unique}@example.com",
                    "password": password,
                    "full_name": "Blocked Create",
                    "role_id": role_map["WORKER"],
                },
                headers=s_headers,
            ).status_code
            == 403
        )

        # 7. Admin suspends worker -> existing token and login are rejected with 403
        suspend_res = client.patch(
            f"/api/v1/users/{pending_by_email[worker_email]['id']}/status",
            json={"is_active": False},
            headers=admin_headers,
        )
        assert suspend_res.status_code == 200
        assert suspend_res.json()["account_status"] == "SUSPENDED"
        assert client.get("/api/v1/auth/me", headers=w_headers).status_code == 403
        assert _login(worker_email, password).status_code == 403

        # 8. Admin revokes supervisor sessions -> refresh token becomes invalid
        revoke_res = client.post(
            f"/api/v1/users/{pending_by_email[sup_email]['id']}/revoke-sessions",
            headers=admin_headers,
        )
        assert revoke_res.status_code == 200
        assert revoke_res.json()["revoked"] >= 1
        refresh_res = client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": approved_s_login.json()["refresh_token"]},
        )
        assert refresh_res.status_code == 401
    finally:
        _cleanup_users(worker_email, sup_email, reject_email)
