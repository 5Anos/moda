import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  Globe,
  Home,
  Layers,
  LogOut,
  Menu,
  Scissors,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { STUDIO_ASSETS } from '../../data/seedStudio';
import type { StudioSection } from '../../types/studio';
import { MonogramRMark } from '../BrandMark';
import { StudioImage } from '../GarmentIllustration';
import { DashboardView } from './DashboardView';
import { CreationStudioView } from './CreationStudioView';
import { CreationsView, PartnerPortalView } from './CreationsAtelierOrdersView';
import { AccountView, AdminView } from './AccountSettingsAdminView';

/**
 * Strictly 3 primary customer navigation destinations:
 * 1. O Meu Atelier (dashboard)
 * 2. Criar Peça (create)
 * 3. Os Meus Projetos (creations)
 * Account, language, credits summary, and sign out live inside the compact top-bar Profile menu.
 */
const NAV_ITEMS: Array<{ id: StudioSection; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', icon: Home },
  { id: 'create', icon: Scissors },
  { id: 'creations', icon: Layers },
];

function getInitials(name: string): string {
  const cleaned = name
    .replace(/\([^)]*\)/g, ' ')
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/[^A-Za-zÀ-ÿ]/g, ''))
    .filter(Boolean);
  if (cleaned.length === 0) return 'AR';
  if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
  return `${cleaned[0][0]}${cleaned[cleaned.length - 1][0]}`.toUpperCase();
}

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
    exitDemoToAuth,
    emailVerificationNeeded,
    resendVerificationEmail,
    signOutUser,
  } = useStudio();

  const isEn = language === 'en';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [verificationDismissed, setVerificationDismissed] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeSection]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [profileMenuOpen]);

  const handleNav = (section: StudioSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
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
    <div className="flex flex-col h-full bg-[#292F17] text-[#FAF7F2] relative overflow-hidden">
      {/* Brand Lockup */}
      <div className="px-6 pt-7 pb-6 flex items-start justify-between gap-2 relative z-10">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="text-center flex-1 space-y-1.5 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FAF7F2]"
        >
          <MonogramRMark className="w-8 h-6 mx-auto text-[#C9C1AD]" />
          <span className="block font-editorial text-xl tracking-[0.2em] leading-none text-[#FAF7F2]">
            ATELIER
          </span>
          <span className="block font-editorial text-xl tracking-[0.2em] leading-tight text-[#FAF7F2]">
            REVERIE
          </span>
          <span className="block text-[10px] tracking-[0.14em] text-[#B9B29E] pt-0.5">
            {isEn ? 'Intelligent Circular Fashion' : 'Moda Circular Inteligente'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label={t.common.close}
          className="lg:hidden p-1.5 text-[#D8D1C2] hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary 3-Destination Navigation */}
      <nav aria-label="Studio navigation" className="px-3.5 py-2 space-y-1.5 relative z-10">
        {NAV_ITEMS.map(({ id, icon: Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNav(id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-lg text-sm transition-colors text-left cursor-pointer ${
                active
                  ? 'bg-[#FAF7F2]/16 text-[#FAF7F2] font-medium'
                  : 'text-[#D6D0C2] hover:bg-[#FAF7F2]/8 hover:text-[#FAF7F2]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0 stroke-[1.7]" />
                <span className="truncate whitespace-nowrap">{t.nav[id]}</span>
              </span>
              {id === 'create' && session.hasUnsavedChanges && (
                <span className="text-[11px] font-mono tabular-nums text-[#E4DDD1] shrink-0">
                  {session.sourceGarments.length}
                </span>
              )}
              {id === 'creations' && projects.length > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-[#C9C1AD] shrink-0">
                  {projects.length}
                </span>
              )}
            </button>
          );
        })}

        {(isPartner || isAdmin) && (
          <div className="pt-4 mt-4 border-t border-[#FAF7F2]/12 space-y-1">
            <p className="px-3.5 pb-1 text-[10px] tracking-[0.16em] uppercase text-[#A9A28E]">
              {isEn ? 'Professional' : 'Profissional'}
            </p>
            {isPartner && (
              <button
                type="button"
                onClick={() => handleNav('partner')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                  activeSection === 'partner'
                    ? 'bg-[#FAF7F2]/16 text-[#FAF7F2] font-medium'
                    : 'text-[#C9C1AD] hover:bg-[#FAF7F2]/8 hover:text-[#FAF7F2]'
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
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                  activeSection === 'admin'
                    ? 'bg-[#FAF7F2]/16 text-[#FAF7F2] font-medium'
                    : 'text-[#C9C1AD] hover:bg-[#FAF7F2]/8 hover:text-[#FAF7F2]'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.nav.admin}</span>
              </button>
            )}
          </div>
        )}
      </nav>

      {/* Subtle Divider */}
      <div className="mx-6 my-4 h-px bg-[#FAF7F2]/15 relative z-10" />

      {/* Bottom Editorial Atelier Craft Detail (Reference 3) */}
      <div className="mt-auto relative h-56 shrink-0 overflow-hidden select-none">
        <StudioImage
          src={STUDIO_ASSETS.editorialSidebarCraft}
          alt=""
          className="w-full h-full object-cover object-center opacity-85"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#292F17] via-[#292F17]/30 to-[#292F17]/20"
        />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F3EC] text-[#1D1C19] flex overflow-x-clip">
      {/* Desktop Deep Olive Sidebar */}
      <aside className="hidden lg:block w-60 xl:w-64 shrink-0 sticky top-0 h-screen no-print">
        {SidebarNav}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-xl">{SidebarNav}</div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/45"
          />
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Minimal Studio Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#F7F3EC]/94 backdrop-blur-md border-b border-[#E3DBD0] px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={isEn ? 'Open navigation menu' : 'Abrir menu de navegação'}
              className="lg:hidden p-2 rounded-lg border border-[#E3DBD0] bg-[#FDFBF7] text-[#1D1C19] hover:bg-[#EFE9DE] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#6F685D] truncate">
              <span className="hidden sm:inline tracking-[0.14em] uppercase text-[11px]">
                {t.brand}
              </span>
              <span className="hidden sm:inline text-[#C2B8A8]" aria-hidden="true">
                /
              </span>
              <span className="text-[#1D1C19] font-medium truncate">{t.nav[activeSection]}</span>
            </div>
          </div>

          {/* Compact Profile, Account, Credits & Language Control */}
          <div className="relative shrink-0" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((open) => !open)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full border border-[#E3DBD0] bg-[#FDFBF7] hover:bg-[#EFE9DE] transition-colors cursor-pointer"
            >
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-[#3A4222] text-[#FAF7F2] text-[11px] font-medium flex items-center justify-center shrink-0">
                  {getInitials(profile.displayName)}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-medium text-[#1D1C19] max-w-[140px] truncate">
                {profile.displayName}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#5F5950]" />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-68 rounded-xl border border-[#E3DBD0] bg-[#FDFBF7] shadow-lg py-2 z-50 text-xs"
              >
                <div className="px-4 py-2.5 border-b border-[#EFE9DE] space-y-0.5">
                  <p className="font-medium text-[#1D1C19] truncate">{profile.displayName}</p>
                  <p className="text-[11px] text-[#6F685D] truncate">{profile.email}</p>
                  <div className="pt-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-[#5F5950] inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#6B7349]" />
                      {isEn ? 'AI Credits' : 'Créditos IA'}
                    </span>
                    <span className="font-mono font-medium text-[#3A4222] tabular-nums">
                      {profile.aiCredits}
                    </span>
                  </div>
                </div>

                {/* Language Switcher */}
                <div className="px-4 py-2.5 border-b border-[#EFE9DE] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[#5F5950]">
                    <Globe className="w-3.5 h-3.5 text-[#6B7349]" />
                    <span>{isEn ? 'Language' : 'Idioma'}</span>
                  </span>
                  <div className="inline-flex rounded-md border border-[#E3DBD0] bg-[#F7F3EC] p-0.5">
                    <button
                      type="button"
                      onClick={() => setLanguage('pt-PT')}
                      className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                        language === 'pt-PT'
                          ? 'bg-[#3A4222] text-[#FAF7F2] font-medium'
                          : 'text-[#5F5950]'
                      }`}
                    >
                      PT
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                        language === 'en'
                          ? 'bg-[#3A4222] text-[#FAF7F2] font-medium'
                          : 'text-[#5F5950]'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>

                {/* Account & Auth Actions */}
                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('account')}
                    className="w-full px-4 py-2 text-left text-[#1D1C19] hover:bg-[#EFE9DE] flex items-center gap-2.5 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-[#6B7349]" />
                    <span>{t.nav.account}</span>
                  </button>

                  {!firebaseUser ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          exitDemoToAuth('login');
                        }}
                        className="w-full px-4 py-2 text-left text-[#3A4222] font-medium hover:bg-[#EFE9DE] flex items-center gap-2.5 cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Sign in / Create account' : 'Iniciar sessão / Criar conta'}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void signInWithGoogle();
                        }}
                        className="w-full px-4 py-2 text-left text-[#5F5950] hover:bg-[#EFE9DE] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>{t.auth.continueWithGoogle}</span>
                      </button>
                    </>
                  ) : (
                    <div className="px-4 py-1.5 text-[11px] text-[#5F5950]">
                      {firestoreConnection?.reachable
                        ? t.auth.cloudSynced
                        : isEn
                          ? 'Firebase sync check needed'
                          : 'Sincronização Firebase pendente'}
                    </div>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void signOutUser();
                    }}
                    className="w-full px-4 py-2 text-left text-[#9E2A2B] hover:bg-[#FDF3F2] flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t.auth.signOut}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Quiet Demo Mode Notice (only when not signed in to Firebase) */}
        {!firebaseUser && (
          <div className="bg-[#EFE9DE] border-b border-[#E3DBD0] px-4 sm:px-8 py-2 text-xs text-[#5F5950] flex flex-wrap items-center justify-between gap-2 no-print">
            <span>{t.auth.previewBanner}</span>
            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => exitDemoToAuth('login')}
                className="text-[#3A4222] font-medium underline underline-offset-4 hover:text-[#1D1C19] whitespace-nowrap cursor-pointer"
              >
                {isEn ? 'Sign in / Create account' : 'Iniciar sessão / Criar conta'}
              </button>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="text-[#5F5950] hover:text-[#1D1C19] whitespace-nowrap cursor-pointer"
              >
                {t.auth.continueWithGoogle}
              </button>
            </div>
          </div>
        )}

        {/* Email Verification Banner for newly created Email/Password accounts */}
        {emailVerificationNeeded && !verificationDismissed && (
          <div className="bg-[#F6F1E4] border-b border-[#DFD2B8] px-4 sm:px-8 py-2.5 text-xs text-[#5B4828] flex flex-wrap items-center justify-between gap-3 no-print">
            <span>
              {isEn
                ? 'Please verify your email address via the link we sent you to unlock full account security.'
                : 'Confirme o seu endereço de email através da ligação que enviámos para reforçar a segurança da sua conta.'}
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={resendingVerification}
                onClick={async () => {
                  setResendingVerification(true);
                  try {
                    await resendVerificationEmail();
                  } finally {
                    setResendingVerification(false);
                  }
                }}
                className="font-medium text-[#3A4222] underline underline-offset-4 hover:text-[#1D1C19] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {resendingVerification
                  ? t.common.loading
                  : isEn
                    ? 'Resend verification email'
                    : 'Reenviar email de verificação'}
              </button>
              <button
                type="button"
                onClick={() => setVerificationDismissed(true)}
                aria-label={t.common.close}
                className="p-1 text-[#7F6B4E] hover:text-[#1D1C19] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 sm:max-w-md rounded-xl bg-[#292F17] text-[#FAF7F2] px-4 py-3 text-xs flex items-center justify-between gap-4 border border-[#3A4222] shadow-lg no-print"
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={clearToast}
              aria-label={t.common.close}
              className="text-[#C9C1AD] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Studio Page */}
        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-9 max-w-[1260px] w-full mx-auto">
          {renderSection()}
        </main>
      </div>
    </div>
  );
};
