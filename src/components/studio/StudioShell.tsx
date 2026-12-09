import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import type { StudioSection } from '../../types/studio';
import { DashboardView } from './DashboardView';
import { CreationStudioView } from './CreationStudioView';
import { CreationsView, PartnerPortalView } from './CreationsAtelierOrdersView';
import { AccountView, AdminView } from './AccountSettingsAdminView';

/**
 * Simplified 3-item primary customer navigation:
 * 1. O Meu Atelier (dashboard)
 * 2. Criar peça (create)
 * 3. Os meus projetos (creations)
 * Profile, preferences, language, and GDPR live under the discreet top-bar Account control.
 */
const NAV_ITEMS: Array<{ id: StudioSection; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'create', icon: Sparkles },
  { id: 'creations', icon: Bookmark },
];

export const StudioShell: React.FC = () => {
  const {
    t,
    language,
    setLanguage,
    firebaseUser,
    firestoreConnection,
    isPartner,
    isAdmin,
    activeSection,
    setActiveSection,
    profile,
    session,
    projects,
    toast,
    clearToast,
    signInWithGoogle,
    signOutUser,
  } = useStudio();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeSection]);

  const handleNav = (section: StudioSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'create':
        return <CreationStudioView />;
      case 'creations':
        return <CreationsView />;
      case 'account':
        return <AccountView />;
      case 'partner':
        return <PartnerPortalView />;
      case 'admin':
        return <AdminView />;
      default:
        return <DashboardView />;
    }
  };

  const SidebarNav = (
    <div className="flex flex-col h-full bg-white border-r border-[#E5DFD5]">
      <div className="h-16 px-6 flex items-center justify-between border-b border-[#E5DFD5]">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="font-editorial text-lg tracking-[0.16em] text-[#141413] whitespace-nowrap cursor-pointer"
        >
          {t.brand}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label={t.common.close}
          className="lg:hidden p-1.5 text-[#5C564F] hover:text-[#141413] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Studio navigation" className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {NAV_ITEMS.map(({ id, icon: Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNav(id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs transition-colors text-left cursor-pointer ${
                active
                  ? 'bg-[#141413] text-[#FAF8F5] font-medium'
                  : 'text-[#5C564F] hover:bg-[#FAF8F5] hover:text-[#141413]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.nav[id]}</span>
              </span>
              {id === 'create' && session.hasUnsavedChanges && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 shrink-0 ${
                    active ? 'bg-[#8C7355] text-white' : 'bg-[#F2EDE6] text-[#8C7355]'
                  }`}
                >
                  {session.sourceGarments.length}
                </span>
              )}
              {id === 'creations' && projects.length > 0 && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 shrink-0 ${
                    active ? 'bg-[#8C7355] text-white' : 'bg-[#F2EDE6] text-[#5C564F]'
                  }`}
                >
                  {projects.length}
                </span>
              )}
            </button>
          );
        })}

        {(isPartner || isAdmin) && (
          <div className="pt-3 mt-3 border-t border-[#E5DFD5] space-y-1">
            <p className="px-3 pb-1 text-[10px] uppercase tracking-wider text-[#8C7355]">
              {language === 'en' ? 'Professional' : 'Profissional'}
            </p>
            {isPartner && (
              <button
                type="button"
                onClick={() => handleNav('partner')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs transition-colors text-left cursor-pointer ${
                  activeSection === 'partner'
                    ? 'bg-[#141413] text-[#FAF8F5] font-medium'
                    : 'text-[#5C564F] hover:bg-[#FAF8F5] hover:text-[#141413]'
                }`}
              >
                <Briefcase className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.nav.partner}</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs transition-colors text-left cursor-pointer ${
                  activeSection === 'admin'
                    ? 'bg-[#141413] text-[#FAF8F5] font-medium'
                    : 'text-[#8C7355] hover:bg-[#FAF8F5] hover:text-[#141413]'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.nav.admin}</span>
              </button>
            )}
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-[#E5DFD5] space-y-3 text-xs">
        <button
          type="button"
          onClick={() => handleNav('account')}
          className="w-full flex items-center justify-between gap-2 text-left text-[#5C564F] hover:text-[#141413] transition-colors cursor-pointer"
          aria-label={t.nav.account}
        >
          <span className="inline-flex items-center gap-2 truncate min-w-0">
            <User className="w-3.5 h-3.5 shrink-0 text-[#8C7355]" />
            <span className="truncate">{profile.displayName}</span>
          </span>
          <span className="text-[11px] underline shrink-0">{t.nav.account}</span>
        </button>
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="w-full flex items-center justify-center gap-2 py-2 border border-[#E5DFD5] text-[#5C564F] hover:text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t.auth.signOut}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141413] flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {SidebarNav}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{SidebarNav}</div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/40"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Studio Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E5DFD5] px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open studio navigation"
              className="lg:hidden p-2 border border-[#E5DFD5] bg-white text-[#141413] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#5C564F] truncate">
              <span className="hidden sm:inline">{t.brand}</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="text-[#141413] font-medium truncate">{t.nav[activeSection]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label={language === 'en' ? 'Language' : 'Idioma'}
              className="flex items-center border border-[#E5DFD5] bg-white p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setLanguage('pt-PT')}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  language === 'pt-PT'
                    ? 'bg-[#141413] text-[#FAF8F5] font-medium'
                    : 'text-[#5C564F] hover:text-[#141413]'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#141413] text-[#FAF8F5] font-medium'
                    : 'text-[#5C564F] hover:text-[#141413]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Discreet Top-Bar Account & Preferences Control (NOT a 4th primary sidebar item) */}
            <button
              type="button"
              onClick={() => handleNav('account')}
              aria-label={t.nav.account}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs transition-colors cursor-pointer ${
                activeSection === 'account'
                  ? 'border-[#141413] bg-[#141413] text-[#FAF8F5]'
                  : 'border-[#E5DFD5] bg-white text-[#5C564F] hover:text-[#141413] hover:border-[#8C7355]'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.nav.account}</span>
            </button>

            {!firebaseUser ? (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-3.5 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] whitespace-nowrap cursor-pointer"
              >
                {language === 'en' ? 'Sign in (Firebase)' : 'Iniciar Sessão'}
              </button>
            ) : (
              <span
                className={`hidden md:inline-flex items-center gap-1.5 text-xs ${
                  firestoreConnection?.reachable ? 'text-[#1B6B4A]' : 'text-[#A15C07]'
                }`}
                title={firestoreConnection?.message ?? ''}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>
                  {firestoreConnection?.reachable
                    ? t.auth.cloudSynced
                    : language === 'en'
                      ? 'Firebase check needed'
                      : 'Verificar Firebase'}
                </span>
              </span>
            )}
          </div>
        </header>

        {/* Honest Preview Notice */}
        {!firebaseUser && (
          <div className="bg-[#F2EDE6] border-b border-[#E5DFD5] px-4 sm:px-8 py-2.5 text-xs text-[#5C564F] flex flex-wrap items-center justify-between gap-2 no-print">
            <span>{t.auth.previewBanner}</span>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="text-[#141413] font-medium underline hover:no-underline cursor-pointer"
            >
              {t.auth.continueWithGoogle}
            </button>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 sm:max-w-md bg-[#141413] text-[#FAF8F5] px-4 py-3 text-xs flex items-center justify-between gap-4 border border-[#2B2A27] shadow-lg no-print"
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={clearToast}
              aria-label={t.common.close}
              className="text-[#C7B8A1] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Studio View */}
        <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-7xl w-full mx-auto">
          {renderSection()}
        </main>
      </div>
    </div>
  );
};
