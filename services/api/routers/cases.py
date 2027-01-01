"""Analyst cases, model registry, and ML research evaluation endpoints."""

from __future__ import annotations

import json
import uuid

from fastapi import APIRouter, Depends, HTTPException
from services.api.config import ML_ARTIFACTS_DIR
from services.api.db import db_session, record_audit
from services.api.deps import AuthContext, require_auth, require_roles_csrf
from services.api.schemas import CreateCaseRequest, UpdateCaseRequest
from services.api.security import utc_now_iso
from services.worker.runner import ensure_default_models

router = APIRouter(tags=["cases_models_research"])


@router.get("/cases")
def list_cases(auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT c.*, u.username AS assigned_username,
                   (SELECT COUNT(*) FROM case_findings cf WHERE cf.case_id = c.id) AS finding_count
            FROM cases c
            LEFT JOIN users u ON u.id = c.assigned_user_id
            WHERE c.workspace_id = ?
            ORDER BY c.opened_at DESC
            """,
            (auth.workspace_id,),
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


@router.post("/cases", status_code=201)
def create_case(payload: CreateCaseRequest, auth: AuthContext = Depends(require_roles_csrf("owner", "analyst"))) -> dict:
    case_id = str(uuid.uuid4())
    now = utc_now_iso()
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO cases (id, workspace_id, title, summary, assigned_user_id, state, version, opened_at)
            VALUES (?, ?, ?, ?, ?, 'open', 1, ?)
            """,
            (case_id, auth.workspace_id, payload.title.strip(), payload.summary.strip(), auth.user_id, now),
        )
        linked = 0
        for fid in payload.findingIds:
            exists = conn.execute(
                "SELECT id FROM findings WHERE id = ? AND workspace_id = ?",
                (fid, auth.workspace_id),
            ).fetchone()
            if not exists:
                raise HTTPException(status_code=404, detail={"code": "finding_not_found", "message": "Linked finding not found in workspace."})
            conn.execute("INSERT OR IGNORE INTO case_findings (case_id, finding_id) VALUES (?, ?)", (case_id, fid))
            linked += 1
        record_audit(conn, auth.workspace_id, auth.user_id, "case.created", case_id, {"linkedFindings": linked}, auth.request_id)
    return {"id": case_id, "title": payload.title.strip(), "state": "open", "version": 1, "linkedFindings": linked}


@router.get("/cases/{case_id}")
def get_case(case_id: str, auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM cases WHERE id = ? AND workspace_id = ?", (case_id, auth.workspace_id)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Case not found."})
        findings = conn.execute(
            """
            SELECT f.id, f.subject_alias, f.lane, f.hypothesis, f.score, f.recommended_priority, f.cached_review_state, f.created_at
            FROM findings f
            JOIN case_findings cf ON cf.finding_id = f.id
            WHERE cf.case_id = ?
            """,
            (case_id,),
        ).fetchall()
    return {**dict(row), "findings": [dict(f) for f in findings]}


@router.patch("/cases/{case_id}")
def update_case(
    case_id: str,
    payload: UpdateCaseRequest,
    auth: AuthContext = Depends(require_roles_csrf("owner", "analyst")),
) -> dict:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM cases WHERE id = ? AND workspace_id = ?", (case_id, auth.workspace_id)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Case not found."})
        if row["version"] != payload.expectedVersion:
            raise HTTPException(status_code=409, detail={"code": "version_conflict", "message": "Case updated concurrently."})
        new_state = payload.state or row["state"]
        new_title = payload.title.strip() if payload.title else row["title"]
        new_summary = payload.summary.strip() if payload.summary is not None else row["summary"]
        closed_at = utc_now_iso() if new_state == "closed" else row["closed_at"]
        new_ver = int(row["version"]) + 1
        conn.execute(
            "UPDATE cases SET title = ?, summary = ?, state = ?, version = ?, closed_at = ? WHERE id = ?",
            (new_title, new_summary, new_state, new_ver, closed_at, case_id),
        )
        record_audit(conn, auth.workspace_id, auth.user_id, "case.updated", case_id, {"state": new_state}, auth.request_id)
    return {"id": case_id, "title": new_title, "summary": new_summary, "state": new_state, "version": new_ver}


@router.get("/models")
def list_models(auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        ensure_default_models(conn, auth.workspace_id)
        rows = conn.execute(
            "SELECT * FROM model_artifacts WHERE workspace_id = ? ORDER BY lane, status",
            (auth.workspace_id,),
        ).fetchall()
    return {
        "items": [
            {**{k: r[k] for k in r.keys() if k != "metrics_summary_json"}, "metricsSummary": json.loads(r["metrics_summary_json"])}
            for r in rows
        ]
    }


@router.post("/models/{model_id}/activate")
def activate_model(model_id: str, auth: AuthContext = Depends(require_roles_csrf("owner"))) -> dict:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM model_artifacts WHERE id = ? AND workspace_id = ?",
            (model_id, auth.workspace_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Model artifact not found."})
        if row["status"] == "unavailable":
            raise HTTPException(status_code=409, detail={"code": "artifact_unavailable", "message": "Cannot activate an unavailable or untrained artifact."})
        conn.execute(
            "UPDATE model_artifacts SET status = 'available' WHERE workspace_id = ? AND lane = ? AND status = 'active'",
            (auth.workspace_id, row["lane"]),
        )
        conn.execute("UPDATE model_artifacts SET status = 'active' WHERE id = ?", (model_id,))
        record_audit(conn, auth.workspace_id, auth.user_id, "model.activated", model_id, {"lane": row["lane"]}, auth.request_id)
    return {"id": model_id, "status": "active", "lane": row["lane"]}


@router.get("/research/runs")
def list_research_runs() -> dict:
    report_path = ML_ARTIFACTS_DIR / "evaluation_report.json"
    if not report_path.exists():
        return {"available": False, "items": [], "message": "Run `python -m ml.evaluate` to generate evaluation artifacts."}
    report = json.loads(report_path.read_text(encoding="utf-8"))
    return {
        "available": True,
        "generatedAtUtc": report["generatedAtUtc"],
        "environment": report["environment"],
        "items": [
            {"runId": report["laneO"]["runId"], "lane": "operational", "datasetKind": report["laneO"]["datasetKind"], "isRealBenchmark": False},
            {"runId": report["laneB"]["runId"], "lane": "benchmark", "datasetKind": report["laneB"]["datasetKind"], "realDatasetStatus": report["laneB"]["realDatasetStatus"]["status"], "isRealBenchmark": False},
            {"runId": report["explainer"]["runId"], "lane": "explainer", "datasetKind": "authored_grounding_packets", "passedCases": report["explainer"]["passedCases"], "totalCases": report["explainer"]["totalCases"]},
        ],
        "report": report,
    }


@router.get("/research/runs/{run_id}")
def get_research_run(run_id: str) -> dict:
    report_path = ML_ARTIFACTS_DIR / "evaluation_report.json"
    if not report_path.exists():
        raise HTTPException(status_code=404, detail={"code": "not_evaluated", "message": "No evaluation artifact present yet."})
    report = json.loads(report_path.read_text(encoding="utf-8"))
    for key in ("laneO", "laneB", "explainer"):
        if report[key]["runId"] == run_id:
            return {"generatedAtUtc": report["generatedAtUtc"], "environment": report["environment"], **report[key]}
    raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Research run not found."})
