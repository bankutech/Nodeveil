import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch, ApiError, IS_DEMO_ONLY } from "../lib/api";
import { PublicChrome } from "./LandingPage";

export function SignInPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch("/auth/session", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      navigate("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicChrome theme={theme} onToggleTheme={onToggleTheme}>
      <div className="container" style={{ maxWidth: "440px", paddingTop: "56px", paddingBottom: "56px" }}>
        <h1 style={{ fontSize: "26px", marginBottom: "6px" }}>Sign in to local workbench</h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: "24px", fontSize: "14px" }}>
          Local loopback authentication only. No external identity provider or cloud account.
        </p>

        {IS_DEMO_ONLY && (
          <div className="notice notice-amber" style={{ marginBottom: "16px" }}>
            You are viewing the public static demo build. Local authentication is disabled here — open the <Link to="/demo">Replay lab</Link>.
          </div>
        )}

        {error && <div className="notice notice-coral" style={{ marginBottom: "16px" }} role="alert">{error}</div>}

        <form onSubmit={handleSubmit} className="panel" style={{ display: "grid", gap: "14px" }}>
          <div className="field">
            <label htmlFor="login-user">Username</label>
            <input id="login-user" className="input" value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" disabled={IS_DEMO_ONLY} />
          </div>
          <div className="field">
            <label htmlFor="login-pass">Password</label>
            <input id="login-pass" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" disabled={IS_DEMO_ONLY} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy || IS_DEMO_ONLY}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="subtle" style={{ marginTop: "16px" }}>
          First launch? <Link to="/setup">Complete local setup</Link>.
        </p>
      </div>
    </PublicChrome>
  );
}
