import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { HeroObservatorySculpture } from "../components/HeroObservatorySculpture";
import { StatusBadge } from "../components/StatusBadge";

interface PublicChromeProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  children: ReactNode;
}

export function PublicChrome({ theme, onToggleTheme, children }: PublicChromeProps) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="pub-header">
        <div className="pub-header-inner">
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              color: "var(--text-primary)",
              fontWeight: 600,
              letterSpacing: "0.08em",
              fontSize: "14px",
              textDecoration: "none",
            }}
          >
            <BrandMark size={22} />
            <span>NODEVEIL</span>
          </Link>

          <nav className="pub-nav" aria-label="Primary navigation">
            <Link to="/method">Methodology</Link>
            <Link to="/docs">Documentation</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onToggleTheme}>
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <Link to="/demo" className="btn btn-primary btn-sm">
              Open lab ↗
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" style={{ flex: 1 }}>
        {children}
      </main>

      <footer className="pub-footer">
        <div className="container pub-footer-inner">
          <div>
            <div style={{ color: "var(--text-primary)", fontWeight: 600, marginBottom: "4px" }}>Nodeveil</div>
            <div>Offline defensive IoT-security observatory. Synthetic replay only in public preview.</div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "20px" }}>
            <Link to="/demo">Replay lab</Link>
            <Link to="/method">Methodology</Link>
            <Link to="/docs">Documentation</Link>
            <Link to="/privacy">Privacy & limits</Link>
            <Link to="/signin">Local workbench</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function LandingPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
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
    <PublicChrome theme={theme} onToggleTheme={onToggleTheme}>
      <section className="container">
        <div className="hero-observatory-grid">
          <div className="hero-copy">
            <h1 className="hero-headline">
              Know what changed.
              <br />
              Keep data local.
            </h1>
            <p className="hero-sub">
              An offline security observatory for authorized IoT connection metadata. Replay deterministic activity, inspect deviations on a real evidence spine, and review grounded explanations without cloud exposure.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
              <Link to="/demo" className="btn btn-primary">
                Explore replay lab →
              </Link>
              <Link to="/method" className="btn btn-ghost">
                Read methodology
              </Link>
            </div>
            <p className="hero-disclosure">
              Synthetic fixture preview · read-only metadata analysis · zero outbound telemetry.
            </p>
          </div>

          <HeroObservatorySculpture />
        </div>

        {/* Clean editorial workflow band — no childish oversized numbers or boxed cards */}
        <div className="editorial-flow-strip" aria-label="Evidence workflow">
          <div className="editorial-flow-item">
            <h2>Ingest</h2>
            <p>Validate authorized CSV or JSONL connection metadata and pseudonymize endpoints locally.</p>
          </div>
          <div className="editorial-flow-item">
            <h2>Detect</h2>
            <p>Score novelty against a benign reference profile without blending benchmark labels.</p>
          </div>
          <div className="editorial-flow-item">
            <h2>Explain</h2>
            <p>Generate citation-bound summaries that explicitly abstain when evidence is incomplete.</p>
          </div>
          <div className="editorial-flow-item">
            <h2>Review</h2>
            <p>Record human dispositions, preserve audit history, and export redacted local reports.</p>
          </div>
        </div>
      </section>

      <section className="container reveal editorial-section">
        <div className="split-2" style={{ alignItems: "start", gap: "48px" }}>
          <div>
            <h2 className="section-heading">
              One defensible finding, not a wall of alert counts.
            </h2>
            <p className="prose" style={{ margin: "0 0 20px" }}>
              Network observation, statistical inference, language explanation, and analyst verdict remain separate, independently auditable records. A model cannot upgrade severity, invent missing fields, claim compromise, or touch the observed network.
            </p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <StatusBadge tone="amber" symbol="warn" label="Selected review risk" />
              <StatusBadge tone="teal" symbol="check" label="Within baseline" />
              <StatusBadge tone="slate" symbol="unknown" label="Insufficient evidence" />
            </div>
          </div>

          <div className="boundary-ledger">
            <div className="boundary-row">
              <strong>Local-first execution</strong>
              <span className="muted">Analysis, SQLite WAL state, and exports stay on your workstation with zero outbound requests.</span>
            </div>
            <div className="boundary-row">
              <strong>Explicit uncertainty</strong>
              <span className="muted">Missing timestamps or counters remain unknown and trigger abstention — never silently zeroed.</span>
            </div>
            <div className="boundary-row">
              <strong>Strictly defensive scope</strong>
              <span className="muted">No packet capture, payload inspection, active probing, exploit guidance, or automated blocking.</span>
            </div>
          </div>
        </div>
      </section>
    </PublicChrome>
  );
}
