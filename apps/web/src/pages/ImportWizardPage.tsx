import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { apiFetch, ApiError } from "../lib/api";

interface PreviewResponse {
  id: string;
  version: number;
  acceptedRows: number;
  rejectedRows: number;
  hasTimestamps: boolean;
  sha256: string;
  previewRows: Array<Record<string, string | number | null>>;
  errorSample: Array<{ row: number; code: string }>;
}

export function ImportWizardPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const navigate = useNavigate();
  const [profile, setProfile] = useState("normalized_v1");
  const [alias, setAlias] = useState("Authorized log sample");
  const [provenance, setProvenance] = useState("Local synthetic sample for validation");
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [deleteRaw, setDeleteRaw] = useState(true);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Choose a .csv, .jsonl, or .json metadata file first.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("profile", profile);
      form.append("alias", alias);
      form.append("provenance", provenance);
      form.append("consent", String(consent));
      const res = await apiFetch<PreviewResponse>("/imports", {
        method: "POST",
        body: form,
      });
      setPreview(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Validation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ sessionId: string }>(`/imports/${preview.id}/confirm`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: preview.version, deleteStagedRaw: deleteRaw }),
      });
      navigate(`/app/replay/${res.sessionId}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Commit failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell title="Import wizard" theme={theme} onToggleTheme={onToggleTheme}>
      <div className="split-2" style={{ alignItems: "start" }}>
        <form onSubmit={handleValidate} className="panel" style={{ display: "grid", gap: "14px" }}>
          <h2 className="panel-title">1. Source & authorization</h2>
          {error && <div className="notice notice-coral" role="alert">{error}</div>}

          <div className="field">
            <label htmlFor="imp-profile">Schema profile</label>
            <select id="imp-profile" className="select" value={profile} onChange={(e) => setProfile(e.target.value)}>
              <option value="normalized_v1">Normalized CSV/JSONL (v1)</option>
              <option value="zeek_conn">Zeek-compatible connection metadata</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="imp-alias">Session alias</label>
            <input id="imp-alias" className="input" value={alias} onChange={(e) => setAlias(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="imp-prov">Provenance note</label>
            <textarea id="imp-prov" className="textarea" value={provenance} onChange={(e) => setProvenance(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="imp-file">Metadata file (.csv, .jsonl, .json — max 200 MiB)</label>
            <input id="imp-file" type="file" accept=".csv,.jsonl,.json" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </div>
          <label style={{ display: "flex", gap: "10px", alignItems: "flex-start", fontSize: "13.5px" }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: "3px" }} />
            <span>I confirm I am authorized to analyze this connection metadata locally. No packet payloads or credentials are included.</span>
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy || !consent}>
            {busy ? "Validating…" : "Validate & preview rows"}
          </button>
        </form>

        <div className="panel" style={{ display: "grid", gap: "14px" }}>
          <h2 className="panel-title">2. Preview & commit</h2>
          <div className="notice">This does not connect to any network. Endpoints are HMAC-pseudonymized before storage.</div>
          {preview ? (
            <>
              <div style={{ display: "flex", gap: "16px", fontSize: "13.5px" }} className="mono tabular">
                <span style={{ color: "var(--accent)" }}>Accepted: {preview.acceptedRows}</span>
                <span style={{ color: preview.rejectedRows > 0 ? "var(--risk-amber)" : "var(--text-muted)" }}>
                  Rejected: {preview.rejectedRows}
                </span>
              </div>
              <div className="mono subtle" style={{ wordBreak: "break-all" }}>SHA-256: {preview.sha256}</div>

              {preview.errorSample.length > 0 && (
                <div className="notice notice-amber" style={{ fontSize: "12.5px" }}>
                  Sample rejected rows: {preview.errorSample.slice(0, 5).map((e) => `row ${e.row} (${e.code})`).join(", ")}
                </div>
              )}

              <label style={{ display: "flex", gap: "8px", alignItems: "center", fontSize: "13.5px" }}>
                <input type="checkbox" checked={deleteRaw} onChange={(e) => setDeleteRaw(e.target.checked)} />
                <span>Delete staged raw file immediately after commit (recommended)</span>
              </label>

              <button type="button" className="btn btn-primary" onClick={handleCommit} disabled={busy || preview.acceptedRows === 0}>
                {busy ? "Committing…" : `Commit ${preview.acceptedRows} sanitized records`}
              </button>
            </>
          ) : (
            <p className="muted" style={{ fontSize: "13.5px", margin: 0 }}>
              Submit a file on the left to inspect validated counts, rejected row reasons, and SHA-256 digest before committing.
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
