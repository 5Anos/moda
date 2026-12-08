import React from 'react';
import { ArrowRight, Plus, Scissors, Sparkles, Layers } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { cm2ToM2 } from '../../engine/textileRecovery';
import { StudioImage } from '../GarmentIllustration';

export const DashboardView: React.FC = () => {
  const {
    t,
    language,
    profile,
    garments,
    inventory,
    projects,
    notifications,
    setActiveSection,
    setActiveProjectId,
    loadUatStarterSuite,
  } = useStudio();

  const totalRecoverableM2 = cm2ToM2(
    garments.reduce((sum, g) => sum + g.usableCuttingAreaCm2, 0),
  );
  const totalRemainingInventoryM2 = cm2ToM2(
    inventory.reduce((sum, item) => sum + item.remainingAreaCm2, 0),
  );
  const savedFavorites = projects.filter((p) => p.isFavorite).length;

  return (
    <div className="space-y-10">
      {/* Header Row */}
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
          {garments.length === 0 && (
            <button
              type="button"
              onClick={() => void loadUatStarterSuite()}
              className="px-4 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] transition-colors whitespace-nowrap cursor-pointer"
            >
              {t.dashboard.loadStarterWardrobe}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveSection('add_garment')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.wardrobe.addGarment}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip — flat hairline borders, tabular numerals */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiGarments}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {garments.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiRecoverable}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {totalRecoverableM2.toFixed(2)} m²
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiProjects}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {projects.length}{' '}
            <span className="text-xs text-[#5C564F] font-sans">
              ({savedFavorites} {language === 'en' ? 'saved' : 'favoritos'})
            </span>
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiRemaining}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {totalRemainingInventoryM2.toFixed(2)} m²
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5 col-span-2 lg:col-span-1">
          <p className="text-xs text-[#5C564F]">{t.dashboard.kpiCredits}</p>
          <p className="font-mono text-2xl text-[#141413] mt-2 tabular-nums">
            {profile.aiCredits}
          </p>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Wardrobe & Projects Preview */}
        <div className="lg:col-span-8 space-y-8">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#141413] font-normal">
                {t.nav.wardrobe}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('wardrobe')}
                className="text-xs text-[#5C564F] hover:text-[#141413] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{language === 'en' ? 'View all' : 'Ver tudo'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {garments.length === 0 ? (
              <div className="bg-white border border-[#E5DFD5] p-8 space-y-4">
                <h3 className="font-editorial text-2xl text-[#141413]">
                  {t.wardrobe.emptyTitle}
                </h3>
                <p className="text-sm text-[#5C564F] max-w-xl">{t.wardrobe.emptyDesc}</p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => void loadUatStarterSuite()}
                    className="px-4 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
                  >
                    {t.wardrobe.loadUatPack}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('add_garment')}
                    className="px-4 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] cursor-pointer"
                  >
                    {t.wardrobe.addGarment}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {garments.slice(0, 4).map((g) => (
                  <div
                    key={g.id}
                    className="bg-white border border-[#E5DFD5] flex overflow-hidden"
                  >
                    <div className="w-28 h-28 shrink-0 bg-[#F2EDE6]">
                      <StudioImage
                        src={g.photos[0]?.url}
                        alt={g.name}
                        swatchHex={g.mainColorHex}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 flex flex-col justify-between min-w-0 flex-1">
                      <div>
                        <p className="text-xs text-[#5C564F] truncate">
                          {t.categories[g.category]} · {t.fabrics[g.fabricType]}
                        </p>
                        <h3 className="text-sm font-medium text-[#141413] truncate mt-0.5">
                          {g.name}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono text-[#5C564F] tabular-nums pt-2 border-t border-[#F2EDE6]">
                        <span>{g.recoveredPanels.length} painéis</span>
                        <span>{cm2ToM2(g.usableCuttingAreaCm2).toFixed(2)} m²</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Saved Creations Preview */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#141413] font-normal">
                {t.nav.creations}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('designer')}
                className="text-xs text-[#5C564F] hover:text-[#141413] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{t.nav.designer}</span>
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
                  onClick={() => setActiveSection('designer')}
                  className="px-4 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.nav.designer}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.slice(0, 3).map((proj) => (
                  <div
                    key={proj.id}
                    className="bg-white border border-[#E5DFD5] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[#5C564F]">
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
                    </div>
                    <div className="flex items-center gap-2">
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

        {/* Right: Quick Studio Workflow & Recent Activity */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <h2 className="font-editorial text-xl text-[#141413] font-normal">
              {t.dashboard.quickActions}
            </h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setActiveSection('materials')}
                className="w-full text-left px-4 py-3 border border-[#E5DFD5] hover:bg-[#FAF8F5] transition-colors flex items-center justify-between text-sm cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Scissors className="w-4 h-4 text-[#8C7355]" />
                  <span>{t.materials.recoveryTab}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#5C564F]" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('designer')}
                className="w-full text-left px-4 py-3 border border-[#E5DFD5] hover:bg-[#FAF8F5] transition-colors flex items-center justify-between text-sm cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#8C7355]" />
                  <span>{t.nav.designer}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#5C564F]" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('patterns')}
                className="w-full text-left px-4 py-3 border border-[#E5DFD5] hover:bg-[#FAF8F5] transition-colors flex items-center justify-between text-sm cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-[#8C7355]" />
                  <span>{t.nav.patterns}</span>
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
