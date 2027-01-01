"""Pydantic v2 request and response schemas for Nodeveil /api/v1."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class SetupRequest(BaseModel):
    workspaceName: str = Field(default="Local Observatory", min_length=2, max_length=64)
    username: str = Field(min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)
    bootstrapToken: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class CreateSessionFromFixtureRequest(BaseModel):
    fixtureId: Literal["campus_routine", "campus_deviation", "campus_sparse"]
    name: str | None = Field(default=None, max_length=80)


class CreateSessionFromImportRequest(BaseModel):
    importId: str
    name: str = Field(min_length=2, max_length=80)


class SessionControlRequest(BaseModel):
    action: Literal["play", "pause", "seek", "speed", "reset", "step"]
    cursorIndex: int | None = Field(default=None, ge=0)
    speed: float | None = Field(default=None, ge=0.25, le=10.0)
    expectedVersion: int = Field(ge=1)


class ReviewFindingRequest(BaseModel):
    action: Literal["acknowledge", "investigate", "dismiss", "close", "reopen"]
    reason: str = Field(min_length=4, max_length=500)
    expectedVersion: int = Field(ge=1)


class CreateCaseRequest(BaseModel):
    title: str = Field(min_length=3, max_length=100)
    summary: str = Field(default="", max_length=1000)
    findingIds: list[str] = Field(default_factory=list, max_length=50)


class UpdateCaseRequest(BaseModel):
    state: Literal["open", "investigating", "resolved", "closed"] | None = None
    title: str | None = Field(default=None, min_length=3, max_length=100)
    summary: str | None = Field(default=None, max_length=1000)
    expectedVersion: int = Field(ge=1)


class ConfirmImportRequest(BaseModel):
    expectedVersion: int = Field(ge=1)
    deleteStagedRaw: bool = True


class ReportPreviewRequest(BaseModel):
    caseId: str | None = None
    format: Literal["json", "csv", "html"] = "json"
    redactDeviceAliases: bool = True
    roundTimestampsToMinute: bool = True


class ReportCreateRequest(ReportPreviewRequest):
    previewFingerprint: str = Field(min_length=8, max_length=128)


class SettingsUpdateRequest(BaseModel):
    retentionDays: int | None = Field(default=None, ge=1, le=365)
    maxUploadMb: int | None = Field(default=None, ge=10, le=500)
    workspaceName: str | None = Field(default=None, min_length=2, max_length=64)


class RetentionRequest(BaseModel):
    olderThanDays: int = Field(ge=0, le=365)
    includeUnlinkedReports: bool = True
    confirmToken: str | None = None
