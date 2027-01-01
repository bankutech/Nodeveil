"""Security, auth, RBAC, CSRF, Host/Origin, idempotency, and 409 conflict tests."""

from __future__ import annotations

import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(monkeypatch):
    with tempfile.TemporaryDirectory() as tmp:
        db_path = Path(tmp) / "test.sqlite"
        data_dir = Path(tmp) / "data"
        data_dir.mkdir(parents=True, exist_ok=True)
        monkeypatch.setenv("NODEVEIL_DATA_DIR", str(data_dir))
        monkeypatch.setenv("NODEVEIL_DB_PATH", str(db_path))

        from services.api.db import init_db
        from services.api.main import create_app

        info = init_db(db_path)
        app = create_app()
        with TestClient(app, base_url="http://127.0.0.1:8000") as tc:
            tc.bootstrap_token = info.get("bootstrapToken")
            yield tc


def _setup_owner(client: TestClient) -> str:
    resp = client.post(
        "/api/v1/setup",
        json={
            "workspaceName": "Test Lab",
            "username": "owner1",
            "password": "StrongPassword!123",
            "bootstrapToken": client.bootstrap_token,
        },
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["csrfToken"]


def test_health_and_unauthenticated_guard(client: TestClient):
    h = client.get("/api/v1/health")
    assert h.status_code == 200
    assert h.json()["setupRequired"] is True
    assert h.json()["outboundNetwork"] is False

    # Protected route requires auth
    assert client.get("/api/v1/findings").status_code == 401
    assert client.get("/api/v1/settings").status_code == 401


def test_host_and_origin_guard(client: TestClient):
    bad_host = client.get("/api/v1/health", headers={"Host": "evil.example.com"})
    assert bad_host.status_code == 403
    assert bad_host.json()["code"] == "host_forbidden"

    bad_origin = client.post(
        "/api/v1/auth/session",
        json={"username": "x", "password": "y"},
        headers={"Origin": "https://attacker.example"},
    )
    assert bad_origin.status_code == 403
    assert bad_origin.json()["code"] == "origin_forbidden"


def test_setup_bootstrap_single_use_and_csrf(client: TestClient):
    csrf = _setup_owner(client)
    # Second setup attempt must fail 409
    r2 = client.post(
        "/api/v1/setup",
        json={
            "workspaceName": "Again",
            "username": "owner2",
            "password": "StrongPassword!123",
            "bootstrapToken": client.bootstrap_token,
        },
    )
    assert r2.status_code == 409

    # Mutation without CSRF header fails 403
    no_csrf = client.post("/api/v1/cases", json={"title": "No CSRF case", "summary": ""})
    assert no_csrf.status_code == 403

    # Mutation with CSRF succeeds
    ok = client.post(
        "/api/v1/cases",
        json={"title": "Valid case", "summary": "Investigating Device 07"},
        headers={"x-nodeveil-csrf": csrf},
    )
    assert ok.status_code == 201
    case_id = ok.json()["id"]

    # Stale version conflict returns 409
    bad_ver = client.patch(
        f"/api/v1/cases/{case_id}",
        json={"state": "investigating", "expectedVersion": 99},
        headers={"x-nodeveil-csrf": csrf},
    )
    assert bad_ver.status_code == 409


def test_finding_review_and_explain_flow(client: TestClient):
    csrf = _setup_owner(client)
    findings = client.get("/api/v1/findings").json()["items"]
    assert len(findings) >= 1
    fid = findings[0]["id"]
    ver = findings[0]["version"]

    exp = client.post(f"/api/v1/findings/{fid}/explain", headers={"x-nodeveil-csrf": csrf})
    assert exp.status_code == 200
    assert exp.json()["explanation"]["mode"] == "deterministic_template"

    rev = client.post(
        f"/api/v1/findings/{fid}/review",
        json={"action": "acknowledge", "reason": "Confirmed synthetic review test", "expectedVersion": ver},
        headers={"x-nodeveil-csrf": csrf},
    )
    assert rev.status_code == 200
    assert rev.json()["reviewState"] == "acknowledged"
    assert rev.json()["version"] == ver + 1

    # Re-submitting stale version must fail 409
    stale = client.post(
        f"/api/v1/findings/{fid}/review",
        json={"action": "dismiss", "reason": "Stale attempt", "expectedVersion": ver},
        headers={"x-nodeveil-csrf": csrf},
    )
    assert stale.status_code == 409
