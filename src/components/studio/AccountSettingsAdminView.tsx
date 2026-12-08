import React, { useState } from 'react';
import { Download, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { EMPTY_BODY_MEASUREMENTS, SUBSCRIPTION_PLANS } from '../../data/seedStudio';
import type { PlatformConfig } from '../../types/studio';

// ==================== MY ACCOUNT ====================
export const AccountView: React.FC = () => {
  const {
    t,
    language,
    profile,
    firebaseUser,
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
  const [deleteError, setDeleteError] = useState<string | null>(null);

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

  const handleClearBodyMeasurements = async () => {
    await updateProfile({
      bodyMeasurements: { ...EMPTY_BODY_MEASUREMENTS },
    });
  };

  const handleConfirmDeleteAll = async () => {
    setDeleteError(null);
    const res = await clearPersonalData();
    if (!res.ok && res.error) {
      setDeleteError(res.error);
    }
    setConfirmClear(false);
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

          {/* Optional Saved Body Measurements Summary */}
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
                    ? 'Confirm permanent deletion of all cloud projects, quotes, and profile data?'
                    : 'Confirmar eliminação permanente de todas as criações, orçamentos e perfil na nuvem?'}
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
            {deleteError && <p className="text-xs text-[#A82424]">{deleteError}</p>}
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

      {/* Commercial Subscription Plans Architecture (Session-Based Only) */}
      <section className="space-y-4 pt-4">
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl text-[#141413]">{t.account.plansSection}</h2>
          <p className="text-xs text-[#5C564F]">
            {isEn
              ? 'Live subscription billing is inactive (external payment gateway pending configuration).'
              : 'A faturação de subscrições encontra-se inativa (gateway de pagamento externo por configurar).'}
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {SUBSCRIPTION_PLANS.map((plan) => (
            <div key={plan.id} className="bg-white border border-[#E5DFD5] p-6 space-y-4">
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
                      ? 'Forthcoming (Billing inactive)'
                      : 'Em breve (Faturação inativa)'}
                </p>
              </div>
              <ul className="space-y-1.5 text-xs text-[#5C564F] list-disc pl-4">
                {(isEn ? plan.featuresEn : plan.featuresPt).map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ==================== SETTINGS ====================
export const SettingsView: React.FC = () => {
  const { t, language, setLanguage, updateProfile } = useStudio();

  const handleLang = async (nextLang: 'pt-PT' | 'en') => {
    setLanguage(nextLang);
    await updateProfile({ preferredLanguage: nextLang });
  };

  return (
    <div className="space-y-8 max-w-2xl">
      <div className="pb-6 border-b border-[#E5DFD5]">
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
          {t.nav.settings}
        </h1>
      </div>

      <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-[#141413]">
          {language === 'en' ? 'Language & Localization' : 'Idioma e Localização'}
        </h2>
        <p className="text-xs text-[#5C564F]">
          {language === 'en'
            ? 'Primary language is European Portuguese (Português de Portugal). AI responses and technical reports automatically follow your selection.'
            : 'O idioma principal é Português de Portugal (pt-PT). As respostas da IA e relatórios técnicos adaptam-se automaticamente.'}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => void handleLang('pt-PT')}
            className={`px-4 py-2.5 text-xs border cursor-pointer ${
              language === 'pt-PT'
                ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                : 'bg-white text-[#141413] border-[#E5DFD5]'
            }`}
          >
            Português (Portugal)
          </button>
          <button
            type="button"
            onClick={() => void handleLang('en')}
            className={`px-4 py-2.5 text-xs border cursor-pointer ${
              language === 'en'
                ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                : 'bg-white text-[#141413] border-[#E5DFD5]'
            }`}
          >
            English
          </button>
        </div>
      </section>
    </div>
  );
};

// ==================== ADMIN PANEL ====================
export const AdminView: React.FC = () => {
  const {
    t,
    language,
    isAdmin,
    platformConfig,
    updatePlatformConfig,
    projects,
    quotations,
    orders,
    partnerAteliers,
  } = useStudio();

  const isEn = language === 'en';
  const [draft, setDraft] = useState<PlatformConfig>(platformConfig);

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

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E5DFD5] space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
          {t.admin.title}
        </h1>
        <p className="text-sm text-[#5C564F] max-w-2xl">{t.admin.subtitle}</p>
      </div>

      {/* Operational KPIs (zero wardrobe metrics) */}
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
            {isEn ? 'Demo Order Volume' : 'Volume Encomendas (Demo)'}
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

      {/* Commercial Config & External Integrations Form */}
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

      {/* Atelier Directory Status Table */}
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
              <th className="py-3 px-4 font-medium text-right">
                {isEn ? 'Lead Time' : 'Prazo'}
              </th>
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
                <td className="py-3 px-4 font-mono tabular-nums text-right">{a.leadTimeDays}d</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};
