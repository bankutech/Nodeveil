import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { BrandMark } from "./BrandMark";
import { IconClose, IconMenu, IconMoon, IconSun } from "./Icons";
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

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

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

      <div
        className={`rail-backdrop ${navOpen ? "is-open" : ""}`}
        onClick={() => setNavOpen(false)}
        aria-hidden="true"
      />

      <aside className={`app-rail ${navOpen ? "is-open" : ""}`} aria-label="Workspace navigation">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 8px" }}>
          <Link to="/" className="brand-link" onClick={() => setNavOpen(false)}>
            <BrandMark size={20} />
            <span>NODEVEIL</span>
          </Link>
          <button
            type="button"
            className="btn btn-icon-only btn-ghost mobile-menu-btn"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
          >
            <IconClose size={16} />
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

        <div className="rail-foot">
          <div style={{ color: "var(--text-secondary)", fontWeight: 500, marginBottom: "3px" }}>
            {demoMode ? "Static synthetic demo" : "Read-only observation"}
          </div>
          <div>No network probing or outbound telemetry.</div>
        </div>
      </aside>

      <div className="app-main-wrap">
        <header className="app-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
            <button
              type="button"
              className="btn btn-icon-only mobile-menu-btn"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={navOpen}
            >
              <IconMenu size={16} />
            </button>
            <h1 className="app-topbar-title">{title}</h1>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            {rightSlot}
            <button
              type="button"
              className="btn btn-sm"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <IconSun size={13} /> : <IconMoon size={13} />}
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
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
          <span>Local state · deterministic template explainer active</span>
        </footer>
      </div>
    </div>
  );
}
