import { PublicChrome } from "./LandingPage";

export function PrivacyPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  return (
    <PublicChrome theme={theme} onToggleTheme={onToggleTheme}>
      <div className="container prose" style={{ paddingTop: "48px", paddingBottom: "48px" }}>
        <h1 style={{ fontSize: "34px", marginBottom: "12px" }}>Privacy, Storage & Retention</h1>
        <p>
          Nodeveil is built for authorized defensive analysis on a single trusted workstation. It sends zero telemetry and makes zero outbound network requests.
        </p>

        <h2>What is stored locally</h2>
        <ul>
          <li>Local SQLite WAL database in your workstation's private data directory (excluded from Git).</li>
          <li>HMAC-pseudonymized endpoint aliases derived with a workspace-scoped secret; raw identifiers are discarded after normalization.</li>
          <li>Append-only analyst reviews and audit events containing request IDs, resource IDs, and safe state diffs — never passwords or raw payloads.</li>
        </ul>

        <h2>Public demo isolation</h2>
        <p>
          The static demo build (<code>apps/web/dist-demo</code>) bundles only authored synthetic fixtures and contains no API client calls, upload endpoints, credentials, or private paths.
        </p>

        <h2>Retention & deletion</h2>
        <p>
          Staged raw uploaded files default to immediate deletion upon import commit. Owners can run a dry-run retention preview and execute a token-confirmed transactional purge from <code>/app/settings</code>.
        </p>

        <h2>Encryption note</h2>
        <p>
          Plain SQLite is not automatically encrypted at rest. Rely on OS full-disk encryption (BitLocker / FileVault / LUKS) to protect local workspace backups.
        </p>
      </div>
    </PublicChrome>
  );
}
