import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Gem,
  Leaf,
  Lock,
  Mail,
  Shirt,
  User,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { STUDIO_ASSETS } from '../data/seedStudio';
import {
  validatePasswordResetForm,
  validateSignInForm,
  validateSignUpForm,
} from '../lib/authValidation';
import { OliveSprigMark } from './BrandMark';
import { StudioImage } from './GarmentIllustration';

export type AuthViewMode = 'signin' | 'signup' | 'reset';

interface AuthPageProps {
  initialMode?: AuthViewMode;
  onBackToLanding: () => void;
  onOpenPrivacy: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'signin',
  onBackToLanding,
  onOpenPrivacy,
}) => {
  const {
    t,
    language,
    setLanguage,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    signInWithGoogle,
    enterDemoMode,
  } = useStudio();

  const isEn = language === 'en';
  const [mode, setMode] = useState<AuthViewMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const switchMode = (next: AuthViewMode) => {
    setMode(next);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (mode === 'signin') {
      const check = validateSignInForm({ email, password, language });
      if (!check.valid) {
        setErrorMessage(check.error || null);
        return;
      }
      setSubmitting(true);
      try {
        const res = await signInWithEmail({ email, password, rememberMe });
        if (!res.ok) {
          setErrorMessage(res.error || null);
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup') {
      const check = validateSignUpForm({
        displayName,
        email,
        password,
        confirmPassword,
        language,
      });
      if (!check.valid) {
        setErrorMessage(check.error || null);
        return;
      }
      setSubmitting(true);
      try {
        const res = await signUpWithEmail({ displayName, email, password });
        if (!res.ok) {
          setErrorMessage(res.error || null);
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const check = validatePasswordResetForm({ email, language });
    if (!check.valid) {
      setErrorMessage(check.error || null);
      return;
    }
    setSubmitting(true);
    try {
      const res = await sendPasswordReset(email);
      if (res.ok) {
        setSuccessMessage(
          isEn
            ? 'Password reset instructions were sent to your inbox. Check your spam folder if needed.'
            : 'Enviámos as instruções de recuperação para o seu email. Verifique também a pasta de spam.',
        );
      } else {
        setErrorMessage(res.error || null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setGoogleBusy(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setErrorMessage(res.error || null);
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const headingText =
    mode === 'signin'
      ? isEn
        ? 'Enter the Atelier'
        : 'Entrar no Atelier'
      : mode === 'signup'
        ? isEn
          ? 'Create Your Account'
          : 'Criar Conta no Atelier'
        : isEn
          ? 'Reset Password'
          : 'Recuperar Palavra-passe';

  const subtitleText =
    mode === 'signin'
      ? isEn
        ? 'Access your creative space, follow your saved projects, and give shape to new pieces.'
        : 'Aceda ao seu espaço de criação, acompanhe os seus projetos e dê forma a novas peças.'
      : mode === 'signup'
        ? isEn
          ? 'Save your accepted creations, 2D cutting layouts, and atelier quotations in one serene space.'
          : 'Guarde os seus projetos aceites, planos de corte 2D e pedidos de orçamento num único espaço.'
        : isEn
          ? 'Enter the email address associated with your account and we will send a recovery link.'
          : 'Indique o endereço de email associado à sua conta para receber uma ligação de recuperação.';

  return (
    <div className="min-h-screen bg-[#F7F3EC] text-[#1D1C19] grid lg:grid-cols-12">
      {/* Left Split: Editorial Atelier Photography (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-6 lg:sticky lg:top-0 lg:h-screen relative overflow-hidden bg-[#292F17] flex-col justify-between p-12 text-[#FAF7F2]">
        <StudioImage
          src={STUDIO_ASSETS.editorialAuthMannequin}
          alt={
            isEn
              ? 'Atelier Reverie tailor mannequin wearing a reconstructed patchwork denim and linen jacket'
              : 'Manequim de costura Atelier Reverie com casaco reconstruído em ganga e linho'
          }
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#1A1E10]/88 via-[#1A1E10]/25 to-[#1A1E10]/55"
        />

        {/* Top Left Editorial Wordmark */}
        <div className="relative z-10 space-y-2.5 max-w-xs">
          <button
            type="button"
            onClick={onBackToLanding}
            className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FAF7F2]"
          >
            <span className="block font-editorial text-3xl tracking-[0.18em] leading-none text-[#FAF7F2]">
              ATELIER
            </span>
            <span className="block font-editorial text-3xl tracking-[0.18em] leading-tight text-[#FAF7F2]">
              REVERIE
            </span>
          </button>
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#E4DDD1]">
            {isEn ? 'Intelligent Circular Fashion' : 'Moda Circular Inteligente'}
          </p>
          <div className="w-16 h-px bg-[#FAF7F2]/40 pt-1" />
        </div>

        {/* Bottom Left Editorial Quote */}
        <div className="relative z-10 max-w-sm space-y-3">
          <h2 className="font-editorial italic text-4xl xl:text-[2.75rem] leading-[1.1] font-normal text-[#FAF7F2]">
            {isEn ? 'Giving new life to clothes with a story.' : 'Damos nova vida a roupas com história.'}
          </h2>
          <p className="text-sm text-[#E9E3D7] leading-relaxed">
            {isEn
              ? 'Transform pieces you already own into unique, sustainable, and truly personal creations.'
              : 'Transforme peças que já tem em criações únicas, sustentáveis e verdadeiramente suas.'}
          </p>
        </div>
      </aside>

      {/* Right Split: Authentication Workspace */}
      <main className="lg:col-span-6 flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8 lg:px-14 lg:py-10 min-h-screen">
        {/* Compact Top Bar */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-xs text-[#5F5950] hover:text-[#1D1C19] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEn ? 'Back to homepage' : 'Voltar à página inicial'}</span>
          </button>

          <div
            role="group"
            aria-label={isEn ? 'Language selector' : 'Seletor de idioma'}
            className="inline-flex items-center rounded-md border border-[#E3DBD0] bg-[#FDFBF7] p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setLanguage('pt-PT')}
              className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                language === 'pt-PT'
                  ? 'bg-[#3A4222] text-[#FAF7F2] font-medium'
                  : 'text-[#5F5950] hover:text-[#1D1C19]'
              }`}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                language === 'en'
                  ? 'bg-[#3A4222] text-[#FAF7F2] font-medium'
                  : 'text-[#5F5950] hover:text-[#1D1C19]'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Centered Form Card */}
        <div className="w-full max-w-[420px] mx-auto my-8 space-y-7">
          <div className="text-center space-y-2.5">
            <OliveSprigMark className="w-12 h-7 mx-auto text-[#667042]" />
            <div className="space-y-0.5">
              <p className="font-editorial text-lg tracking-[0.22em] text-[#1D1C19]">{t.brand}</p>
              <p className="text-[10px] tracking-[0.2em] uppercase text-[#7F6B4E]">
                {isEn ? 'Intelligent Circular Fashion' : 'Moda Circular Inteligente'}
              </p>
            </div>
            <h1 className="font-editorial text-4xl sm:text-[2.65rem] leading-tight text-[#1D1C19] font-normal pt-2">
              {headingText}
            </h1>
            <p className="text-sm text-[#5F5950] leading-relaxed max-w-sm mx-auto">
              {subtitleText}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-[#9E2A2B]/30 bg-[#FDF3F2] px-4 py-3 text-xs text-[#7F1D1D] flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-lg border border-[#2F5A3B]/30 bg-[#F1F6F2] px-4 py-3 text-xs text-[#23472D] flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="sr-only">
                  {isEn ? 'Full name' : 'Nome completo'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#7F6B4E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={isEn ? 'Your name' : 'O seu nome'}
                    className="w-full rounded-lg border border-[#D8CFC2] bg-[#FDFBF7] pl-10 pr-4 py-3 text-sm text-[#1D1C19] placeholder:text-[#8E867B] focus:outline-none focus:border-[#3A4222] transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="sr-only">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7F6B4E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full rounded-lg border border-[#D8CFC2] bg-[#FDFBF7] pl-10 pr-4 py-3 text-sm text-[#1D1C19] placeholder:text-[#8E867B] focus:outline-none focus:border-[#3A4222] transition-colors"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label htmlFor="auth-password" className="sr-only">
                  {isEn ? 'Password' : 'Palavra-passe'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7F6B4E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isEn ? 'Password' : 'Palavra-passe'}
                    className="w-full rounded-lg border border-[#D8CFC2] bg-[#FDFBF7] pl-10 pr-11 py-3 text-sm text-[#1D1C19] placeholder:text-[#8E867B] focus:outline-none focus:border-[#3A4222] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? isEn
                          ? 'Hide password'
                          : 'Ocultar palavra-passe'
                        : isEn
                          ? 'Show password'
                          : 'Mostrar palavra-passe'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#7F6B4E] hover:text-[#1D1C19] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-confirm-password" className="sr-only">
                  {isEn ? 'Confirm password' : 'Confirmar palavra-passe'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7F6B4E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={isEn ? 'Confirm password' : 'Confirmar palavra-passe'}
                    className="w-full rounded-lg border border-[#D8CFC2] bg-[#FDFBF7] pl-10 pr-4 py-3 text-sm text-[#1D1C19] placeholder:text-[#8E867B] focus:outline-none focus:border-[#3A4222] transition-colors"
                  />
                </div>
              </div>
            )}

            {mode === 'signin' && (
              <div className="flex items-center justify-between gap-3 text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 text-[#5F5950] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#C9BFAF] accent-[#3A4222] w-3.5 h-3.5"
                  />
                  <span>{isEn ? 'Keep me signed in' : 'Manter sessão iniciada'}</span>
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-[#5F5950] hover:text-[#1D1C19] underline underline-offset-4 transition-colors cursor-pointer"
                >
                  {isEn ? 'Forgot password?' : 'Esqueci-me da palavra-passe'}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg py-3.5 px-5 bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-sm font-medium transition-colors inline-flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
            >
              <span>
                {submitting
                  ? t.common.loading
                  : mode === 'signin'
                    ? isEn
                      ? 'Sign In'
                      : 'Entrar'
                    : mode === 'signup'
                      ? isEn
                        ? 'Create Account'
                        : 'Criar conta'
                      : isEn
                        ? 'Send Reset Link'
                        : 'Enviar ligação de recuperação'}
              </span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Clean Divider */}
          <div className="flex items-center gap-3 text-xs text-[#8E867B]">
            <div className="h-px flex-1 bg-[#E3DBD0]" />
            <span>{isEn ? 'or' : 'ou'}</span>
            <div className="h-px flex-1 bg-[#E3DBD0]" />
          </div>

          {/* Secondary Account Actions */}
          <div className="space-y-2.5">
            {mode === 'signin' ? (
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="w-full rounded-lg py-3 px-5 border border-[#C9BFAF] bg-[#FDFBF7] hover:bg-[#EFE9DE] text-[#1D1C19] text-sm font-medium transition-colors cursor-pointer"
              >
                {isEn ? 'Create account' : 'Criar conta'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="w-full rounded-lg py-3 px-5 border border-[#C9BFAF] bg-[#FDFBF7] hover:bg-[#EFE9DE] text-[#1D1C19] text-sm font-medium transition-colors cursor-pointer"
              >
                {isEn ? 'Back to sign in' : 'Voltar a iniciar sessão'}
              </button>
            )}

            <button
              type="button"
              disabled={googleBusy}
              onClick={handleGoogleSignIn}
              className="w-full rounded-lg py-3 px-5 border border-[#E3DBD0] bg-white hover:bg-[#EFE9DE]/70 text-[#1D1C19] text-xs font-medium transition-colors inline-flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.09Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{googleBusy ? t.common.loading : t.auth.continueWithGoogle}</span>
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={enterDemoMode}
                className="text-xs text-[#5F5950] hover:text-[#3A4222] underline underline-offset-4 transition-colors cursor-pointer"
              >
                {t.auth.continueDemoMode}
              </button>
            </div>
          </div>

          {/* 3 Quiet Brand Value Pillars */}
          <div className="pt-6 border-t border-[#E3DBD0] grid grid-cols-3 gap-4 text-center">
            <div className="space-y-1.5">
              <Shirt className="w-4 h-4 mx-auto text-[#6B7349]" />
              <p className="text-[11px] leading-snug text-[#5F5950]">
                {isEn ? 'Create with your own clothes' : 'Crie com as suas próprias roupas'}
              </p>
            </div>
            <div className="space-y-1.5">
              <Leaf className="w-4 h-4 mx-auto text-[#6B7349]" />
              <p className="text-[11px] leading-snug text-[#5F5950]">
                {isEn ? 'Reduce textile waste' : 'Reduza o desperdício têxtil'}
              </p>
            </div>
            <div className="space-y-1.5">
              <Gem className="w-4 h-4 mx-auto text-[#6B7349]" />
              <p className="text-[11px] leading-snug text-[#5F5950]">
                {isEn ? 'Unique pieces with purpose' : 'Peças únicas, com propósito'}
              </p>
            </div>
          </div>
        </div>

        {/* Quiet Privacy Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#7F776B] pt-4 border-t border-[#E3DBD0]/70">
          <span>
            {isEn
              ? 'Source garment photos stay temporary in your browser.'
              : 'As fotografias originais das peças nunca ficam guardadas.'}
          </span>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="hover:text-[#1D1C19] underline underline-offset-4 cursor-pointer"
          >
            {t.landing.gdprLink}
          </button>
        </div>
      </main>
    </div>
  );
};
