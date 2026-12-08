import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  Columns2,
  Layers,
  Send,
  Sparkles,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import type {
  DesignBrief,
  DesignProject,
  FashionConcept,
  FashionStyle,
  TargetGarmentCategory,
} from '../../types/studio';
import {
  buildDefaultDesignBrief,
  buildSeedRockDressConcepts,
} from '../../data/seedStudio';
import { runSmartFabricOptimization } from '../../engine/fabricOptimizer';
import {
  calculateGarmentCost,
  calculateSustainabilityMetrics,
  DEFAULT_COST_ASSUMPTIONS,
} from '../../engine/costEstimator';
import { generateDesignConceptsWithAi, refineConceptWithAi } from '../../lib/aiClient';
import { StudioImage, TechnicalFlatIllustration } from '../GarmentIllustration';

const TARGET_CATEGORIES: TargetGarmentCategory[] = [
  'dress',
  'skirt',
  'jacket',
  'coat',
  'trousers',
  'top',
  'shirt',
  'corset',
  'two_piece',
  'custom',
];

const FASHION_STYLES: FashionStyle[] = [
  'rock',
  'punk',
  'gothic',
  'elegant',
  'luxury',
  'party',
  'vintage',
  'bohemian',
  'minimalist',
  'casual',
  'streetwear',
  'avant_garde',
  'romantic',
  'futuristic',
];

