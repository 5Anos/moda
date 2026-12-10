import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Globe,
  Info,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { EMPTY_BODY_MEASUREMENTS, SUBSCRIPTION_PLANS } from '../../data/seedStudio';
import {
  createStripeCheckoutSession,
  fetchAdminConfigHealth,
  type ServerConfigHealth,
} from '../../lib/aiClient';
import { BILLING_CATALOG, formatEur } from '../../lib/billingCatalog';
import type { Language, PlatformConfig } from '../../types/studio';

interface PendingPaymentSummary {
  itemId: string;
  title: string;
  amountEur: number;
  billingCycle: 'one_time' | 'monthly';
  note: string;
}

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
    exitDemoToAuth,
    signOutUser,
  } = useStudio();

  const isEn = language === 'en';
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [gdprConsent, setGdprConsent] = useState(profile.gdprConsent);
  const [aiConsent, setAiConsent] = useState(profile.aiProcessingConsent);
  const [confirmClear, setConfirmClear] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [paymentSummary, setPaymentSummary] = useState<PendingPaymentSummary | null>(null);

  // Keep form fields synchronized when Firebase profile hydrates or updates
  useEffect(() => {
    setDisplayName(profile.displayName);
    setGdprConsent(profile.gdprConsent);
    setAiConsent(profile.aiProcessingConsent);
  }, [profile.uid, profile.displayName, profile.gdprConsent, profile.aiProcessingConsent]);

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

  const handleCheckout = async (
    itemId: string,
    title: string,
    amountEur: number,
    mode: 'credit_pack' | 'subscription',
  ) => {
    const billingCycle = mode === 'subscription' ? 'monthly' : 'one_time';
    setPaymentSummary(null);

    if (!firebaseUser) {
      setPaymentSummary({
        itemId,
        title,
        amountEur,
        billingCycle,
        note: isEn
          ? 'Online payment is not yet active and you are currently in Demo Mode. Sign in or create an account to prepare billing once payments are enabled — no charge was made.'
          : 'O sistema de pagamento online ainda não está ativo e encontra-se em Modo Demonstração. Inicie sessão ou crie conta para associar este plano quando os pagamentos forem ativados — nenhuma cobrança foi efetuada.',
      });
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
        setPaymentSummary({
          itemId,
          title,
          amountEur: res.amountDueEur ?? amountEur,
          billingCycle: res.billingCycle ?? billingCycle,
          note:
            res.reason ||
            (isEn
              ? 'Online payment processing is not yet implemented on this server. No charge was made.'
              : 'O sistema de pagamento online ainda não está implementado neste servidor. Nenhuma cobrança foi efetuada.'),
        });
      }
    } finally {
      setCheckoutBusy(null);
    }
  };

  const creditsPackSpec = BILLING_CATALOG.credits_25;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[#E3DBD0]">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#1D1C19] font-normal">
            {t.account.title}
          </h1>
          <p className="text-xs text-[#5F5950] mt-1">
            {profile.email} ·{' '}
            {firebaseUser
              ? t.auth.cloudSynced
              : isEn
                ? 'Local Demo Session'
                : 'Sessão Local de Demonstração'}
          </p>
          {firestoreConnection && (
            <p className="text-[11px] font-mono text-[#7F6B4E] mt-1">
              Firestore: {firestoreConnection.status} — {firestoreConnection.message}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!firebaseUser && (
            <>
              <button
                type="button"
                onClick={() => exitDemoToAuth('login')}
                className="px-4 py-2 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
              >
                {isEn ? 'Sign in / Create account' : 'Iniciar sessão / Criar conta'}
              </button>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-4 py-2 rounded-lg border border-[#C9BFAF] bg-[#FDFBF7] hover:bg-[#EFE9DE] text-[#1D1C19] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
              >
                {t.auth.continueWithGoogle}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="px-4 py-2 rounded-lg border border-[#E3DBD0] bg-[#FDFBF7] text-xs text-[#5F5950] hover:text-[#1D1C19] hover:bg-[#EFE9DE] whitespace-nowrap transition-colors cursor-pointer"
          >
            {t.auth.signOut}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-6 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-5"
        >
          <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
            {t.account.profileSection}
          </h2>
          <div>
            <label htmlFor="acc-name" className="block text-xs text-[#5F5950] mb-1.5">
              {isEn ? 'Display Name' : 'Nome de Apresentação'}
            </label>
            <input
              id="acc-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3.5 py-2.5 text-sm text-[#1D1C19] focus:outline-none focus:border-[#3A4222] transition-colors"
            />
          </div>

          {/* Embedded Language Preference */}
          <div className="pt-3 border-t border-[#E3DBD0] space-y-2.5">
            <h3 className="text-xs font-medium text-[#1D1C19] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#6B7349]" />
              <span>{isEn ? 'Language & Localization' : 'Idioma e Localização'}</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleLangChange('pt-PT')}
                className={`px-3.5 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                  language === 'pt-PT'
                    ? 'bg-[#3A4222] text-[#FAF7F2] border-[#3A4222] font-medium'
                    : 'bg-[#F7F3EC] text-[#1D1C19] border-[#D8CFC2] hover:bg-[#EFE9DE]'
                }`}
              >
                Português (Portugal)
              </button>
              <button
                type="button"
                onClick={() => void handleLangChange('en')}
                className={`px-3.5 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#3A4222] text-[#FAF7F2] border-[#3A4222] font-medium'
                    : 'bg-[#F7F3EC] text-[#1D1C19] border-[#D8CFC2] hover:bg-[#EFE9DE]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E3DBD0] space-y-3">
            <h3 className="text-xs font-medium text-[#1D1C19] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#2F5A3B]" />
              <span>{t.account.gdprSection}</span>
            </h3>

            <div className="rounded-xl bg-[#F7F3EC] border border-[#E3DBD0] p-3.5 text-[11px] text-[#5F5950] flex items-start gap-2.5">
              <Lock className="w-3.5 h-3.5 text-[#2F5A3B] shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'Original source garment photographs are never stored permanently in Firebase, localStorage, or IndexedDB.'
                  : 'As fotografias originais das roupas a transformar nunca são guardadas permanentemente no Firebase, localStorage ou IndexedDB.'}
              </span>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#5F5950] cursor-pointer">
              <input
                type="checkbox"
                checked={gdprConsent}
                onChange={(e) => setGdprConsent(e.target.checked)}
                className="mt-0.5 accent-[#3A4222]"
              />
              <span>
                {isEn
                  ? 'I consent to private Firebase storage of my explicitly accepted projects and optional profile preferences under EU GDPR.'
                  : 'Consinto o armazenamento privado no Firebase apenas dos projetos que aceitar explicitamente e preferências de perfil (RGPD UE).'}
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#5F5950] cursor-pointer">
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(e) => setAiConsent(e.target.checked)}
                className="mt-0.5 accent-[#3A4222]"
              />
              <span>{t.create.aiConsentLabel}</span>
            </label>
          </div>

          {profile.bodyMeasurements?.bustCm && (
            <div className="pt-3 border-t border-[#E3DBD0] flex items-center justify-between text-xs">
              <span className="text-[#5F5950]">
                {isEn ? 'Optional saved body measurements:' : 'Medidas corporais guardadas (opcional):'}{' '}
                <strong className="font-mono text-[#1D1C19]">
                  {profile.bodyMeasurements.bustCm}/{profile.bodyMeasurements.waistCm ?? '—'}/
                  {profile.bodyMeasurements.hipsCm ?? '—'} cm
                </strong>
              </span>
              <button
                type="button"
                onClick={() => void handleClearBodyMeasurements()}
                className="text-[#9E2A2B] underline underline-offset-4 cursor-pointer"
              >
                {isEn ? 'Clear' : 'Limpar'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-xs font-medium transition-colors cursor-pointer"
            >
              {t.common.save}
            </button>
            <button
              type="button"
              onClick={exportPersonalData}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C9BFAF] bg-[#F7F3EC] text-xs text-[#1D1C19] hover:bg-[#EFE9DE] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.account.exportMyData}</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[#E3DBD0] space-y-2">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 text-xs text-[#9E2A2B] hover:underline underline-offset-4 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.account.deleteMyData}</span>
              </button>
            ) : (
              <div className="rounded-xl bg-[#FDF3F2] border border-[#9E2A2B]/30 p-3.5 flex flex-wrap items-center gap-3 text-xs">
                <span className="text-[#7F1D1D]">
                  {isEn
                    ? 'Confirm permanent deletion of all cloud projects, quotes, visuals, and account?'
                    : 'Confirmar eliminação permanente de todos os projetos, orçamentos, visuais e conta na nuvem?'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleConfirmDeleteAll()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#9E2A2B] text-white font-medium cursor-pointer"
                >
                  {t.common.confirm}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-[#E3DBD0] bg-[#FDFBF7] text-[#1D1C19] cursor-pointer"
                >
                  {t.common.cancel}
                </button>
              </div>
            )}
            {deleteFeedback && <p className="text-xs text-[#9E2A2B]">{deleteFeedback}</p>}
          </div>
        </form>

        {/* Atelier Credits & Notifications */}
        <div className="lg:col-span-6 space-y-6">
          <section className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
                {t.account.creditsSection}
              </h2>
              <span className="font-mono text-2xl text-[#3A4222] font-medium tabular-nums">
                {profile.aiCredits}
              </span>
            </div>
            <ul className="divide-y divide-[#EFE9DE] text-xs">
              {creditTransactions.slice(0, 6).map((tx) => (
                <li key={tx.id} className="py-2 flex justify-between gap-4">
                  <span className="text-[#5F5950]">{tx.reason}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      tx.amount >= 0 ? 'text-[#2F5A3B]' : 'text-[#1D1C19]'
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                  </span>
                </li>
              ))}
            </ul>
            <div className="rounded-xl bg-[#F7F3EC] border border-[#E3DBD0] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#1D1C19]">
                  {isEn ? creditsPackSpec.titleEn : creditsPackSpec.titlePt}
                </p>
                <p className="text-[11px] text-[#5F5950]">
                  {isEn ? 'Amount due:' : 'Valor a pagar:'}{' '}
                  <strong className="font-mono text-[#3A4222]">
                    {formatEur(creditsPackSpec.amountEur, language)}
                  </strong>{' '}
                  · {isEn ? 'VAT incl.' : 'IVA incl.'}
                </p>
              </div>
              <button
                type="button"
                disabled={checkoutBusy === 'credits_25'}
                onClick={() =>
                  void handleCheckout(
                    'credits_25',
                    isEn ? creditsPackSpec.titleEn : creditsPackSpec.titlePt,
                    creditsPackSpec.amountEur,
                    'credit_pack',
                  )
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-xs font-medium disabled:opacity-50 whitespace-nowrap transition-colors cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>
                  {checkoutBusy === 'credits_25'
                    ? t.common.loading
                    : isEn
                      ? `Pay ${formatEur(creditsPackSpec.amountEur, language)}`
                      : `Pagar ${formatEur(creditsPackSpec.amountEur, language)}`}
                </span>
              </button>
            </div>
          </section>

          <section className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
            <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
              {t.account.notificationsSection} ({notifications.filter((n) => !n.read).length})
            </h2>
            {notifications.length === 0 ? (
              <p className="text-xs text-[#5F5950]">{t.dashboard.noActivity}</p>
            ) : (
              <ul className="divide-y divide-[#EFE9DE] text-xs">
                {notifications.slice(0, 6).map((n) => (
                  <li key={n.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#1D1C19]">{n.title}</p>
                      <p className="text-[#5F5950]">{n.message}</p>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="text-[11px] text-[#3A4222] hover:underline underline-offset-4 shrink-0 cursor-pointer"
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

      {/* Transparent Amount Due Summary (when payment system is not yet active) */}
      {paymentSummary && (
        <div
          role="status"
          className="rounded-2xl border border-[#3A4222]/35 bg-[#FDFBF7] p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[#ECEFE3] flex items-center justify-center shrink-0 text-[#3A4222]">
              <Info className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.12em] text-[#7F6B4E]">
                {isEn ? 'Payment Summary — Amount Due' : 'Resumo de Pagamento — Valor a Pagar'}
              </p>
              <p className="text-sm font-medium text-[#1D1C19]">
                {paymentSummary.title} ·{' '}
                <span className="font-mono text-[#3A4222] text-base">
                  {formatEur(paymentSummary.amountEur, language)}
                  {paymentSummary.billingCycle === 'monthly'
                    ? isEn
                      ? ' / month'
                      : ' / mês'
                    : ''}
                </span>
              </p>
              <p className="text-xs text-[#5F5950] leading-relaxed">{paymentSummary.note}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPaymentSummary(null)}
            aria-label={t.common.close}
            className="p-1.5 rounded-lg text-[#5F5950] hover:text-[#1D1C19] hover:bg-[#EFE9DE] self-end sm:self-start cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Commercial Subscription Plans with Transparent Valor a Pagar */}
      <section className="space-y-4 pt-2">
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
            {t.account.plansSection}
          </h2>
          <p className="text-xs text-[#5F5950]">
            {isEn
              ? 'Indicative monthly amounts due (VAT included). Online billing is pending activation — no charges are processed yet.'
              : 'Valores mensais indicativos a pagar (IVA incluído). O pagamento online ainda não está ativo — nenhuma cobrança é efetuada.'}
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const isCurrent = profile.planId === plan.id;
            const amount = plan.monthlyPriceEur ?? 0;
            return (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 flex flex-col justify-between space-y-5 transition-colors ${
                  plan.id === 'atelier_pro'
                    ? 'bg-[#FDFBF7] border-2 border-[#3A4222]'
                    : 'bg-[#FDFBF7] border border-[#E3DBD0]'
                }`}
              >
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-[#7F6B4E]">
                        {isEn ? plan.audienceEn : plan.audiencePt}
                      </p>
                      {isCurrent && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#ECEFE3] text-[#3A4222] shrink-0">
                          {isEn ? 'Current' : 'Atual'}
                        </span>
                      )}
                    </div>
                    <h3 className="font-editorial text-2xl text-[#1D1C19] mt-1 font-normal">
                      {plan.name}
                    </h3>
                    <div className="mt-3 pt-3 border-t border-[#EFE9DE]">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-[#7F6B4E]">
                        {isEn ? 'Amount Due' : 'Valor a Pagar'}
                      </p>
                      <p className="font-mono text-2xl text-[#1D1C19] font-medium mt-0.5 tabular-nums">
                        {formatEur(amount, language)}
                        <span className="text-xs font-sans font-normal text-[#5F5950]">
                          {isEn ? ' / month' : ' / mês'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#5F5950] list-disc pl-4">
                    {(isEn ? plan.featuresEn : plan.featuresPt).map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
                {amount > 0 ? (
                  <button
                    type="button"
                    disabled={checkoutBusy === plan.id}
                    onClick={() =>
                      void handleCheckout(
                        plan.id,
                        `Atelier Reverie — ${plan.name}`,
                        amount,
                        'subscription',
                      )
                    }
                    className={`w-full py-2.5 rounded-lg text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer ${
                      plan.id === 'atelier_pro'
                        ? 'bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2]'
                        : 'border border-[#3A4222] text-[#3A4222] hover:bg-[#EFE9DE]'
                    }`}
                  >
                    {checkoutBusy === plan.id
                      ? t.common.loading
                      : isEn
                        ? `Subscribe · ${formatEur(amount, language)}/mo`
                        : `Subscrever · ${formatEur(amount, language)}/mês`}
                  </button>
                ) : (
                  <div className="w-full py-2.5 rounded-lg bg-[#F7F3EC] border border-[#E3DBD0] text-center text-xs text-[#5F5950]">
                    {isEn ? 'Included free plan' : 'Plano base gratuito'}
                  </div>
                )}
              </div>
            );
          })}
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

  // Keep admin config form synchronized when Firestore config hydrates
  useEffect(() => {
    setDraft(platformConfig);
  }, [platformConfig]);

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
      <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-10 text-center">
        <p className="text-sm text-[#9E2A2B]">{t.admin.accessDenied}</p>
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
    <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-3.5 flex items-center justify-between gap-2 text-xs">
      <div className="min-w-0">
        <p className="font-medium text-[#1D1C19] truncate">{label}</p>
        {detail && <p className="text-[11px] font-mono text-[#5F5950] truncate">{detail}</p>}
      </div>
      {ok ? (
        <span className="inline-flex items-center gap-1 text-[#2F5A3B] font-mono shrink-0">
          <CheckCircle2 className="w-4 h-4" />
          OK
        </span>
      ) : optional ? (
        <span className="inline-flex items-center gap-1 text-[#5F5950] font-mono shrink-0">
          {isEn ? 'OPTIONAL · OFF' : 'OPCIONAL · INATIVO'}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-[#8A5A12] font-mono shrink-0">
          <XCircle className="w-4 h-4" />
          {isEn ? 'UNSET' : 'EM FALTA'}
        </span>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E3DBD0] space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#1D1C19] font-normal">
          {t.admin.title}
        </h1>
        <p className="text-sm text-[#5F5950] max-w-2xl">{t.admin.subtitle}</p>
      </div>

      {/* Server Configuration Health Diagnostics (Non-Secret Booleans) */}
      <section className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#6B7349]" />
            <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
              {isEn ? 'Server Configuration Health' : 'Estado de Configuração do Servidor'}
            </h2>
          </div>
          <button
            type="button"
            disabled={healthLoading}
            onClick={() => void loadHealth()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9BFAF] bg-[#F7F3EC] text-xs text-[#1D1C19] hover:bg-[#EFE9DE] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
            <span>{isEn ? 'Check Now' : 'Verificar Agora'}</span>
          </button>
        </div>

        {!firebaseUser && (
          <p className="text-xs text-[#5F5950]">
            {isEn
              ? 'Sign in with a verified admin Firebase account to query live server environment diagnostics.'
              : 'Inicie sessão com conta Firebase de administrador verificada para consultar o estado real do servidor.'}
          </p>
        )}

        {healthError && (
          <p className="text-xs text-[#7F1D1D] rounded-lg border border-[#9E2A2B]/30 bg-[#FDF3F2] p-3">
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
              isEn
                ? 'Architecture specified · procedural previews active'
                : 'Arquitetura especificada · vistas procedimentais ativas',
              true,
            )}
            {renderHealthFlag('Firebase Admin SDK', health.firebaseAdminConfigured, undefined, false)}
            {renderHealthFlag(
              'STRIPE_SECRET_KEY',
              health.stripeSecretConfigured,
              health.stripeSecretConfigured ? undefined : isEn ? 'Payments inactive' : 'Pagamentos inativos',
              true,
            )}
            {renderHealthFlag(
              'STRIPE_WEBHOOK_SECRET',
              health.stripeWebhookConfigured,
              health.stripeWebhookConfigured ? undefined : isEn ? 'Payments inactive' : 'Pagamentos inativos',
              true,
            )}
            {renderHealthFlag(
              'PARTNER_EMAILS',
              Boolean(health.partnerEmailsConfigured),
              health.partnerEmailsConfigured
                ? undefined
                : isEn
                  ? 'Partners not configured'
                  : 'Parceiros não configurados',
              true,
            )}
            {renderHealthFlag(
              'ADMIN_EMAILS',
              Boolean(health.adminEmailsConfigured),
              health.adminEmailsConfigured
                ? undefined
                : isEn
                  ? 'Using Firestore admins/{uid} & claims'
                  : 'Via Firestore admins/{uid} e claims',
              true,
            )}
            {renderHealthFlag('ALLOWED_ORIGINS (CORS)', health.corsOriginsConfigured, undefined, true)}
          </div>
        )}
      </section>

      {/* Operational KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-5">
          <p className="text-xs text-[#5F5950]">
            {isEn ? 'Saved Projects' : 'Projetos Guardados'}
          </p>
          <p className="font-mono text-2xl tabular-nums mt-1 text-[#1D1C19]">{projects.length}</p>
        </div>
        <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-5">
          <p className="text-xs text-[#5F5950]">
            {isEn ? 'Quotations / Orders' : 'Orçamentos / Encomendas'}
          </p>
          <p className="font-mono text-2xl tabular-nums mt-1 text-[#1D1C19]">
            {quotations.length} / {orders.length}
          </p>
        </div>
        <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-5">
          <p className="text-xs text-[#5F5950]">
            {isEn ? 'Order Volume' : 'Volume de Encomendas'}
          </p>
          <p className="font-mono text-2xl tabular-nums mt-1 text-[#1D1C19]">
            {formatEur(totalOrderVolume, language)}
          </p>
        </div>
        <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-5">
          <p className="text-xs text-[#5F5950]">
            {isEn ? 'Est. Commission' : 'Comissão Est.'}
          </p>
          <p className="font-mono text-2xl tabular-nums mt-1 text-[#2F5A3B]">
            {formatEur(estimatedCommission, language)}
          </p>
        </div>
      </div>

      {/* Commercial Config Form */}
      <form
        onSubmit={handleSave}
        className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-5"
      >
        <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
          {t.admin.pricingConfig}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label htmlFor="adm-brand" className="block text-[#5F5950] mb-1">
              {isEn ? 'Brand Name' : 'Nome da Marca'}
            </label>
            <input
              id="adm-brand"
              type="text"
              value={draft.brandName}
              onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
              className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 text-[#1D1C19] focus:outline-none focus:border-[#3A4222]"
            />
          </div>
          <div>
            <label htmlFor="adm-rate" className="block text-[#5F5950] mb-1">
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
              className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
            />
          </div>
          <div>
            <label htmlFor="adm-vat" className="block text-[#5F5950] mb-1">
              {isEn ? 'Default VAT (%)' : 'IVA Base (%)'}
            </label>
            <input
              id="adm-vat"
              type="number"
              value={draft.defaultVatPercent}
              onChange={(e) =>
                setDraft((p) => ({ ...p, defaultVatPercent: Number(e.target.value) }))
              }
              className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
            />
          </div>
          <div>
            <label htmlFor="adm-fee" className="block text-[#5F5950] mb-1">
              {isEn ? 'Platform Commission (%)' : 'Comissão Plataforma (%)'}
            </label>
            <input
              id="adm-fee"
              type="number"
              value={draft.defaultPlatformFeePercent}
              onChange={(e) =>
                setDraft((p) => ({ ...p, defaultPlatformFeePercent: Number(e.target.value) }))
              }
              className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#EFE9DE] flex flex-wrap gap-6 text-xs text-[#5F5950]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.partnerNetworkConfigured}
              onChange={(e) =>
                setDraft((p) => ({ ...p, partnerNetworkConfigured: e.target.checked }))
              }
              className="accent-[#3A4222]"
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
              className="accent-[#3A4222]"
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
          className="px-5 py-2.5 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-xs font-medium transition-colors cursor-pointer"
        >
          {t.admin.saveConfig}
        </button>
      </form>

      {/* Atelier Directory Management */}
      <section className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl overflow-x-auto">
        <div className="p-5 border-b border-[#E3DBD0]">
          <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
            {t.admin.partnersManagement}
          </h2>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E3DBD0] text-[#5F5950] bg-[#F7F3EC]/60">
              <th className="py-3 px-4 font-medium">Ateliê</th>
              <th className="py-3 px-3 font-medium">{isEn ? 'City' : 'Cidade'}</th>
              <th className="py-3 px-3 font-medium">{isEn ? 'Type' : 'Tipo'}</th>
              <th className="py-3 px-3 font-medium text-right">€/h</th>
              <th className="py-3 px-3 font-medium text-right">{isEn ? 'Lead Time' : 'Prazo'}</th>
              <th className="py-3 px-4 font-medium text-right">{isEn ? 'Status' : 'Estado'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE9DE]">
            {partnerAteliers.map((a) => (
              <tr key={a.id}>
                <td className="py-3 px-4 font-medium text-[#1D1C19]">{a.name}</td>
                <td className="py-3 px-3 text-[#5F5950]">{a.city}</td>
                <td className="py-3 px-3 font-mono text-[10px] text-[#7F6B4E]">
                  {a.isDemoExample
                    ? isEn
                      ? 'DEMO EXAMPLE'
                      : 'EXEMPLO DEMO'
                    : isEn
                      ? 'PARTNER'
                      : 'PARCEIRO'}
                </td>
                <td className="py-3 px-3 font-mono tabular-nums text-right">
                  {formatEur(a.hourlyRateEur, language)}
                </td>
                <td className="py-3 px-3 font-mono tabular-nums text-right">{a.leadTimeDays}d</td>
                <td className="py-3 px-4 text-right">
                  {a.isDemoExample ? (
                    <span className="text-[#7F6B4E] font-mono text-[10px]">DEMO</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void savePartnerProfile({ ...a, verified: !a.verified })}
                      className="px-2.5 py-1 rounded-md border border-[#C9BFAF] hover:border-[#3A4222] text-[11px] cursor-pointer"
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
