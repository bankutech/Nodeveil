import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch, ApiError } from "../lib/api";
import { PublicChrome } from "./LandingPage";

export function SetupPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const navigate = useNavigate();
  const [workspaceName, setWorkspaceName] = useState("Local Observatory");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [bootstrapToken, setBootstrapToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch("/setup", {
        method: "POST",
        body: JSON.stringify({ workspaceName, username, password, bootstrapToken }),
      });
      navigate("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to complete setup.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicChrome theme={theme} onToggleTheme={onToggleTheme}>
      <div className="container" style={{ maxWidth: "460px", paddingTop: "56px", paddingBottom: "56px" }}>
        <h1 style={{ fontSize: "26px", marginBottom: "6px" }}>First-run local setup</h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: "24px", fontSize: "14px" }}>
          Create the local owner account using the single-use bootstrap token printed by the loopback server.
        </p>

        {error && <div className="notice notice-coral" style={{ marginBottom: "16px" }} role="alert">{error}</div>}

        <form onSubmit={handleSubmit} className="panel" style={{ display: "grid", gap: "14px" }}>
          <div className="field">
            <label htmlFor="ws-name">Workspace name</label>
            <input id="ws-name" className="input" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="owner-user">Owner username</label>
            <input id="owner-user" className="input" value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} required autoComplete="username" />
          </div>
          <div className="field">
            <label htmlFor="owner-pass">Password (8+ characters)</label>
            <input id="owner-pass" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" />
          </div>
          <div className="field">
            <label htmlFor="boot-tok">Bootstrap token</label>
            <input id="boot-tok" className="input mono" value={bootstrapToken} onChange={(e) => setBootstrapToken(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Initializing workspace…" : "Create local workspace"}
          </button>
        </form>

        <p className="subtle" style={{ marginTop: "16px" }}>
          Already configured? <Link to="/signin">Sign in</Link> or explore the <Link to="/demo">static replay lab</Link>.
        </p>
      </div>
    </PublicChrome>
  );
}
