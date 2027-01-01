"""Redacted report export, download checksum, and retention dry-run/purge tests."""

from __future__ import annotations

import hashlib
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient


def test_report_redaction_and_retention_purge(monkeypatch):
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
                    "workspaceName": "Export Lab",
                    "username": "owner1",
                    "password": "StrongPassword!123",
                    "bootstrapToken": info["bootstrapToken"],
                },
            )
            csrf = setup.json()["csrfToken"]

            prev = tc.post(
                "/api/v1/reports/preview",
                json={"format": "json", "redactDeviceAliases": True, "roundTimestampsToMinute": True},
                headers={"x-nodeveil-csrf": csrf},
            )
            assert prev.status_code == 200
            fp = prev.json()["previewFingerprint"]
            assert prev.json()["payload"]["redaction"]["deviceAliasesRedacted"] is True
            assert all(f["subject"].startswith("node-") for f in prev.json()["payload"]["findings"])

            created = tc.post(
                "/api/v1/reports",
                json={
                    "format": "json",
                    "redactDeviceAliases": True,
                    "roundTimestampsToMinute": True,
                    "previewFingerprint": fp,
                },
                headers={"x-nodeveil-csrf": csrf},
            )
            assert created.status_code == 201
            rep_id = created.json()["id"]
            expected_sum = created.json()["checksum"]

            dl = tc.get(f"/api/v1/reports/{rep_id}/download")
            assert dl.status_code == 200
            assert hashlib.sha256(dl.content).hexdigest() == expected_sum

            # Retention dry-run & confirm
            ret_prev = tc.post(
                "/api/v1/retention/preview",
                json={"olderThanDays": 0, "includeUnlinkedReports": True},
                headers={"x-nodeveil-csrf": csrf},
            )
            assert ret_prev.status_code == 200
            assert ret_prev.json()["sourcesToPurge"] >= 1
            tok = ret_prev.json()["confirmToken"]

            ret_conf = tc.post(
                "/api/v1/retention/confirm",
                json={"olderThanDays": 0, "includeUnlinkedReports": True, "confirmToken": tok},
                headers={"x-nodeveil-csrf": csrf},
            )
            assert ret_conf.status_code == 200
            assert ret_conf.json()["purgedSources"] >= 1
            assert ret_conf.json()["purgedReports"] >= 1
