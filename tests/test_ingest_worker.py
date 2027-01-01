"""Negative and positive tests for bounded metadata ingestion."""

from __future__ import annotations

import tempfile
from pathlib import Path

from fastapi.testclient import TestClient
from services.worker.ingest import validate_and_preview_file

ROOT = Path(__file__).resolve().parent.parent


def test_validate_normalized_sample_csv():
    res = validate_and_preview_file(
        ROOT / "fixtures" / "normalized_sample.csv",
        "csv",
        "test-secret-key",
        "scope-01",
    )
    assert res["acceptedRows"] == 120
    assert res["rejectedRows"] == 0
    assert res["hasTimestamps"] is True


def test_validate_malformed_sample_csv_rejects_bad_rows():
    res = validate_and_preview_file(
        ROOT / "fixtures" / "malformed_sample.csv",
        "csv",
        "test-secret-key",
        "scope-01",
    )
    assert res["acceptedRows"] == 0
    assert res["rejectedRows"] == 2


def test_upload_rejects_archive_and_missing_consent(monkeypatch):
    with tempfile.TemporaryDirectory() as tmp:
        db_path = Path(tmp) / "test.sqlite"
        data_dir = Path(tmp) / "data"
        data_dir.mkdir(parents=True, exist_ok=True)
        monkeypatch.setenv("NODEVEIL_DATA_DIR", str(data_dir))
        monkeypatch.setenv("NODEVEIL_DB_PATH", str(db_path))

        from services.api.db import init_db
        from services.api.main import create_app

        info = init_db(db_path)
        with TestClient(create_app(), base_url="http://127.0.0.1:8000") as tc:
            setup = tc.post(
                "/api/v1/setup",
                json={
                    "workspaceName": "Ingest Test",
                    "username": "admin1",
                    "password": "StrongPassword!123",
                    "bootstrapToken": info["bootstrapToken"],
                },
            )
            csrf = setup.json()["csrfToken"]

            # Missing consent rejected
            r_no_consent = tc.post(
                "/api/v1/imports",
                files={"file": ("sample.csv", b"originAlias,responderAlias,protocol\na,b,tcp\n", "text/csv")},
                data={"profile": "normalized_v1", "alias": "Test", "provenance": "local test", "consent": "false"},
                headers={"x-nodeveil-csrf": csrf},
            )
            assert r_no_consent.status_code == 422

            # Archive upload rejected
            r_zip = tc.post(
                "/api/v1/imports",
                files={"file": ("logs.zip", b"PK\x03\x04fake", "application/zip")},
                data={"profile": "normalized_v1", "alias": "Test", "provenance": "local test", "consent": "true"},
                headers={"x-nodeveil-csrf": csrf},
            )
            assert r_zip.status_code == 422
            assert r_zip.json()["code"] == "archive_rejected"

            # Valid CSV upload + preview + confirm
            csv_bytes = (ROOT / "fixtures" / "normalized_sample.csv").read_bytes()
            r_ok = tc.post(
                "/api/v1/imports",
                files={"file": ("normalized_sample.csv", csv_bytes, "text/csv")},
                data={"profile": "normalized_v1", "alias": "Sample CSV", "provenance": "synthetic fixture", "consent": "true"},
                headers={"x-nodeveil-csrf": csrf},
            )
            assert r_ok.status_code == 202
            imp_id = r_ok.json()["id"]
            assert r_ok.json()["acceptedRows"] == 120

            r_confirm = tc.post(
                f"/api/v1/imports/{imp_id}/confirm",
                json={"expectedVersion": 1, "deleteStagedRaw": True},
                headers={"x-nodeveil-csrf": csrf},
            )
            assert r_confirm.status_code == 200
            assert r_confirm.json()["recordsCommitted"] == 120
            assert r_confirm.json()["rawDeleted"] is True
