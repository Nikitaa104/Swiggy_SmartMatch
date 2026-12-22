import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SmartMatchProvider, useSmartMatch } from './context/SmartMatchContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { NotificationToast } from './components/NotificationToast';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { FoodDropsPage } from './pages/FoodDropsPage';
import { GroupMatchingPage } from './pages/GroupMatchingPage';
import { AlternativesPage } from './pages/AlternativesPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AccountPage } from './pages/AccountPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function ProtectedRoute({
  children,
  requireOnboardingComplete = true,
}: {
  children: React.ReactNode;
  requireOnboardingComplete?: boolean;
}) {
  const { isAuthenticated, authLoading, profile } = useSmartMatch();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA]">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#FC8019] border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  if (requireOnboardingComplete && profile.onboardingCompleted === false) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <div className="flex min-h-screen flex-col bg-white text-[#282C3F]">
        <Navbar />
        <div className="flex-1">{children}</div>
        <Footer />
      </div>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <SmartMatchProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Public Landing & Authentication Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/auth/login" element={<AuthPage initialMode="login" />} />
          <Route path="/auth/register" element={<AuthPage initialMode="register" />} />
          <Route path="/auth/forgot-password" element={<AuthPage initialMode="forgot" />} />
          <Route path="/auth/reset-password" element={<AuthPage initialMode="reset" />} />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute requireOnboardingComplete={false}>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />

          {/* Protected SmartMatch Dashboard Routes */}
          <Route
            path="/dashboard"
            element={
              <DashboardShell>
                <DashboardPage />
              </DashboardShell>
            }
          />
          <Route
            path="/drops"
            element={
              <DashboardShell>
                <FoodDropsPage />
              </DashboardShell>
            }
          />
          <Route
            path="/match"
            element={
              <DashboardShell>
                <GroupMatchingPage />
              </DashboardShell>
            }
          />
          <Route
            path="/match/:dropId"
            element={
              <DashboardShell>
                <GroupMatchingPage />
              </DashboardShell>
            }
          />
          <Route
            path="/alternatives"
            element={
              <DashboardShell>
                <AlternativesPage />
              </DashboardShell>
            }
          />
          <Route
            path="/checkout"
            element={
              <DashboardShell>
                <CheckoutPage />
              </DashboardShell>
            }
          />
          <Route
            path="/account"
            element={
              <DashboardShell>
                <AccountPage />
              </DashboardShell>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <NotificationToast />
      </BrowserRouter>
    </SmartMatchProvider>
  );
}
