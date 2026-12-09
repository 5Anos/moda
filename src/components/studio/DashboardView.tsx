import React from 'react';
import {
  ArrowRight,
  ChevronRight,
  FolderOpen,
  Layers,
  Leaf,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { STUDIO_ASSETS } from '../../data/seedStudio';
import { cm2ToM2, summarizeGarmentRecovery } from '../../engine/textileRecovery';
import { classifyProjectLifecycleStatus } from '../../lib/authValidation';
import { StudioImage, TechnicalFlatIllustration } from '../GarmentIllustration';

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
    openProjectWorkspace,
  } = useStudio();

  const isEn = language === 'en';

  const sessionSummary = session.sourceGarments.reduce(
    (acc, g) => {
      const s = summarizeGarmentRecovery(g.recoveredPanels);
      return {
        fullAreaCm2: acc.fullAreaCm2 + s.fullPanelUsableAreaCm2,
        detailsAreaCm2: acc.detailsAreaCm2 + s.detailsOnlyUsableAreaCm2,
        usableCount: acc.usableCount + s.componentCounts.fullPanel + s.componentCounts.partialUse,
        detailsCount: acc.detailsCount + s.componentCounts.detailsOnly,
      };
    },
    { fullAreaCm2: 0, detailsAreaCm2: 0, usableCount: 0, detailsCount: 0 },
  );

  const sessionUsableM2 = cm2ToM2(sessionSummary.fullAreaCm2);

  const lifecycleLabel = (badge: 'in_progress' | 'awaiting_quote' | 'completed') => {
    if (badge === 'completed') return isEn ? 'Completed' : 'Concluído';
    if (badge === 'awaiting_quote') return isEn ? 'Awaiting quote' : 'A aguardar orçamento';
    return isEn ? 'In progress' : 'Em criação';
  };

  return (
    <div className="space-y-8">
      {/* Editorial Welcome Hero Banner (Reference 3) */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E3DBD0] bg-[#F2ECE1] min-h-[260px] flex items-center">
        <StudioImage
          src={STUDIO_ASSETS.editorialBannerAtelier}
          alt={
            isEn
              ? 'Atelier Reverie linen mannequin draped in olive fabric'
              : 'Manequim de atelier com tecido verde-azeitona drapeado'
          }
          className="absolute inset-0 w-full h-full object-cover object-right"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b md:bg-gradient-to-r from-[#F6F1E8]/96 via-[#F6F1E8]/92 to-[#F6F1E8]/74 md:from-[#F6F1E8] md:via-[#F6F1E8]/94 md:via-52% md:to-[#F6F1E8]/15"
        />

        <div className="relative z-10 p-7 sm:p-10 max-w-xl space-y-4">
          <p className="text-xs text-[#6B7349]">
            {profile.displayName} · {t.brand}
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl leading-[1.06] text-[#1D1C19] font-normal">
            {isEn ? (
              <>
                Welcome to your <span className="italic text-[#3A4222]">Atelier Reverie</span>
              </>
            ) : (
              <>
                Bem-vinda ao seu <span className="italic text-[#3A4222]">Atelier Reverie</span>
              </>
            )}
          </h1>
          <p className="text-sm text-[#524D45] leading-relaxed">
            {isEn
              ? 'Your circular fashion space, where garments you already own gain new life through design, feasibility, and purpose.'
              : 'O seu espaço de criação circular, onde peças de roupa que já tem ganham uma nova vida, com design, viabilidade e propósito.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={
                session.hasUnsavedChanges
                  ? () => setActiveSection('create')
                  : startNewCreationSession
              }
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-sm font-medium transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#D4CCA9]" />
              <span>
                {session.hasUnsavedChanges
                  ? t.dashboard.resumeSessionCta
                  : isEn
                    ? 'Create new piece'
                    : 'Criar nova peça'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {session.hasUnsavedChanges && (
              <button
                type="button"
                onClick={startNewCreationSession}
                className="px-4 py-3 rounded-lg border border-[#C9BFAF] bg-[#FDFBF7]/90 hover:bg-[#EFE9DE] text-xs font-medium text-[#1D1C19] transition-colors cursor-pointer"
              >
                {isEn ? 'Start fresh session' : 'Nova sessão'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Middle Row: Temporary Session Materials (NOT a permanent wardrobe) + Real Atelier Summary */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Active Temporary Creation Session or Privacy-First Guidance */}
        <section className="lg:col-span-8 rounded-2xl border border-[#E3DBD0] bg-[#FDFBF7] p-6 sm:p-7 flex flex-col justify-between gap-5">
          {session.hasUnsavedChanges && session.sourceGarments.length > 0 ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#2F5A3B]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? 'Temporary creation session (photos never stored permanently)'
                        : 'Sessão de criação temporária (fotos nunca guardadas)'}
                    </span>
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl text-[#1D1C19] font-normal">
                    {isEn ? 'Materials in your current session' : 'Materiais na sessão em curso'}
                  </h2>
                  <p className="text-xs text-[#5F5950]">
                    {session.sourceGarments.length}{' '}
                    {isEn ? 'temporary piece(s)' : 'peça(s) temporária(s)'} ·{' '}
                    {isEn ? 'Target:' : 'Nova peça:'}{' '}
                    {t.targetCategories[session.brief.targetCategory]} ({session.brief.targetSize})
                    {session.proposals.length > 0 &&
                      ` · ${session.proposals.length} ${isEn ? 'proposals ready' : 'propostas prontas'}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveSection('create')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#C9BFAF] bg-white hover:bg-[#EFE9DE] text-xs font-medium text-[#1D1C19] transition-colors shrink-0 cursor-pointer"
                >
                  <span>{isEn ? 'Continue session' : 'Continuar criação'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {session.sourceGarments.slice(0, 4).map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-3 space-y-2"
                  >
                    <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#EFE9DE] flex items-center justify-center">
                      {g.tempPhotos[0]?.objectUrl ? (
                        <img
                          src={g.tempPhotos[0].objectUrl}
                          alt={g.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span
                          className="w-10 h-10 rounded-full border border-[#D8CFC2]"
                          style={{ backgroundColor: g.mainColorHex }}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#1D1C19] truncate">{g.name}</p>
                      <p className="text-[11px] text-[#6F685D] font-mono tabular-nums">
                        {t.categories[g.category]} · {g.commercialSize}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="grid sm:grid-cols-12 gap-6 items-center h-full">
              <div className="sm:col-span-7 space-y-3">
                <p className="inline-flex items-center gap-1.5 text-xs text-[#2F5A3B]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t.dashboard.privacyPromiseTitle}</span>
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl text-[#1D1C19] font-normal leading-snug">
                  {isEn
                    ? 'Private by design: no digital wardrobe stored'
                    : 'Criação privada: sem guarda-roupa digital permanente'}
                </h2>
                <p className="text-xs text-[#5F5950] leading-relaxed">
                  {t.dashboard.privacyPromiseDesc}
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveSection('creations')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3A4222] hover:text-[#1D1C19] underline underline-offset-4 cursor-pointer"
                  >
                    <span>
                      {isEn ? 'Open saved projects archive' : 'Aceder ao arquivo de projetos'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="sm:col-span-5">
                <div className="rounded-xl overflow-hidden border border-[#E3DBD0] aspect-[4/3] bg-[#EFE9DE]">
                  <StudioImage
                    src={STUDIO_ASSETS.editorialProcessFabric}
                    alt={isEn ? 'Circular textile swatches' : 'Amostras têxteis circulares'}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right: O Meu Atelier em Números (Real Data Only) */}
        <section className="lg:col-span-4 rounded-2xl border border-[#E3DBD0] bg-[#FDFBF7] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
              {isEn ? 'My Atelier in numbers' : 'O meu Atelier em números'}
            </h2>

            <dl className="divide-y divide-[#EFE9DE] text-xs">
              <div className="py-3 flex items-center justify-between gap-2">
                <dt className="text-[#5F5950] inline-flex items-center gap-2">
                  <FolderOpen className="w-3.5 h-3.5 text-[#6B7349]" />
                  <span>{isEn ? 'Saved projects' : 'Projetos guardados'}</span>
                </dt>
                <dd className="font-mono text-sm font-medium text-[#1D1C19] tabular-nums">
                  {projects.length}
                </dd>
              </div>

              <div className="py-3 flex items-center justify-between gap-2">
                <dt className="text-[#5F5950] inline-flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-[#6B7349]" />
                  <span>{isEn ? 'Active session pieces' : 'Peças na sessão atual'}</span>
                </dt>
                <dd className="font-mono text-sm font-medium text-[#1D1C19] tabular-nums">
                  {session.sourceGarments.length}
                </dd>
              </div>

              <div className="py-3 flex items-center justify-between gap-2">
                <dt className="text-[#5F5950] inline-flex items-center gap-2">
                  <Leaf className="w-3.5 h-3.5 text-[#6B7349]" />
                  <span>{isEn ? 'Estimated session cloth' : 'Tecido útil estimado'}</span>
                </dt>
                <dd className="font-mono text-sm font-medium text-[#1D1C19] tabular-nums">
                  {session.sourceGarments.length > 0 ? `~${sessionUsableM2.toFixed(2)} m²` : '—'}
                </dd>
              </div>

              <div className="py-3 flex items-center justify-between gap-2">
                <dt className="text-[#5F5950] inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#6B7349]" />
                  <span>{t.dashboard.kpiCredits}</span>
                </dt>
                <dd className="font-mono text-sm font-semibold text-[#3A4222] bg-[#E9ECE0] px-2.5 py-0.5 rounded tabular-nums">
                  {profile.aiCredits}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-3 border-t border-[#EFE9DE] flex items-center justify-between text-[11px] text-[#6F685D]">
            <span>
              {t.dashboard.kpiQuotesOrders}:{' '}
              <strong className="font-mono text-[#1D1C19] tabular-nums">
                {quotations.length} / {orders.length}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setActiveSection('account')}
              className="text-[#3A4222] hover:text-[#1D1C19] underline underline-offset-4 cursor-pointer"
            >
              {isEn ? 'Manage account' : 'Gerir conta'}
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Projects Editorial Grid (Reference 3) */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-editorial text-3xl text-[#1D1C19] font-normal">
              {isEn ? 'Recent projects' : 'Projetos recentes'}
            </h2>
            <p className="text-xs text-[#6F685D]">
              {isEn
                ? 'Only designs you explicitly accept are saved here with full cutting plans and estimates.'
                : 'Apenas as criações aceites ficam guardadas aqui com moldes, materiais e estimativas.'}
            </p>
          </div>
          {projects.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveSection('creations')}
              className="text-xs font-medium text-[#3A4222] hover:text-[#1D1C19] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>{isEn ? 'View all projects' : 'Ver todos os projetos'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-[#E3DBD0] bg-[#FDFBF7] p-8 sm:p-10 text-center space-y-3">
            <h3 className="font-editorial text-2xl text-[#1D1C19] font-normal">
              {t.creations.emptyTitle}
            </h3>
            <p className="text-xs text-[#5F5950] max-w-md mx-auto leading-relaxed">
              {t.creations.emptyDesc}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.slice(0, 3).map((proj) => {
              const lifecycle = classifyProjectLifecycleStatus(proj, quotations, orders);
              const concept =
                proj.concepts.find((c) => c.id === proj.selectedConceptId) ?? proj.concepts[0];
              return (
                <article
                  key={proj.id}
                  className="group rounded-2xl border border-[#E3DBD0] bg-[#FDFBF7] overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => openProjectWorkspace(proj.id, 'design')}
                    className="text-left block w-full cursor-pointer"
                  >
                    <div className="aspect-[4/3] bg-[#EFE9DE] overflow-hidden relative flex items-center justify-center">
                      {proj.acceptedVisualUrl ? (
                        <StudioImage
                          src={proj.acceptedVisualUrl}
                          alt={proj.title}
                          className="w-full h-full object-cover"
                        />
                      ) : concept ? (
                        <div className="p-4 w-full h-full flex items-center justify-center">
                          <TechnicalFlatIllustration
                            concept={concept}
                            view="front"
                            targetCategory={proj.brief.targetCategory}
                          />
                        </div>
                      ) : (
                        <StudioImage
                          src={STUDIO_ASSETS.editorialProcessFabric}
                          alt={proj.title}
                          className="w-full h-full object-cover opacity-75"
                        />
                      )}
                    </div>

                    <div className="p-5 flex items-end justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] text-[#6B7349]">
                          {lifecycleLabel(lifecycle)} ·{' '}
                          {t.targetCategories[proj.brief.targetCategory]} ({proj.brief.targetSize ?? 'M'})
                        </p>
                        <h3 className="font-editorial text-2xl text-[#1D1C19] font-normal truncate">
                          {proj.title}
                        </h3>
                        <p className="text-xs text-[#6F685D] truncate">
                          {proj.sourceMaterials.length > 0
                            ? `${proj.sourceMaterials.length} ${
                                isEn ? 'source materials' : 'materiais de origem'
                              } · ${t.validationStages[proj.validationStage]}`
                            : t.validationStages[proj.validationStage]}
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="w-8 h-8 rounded-full border border-[#D8CFC2] group-hover:border-[#3A4222] group-hover:bg-[#3A4222] group-hover:text-[#FAF7F2] text-[#5F5950] flex items-center justify-center shrink-0 transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    </div>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Quiet Recent Activity Feed (only when real notifications exist) */}
      {notifications.length > 0 && (
        <section className="rounded-2xl border border-[#E3DBD0] bg-[#FDFBF7] p-6 space-y-3">
          <h2 className="font-editorial text-xl text-[#1D1C19] font-normal">
            {t.dashboard.recentActivity}
          </h2>
          <ul className="divide-y divide-[#EFE9DE]">
            {notifications.slice(0, 4).map((n) => (
              <li key={n.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-[#1D1C19]">{n.title}</p>
                  <p className="text-[#5F5950]">{n.message}</p>
                </div>
                <span className="text-[11px] font-mono text-[#7F776B] tabular-nums shrink-0">
                  {new Date(n.createdAt).toLocaleDateString(language)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
