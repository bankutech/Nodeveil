import { useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { BrandMark } from "./BrandMark";
import { apiFetch } from "../lib/api";

interface AppShellProps {
  title: string;
  scopeLabel?: string;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  rightSlot?: ReactNode;
  children: ReactNode;
  demoMode?: boolean;
}

const APP_LINKS = [
  { to: "/app", label: "Overview", end: true },
  { to: "/app/imports", label: "Imports", end: false },
  { to: "/app/devices", label: "Devices", end: false },
  { to: "/app/findings", label: "Findings", end: false },
  { to: "/app/cases", label: "Cases", end: false },
  { to: "/app/research", label: "Research", end: false },
  { to: "/app/models", label: "Models", end: false },
  { to: "/app/reports", label: "Reports", end: false },
  { to: "/app/settings", label: "Settings", end: false },
  { to: "/app/status", label: "Runtime status", end: false },
];

export function AppShell({
  title,
  scopeLabel = "Local loopback · Offline",
  theme,
  onToggleTheme,
  rightSlot,
  children,
  demoMode = false,
}: AppShellProps) {
  const [navOpen, setNavOpen] = useState(false);
  const navigate = useNavigate();

  const handleSignOut = async () => {
    try {
      await apiFetch("/auth/session", { method: "DELETE" });
    } catch {
      // redirect safely anyway
    }
    navigate("/signin");
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <aside className={`app-rail ${navOpen ? "is-open" : ""}`} aria-label="Workspace navigation">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 6px" }}>
          <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "var(--text-primary)", fontWeight: 600, letterSpacing: "0.06em", fontSize: "14px" }}>
            <BrandMark size={20} />
            <span>NODEVEIL</span>
          </Link>
          <button
            type="button"
            className="btn btn-sm btn-ghost mobile-menu-btn"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
          >
            ✕
          </button>
        </div>

        <nav className="rail-nav">
          {demoMode ? (
            <>
              <NavLink to="/demo" className="rail-link" onClick={() => setNavOpen(false)}>
                Replay lab
              </NavLink>
              <NavLink to="/method" className="rail-link" onClick={() => setNavOpen(false)}>
                Methodology
              </NavLink>
              <NavLink to="/docs" className="rail-link" onClick={() => setNavOpen(false)}>
                Documentation
              </NavLink>
              <NavLink to="/privacy" className="rail-link" onClick={() => setNavOpen(false)}>
                Privacy & limits
              </NavLink>
            </>
          ) : (
            APP_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="rail-link"
                onClick={() => setNavOpen(false)}
              >
                {item.label}
              </NavLink>
            ))
          )}
        </nav>

        <div style={{ marginTop: "auto", padding: "12px", borderTop: "1px solid var(--divider-subtle)", fontSize: "12px", color: "var(--text-muted)" }}>
          <div style={{ color: "var(--text-secondary)", fontWeight: 500, marginBottom: "4px" }}>
            {demoMode ? "Static synthetic demo" : "Read-only observation"}
          </div>
          <div>No network probing or outbound telemetry.</div>
        </div>
      </aside>

      <div className="app-main-wrap">
        <header className="app-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <button
              type="button"
              className="btn btn-sm mobile-menu-btn"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation menu"
            >
              ☰
            </button>
            <h1 style={{ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {title}
            </h1>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {rightSlot}
            <button
              type="button"
              className="btn btn-sm"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            {!demoMode && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={handleSignOut}>
                Sign out
              </button>
            )}
          </div>
        </header>

        <main id="main-content" className="app-content">
          {children}
        </main>

        <footer className="app-status-strip">
          <span>{scopeLabel}</span>
          <span>Local storage · deterministic template explainer active</span>
        </footer>
      </div>
    </div>
  );
}
