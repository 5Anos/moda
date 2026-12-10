/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudioProvider, useStudio } from './context/StudioContext';
import { LandingPage } from './components/LandingPage';
import { AuthPage, type AuthViewMode } from './components/AuthPage';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { StudioShell } from './components/studio/StudioShell';

const AppRouter: React.FC = () => {
  const { isAuthenticated, authReady, t, pendingAuthMode, clearPendingAuthMode } = useStudio();
  const [publicView, setPublicView] = useState<'landing' | 'auth'>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<AuthViewMode>('signin');
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated && pendingAuthMode) {
      setAuthInitialMode(pendingAuthMode === 'signup' ? 'signup' : 'signin');
      setPublicView('auth');
      clearPendingAuthMode();
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [clearPendingAuthMode, isAuthenticated, pendingAuthMode]);

  const handleOpenAuth = (mode: AuthViewMode = 'signin') => {
    setAuthInitialMode(mode);
    setPublicView('auth');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  if (!authReady && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F7F3EC] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-editorial text-2xl tracking-[0.2em] text-[#1D1C19]">{t.brand}</p>
          <p className="text-xs text-[#5F5950]">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <StudioShell />;
  }

  return (
    <>
      {publicView === 'auth' ? (
        <AuthPage
          initialMode={authInitialMode}
          onBackToLanding={() => {
            setPublicView('landing');
            window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          }}
          onOpenPrivacy={() => setPrivacyModalOpen(true)}
        />
      ) : (
        <LandingPage
          onOpenAuth={handleOpenAuth}
          onOpenPrivacy={() => setPrivacyModalOpen(true)}
        />
      )}
      <PrivacyPolicyModal open={privacyModalOpen} onClose={() => setPrivacyModalOpen(false)} />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StudioProvider>
        <AppRouter />
      </StudioProvider>
    </ErrorBoundary>
  );
}
