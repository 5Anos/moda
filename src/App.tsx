/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudioProvider, useStudio } from './context/StudioContext';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { StudioShell } from './components/studio/StudioShell';

const AppRouter: React.FC = () => {
  const { isAuthenticated, authReady, t } = useStudio();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  if (!authReady && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-editorial text-2xl tracking-[0.16em] text-[#141413]">{t.brand}</p>
          <p className="text-xs text-[#5C564F]">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <StudioShell />;
  }

  return (
    <>
      <LandingPage
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenPrivacy={() => setPrivacyModalOpen(true)}
      />
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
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