export const DesignerView: React.FC = () => {
  const {
    t,
    language,
    firebaseUser,
    profile,
    garments,
    activeProject,
    platformConfig,
    saveProject,
    setActiveSection,
    loadUatStarterSuite,
    spendAiCredits,
  } = useStudio();

  const [brief, setBrief] = useState<DesignBrief>(() =>
    activeProject?.brief ??
    buildDefaultDesignBrief(
      garments.map((g) => g.id),
      language,
    ),
  );

  const [concepts, setConcepts] = useState<FashionConcept[]>(
    () => activeProject?.concepts ?? [],
  );
  const [selectedConceptId, setSelectedConceptId] = useState<string>(
    () => activeProject?.selectedConceptId ?? '',
  );
  const [visualView, setVisualView] = useState<'front' | 'back' | 'side' | 'swatches'>('front');
  const [compareMode, setCompareMode] = useState(false);
  const [refinementText, setRefinementText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [refining, setRefining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);
  const conceptsSectionRef = useRef<HTMLElement | null>(null);

  const scrollToConcepts = () => {
    window.setTimeout(() => {
      conceptsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  // Sync selected garment IDs automatically when wardrobe first populates
  useEffect(() => {
    if (brief.selectedGarmentIds.length === 0 && garments.length > 0) {
      setBrief((prev) => ({
        ...prev,
        selectedGarmentIds: garments.map((g) => g.id),
      }));
    }
  }, [brief.selectedGarmentIds.length, garments]);

  const selectedGarments = useMemo(
    () => garments.filter((g) => brief.selectedGarmentIds.includes(g.id)),
    [brief.selectedGarmentIds, garments],
  );

  const selectedConcept = useMemo(
    () => concepts.find((c) => c.id === selectedConceptId) ?? concepts[0] ?? null,
    [concepts, selectedConceptId],
  );

  const toggleGarment = (id: string) => {
    setBrief((prev) => ({
      ...prev,
      selectedGarmentIds: prev.selectedGarmentIds.includes(id)
        ? prev.selectedGarmentIds.filter((x) => x !== id)
        : [...prev.selectedGarmentIds, id],
    }));
  };

  const toggleStyle = (style: FashionStyle) => {
    setBrief((prev) => ({
      ...prev,
      styles: prev.styles.includes(style)
        ? prev.styles.filter((s) => s !== style)
        : [...prev.styles, style],
    }));
  };

  const evaluateConceptList = (rawConcepts: FashionConcept[]): FashionConcept[] => {
    const allPanels = selectedGarments.flatMap((g) => g.recoveredPanels);
    return rawConcepts.map((c) => {
      const report = runSmartFabricOptimization({
        patternPieces: c.patternPieces,
        availablePanels: allPanels,
        additionalMaterials: c.additionalMaterials,
        language,
      });
      return {
        ...c,
        validationStage:
          report.status === 'FEASIBLE' ? 'technically_evaluated' : 'preliminary_technical',
        feasibilityReport: report,
      };
    });
  };

  const handleGenerateAi = async () => {
    if (selectedGarments.length === 0) {
      setErrorMsg(
        language === 'en'
          ? 'Select at least one garment from your wardrobe first.'
          : 'Seleciona primeiro pelo menos uma peça do teu guarda-roupa.',
      );
      return;
    }
    setGenerating(true);
    setErrorMsg(null);
    setSavedFlag(false);
    try {
      const generated = await generateDesignConceptsWithAi({
        garments: selectedGarments,
        brief,
        language,
      });
      if (generated.length === 0) {
        throw new Error(
          language === 'en'
            ? 'AI did not return any concepts. Try refining your brief.'
            : 'A IA não devolveu conceitos. Tenta detalhar o teu briefing.',
        );
      }
      const evaluated = evaluateConceptList(generated);
      setConcepts(evaluated);
      setSelectedConceptId(evaluated[0].id);
      scrollToConcepts();
      await spendAiCredits(
        3,
        language === 'en'
          ? `Generated ${evaluated.length} multi-garment fashion concepts`
          : `Geração de ${evaluated.length} conceitos de moda multipeça`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : language === 'en'
            ? 'Could not reach AI Designer service.'
            : 'Não foi possível contactar o serviço de Designer IA.',
      );
    } finally {
      setGenerating(false);
    }
  };

  /**
   * Explicit deterministic studio reference loader (clearly distinct from live AI call)
   * so the 4-garment UAT scenario can be inspected even without spending credits.
   */
  const handleLoadReferenceConcepts = () => {
    if (selectedGarments.length === 0) {
      setErrorMsg(
        language === 'en'
          ? 'Select at least one garment from your wardrobe first.'
          : 'Seleciona primeiro pelo menos uma peça do teu guarda-roupa.',
      );
      return;
    }
    setErrorMsg(null);
    const seeded = buildSeedRockDressConcepts(selectedGarments, language);
    const evaluated = evaluateConceptList(seeded);
    setConcepts(evaluated);
    setSelectedConceptId(evaluated[0].id);
    setSavedFlag(false);
    scrollToConcepts();
  };

  const handleRefine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConcept || !refinementText.trim()) return;
    setRefining(true);
    setErrorMsg(null);
    try {
      const refined = await refineConceptWithAi({
        concept: selectedConcept,
        instruction: refinementText.trim(),
        garments: selectedGarments,
        language,
      });
      const allPanels = selectedGarments.flatMap((g) => g.recoveredPanels);
      const report = runSmartFabricOptimization({
        patternPieces: refined.patternPieces,
        availablePanels: allPanels,
        additionalMaterials: refined.additionalMaterials,
        language,
      });
      const updated: FashionConcept = {
        ...refined,
        validationStage:
          report.status === 'FEASIBLE' ? 'technically_evaluated' : 'preliminary_technical',
        feasibilityReport: report,
      };
      setConcepts((prev) => prev.map((c) => (c.id === selectedConcept.id ? updated : c)));
      setRefinementText('');
      await spendAiCredits(
        1,
        language === 'en' ? `Refined concept: ${updated.name}` : `Refinamento IA: ${updated.name}`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro no refinamento IA.');
    } finally {
      setRefining(false);
    }
  };

  const buildAndPersistProject = async (navigateTo?: 'patterns' | 'cost_estimator') => {
    if (!selectedConcept) return;
    const allPanels = selectedGarments.flatMap((g) => g.recoveredPanels);
    const report =
      selectedConcept.feasibilityReport ??
      runSmartFabricOptimization({
        patternPieces: selectedConcept.patternPieces,
        availablePanels: allPanels,
        additionalMaterials: selectedConcept.additionalMaterials,
        language,
      });

    const assumptions = {
      ...DEFAULT_COST_ASSUMPTIONS,
      tailorHourlyRateEur: platformConfig.defaultHourlyRateEur,
      vatPercent: platformConfig.defaultVatPercent,
      platformFeePercent: platformConfig.defaultPlatformFeePercent,
      deliveryEur: platformConfig.defaultDeliveryEur,
    };

    const costEstimateDiy = calculateGarmentCost({
      concept: selectedConcept,
      feasibility: report,
      assumptions,
      productionMode: 'diy',
      language,
    });

    const costEstimateAtelier = calculateGarmentCost({
      concept: selectedConcept,
      feasibility: report,
      assumptions,
      productionMode: 'atelier',
      language,
    });

    const sustainability = calculateSustainabilityMetrics({
      sourceGarments: selectedGarments,
      feasibility: report,
      additionalMaterialsCount: selectedConcept.additionalMaterials.length,
    });

    const now = new Date().toISOString();
    const project: DesignProject = {
      id: activeProject?.id || `proj_${Date.now()}`,
      ownerId: firebaseUser?.uid || profile.uid,
      title: selectedConcept.name,
      brief,
      concepts,
      selectedConceptId: selectedConcept.id,
      validationStage: selectedConcept.validationStage,
      feasibilityReport: report,
      costEstimateDiy,
      costEstimateAtelier,
      costAssumptions: assumptions,
      sustainability,
      bodyMeasurements: profile.bodyMeasurements,
      materialsReserved: activeProject?.materialsReserved ?? false,
      materialsConsumed: activeProject?.materialsConsumed ?? false,
      isFavorite: activeProject?.isFavorite ?? true,
      status: report.status === 'FEASIBLE' ? 'evaluated' : 'draft',
      createdAt: activeProject?.createdAt ?? now,
      updatedAt: now,
    };

    await saveProject(project);
    setSavedFlag(true);
    if (navigateTo) {
      setActiveSection(navigateTo);
    }
  };

  if (garments.length === 0) {
    return (
      <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
        <Sparkles className="w-6 h-6 text-[#8C7355] mx-auto" />
        <h1 className="font-editorial text-3xl text-[#141413] font-normal">
          {t.designer.title}
        </h1>
        <p className="text-sm text-[#5C564F] max-w-xl mx-auto">{t.wardrobe.emptyDesc}</p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => void loadUatStarterSuite()}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
          >
            {t.wardrobe.loadUatPack}
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('add_garment')}
            className="px-5 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium cursor-pointer"
          >
            {t.wardrobe.addGarment}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.designer.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.designer.subtitle}</p>
        </div>
        {concepts.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E5DFD5] bg-white text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{t.designer.compareMode}</span>
            </button>
            <button
              type="button"
              onClick={() => void buildAndPersistProject()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{savedFlag ? t.designer.projectSaved : t.designer.saveProject}</span>
            </button>
          </div>
        )}
      </div>

      {/* Design Brief Configuration */}
      <section className="bg-white border border-[#E5DFD5] p-6 space-y-6">
        {/* Step 1: Select Garments */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl text-[#141413]">{t.designer.stepGarments}</h2>
            <button
              type="button"
              onClick={() =>
                setBrief((prev) => ({
                  ...prev,
                  selectedGarmentIds: garments.map((g) => g.id),
                }))
              }
              className="text-xs text-[#8C7355] hover:underline cursor-pointer"
            >
              {t.common.selectAll} ({garments.length})
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {garments.map((g) => {
              const checked = brief.selectedGarmentIds.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => toggleGarment(g.id)}
                  aria-pressed={checked}
                  className={`text-left p-3 border transition-colors flex items-center gap-3 cursor-pointer ${
                    checked
                      ? 'border-[#141413] bg-[#FAF8F5]'
                      : 'border-[#E5DFD5] bg-white opacity-70 hover:opacity-100'
                  }`}
                >
                  <div
                    className="w-8 h-8 shrink-0 border border-[#E5DFD5] flex items-center justify-center"
                    style={{ backgroundColor: g.mainColorHex }}
                  >
                    {checked && <Check className="w-4 h-4 text-white mix-blend-difference" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#141413] truncate">{g.name}</p>
                    <p className="text-[11px] text-[#5C564F] truncate">
                      {t.fabrics[g.fabricType]} · {g.recoveredPanels.length} painéis
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2 & 3: Target Garment + Style + Dream Prompt */}
        <div className="grid lg:grid-cols-12 gap-6 pt-5 border-t border-[#E5DFD5]">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-editorial text-xl text-[#141413]">{t.designer.stepBrief}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="target-cat" className="block text-xs text-[#5C564F] mb-1">
                  {language === 'en' ? 'New Garment Type' : 'Nova Peça a Criar'}
                </label>
                <select
                  id="target-cat"
                  value={brief.targetCategory}
                  onChange={(e) =>
                    setBrief((prev) => ({
                      ...prev,
                      targetCategory: e.target.value as TargetGarmentCategory,
                    }))
                  }
                  className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#141413]"
                >
                  {TARGET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t.targetCategories[c]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="brief-fit" className="block text-xs text-[#5C564F] mb-1">
                  {language === 'en' ? 'Fit & Construction' : 'Corte / Estrutura'}
                </label>
                <select
                  id="brief-fit"
                  value={brief.fit}
                  onChange={(e) =>
                    setBrief((prev) => ({
                      ...prev,
                      fit: e.target.value as DesignBrief['fit'],
                    }))
                  }
                  className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#141413]"
                >
                  <option value="asymmetrical">{language === 'en' ? 'Asymmetrical' : 'Assimétrico'}</option>
                  <option value="fitted">{language === 'en' ? 'Fitted' : 'Ajustado'}</option>
                  <option value="tailored">{language === 'en' ? 'Tailored' : 'Alfaiataria'}</option>
                  <option value="structured">{language === 'en' ? 'Structured' : 'Estruturado'}</option>
                  <option value="relaxed">{language === 'en' ? 'Relaxed' : 'Fluido / Solto'}</option>
                </select>
              </div>

              <div>
                <label htmlFor="brief-length" className="block text-xs text-[#5C564F] mb-1">
                  {language === 'en' ? 'Length' : 'Comprimento'}
                </label>
                <select
                  id="brief-length"
                  value={brief.length}
                  onChange={(e) =>
                    setBrief((prev) => ({
                      ...prev,
                      length: e.target.value as DesignBrief['length'],
                    }))
                  }
                  className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#141413]"
                >
                  <option value="mini">Mini</option>
                  <option value="midi">Midi</option>
                  <option value="maxi">Maxi / Comprido</option>
                  <option value="cropped">Cropped</option>
                  <option value="standard">Clássico</option>
                </select>
              </div>

              <div>
                <label htmlFor="brief-complexity" className="block text-xs text-[#5C564F] mb-1">
                  {language === 'en' ? 'Complexity' : 'Complexidade'}
                </label>
                <select
                  id="brief-complexity"
                  value={brief.complexity}
                  onChange={(e) =>
                    setBrief((prev) => ({
                      ...prev,
                      complexity: e.target.value as DesignBrief['complexity'],
                    }))
                  }
                  className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#141413]"
                >
                  <option value="simple">{language === 'en' ? 'Simple' : 'Simples'}</option>
                  <option value="intermediate">{language === 'en' ? 'Intermediate' : 'Intermédia'}</option>
                  <option value="couture">{language === 'en' ? 'Couture' : 'Alta-Costura'}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="dream-garment-text" className="block text-xs text-[#5C564F] mb-1.5">
                {t.designer.dreamLabel}
              </label>
              <textarea
                id="dream-garment-text"
                rows={4}
                value={brief.dreamDescription}
                onChange={(e) =>
                  setBrief((prev) => ({ ...prev, dreamDescription: e.target.value }))
                }
                placeholder={t.designer.dreamPlaceholder}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] p-3 text-xs text-[#141413] leading-relaxed focus:outline-none focus:border-[#141413]"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-editorial text-xl text-[#141413]">{t.designer.stepStyles}</h2>
            <div className="flex flex-wrap gap-1.5">
              {FASHION_STYLES.map((style) => {
                const active = brief.styles.includes(style);
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => toggleStyle(style)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                        : 'bg-[#FAF8F5] text-[#5C564F] border-[#E5DFD5] hover:text-[#141413]'
                    }`}
                  >
                    {t.styles[style]}
                  </button>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="brief-neckline" className="block text-xs text-[#5C564F] mb-1">
                  {language === 'en' ? 'Neckline & Collar' : 'Decote e Gola'}
                </label>
                <input
                  id="brief-neckline"
                  type="text"
                  value={brief.neckline}
                  onChange={(e) => setBrief((prev) => ({ ...prev, neckline: e.target.value }))}
                  className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#141413]"
                />
              </div>
              <div>
                <label htmlFor="brief-details" className="block text-xs text-[#5C564F] mb-1">
                  {language === 'en' ? 'Decorative Details' : 'Detalhes Decorativos'}
                </label>
                <input
                  id="brief-details"
                  type="text"
                  value={brief.decorativeDetails}
                  onChange={(e) =>
                    setBrief((prev) => ({ ...prev, decorativeDetails: e.target.value }))
                  }
                  className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#141413]"
                />
              </div>
            </div>

            <p className="text-xs text-[#5C564F] pt-1">{t.designer.separationNotice}</p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateAi()}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{generating ? t.designer.generating : t.designer.generateBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleLoadReferenceConcepts}
                className="px-4 py-3 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] whitespace-nowrap cursor-pointer"
              >
                {language === 'en'
                  ? 'Load 3 Studio Reference Concepts'
                  : 'Carregar 3 Conceitos de Referência'}
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 border border-[#A82424] bg-[#FAF8F5] text-xs text-[#A82424] flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Generated Concepts Workspace */}
      {concepts.length > 0 && (
        <section ref={conceptsSectionRef} className="space-y-6 scroll-mt-20">
          {/* Concept Selector Cards */}
          <div className="grid md:grid-cols-3 gap-4">
            {concepts.map((c, index) => {
              const isSelected = selectedConcept?.id === c.id;
              const status = c.feasibilityReport?.status;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedConceptId(c.id)}
                  className={`text-left p-5 border transition-colors space-y-2.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                      : 'bg-white text-[#141413] border-[#E5DFD5] hover:bg-[#FAF8F5]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className={isSelected ? 'text-[#C7B8A1]' : 'text-[#8C7355]'}>
                      0{index + 1}. {t.validationStages[c.validationStage]}
                    </span>
                    {status && (
                      <span
                        className={
                          status === 'FEASIBLE'
                            ? isSelected
                              ? 'text-emerald-300'
                              : 'text-[#1B6B4A]'
                            : status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS'
                              ? isSelected
                                ? 'text-amber-300'
                                : 'text-[#A15C07]'
                              : isSelected
                                ? 'text-red-300'
                                : 'text-[#A82424]'
                        }
                      >
                        {t.feasibilityStatuses[status]}
                      </span>
                    )}
                  </div>
                  <h3 className="font-editorial text-2xl leading-snug">{c.name}</h3>
                  <p
                    className={`text-xs line-clamp-2 ${
                      isSelected ? 'text-[#D5CEC2]' : 'text-[#5C564F]'
                    }`}
                  >
                    {c.description}
                  </p>
                  <div className="flex items-center gap-1.5 pt-1">
                    {c.paletteHexes.slice(0, 5).map((hex, idx) => (
                      <span
                        key={`${hex}-${idx}`}
                        className="w-4 h-4 border border-white/30"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Compare Mode Table OR Detailed Concept Inspector */}
          {compareMode ? (
            <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5DFD5] text-[#5C564F]">
                    <th className="py-3 px-4 font-medium">
                      {language === 'en' ? 'Concept' : 'Conceito'}
                    </th>
                    <th className="py-3 px-3 font-medium">
                      {language === 'en' ? 'Silhouette' : 'Silhueta'}
                    </th>
                    <th className="py-3 px-3 font-medium">
                      {language === 'en' ? 'Feasibility' : 'Exequibilidade'}
                    </th>
                    <th className="py-3 px-3 font-medium text-right">
                      {language === 'en' ? 'Utilization' : 'Aproveitamento'}
                    </th>
                    <th className="py-3 px-4 font-medium text-right">
                      {language === 'en' ? 'Est. Hours' : 'Horas Est.'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EDE6]">
                  {concepts.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3.5 px-4 font-medium text-[#141413]">{c.name}</td>
                      <td className="py-3.5 px-3 text-[#5C564F]">{c.silhouette}</td>
                      <td className="py-3.5 px-3 font-mono">
                        {c.feasibilityReport
                          ? t.feasibilityStatuses[c.feasibilityReport.status]
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-right">
                        {c.feasibilityReport?.utilizationPercent ?? 0}%
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right">
                        {c.estimatedLaborHours} h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            selectedConcept && (
              <div className="grid lg:grid-cols-12 gap-8 items-start">
                {/* Visual Atelier Stage */}
                <div className="lg:col-span-5 bg-white border border-[#E5DFD5] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-1 bg-[#F2EDE6]">
                      {(['front', 'back', 'side', 'swatches'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setVisualView(v)}
                          className={`px-2.5 py-1.5 text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                            visualView === v
                              ? 'bg-white text-[#141413] font-medium'
                              : 'text-[#5C564F] hover:text-[#141413]'
                          }`}
                        >
                          {t.designer.views[v]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {visualView === 'front' && selectedConcept.previewImageUrl ? (
                    <div className="aspect-[3/4] overflow-hidden border border-[#E5DFD5] bg-[#FAF8F5]">
                      <StudioImage
                        src={selectedConcept.previewImageUrl}
                        alt={selectedConcept.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : visualView === 'swatches' ? (
                    <div className="space-y-3 py-2">
                      {selectedConcept.fabricAllocations.map((alloc) => (
                        <div
                          key={`${alloc.garmentId}-${alloc.roleInDesign}`}
                          className="border border-[#E5DFD5] p-3.5 flex items-start gap-3"
                        >
                          <div
                            className="w-10 h-10 shrink-0 border border-[#E5DFD5]"
                            style={{ backgroundColor: alloc.colorHex }}
                          />
                          <div className="text-xs space-y-0.5">
                            <p className="font-medium text-[#141413]">{alloc.garmentName}</p>
                            <p className="text-[#5C564F]">{alloc.roleInDesign}</p>
                            <p className="font-mono text-[11px] text-[#8C7355] tabular-nums">
                              {alloc.sectionsUsed.join(', ')} · ~{alloc.estimatedAreaCm2} cm²
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-2">
                      <TechnicalFlatIllustration
                        concept={selectedConcept}
                        view={visualView}
                        targetCategory={brief.targetCategory}
                      />
                    </div>
                  )}

                  <p className="text-[11px] text-[#5C564F] leading-relaxed">
                    {language === 'en'
                      ? 'Visual previews reflect your actual garment palette and textures. Virtual fitting accuracy requires confirmed body measurements and atelier toile validation.'
                      : 'As visualizações refletem a paleta e texturas reais das tuas peças. O caimento virtual exato requer medidas corporais confirmadas e prova técnica em ateliê.'}
                  </p>
                </div>

                {/* Concept Engineering Details & Natural-Language Refinement */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-white border border-[#E5DFD5] p-6 space-y-5">
                    <div className="space-y-1.5">
                      <p className="text-xs text-[#8C7355]">
                        {t.validationStages[selectedConcept.validationStage]} ·{' '}
                        {t.styles[selectedConcept.style] ?? selectedConcept.style}
                      </p>
                      <h2 className="font-editorial text-3xl text-[#141413] font-normal">
                        {selectedConcept.name}
                      </h2>
                      <p className="text-sm text-[#5C564F] leading-relaxed">
                        {selectedConcept.description}
                      </p>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#E5DFD5] text-xs">
                      <div>
                        <p className="text-[#5C564F] mb-1">
                          {language === 'en' ? 'Silhouette' : 'Silhueta'}
                        </p>
                        <p className="text-[#141413] font-medium">{selectedConcept.silhouette}</p>
                      </div>
                      <div>
                        <p className="text-[#5C564F] mb-1">
                          {language === 'en' ? 'Preliminary Feasibility' : 'Exequibilidade Técnica'}
                        </p>
                        <p className="font-mono font-medium text-[#141413]">
                          {selectedConcept.feasibilityReport
                            ? `${t.feasibilityStatuses[selectedConcept.feasibilityReport.status]} (${selectedConcept.feasibilityReport.utilizationPercent}%)`
                            : t.validationStages.preliminary_technical}
                        </p>
                      </div>
                    </div>

                    {/* Fabric Allocation Breakdown */}
                    <div className="space-y-2.5 pt-4 border-t border-[#E5DFD5]">
                      <h3 className="text-xs font-medium text-[#141413]">
                        {language === 'en'
                          ? 'Proposed Fabric Allocation from Your Garments'
                          : 'Alocação Proposta dos Tecidos das Tuas Peças'}
                      </h3>
                      <div className="divide-y divide-[#F2EDE6]">
                        {selectedConcept.fabricAllocations.map((a, idx) => (
                          <div
                            key={`${a.garmentId}-${idx}`}
                            className="py-2.5 flex items-center justify-between gap-4 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-3.5 h-3.5 border border-[#E5DFD5] shrink-0"
                                style={{ backgroundColor: a.colorHex }}
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-[#141413] truncate">
                                  {a.garmentName}
                                </p>
                                <p className="text-[#5C564F] truncate">{a.roleInDesign}</p>
                              </div>
                            </div>
                            <span className="font-mono text-[#5C564F] tabular-nums shrink-0">
                              ~{a.estimatedAreaCm2} cm²
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Additional Materials */}
                    <div className="pt-4 border-t border-[#E5DFD5] text-xs space-y-1.5">
                      <p className="font-medium text-[#141413]">
                        {language === 'en' ? 'Additional Materials Needed' : 'Materiais Adicionais Necessários'}
                      </p>
                      <p className="text-[#5C564F]">
                        {selectedConcept.additionalMaterials.join(' · ')}
                      </p>
                    </div>

                    {/* Action Bar to Next Stages */}
                    <div className="pt-4 border-t border-[#E5DFD5] flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => void buildAndPersistProject('patterns')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>{t.designer.sendToPatterns}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void buildAndPersistProject('cost_estimator')}
                        className="px-5 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] cursor-pointer"
                      >
                        {t.designer.sendToCost}
                      </button>
                    </div>
                  </div>

                  {/* Natural-Language Design Refinement */}
                  <form
                    onSubmit={handleRefine}
                    className="bg-white border border-[#E5DFD5] p-5 space-y-3"
                  >
                    <label
                      htmlFor="refine-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      {language === 'en'
                        ? 'Refine Design via Natural Language'
                        : 'Refinar Conceito por Linguagem Natural'}
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="refine-input"
                        type="text"
                        value={refinementText}
                        onChange={(e) => setRefinementText(e.target.value)}
                        placeholder={t.designer.refinePlaceholder}
                        className="flex-1 border border-[#E5DFD5] bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                      />
                      <button
                        type="submit"
                        disabled={refining || !refinementText.trim()}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{refining ? t.designer.refining : t.designer.refineBtn}</span>
                      </button>
                    </div>
                    {selectedConcept.refinementHistory.length > 0 && (
                      <div className="text-[11px] text-[#5C564F] pt-1">
                        {language === 'en' ? 'Applied refinements: ' : 'Refinamentos aplicados: '}
                        {selectedConcept.refinementHistory.join(' · ')}
                      </div>
                    )}
                  </form>
                </div>
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
};
