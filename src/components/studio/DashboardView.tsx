import React from 'react';
import {
  ArrowRight,
  Bookmark,
  Calculator,
  Lock,
  Plus,
  Ruler,
  Sparkles,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { cm2ToM2 } from '../../engine/textileRecovery';

export const DashboardView: React.FC = () => {
  const {
    t,
    language,
    profile,
    session,
    projects,
    quotations,
    orders,
    notifications,
    startNewCreationSession,
    setActiveSection,
    setActiveProjectId,
  } = useStudio();

  const isEn = language === 'en';
  const savedFavorites = projects.filter((p) => p.isFavorite).length;
  const sessionUsableM2 = cm2ToM2(
    session.sourceGarments.reduce((sum, g) => sum + g.usableCuttingAreaCm2, 0),
  );

  return (
    <div className="space-y-10">
      {/* Header Row with Primary Creation CTA */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8C7355]">
            {profile.displayName} · {t.brand}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.dashboard.welcome}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {session.hasUnsavedChanges && (
            <button
              type="button"
              onClick={() => setActiveSection('create')}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#141413] bg-white text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#8C7355]" />
              <span>{t.dashboard.resumeSessionCta}</span>
            </button>
          )}
          <button
            type="button"
            onClick={startNewCreationSession}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.dashboard.startCreationCta}</span>
          </button>
        </div>
      </div>

      {/* 4 Honest KPIs — zero digital wardrobe / inventory metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiCreations}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {projects.length}{' '}
            <span className="text-xs text-[#5C564F] font-sans">
              ({savedFavorites} {isEn ? 'favorites' : 'favoritos'})
            </span>
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiSession}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {session.sourceGarments.length}{' '}
            <span className="text-xs text-[#5C564F] font-sans">
              {isEn ? 'temp pieces' : 'peças temp.'}
            </span>
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiQuotesOrders}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {quotations.length} / {orders.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiCredits}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {profile.aiCredits}
          </p>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Start / Active Creation Session + Accepted Creations */}
        <div className="lg:col-span-8 space-y-8">
          {/* Privacy-First Creation Session Card */}
          <section className="bg-white border border-[#141413] p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs text-[#1B6B4A] font-medium">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t.dashboard.privacyPromiseTitle}</span>
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl text-[#141413] font-normal">
                  {session.hasUnsavedChanges
                    ? isEn
                      ? 'You have a temporary creation session in progress'
                      : 'Tens uma sessão temporária de criação em curso'
                    : isEn
                      ? 'Start a new upcycling creation session'
                      : 'Inicia uma nova sessão de criação circular'}
                </h2>
                <p className="text-xs text-[#5C564F] leading-relaxed max-w-2xl">
                  {t.dashboard.privacyPromiseDesc}
                </p>
              </div>
            </div>

            {session.hasUnsavedChanges && (
              <div className="bg-[#FAF8F5] border border-[#E5DFD5] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <p className="font-medium text-[#141413]">
                    {session.sourceGarments.length}{' '}
                    {isEn ? 'temporary source garments' : 'peças temporárias de origem'} ·{' '}
                    {sessionUsableM2.toFixed(2)} m² {isEn ? 'usable area' : 'área útil'}
                  </p>
                  <p className="text-[#5C564F]">
                    {isEn ? 'Target:' : 'Alvo:'}{' '}
                    {t.targetCategories[session.brief.targetCategory]} ·{' '}
                    {session.brief.targetCutLabel} ({session.proposals.length}{' '}
                    {isEn ? 'proposals' : 'propostas'})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('create')}
                  className="px-4 py-2 bg-[#141413] text-[#FAF8F5] font-medium hover:bg-[#2B2A27] cursor-pointer"
                >
                  {t.dashboard.resumeSessionCta}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={startNewCreationSession}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#C7B8A1]" />
                <span>{t.dashboard.startCreationCta}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('creations')}
                className="px-4 py-3 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
              >
                {t.nav.creations} ({projects.length})
              </button>
            </div>
          </section>

          {/* Saved Accepted Creations Preview */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#141413] font-normal">
                {t.nav.creations}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('creations')}
                className="text-xs text-[#5C564F] hover:text-[#141413] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{isEn ? 'View all' : 'Ver tudo'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {projects.length === 0 ? (
              <div className="bg-white border border-[#E5DFD5] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-sm font-medium text-[#141413]">
                    {t.creations.emptyTitle}
                  </h3>
                  <p className="text-xs text-[#5C564F] mt-1">{t.creations.emptyDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={startNewCreationSession}
                  className="px-4 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.dashboard.startCreationCta}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.slice(0, 4).map((proj) => (
                  <div
                    key={proj.id}
                    className="bg-white border border-[#E5DFD5] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[#5C564F]">
                        {t.targetCategories[proj.brief.targetCategory]} ·{' '}
                        {t.validationStages[proj.validationStage]}
                        {proj.feasibilityReport && (
                          <>
                            {' · '}
                            <span className="font-mono text-[#141413]">
                              {t.feasibilityStatuses[proj.feasibilityReport.status]}
                            </span>
                          </>
                        )}
                      </p>
                      <h3 className="font-editorial text-xl text-[#141413]">{proj.title}</h3>
                      <p className="text-[11px] text-[#8C7355]">
                        {proj.sourceMaterials.length}{' '}
                        {isEn ? 'source materials (0 source photos stored)' : 'materiais de origem (0 fotos guardadas)'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProjectId(proj.id);
                          setActiveSection('patterns');
                        }}
                        className="px-3 py-2 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                      >
                        {t.creations.openInPatterns}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProjectId(proj.id);
                          setActiveSection('cost_estimator');
                        }}
                        className="px-3 py-2 bg-[#141413] text-[#FAF8F5] text-xs hover:bg-[#2B2A27] cursor-pointer"
                      >
                        {t.creations.openInCost}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Quick Studio Actions & Recent Activity */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <h2 className="font-editorial text-xl text-[#141413] font-normal">
              {t.dashboard.quickActions}
            </h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={startNewCreationSession}
                className="w-full text-left px-4 py-3 border border-[#141413] bg-[#FAF8F5] hover:bg-[#F2EDE6] transition-colors flex items-center justify-between text-sm cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 font-medium">
                  <Sparkles className="w-4 h-4 text-[#8C7355]" />
                  <span>{t.nav.create}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#141413]" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('creations')}
                className="w-full text-left px-4 py-3 border border-[#E5DFD5] hover:bg-[#FAF8F5] transition-colors flex items-center justify-between text-sm cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Bookmark className="w-4 h-4 text-[#8C7355]" />
                  <span>{t.nav.creations}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#5C564F]" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('patterns')}
                className="w-full text-left px-4 py-3 border border-[#E5DFD5] hover:bg-[#FAF8F5] transition-colors flex items-center justify-between text-sm cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Ruler className="w-4 h-4 text-[#8C7355]" />
                  <span>{t.nav.patterns}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#5C564F]" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('cost_estimator')}
                className="w-full text-left px-4 py-3 border border-[#E5DFD5] hover:bg-[#FAF8F5] transition-colors flex items-center justify-between text-sm cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Calculator className="w-4 h-4 text-[#8C7355]" />
                  <span>{t.nav.cost_estimator}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#5C564F]" />
              </button>
            </div>
          </section>

          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <h2 className="font-editorial text-xl text-[#141413] font-normal">
              {t.dashboard.recentActivity}
            </h2>
            {notifications.length === 0 ? (
              <p className="text-xs text-[#5C564F] leading-relaxed">{t.dashboard.noActivity}</p>
            ) : (
              <ul className="divide-y divide-[#F2EDE6]">
                {notifications.slice(0, 5).map((n) => (
                  <li key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-0.5">
                    <p className="text-xs font-medium text-[#141413]">{n.title}</p>
                    <p className="text-xs text-[#5C564F] leading-relaxed">{n.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
