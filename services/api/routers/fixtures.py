"""Authored synthetic fixture manifest and safe preview endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from services.worker.runner import load_fixture_json

router = APIRouter(tags=["fixtures"])

FIXTURE_IDS = ("campus_routine", "campus_deviation", "campus_sparse")


@router.get("/fixtures")
def list_fixtures() -> dict:
    items = []
    for fid in FIXTURE_IDS:
        fx = load_fixture_json(fid)
        items.append({
            "fixtureId": fx["fixtureId"],
            "title": fx["title"],
            "summary": fx["summary"],
            "lane": fx["lane"],
            "seed": fx["seed"],
            "generatorVersion": fx["generatorVersion"],
            "hasTimestamps": fx["hasTimestamps"],
            "eventCount": len(fx["events"]),
            "deviceCount": len(fx["devices"]),
            "expectedFindingsCount": fx["expectedFindingsCount"],
            "limitations": fx["limitations"],
        })
    return {"items": items}


@router.get("/fixtures/{fixture_id}")
def get_fixture(fixture_id: str) -> dict:
    if fixture_id not in FIXTURE_IDS:
        raise HTTPException(status_code=404, detail={"code": "fixture_not_found", "message": "Unknown fixture ID."})
    return load_fixture_json(fixture_id)
