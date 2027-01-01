import { Link } from "react-router-dom";
import { PublicChrome } from "./LandingPage";

export function NotFoundPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  return (
    <PublicChrome theme={theme} onToggleTheme={onToggleTheme}>
      <div className="container" style={{ paddingTop: "80px", paddingBottom: "80px", maxWidth: "560px" }}>
        <div className="mono subtle">404</div>
        <h1 style={{ fontSize: "28px", margin: "4px 0 10px" }}>Page not found</h1>
        <p className="muted" style={{ marginBottom: "24px" }}>
          The requested route does not exist in this Nodeveil build.
        </p>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/" className="btn btn-primary">Return home</Link>
          <Link to="/demo" className="btn">Open replay lab</Link>
        </div>
      </div>
    </PublicChrome>
  );
}
