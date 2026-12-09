import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  Globe,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { EMPTY_BODY_MEASUREMENTS, SUBSCRIPTION_PLANS } from '../../data/seedStudio';
import {
  createStripeCheckoutSession,
  fetchAdminConfigHealth,
  type ServerConfigHealth,
} from '../../lib/aiClient';
import type { Language, PlatformConfig } from '../../types/studio';

// ==================== CONSOLIDATED ACCOUNT & PREFERENCES ====================
export const AccountView: React.FC = () => {
  const {
    t,
    language,
    setLanguage,
    profile,
    firebaseUser,
    firestoreConnection,
    creditTransactions,
    notifications,
    updateProfile,
    markNotificationRead,
    exportPersonalData,
    clearPersonalData,
    signInWithGoogle,
    signOutUser,
  } = useStudio();

  const isEn = language === 'en';
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [gdprConsent, setGdprConsent] = useState(profile.gdprConsent);
  const [aiConsent, setAiConsent] = useState(profile.aiProcessingConsent);
  const [confirmClear, setConfirmClear] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    await updateProfile({
      displayName: displayName.trim() || profile.displayName,
      gdprConsent,
      gdprConsentAt: gdprConsent ? profile.gdprConsentAt || now : undefined,
      aiProcessingConsent: aiConsent,
      aiProcessingConsentAt: aiConsent ? profile.aiProcessingConsentAt || now : undefined,
    });
  };

  const handleLangChange = async (nextLang: Language) => {
    setLanguage(nextLang);
    await updateProfile({ preferredLanguage: nextLang });
  };

  const handleClearBodyMeasurements = async () => {
    await updateProfile({
      bodyMeasurements: { ...EMPTY_BODY_MEASUREMENTS },
    });
  };

  const handleConfirmDeleteAll = async () => {
    setDeleteFeedback(null);
    const res = await clearPersonalData();
    if (!res.ok && res.error) {
      setDeleteFeedback(res.error);
    }
    setConfirmClear(false);
  };

  const handleCheckout = async (itemId: string, title: string, amountEur: number, mode: 'credit_pack' | 'subscription') => {
    setCheckoutNotice(null);
    if (!firebaseUser) {
      setCheckoutNotice(
        isEn
          ? 'Sign in with Google before starting Stripe Checkout.'
          : 'Inicie sessão com Google antes de iniciar o pagamento Stripe.',
      );
      return;
    }
    setCheckoutBusy(itemId);
    try {
      const res = await createStripeCheckoutSession({
        mode,
        itemId,
        title,
        amountEur,
        language,
      });
      if (res.available && res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        setCheckoutNotice(
          res.reason ||
            (isEn
              ? 'Stripe payments are not yet configured on this server (missing STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET).'
              : 'Os pagamentos Stripe ainda não estão configurados neste servidor (em falta STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET).'),
        );
      }
    } finally {
      setCheckoutBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.account.title}
          </h1>
          <p className="text-xs text-[#5C564F] mt-1">
            {profile.email} · {firebaseUser ? t.auth.cloudSynced : t.auth.previewBanner}
          </p>
          {firestoreConnection && (
            <p className="text-[11px] font-mono text-[#8C7355] mt-1">
              Firestore: {firestoreConnection.status} — {firestoreConnection.message}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {!firebaseUser && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
            >
              {t.auth.continueWithGoogle}
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="px-4 py-2 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#F2EDE6] cursor-pointer"
          >
            {t.auth.signOut}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-6 bg-white border border-[#E5DFD5] p-6 space-y-5"
        >
          <h2 className="font-editorial text-2xl text-[#141413]">{t.account.profileSection}</h2>
          <div>
            <label htmlFor="acc-name" className="block text-xs text-[#5C564F] mb-1">
              {isEn ? 'Display Name' : 'Nome de Apresentação'}
            </label>
            <input
              id="acc-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-sm text-[#141413]"
            />
          </div>

          {/* Embedded Language Preference (consolidated from removed Settings nav item) */}
          <div className="pt-3 border-t border-[#E5DFD5] space-y-2.5">
            <h3 className="text-xs font-medium text-[#141413] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#8C7355]" />
              <span>{isEn ? 'Language & Localization' : 'Idioma e Localização'}</span>
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleLangChange('pt-PT')}
                className={`px-3.5 py-2 text-xs border cursor-pointer ${
                  language === 'pt-PT'
                    ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                    : 'bg-[#FAF8F5] text-[#141413] border-[#E5DFD5]'
                }`}
              >
                Português (Portugal)
              </button>
              <button
                type="button"
                onClick={() => void handleLangChange('en')}
                className={`px-3.5 py-2 text-xs border cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                    : 'bg-[#FAF8F5] text-[#141413] border-[#E5DFD5]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5DFD5] space-y-3">
            <h3 className="text-xs font-medium text-[#141413] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1B6B4A]" />
              <span>{t.account.gdprSection}</span>
            </h3>

            <div className="bg-[#FAF8F5] border border-[#E5DFD5] p-3 text-[11px] text-[#5C564F] flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-[#1B6B4A] shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'Original source garment photographs are never stored permanently in Firebase, localStorage, or IndexedDB.'
                  : 'As fotografias originais das roupas a transformar nunca são guardadas permanentemente no Firebase, localStorage ou IndexedDB.'}
              </span>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#5C564F] cursor-pointer">
              <input
                type="checkbox"
                checked={gdprConsent}
                onChange={(e) => setGdprConsent(e.target.checked)}
                className="mt-0.5 accent-[#141413]"
              />
              <span>
                {isEn
                  ? 'I consent to private Firebase storage of my explicitly accepted creations and optional profile preferences under EU GDPR.'
                  : 'Consinto o armazenamento privado no Firebase apenas das criações que aceitar explicitamente e preferências de perfil (RGPD UE).'}
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#5C564F] cursor-pointer">
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(e) => setAiConsent(e.target.checked)}
                className="mt-0.5 accent-[#141413]"
              />
              <span>{t.create.aiConsentLabel}</span>
            </label>
          </div>

          {profile.bodyMeasurements?.bustCm && (
            <div className="pt-3 border-t border-[#E5DFD5] flex items-center justify-between text-xs">
              <span className="text-[#5C564F]">
                {isEn ? 'Optional saved body measurements:' : 'Medidas corporais guardadas (opcional):'}{' '}
                <strong className="font-mono text-[#141413]">
                  {profile.bodyMeasurements.bustCm}/{profile.bodyMeasurements.waistCm ?? '—'}/
                  {profile.bodyMeasurements.hipsCm ?? '—'} cm
                </strong>
              </span>
              <button
                type="button"
                onClick={() => void handleClearBodyMeasurements()}
                className="text-[#8C2F2B] underline cursor-pointer"
              >
                {isEn ? 'Clear' : 'Limpar'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
            >
              {t.common.save}
            </button>
            <button
              type="button"
              onClick={exportPersonalData}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.account.exportMyData}</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[#E5DFD5] space-y-2">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 text-xs text-[#A82424] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.account.deleteMyData}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-[#A82424]">
                  {isEn
                    ? 'Confirm permanent deletion of all cloud projects, quotes, visuals, and account?'
                    : 'Confirmar eliminação permanente de todos os projetos, orçamentos, visuais e conta na nuvem?'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleConfirmDeleteAll()}
                  className="px-3 py-1.5 bg-[#A82424] text-white cursor-pointer"
                >
                  {t.common.confirm}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-1.5 border border-[#E5DFD5] cursor-pointer"
                >
                  {t.common.cancel}
                </button>
              </div>
            )}
            {deleteFeedback && <p className="text-xs text-[#A82424]">{deleteFeedback}</p>}
          </div>
        </form>

        {/* AI Credits & Notifications */}
        <div className="lg:col-span-6 space-y-6">
          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#141413]">{t.account.creditsSection}</h2>
              <span className="font-mono text-xl text-[#141413] tabular-nums">
                {profile.aiCredits}
              </span>
            </div>
            <ul className="divide-y divide-[#F2EDE6] text-xs">
              {creditTransactions.slice(0, 6).map((tx) => (
                <li key={tx.id} className="py-2 flex justify-between gap-4">
                  <span className="text-[#5C564F]">{tx.reason}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      tx.amount >= 0 ? 'text-[#1B6B4A]' : 'text-[#141413]'
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                  </span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={checkoutBusy === 'credits_25'}
              onClick={() =>
                void handleCheckout(
                  'credits_25',
                  isEn ? 'Atelier Reverie — 25 AI Credits Pack' : 'Atelier Reverie — Pack 25 Créditos IA',
                  12,
                  'credit_pack',
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#141413] text-xs font-medium text-[#141413] hover:bg-[#F2EDE6] disabled:opacity-50 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>
                {checkoutBusy === 'credits_25'
                  ? t.common.loading
                  : isEn
                    ? 'Buy 25 AI Credits (€12 — Stripe)'
                    : 'Comprar 25 Créditos IA (€12 — Stripe)'}
              </span>
            </button>
          </section>

          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <h2 className="font-editorial text-2xl text-[#141413]">
              {t.account.notificationsSection} ({notifications.filter((n) => !n.read).length})
            </h2>
            {notifications.length === 0 ? (
              <p className="text-xs text-[#5C564F]">{t.dashboard.noActivity}</p>
            ) : (
              <ul className="divide-y divide-[#F2EDE6] text-xs">
                {notifications.slice(0, 6).map((n) => (
                  <li key={n.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#141413]">{n.title}</p>
                      <p className="text-[#5C564F]">{n.message}</p>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="text-[11px] text-[#8C7355] hover:underline shrink-0 cursor-pointer"
                      >
                        {isEn ? 'Mark read' : 'Marcar lida'}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {checkoutNotice && (
        <div
          role="alert"
          className="border border-[#A15C07]/40 bg-[#FEF6EC] p-4 text-xs text-[#A15C07] flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{checkoutNotice}</span>
        </div>
      )}

      {/* Commercial Subscription Plans */}
      <section className="space-y-4 pt-2">
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl text-[#141413]">{t.account.plansSection}</h2>
          <p className="text-xs text-[#5C564F]">
            {isEn
              ? 'Stripe Checkout endpoints are wired and verify server credentials honestly before creating any billing session.'
              : 'Os endpoints Stripe Checkout verificam honestamente as credenciais do servidor antes de iniciar qualquer cobrança.'}
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {SUBSCRIPTION_PLANS.map((plan) => (
            <div key={plan.id} className="bg-white border border-[#E5DFD5] p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-[#8C7355]">
                    {isEn ? plan.audienceEn : plan.audiencePt}
                  </p>
                  <h3 className="font-editorial text-2xl text-[#141413] mt-1">{plan.name}</h3>
                  <p className="font-mono text-sm text-[#141413] mt-2 tabular-nums">
                    {plan.monthlyPriceEur === 0
                      ? isEn
                        ? '€0.00 / month'
                        : '€0,00 / mês'
                      : isEn
                        ? 'Stripe Checkout (when configured)'
                        : 'Stripe Checkout (quando configurado)'}
                  </p>
                </div>
                <ul className="space-y-1.5 text-xs text-[#5C564F] list-disc pl-4">
                  {(isEn ? plan.featuresEn : plan.featuresPt).map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
              {plan.monthlyPriceEur !== 0 && (
                <button
                  type="button"
                  disabled={checkoutBusy === plan.id}
                  onClick={() =>
                    void handleCheckout(
                      plan.id,
                      `Atelier Reverie — ${plan.name}`,
                      plan.monthlyPriceEur ?? 19,
                      'subscription',
                    )
                  }
                  className="w-full py-2 border border-[#141413] text-xs font-medium text-[#141413] hover:bg-[#F2EDE6] disabled:opacity-50 cursor-pointer"
                >
                  {checkoutBusy === plan.id
                    ? t.common.loading
                    : isEn
                      ? 'Start Checkout'
                      : 'Iniciar Subscrição'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ==================== ADMIN PANEL + SERVER CONFIG HEALTH ====================
export const AdminView: React.FC = () => {
  const {
    t,
    language,
    firebaseUser,
    isAdmin,
    platformConfig,
    updatePlatformConfig,
    projects,
    quotations,
    orders,
    partnerAteliers,
    savePartnerProfile,
  } = useStudio();

  const isEn = language === 'en';
  const [draft, setDraft] = useState<PlatformConfig>(platformConfig);
  const [health, setHealth] = useState<ServerConfigHealth | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);

  const loadHealth = async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const data = await fetchAdminConfigHealth(language);
      setHealth(data);
    } catch (err) {
      setHealthError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not reach /api/admin/config-health.'
            : 'Não foi possível consultar /api/admin/config-health.',
      );
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin && firebaseUser) {
      void loadHealth();
    }
  }, [isAdmin, firebaseUser]);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#E5DFD5] p-10 text-center">
        <p className="text-sm text-[#A82424]">{t.admin.accessDenied}</p>
      </div>
    );
  }

  const totalOrderVolume = orders.reduce((s, o) => s + o.totalPriceEur, 0);
  const estimatedCommission = totalOrderVolume * (draft.defaultPlatformFeePercent / 100);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePlatformConfig(draft);
  };

  const renderHealthFlag = (label: string, ok: boolean, detail?: string, optional = false) => (
    <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-3 flex items-center justify-between gap-2 text-xs">
      <div className="min-w-0">
        <p className="font-medium text-[#141413] truncate">{label}</p>
        {detail && <p className="text-[11px] font-mono text-[#5C564F] truncate">{detail}</p>}
      </div>
      {ok ? (
        <span className="inline-flex items-center gap-1 text-[#1B6B4A] font-mono shrink-0">
          <CheckCircle2 className="w-4 h-4" />
          OK
        </span>
      ) : optional ? (
        <span className="inline-flex items-center gap-1 text-[#5C564F] font-mono shrink-0">
          {isEn ? 'OPTIONAL · OFF' : 'OPCIONAL · INATIVO'}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-[#A15C07] font-mono shrink-0">
          <XCircle className="w-4 h-4" />
          {isEn ? 'UNSET' : 'EM FALTA'}
        </span>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E5DFD5] space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
          {t.admin.title}
        </h1>
        <p className="text-sm text-[#5C564F] max-w-2xl">{t.admin.subtitle}</p>
      </div>

      {/* Server Configuration Health Diagnostics (Non-Secret Booleans) */}
      <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#8C7355]" />
            <h2 className="font-editorial text-2xl text-[#141413]">
              {isEn ? 'Server Configuration Health' : 'Estado de Configuração do Servidor'}
            </h2>
          </div>
          <button
            type="button"
            disabled={healthLoading}
            onClick={() => void loadHealth()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#141413] text-xs text-[#141413] hover:bg-[#F2EDE6] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
            <span>{isEn ? 'Check Now' : 'Verificar Agora'}</span>
          </button>
        </div>

        {!firebaseUser && (
          <p className="text-xs text-[#5C564F]">
            {isEn
              ? 'Sign in with a verified admin Firebase account to query live server environment diagnostics.'
              : 'Inicie sessão com conta Firebase de administrador verificada para consultar o estado real do servidor.'}
          </p>
        )}

        {healthError && (
          <p className="text-xs text-[#A82424] border border-[#A82424]/30 bg-[#FEF2F2] p-3">
            {healthError}
          </p>
        )}

        {health && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {renderHealthFlag(
              'Atelier Proprietary Engine',
              health.externalAiDependencies === 'none',
              `${health.proprietaryEngineVersion} · 0 external AI`,
              false,
            )}
            {renderHealthFlag(
              'Proprietary Generative Weights',
              health.generativeWeightsDeployed,
              isEn ? 'Architecture specified · procedural previews active' : 'Arquitetura especificada · vistas procedimentais ativas',
              true,
            )}
            {renderHealthFlag('Firebase Admin SDK', health.firebaseAdminConfigured, undefined, false)}
            {renderHealthFlag(
              'STRIPE_SECRET_KEY',
              health.stripeSecretConfigured,
              health.stripeSecretConfigured ? undefined : (isEn ? 'Payments inactive' : 'Pagamentos inativos'),
              true,
            )}
            {renderHealthFlag(
              'STRIPE_WEBHOOK_SECRET',
              health.stripeWebhookConfigured,
              health.stripeWebhookConfigured ? undefined : (isEn ? 'Payments inactive' : 'Pagamentos inativos'),
              true,
            )}
            {renderHealthFlag(
              'PARTNER_EMAILS',
              Boolean(health.partnerEmailsConfigured),
              health.partnerEmailsConfigured
                ? undefined
                : (isEn ? 'Partners not configured' : 'Parceiros não configurados'),
              true,
            )}
            {renderHealthFlag(
              'ADMIN_EMAILS',
              Boolean(health.adminEmailsConfigured),
              health.adminEmailsConfigured
                ? undefined
                : (isEn ? 'Using Firestore admins/{uid} & claims' : 'Via Firestore admins/{uid} e claims'),
              true,
            )}
            {renderHealthFlag('ALLOWED_ORIGINS (CORS)', health.corsOriginsConfigured, undefined, true)}
          </div>
        )}
      </section>

      {/* Operational KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">
            {isEn ? 'Saved Creations' : 'Criações Guardadas'}
          </p>
          <p className="font-mono text-2xl tabular-nums mt-1">{projects.length}</p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">
            {isEn ? 'Quotations / Orders' : 'Orçamentos / Encomendas'}
          </p>
          <p className="font-mono text-2xl tabular-nums mt-1">
            {quotations.length} / {orders.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">
            {isEn ? 'Order Volume' : 'Volume de Encomendas'}
          </p>
          <p className="font-mono text-2xl tabular-nums mt-1">
            €{totalOrderVolume.toFixed(2)}
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">
            {isEn ? 'Est. Commission' : 'Comissão Est.'}
          </p>
          <p className="font-mono text-2xl tabular-nums mt-1 text-[#1B6B4A]">
            €{estimatedCommission.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Commercial Config Form */}
      <form onSubmit={handleSave} className="bg-white border border-[#E5DFD5] p-6 space-y-5">
        <h2 className="font-editorial text-2xl text-[#141413]">{t.admin.pricingConfig}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label htmlFor="adm-brand" className="block text-[#5C564F] mb-1">
              {isEn ? 'Brand Name' : 'Nome da Marca'}
            </label>
            <input
              id="adm-brand"
              type="text"
              value={draft.brandName}
              onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="adm-rate" className="block text-[#5C564F] mb-1">
              {isEn ? 'Default Tailor Rate (€/h)' : 'Taxa Base Costura (€/h)'}
            </label>
            <input
              id="adm-rate"
              type="number"
              step="0.5"
              value={draft.defaultHourlyRateEur}
              onChange={(e) =>
                setDraft((p) => ({ ...p, defaultHourlyRateEur: Number(e.target.value) }))
              }
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="adm-vat" className="block text-[#5C564F] mb-1">
              {isEn ? 'Default VAT (%)' : 'IVA Base (%)'}
            </label>
            <input
              id="adm-vat"
              type="number"
              value={draft.defaultVatPercent}
              onChange={(e) =>
                setDraft((p) => ({ ...p, defaultVatPercent: Number(e.target.value) }))
              }
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="adm-fee" className="block text-[#5C564F] mb-1">
              {isEn ? 'Platform Commission (%)' : 'Comissão Plataforma (%)'}
            </label>
            <input
              id="adm-fee"
              type="number"
              value={draft.defaultPlatformFeePercent}
              onChange={(e) =>
                setDraft((p) => ({ ...p, defaultPlatformFeePercent: Number(e.target.value) }))
              }
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#F2EDE6] flex flex-wrap gap-6 text-xs text-[#5C564F]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.partnerNetworkConfigured}
              onChange={(e) =>
                setDraft((p) => ({ ...p, partnerNetworkConfigured: e.target.checked }))
              }
              className="accent-[#141413]"
            />
            <span>
              {isEn
                ? 'Live Partner Atelier Network Configured'
                : 'Rede de Ateliês Parceiros Reais Configurada'}
            </span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.paymentGatewayConfigured}
              onChange={(e) =>
                setDraft((p) => ({ ...p, paymentGatewayConfigured: e.target.checked }))
              }
              className="accent-[#141413]"
            />
            <span>
              {isEn
                ? 'External Payment Gateway Configured (Stripe)'
                : 'Gateway de Pagamento Externo Configurado (Stripe)'}
            </span>
          </label>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
        >
          {t.admin.saveConfig}
        </button>
      </form>

      {/* Atelier Directory Management */}
      <section className="bg-white border border-[#E5DFD5] overflow-x-auto">
        <div className="p-5 border-b border-[#E5DFD5]">
          <h2 className="font-editorial text-2xl text-[#141413]">{t.admin.partnersManagement}</h2>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E5DFD5] text-[#5C564F]">
              <th className="py-3 px-4 font-medium">Ateliê</th>
              <th className="py-3 px-3 font-medium">{isEn ? 'City' : 'Cidade'}</th>
              <th className="py-3 px-3 font-medium">{isEn ? 'Type' : 'Tipo'}</th>
              <th className="py-3 px-3 font-medium text-right">€/h</th>
              <th className="py-3 px-3 font-medium text-right">{isEn ? 'Lead Time' : 'Prazo'}</th>
              <th className="py-3 px-4 font-medium text-right">{isEn ? 'Status' : 'Estado'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EDE6]">
            {partnerAteliers.map((a) => (
              <tr key={a.id}>
                <td className="py-3 px-4 font-medium text-[#141413]">{a.name}</td>
                <td className="py-3 px-3 text-[#5C564F]">{a.city}</td>
                <td className="py-3 px-3 font-mono text-[10px] text-[#8C7355]">
                  {a.isDemoExample
                    ? isEn
                      ? 'DEMO EXAMPLE'
                      : 'EXEMPLO DEMO'
                    : isEn
                      ? 'PARTNER'
                      : 'PARCEIRO'}
                </td>
                <td className="py-3 px-3 font-mono tabular-nums text-right">
                  €{a.hourlyRateEur.toFixed(2)}
                </td>
                <td className="py-3 px-3 font-mono tabular-nums text-right">{a.leadTimeDays}d</td>
                <td className="py-3 px-4 text-right">
                  {a.isDemoExample ? (
                    <span className="text-[#8C7355] font-mono text-[10px]">DEMO</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void savePartnerProfile({ ...a, verified: !a.verified })}
                      className="px-2.5 py-1 border border-[#E5DFD5] hover:border-[#141413] text-[11px] cursor-pointer"
                    >
                      {a.verified
                        ? isEn
                          ? 'Verified'
                          : 'Verificado'
                        : isEn
                          ? 'Verify Partner'
                          : 'Verificar Parceiro'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};
