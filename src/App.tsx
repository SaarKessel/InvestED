import { Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/hooks/useTheme";
import { LanguageProvider } from "@/context/languageContext";
import { AuthProvider } from "@/context/authContext";
import { AnalysisProvider } from "@/context/AnalysisContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ToastProvider } from "@/components/ui/easyui/toast";
import { Layout } from "@/components/layout/Layout";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
const SqueezerPage = lazyWithRetry(() => import("@/features/squeezer/SqueezerPage"));
const AICopilotPage = lazyWithRetry(() => import("@/pages/AICopilotPage"));

function PageLoading({ showMarketTicker = true }: { showMarketTicker?: boolean } = {}) {
  return (
    <Layout showMarketTicker={showMarketTicker}>
      <main className="container py-20" role="status" aria-live="polite">
        <div className="mx-auto h-8 w-48 animate-pulse rounded-lg bg-muted" />
        <span className="sr-only">Loading page</span>
      </main>
    </Layout>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
      <ErrorBoundary>
        <ThemeProvider>
          <AnalysisProvider>
          <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/career-lab/squeezer" element={<Suspense fallback={<PageLoading showMarketTicker={false} />}><SqueezerPage /></Suspense>} />
              <Route path="*" element={<Suspense fallback={<PageLoading />}><AICopilotPage /></Suspense>} />
            </Routes>
          </BrowserRouter>
          </ToastProvider>
        </AnalysisProvider>
      </ThemeProvider>
      </ErrorBoundary>
      </AuthProvider>
    </LanguageProvider>
);
}
