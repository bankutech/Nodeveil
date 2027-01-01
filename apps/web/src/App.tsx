import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LandingPage } from "./pages/LandingPage";
import { DemoPage } from "./pages/DemoPage";
import { MethodPage } from "./pages/MethodPage";
import { DocsPage } from "./pages/DocsPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { SetupPage } from "./pages/SetupPage";
import { SignInPage } from "./pages/SignInPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ImportsPage } from "./pages/ImportsPage";
import { ImportWizardPage } from "./pages/ImportWizardPage";
import { ReplayPage } from "./pages/ReplayPage";
import { DevicesPage } from "./pages/DevicesPage";
import { DeviceDetailPage } from "./pages/DeviceDetailPage";
import { FindingsPage } from "./pages/FindingsPage";
import { FindingDetailPage } from "./pages/FindingDetailPage";
import { CasesPage } from "./pages/CasesPage";
import { CaseDetailPage } from "./pages/CaseDetailPage";
import { ResearchPage } from "./pages/ResearchPage";
import { ResearchRunPage } from "./pages/ResearchRunPage";
import { ModelsPage } from "./pages/ModelsPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { StatusPage } from "./pages/StatusPage";
import { NotFoundPage } from "./pages/NotFoundPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 10_000,
    },
  },
});

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark";
    return window.localStorage.getItem("nodeveil-theme") === "light" ? "light" : "dark";
  });

  const [motionPref, setMotionPref] = useState<"auto" | "static">(() => {
    if (typeof window === "undefined") return "auto";
    const stored = window.localStorage.getItem("nodeveil-motion");
    if (stored === "static" || stored === "auto") return stored;
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "static"
      : "auto";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem("nodeveil-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-motion", motionPref);
    window.localStorage.setItem("nodeveil-motion", motionPref);
  }, [motionPref]);

  const onToggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  const onToggleMotion = () => setMotionPref((m) => (m === "auto" ? "static" : "auto"));

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route
              path="/"
              element={
                <LandingPage
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  motionPref={motionPref}
                  onToggleMotion={onToggleMotion}
                />
              }
            />
            <Route path="/demo" element={<DemoPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/method" element={<MethodPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/docs" element={<DocsPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/privacy" element={<PrivacyPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/setup" element={<SetupPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/signin" element={<SignInPage theme={theme} onToggleTheme={onToggleTheme} />} />

            <Route path="/app" element={<OverviewPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/imports" element={<ImportsPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/imports/new" element={<ImportWizardPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/replay/:sessionId" element={<ReplayPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/devices" element={<DevicesPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/devices/:deviceId" element={<DeviceDetailPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/findings" element={<FindingsPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/findings/:findingId" element={<FindingDetailPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/cases" element={<CasesPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/cases/:caseId" element={<CaseDetailPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/research" element={<ResearchPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/research/:runId" element={<ResearchRunPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/models" element={<ModelsPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/reports" element={<ReportsPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/settings" element={<SettingsPage theme={theme} onToggleTheme={onToggleTheme} />} />
            <Route path="/app/status" element={<StatusPage theme={theme} onToggleTheme={onToggleTheme} />} />

            <Route path="*" element={<NotFoundPage theme={theme} onToggleTheme={onToggleTheme} />} />
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
