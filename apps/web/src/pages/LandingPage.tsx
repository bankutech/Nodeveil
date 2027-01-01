import { useEffect, useMemo, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { HeroObservatorySculpture } from "../components/HeroObservatorySculpture";
import { IconArrowRight, IconArrowUpRight, IconMoon, IconSun } from "../components/Icons";
import { StatusBadge } from "../components/StatusBadge";
import { computeTimelineBuckets, SYNTHETIC_FIXTURES } from "../lib/demoData";

interface PublicChromeProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  motionPref?: "auto" | "static";
  onToggleMotion?: () => void;
  children: ReactNode;
}

export function PublicChrome({
  theme,
  onToggleTheme,
  motionPref,
  onToggleMotion,
  children,
}: PublicChromeProps) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="pub-header">
        <div className="pub-header-inner">
          <Link to="/" className="brand-link">
            <BrandMark size={22} />
            <span>NODEVEIL</span>
          </Link>

          <nav className="pub-nav" aria-label="Primary navigation">
            <NavLink to="/method">Methodology</NavLink>
            <NavLink to="/docs">Documentation</NavLink>
            <NavLink to="/privacy">Privacy</NavLink>
          </nav>

          <div className="pub-actions">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <IconSun size={14} /> : <IconMoon size={14} />}
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
            <Link to="/demo" className="btn btn-primary btn-sm">
              <span>Open lab</span>
              <IconArrowUpRight size={13} />
            </Link>
          </div>
        </div>

        <nav className="pub-mobile-nav" aria-label="Mobile navigation">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/method">Methodology</NavLink>
          <NavLink to="/docs">Documentation</NavLink>
          <NavLink to="/privacy">Privacy</NavLink>
        </nav>
      </header>

      <main id="main-content" style={{ flex: 1 }}>
        {children}
      </main>

      <footer className="pub-footer">
        <div className="container pub-footer-inner">
          <div>
            <div style={{ color: "var(--text-primary)", fontWeight: 600, marginBottom: "4px" }}>
              Nodeveil
            </div>
            <div>
              Offline defensive IoT-security observatory. Synthetic replay only in public preview.
            </div>
          </div>
          <div className="pub-footer-links">
            <Link to="/demo">Replay lab</Link>
            <Link to="/method">Methodology</Link>
            <Link to="/docs">Documentation</Link>
            <Link to="/privacy">Privacy & limits</Link>
            <Link to="/signin">Local workbench</Link>
            {onToggleMotion && motionPref && (
              <button
                type="button"
                className="footer-motion-btn"
                aria-pressed={motionPref === "static"}
                aria-label={`Hero scene motion is ${motionPref === "auto" ? "automatic" : "static"}. Activate to switch to ${motionPref === "auto" ? "static" : "automatic"}.`}
                onClick={onToggleMotion}
              >
                Motion: {motionPref === "auto" ? "Automatic" : "Static"}
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

export function LandingPage({
  theme,
  onToggleTheme,
  motionPref = "auto",
  onToggleMotion,
}: {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  motionPref?: "auto" | "static";
  onToggleMotion?: () => void;
}) {
  const previewBuckets = useMemo(
    () => computeTimelineBuckets(SYNTHETIC_FIXTURES.campus_deviation.events, 36),
    [],
  );
  const maxPreview = useMemo(
    () => Math.max(1, ...previewBuckets.map((b) => b.totalEvents)),
    [previewBuckets],
  );

  useEffect(() => {
    const els = Array.from(document.querySelectorAll(".reveal"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0, rootMargin: "0px 0px 80px 0px" },
    );
    els.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 80) {
        el.classList.add("is-visible");
      } else {
        io.observe(el);
      }
    });
    return () => io.disconnect();
  }, []);

  return (
    <PublicChrome
      theme={theme}
      onToggleTheme={onToggleTheme}
      motionPref={motionPref}
      onToggleMotion={onToggleMotion}
    >
      <section className="hero-band">
        <div className="container">
          <div className="hero-observatory-grid">
            <div className="hero-copy">
              <h1 className="hero-headline">
                <span className="hero-line">
                  <span className="hero-line-inner">Know what changed.</span>
                </span>
                <span className="hero-line">
                  <span className="hero-line-inner">Keep data local.</span>
                </span>
              </h1>
              <p className="hero-sub">
                An offline security observatory for authorized IoT connection metadata. Replay deterministic activity, inspect deviations on a real evidence spine, and review grounded explanations without cloud exposure.
              </p>
              <div className="hero-cta-row">
                <Link to="/demo" className="btn btn-primary btn-lg">
                  <span>Explore replay lab</span>
                  <IconArrowRight size={15} />
                </Link>
                <Link to="/method" className="btn btn-ghost btn-lg">
                  Read methodology
                </Link>
              </div>
              <p className="hero-disclosure">
                Synthetic fixture preview · read-only metadata analysis · zero outbound telemetry.
              </p>
            </div>

            <HeroObservatorySculpture motionPref={motionPref} />
          </div>

          <div className="editorial-flow-strip" aria-label="Evidence workflow">
            <div className="editorial-flow-item">
              <span className="editorial-step-num" aria-hidden="true">01</span>
              <h2>Ingest</h2>
              <p>
                Validate authorized CSV or JSONL connection metadata and pseudonymize endpoints locally.
              </p>
            </div>
            <div className="editorial-flow-item">
              <span className="editorial-step-num" aria-hidden="true">02</span>
              <h2>Detect</h2>
              <p>
                Score novelty against a benign reference profile without blending benchmark labels.
              </p>
            </div>
            <div className="editorial-flow-item">
              <span className="editorial-step-num" aria-hidden="true">03</span>
              <h2>Explain</h2>
              <p>
                Generate citation-bound summaries that explicitly abstain when evidence is incomplete.
              </p>
            </div>
            <div className="editorial-flow-item">
              <span className="editorial-step-num" aria-hidden="true">04</span>
              <h2>Review</h2>
              <p>
                Record human dispositions, preserve audit history, and export redacted local reports.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container reveal spine-bridge" aria-label="Sample evidence spine preview">
        <div className="spine-bridge-head">
          <div>
            <h2 className="panel-title" style={{ fontSize: "17px", marginBottom: "4px" }}>
              Synthetic campus timeline · 263 connection records
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: "13.5px" }}>
              Routine baseline punctuated by the Device 07 outbound burst around 03:18 UTC.
            </p>
          </div>
          <Link to="/demo" className="btn btn-sm">
            <span>Scrub in replay lab</span>
            <IconArrowRight size={13} />
          </Link>
        </div>
        <div className="spine-bridge-bars" aria-label="Synthetic timeline windows linking to the replay lab">
          {previewBuckets.map((b) => {
            const hPct = Math.max(12, Math.round((b.totalEvents / maxPreview) * 100));
            const isDev = b.deviationEvents > 0;
            return (
              <Link
                key={b.index}
                to={`/demo?bucket=${b.index}`}
                className="spine-bridge-bar"
                title={`${b.label} UTC · ${b.totalEvents} events${isDev ? ` (${b.deviationEvents} deviation)` : ""}`}
                aria-label={`Open replay lab from ${b.label} UTC, ${b.totalEvents} events`}
                style={{
                  height: `${hPct}%`,
                  background: isDev
                    ? "var(--risk-amber)"
                    : "color-mix(in srgb, var(--accent) 58%, var(--bg-elevated))",
                  opacity: isDev ? 0.96 : 0.78,
                }}
              />
            );
          })}
        </div>
        <div className="spine-bridge-axis" aria-hidden="true">
          <span>00:00 UTC</span>
          <span>01:27 UTC</span>
          <span>02:55 UTC</span>
          <span>04:22 UTC</span>
          <span>05:49 UTC</span>
        </div>
      </section>

      <section className="container reveal editorial-section">
        <div className="split-2" style={{ alignItems: "start", gap: "48px" }}>
          <div>
            <h2 className="section-heading">
              One defensible finding, not a wall of alert counts.
            </h2>
            <p className="prose" style={{ margin: "0 0 10px" }}>
              Network observation, statistical inference, language explanation, and analyst verdict remain separate, independently auditable records. A model cannot upgrade severity, invent missing fields, claim compromise, or touch the observed network.
            </p>
            <div className="marker-legend">
              <StatusBadge tone="amber" symbol="warn" label="Selected review risk" variant="inline" />
              <StatusBadge tone="teal" symbol="check" label="Within baseline" variant="inline" />
              <StatusBadge tone="slate" symbol="unknown" label="Insufficient evidence" variant="inline" />
            </div>
          </div>

          <div className="boundary-ledger">
            <div className="boundary-row">
              <strong>Local-first execution</strong>
              <span className="muted">
                Analysis, SQLite WAL state, and exports stay on your workstation with zero outbound requests.
              </span>
            </div>
            <div className="boundary-row">
              <strong>Explicit uncertainty</strong>
              <span className="muted">
                Missing timestamps or counters remain unknown and trigger abstention — never silently zeroed.
              </span>
            </div>
            <div className="boundary-row">
              <strong>Strictly defensive scope</strong>
              <span className="muted">
                No packet capture, payload inspection, active probing, exploit guidance, or automated blocking.
              </span>
            </div>
          </div>
        </div>
      </section>
    </PublicChrome>
  );
}
