import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Leaf, ArrowRight } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import {
  calculateGarmentCost,
  calculateSustainabilityMetrics,
  DEFAULT_COST_ASSUMPTIONS,
} from '../../engine/costEstimator';
import { formatEur } from '../../lib/billingCatalog';
import type { CostAssumptions } from '../../types/studio';

export const CostEstimatorView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    t,
    language,
    activeProject,
    platformConfig,
    saveProject,
    setActiveProjectTab,
    startNewCreationSession,
  } = useStudio();

  const isEn = language === 'en';

  const buildAssumptions = (): CostAssumptions => ({
    ...DEFAULT_COST_ASSUMPTIONS,
    ...(activeProject?.costAssumptions ?? {}),
    tailorHourlyRateEur:
      activeProject?.costAssumptions?.tailorHourlyRateEur ?? platformConfig.defaultHourlyRateEur,
    vatPercent: activeProject?.costAssumptions?.vatPercent ?? platformConfig.defaultVatPercent,
    platformFeePercent:
      activeProject?.costAssumptions?.platformFeePercent ?? platformConfig.defaultPlatformFeePercent,
    deliveryEur: activeProject?.costAssumptions?.deliveryEur ?? platformConfig.defaultDeliveryEur,
  });

  const [assumptions, setAssumptions] = useState<CostAssumptions>(buildAssumptions);
  const [isUserAdjusted, setIsUserAdjusted] = useState(false);

  useEffect(() => {
    setAssumptions(buildAssumptions());
    setIsUserAdjusted(false);
  }, [activeProject?.id]);

  const selectedConcept = useMemo(() => {
    if (!activeProject) return null;
    return (
      activeProject.concepts.find((c) => c.id === activeProject.selectedConceptId) ??
      activeProject.concepts[0] ??
      null
    );
  }, [activeProject]);

  const sourceMaterials = useMemo(
    () => activeProject?.sourceMaterials ?? [],
    [activeProject],
  );

  const diyCost = useMemo(() => {
    if (!selectedConcept) return null;
    return calculateGarmentCost({
      concept: selectedConcept,
      feasibility: activeProject?.feasibilityReport ?? selectedConcept.feasibilityReport,
      assumptions,
      productionMode: 'diy',
      priceStage: isUserAdjusted ? 'user_adjusted' : 'estimated',
      sourceGarmentsCount: sourceMaterials.length,
      language,
    });
  }, [activeProject, assumptions, isUserAdjusted, language, selectedConcept, sourceMaterials.length]);

  const atelierCost = useMemo(() => {
    if (!selectedConcept) return null;
    return calculateGarmentCost({
      concept: selectedConcept,
      feasibility: activeProject?.feasibilityReport ?? selectedConcept.feasibilityReport,
      assumptions,
      productionMode: 'atelier',
      priceStage: isUserAdjusted ? 'user_adjusted' : 'estimated',
      sourceGarmentsCount: sourceMaterials.length,
      language,
    });
  }, [activeProject, assumptions, isUserAdjusted, language, selectedConcept, sourceMaterials.length]);

  const sustainability = useMemo(() => {
    if (!selectedConcept) return null;
    return calculateSustainabilityMetrics({
      sourceGarments: sourceMaterials,
      feasibility: activeProject?.feasibilityReport ?? selectedConcept.feasibilityReport,
      additionalMaterialsCount: selectedConcept.additionalMaterials.length,
      language,
    });
  }, [activeProject, language, selectedConcept, sourceMaterials]);

  const updateAssumption = (key: keyof CostAssumptions, val: number) => {
    setAssumptions((prev) => ({ ...prev, [key]: Math.max(0, val) }));
    setIsUserAdjusted(true);
  };

  const handleSaveEstimateAndProceed = async () => {
    if (!activeProject || !diyCost || !atelierCost || !sustainability) return;
    await saveProject({
      ...activeProject,
      costAssumptions: assumptions,
      costEstimateDiy: diyCost,
      costEstimateAtelier: atelierCost,
      sustainability,
    });
    setActiveProjectTab('quotations');
  };

  if (!activeProject || !selectedConcept || !diyCost || !atelierCost || !sustainability) {
    return (
      <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-10 text-center space-y-4">
        <Calculator className="w-6 h-6 text-[#6B7349] mx-auto" />
        <h2 className="font-editorial text-3xl text-[#1D1C19] font-normal">{t.cost.title}</h2>
        <p className="text-sm text-[#5F5950] max-w-xl mx-auto">
          {t.patterns.noProjectSelected}
        </p>
        <button
          type="button"
          onClick={startNewCreationSession}
          className="px-5 py-2.5 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-xs font-medium cursor-pointer"
        >
          {t.nav.create}
        </button>
      </div>
    );
  }

  const fmt = (n: number) => formatEur(n, language);

  const renderBreakdownRows = (cost: typeof diyCost) => (
    <dl className="divide-y divide-[#EFE9DE] text-xs">
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5F5950]">{t.cost.recoveredMaterials}</dt>
        <dd className="font-mono tabular-nums text-[#2F5A3B] font-medium">
          {fmt(cost.recoveredMaterialsEur)}
        </dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5F5950]">{t.cost.additionalFabric}</dt>
        <dd className="font-mono tabular-nums text-[#1D1C19]">{fmt(cost.additionalFabricEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5F5950]">{t.cost.accessories}</dt>
        <dd className="font-mono tabular-nums text-[#1D1C19]">
          {fmt(cost.accessoriesAndFindingsEur)}
        </dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5F5950]">
          {t.cost.labor} ({cost.laborHours}h)
        </dt>
        <dd className="font-mono tabular-nums text-[#1D1C19]">{fmt(cost.laborEur)}</dd>
      </div>
      {cost.productionMode === 'atelier' && (cost.dismantlingPrepHours ?? 0) > 0 && (
        <div className="py-2.5 flex justify-between">
          <dt className="text-[#5F5950]">
            {isEn ? 'Disassembly & Prep' : 'Desmontagem e Preparação'} ({cost.dismantlingPrepHours}h)
          </dt>
          <dd className="font-mono tabular-nums text-[#1D1C19]">
            {fmt(cost.dismantlingPrepEur ?? 0)}
          </dd>
        </div>
      )}
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5F5950]">{t.cost.productionService}</dt>
        <dd className="font-mono tabular-nums text-[#1D1C19]">{fmt(cost.productionServiceEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5F5950]">{t.cost.delivery}</dt>
        <dd className="font-mono tabular-nums text-[#1D1C19]">{fmt(cost.deliveryEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5F5950]">
          {t.cost.platformFee} ({assumptions.platformFeePercent}%)
        </dt>
        <dd className="font-mono tabular-nums text-[#1D1C19]">{fmt(cost.platformFeeEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5F5950]">
          {t.cost.taxes} ({assumptions.vatPercent}%)
        </dt>
        <dd className="font-mono tabular-nums text-[#1D1C19]">{fmt(cost.taxesEur)}</dd>
      </div>
    </dl>
  );

  return (
    <div className="space-y-8">
      <div
        className={`flex flex-col md:flex-row md:items-end md:justify-between gap-4 ${
          embedded ? '' : 'pb-6 border-b border-[#E3DBD0]'
        }`}
      >
        <div className="space-y-1.5">
          <p className="text-xs text-[#7F6B4E] font-mono">
            {activeProject.title} ·{' '}
            {isUserAdjusted
              ? isEn
                ? 'USER-ADJUSTED INDICATIVE ESTIMATE'
                : 'ESTIMATIVA AJUSTADA PELO UTILIZADOR'
              : isEn
                ? 'INDICATIVE ESTIMATE (NON-BINDING)'
                : 'ESTIMATIVA INDICATIVA (NÃO VINCULATIVA)'}
          </p>
          {!embedded && (
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#1D1C19] font-normal">
              {t.cost.title}
            </h1>
          )}
          <p className="text-sm text-[#5F5950] max-w-2xl">{t.cost.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void handleSaveEstimateAndProceed()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <span>{t.cost.requestAtelierQuote}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Option A vs Option B Side-by-Side Comparison */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E3DBD0]">
              <div>
                <p className="text-xs text-[#7F6B4E]">{t.cost.optionA}</p>
                <h2 className="font-editorial text-2xl text-[#1D1C19] mt-1 font-normal">
                  {activeProject.title}
                </h2>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[11px] text-[#5F5950] block">{t.cost.estimatedTotal}</span>
                <span className="font-mono text-2xl text-[#1D1C19] font-medium tabular-nums">
                  {fmt(diyCost.finalPriceEur)}
                </span>
                {diyCost.isEstimatedRange &&
                  diyCost.estimatedMinEur !== undefined &&
                  diyCost.estimatedMaxEur !== undefined && (
                    <span className="block text-[11px] font-mono text-[#7F6B4E] tabular-nums">
                      {isEn ? 'Range:' : 'Intervalo:'} €{diyCost.estimatedMinEur.toFixed(0)}–€
                      {diyCost.estimatedMaxEur.toFixed(0)}
                    </span>
                  )}
              </div>
            </div>
            {renderBreakdownRows(diyCost)}
          </div>
          <p className="text-[11px] text-[#5F5950] pt-3 border-t border-[#EFE9DE]">{diyCost.notes}</p>
        </section>

        <section className="bg-[#FDFBF7] border-2 border-[#3A4222] rounded-2xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E3DBD0]">
              <div>
                <p className="text-xs text-[#3A4222] font-medium">{t.cost.optionB}</p>
                <h2 className="font-editorial text-2xl text-[#1D1C19] mt-1 font-normal">
                  {activeProject.title}
                </h2>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[11px] text-[#3A4222] font-medium block">
                  {t.cost.estimatedTotal}
                </span>
                <span className="font-mono text-2xl text-[#3A4222] font-semibold tabular-nums">
                  {fmt(atelierCost.finalPriceEur)}
                </span>
                {atelierCost.isEstimatedRange &&
                  atelierCost.estimatedMinEur !== undefined &&
                  atelierCost.estimatedMaxEur !== undefined && (
                    <span className="block text-[11px] font-mono text-[#7F6B4E] tabular-nums">
                      {isEn ? 'Range:' : 'Intervalo:'} €{atelierCost.estimatedMinEur.toFixed(0)}–€
                      {atelierCost.estimatedMaxEur.toFixed(0)}
                    </span>
                  )}
              </div>
            </div>
            {renderBreakdownRows(atelierCost)}
          </div>
          <p className="text-[11px] text-[#5F5950] pt-3 border-t border-[#EFE9DE]">
            {atelierCost.notes}
          </p>
        </section>
      </div>

      {/* Configurable Pricing Assumptions + Sustainability Report */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
              {t.cost.assumptionsTitle}
            </h2>
            <p className="text-xs text-[#5F5950]">{t.cost.priceStageNotice}</p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="ca-rate" className="block text-[#5F5950] mb-1">
                {isEn ? 'Tailor Rate (€/h)' : 'Taxa Costureiro (€/h)'}
              </label>
              <input
                id="ca-rate"
                type="number"
                step="0.5"
                value={assumptions.tailorHourlyRateEur}
                onChange={(e) => updateAssumption('tailorHourlyRateEur', Number(e.target.value))}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
            </div>
            <div>
              <label htmlFor="ca-fabric" className="block text-[#5F5950] mb-1">
                {isEn ? 'Extra Fabric (€/m²)' : 'Tecido Extra (€/m²)'}
              </label>
              <input
                id="ca-fabric"
                type="number"
                step="0.5"
                value={assumptions.additionalFabricEurPerM2}
                onChange={(e) =>
                  updateAssumption('additionalFabricEurPerM2', Number(e.target.value))
                }
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
            </div>
            <div>
              <label htmlFor="ca-lining" className="block text-[#5F5950] mb-1">
                {isEn ? 'Lining (€)' : 'Forro (€)'}
              </label>
              <input
                id="ca-lining"
                type="number"
                step="0.5"
                value={assumptions.liningEur}
                onChange={(e) => updateAssumption('liningEur', Number(e.target.value))}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
            </div>
            <div>
              <label htmlFor="ca-delivery" className="block text-[#5F5950] mb-1">
                {isEn ? 'Delivery (€)' : 'Envio (€)'}
              </label>
              <input
                id="ca-delivery"
                type="number"
                step="0.5"
                value={assumptions.deliveryEur}
                onChange={(e) => updateAssumption('deliveryEur', Number(e.target.value))}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
            </div>
            <div>
              <label htmlFor="ca-platform" className="block text-[#5F5950] mb-1">
                {isEn ? 'Platform Fee (%)' : 'Comissão (%)'}
              </label>
              <input
                id="ca-platform"
                type="number"
                step="1"
                value={assumptions.platformFeePercent}
                onChange={(e) => updateAssumption('platformFeePercent', Number(e.target.value))}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
            </div>
            <div>
              <label htmlFor="ca-vat" className="block text-[#5F5950] mb-1">
                {isEn ? 'VAT / Tax (%)' : 'IVA Aplicável (%)'}
              </label>
              <input
                id="ca-vat"
                type="number"
                step="1"
                value={assumptions.vatPercent}
                onChange={(e) => updateAssumption('vatPercent', Number(e.target.value))}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Leaf className="w-4 h-4 text-[#2F5A3B]" />
            <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
              {t.cost.sustainabilityTitle}
            </h2>
          </div>

          <dl className="divide-y divide-[#EFE9DE] text-xs">
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5F5950]">
                {isEn ? 'Source Garments Reused' : 'Peças Reutilizadas'}
              </dt>
              <dd className="font-mono tabular-nums text-[#1D1C19] font-medium">
                {sustainability.garmentsReusedCount}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5F5950]">
                {isEn ? 'Recovered Usable Fabric' : 'Tecido Útil Recuperado'}
              </dt>
              <dd className="font-mono tabular-nums text-[#1D1C19]">
                {sustainability.recoveredFabricM2.toFixed(2)} m²
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5F5950]">
                {isEn ? 'Fabric Used in New Garment' : 'Tecido Utilizado na Nova Peça'}
              </dt>
              <dd className="font-mono tabular-nums text-[#2F5A3B] font-medium">
                {sustainability.fabricUsedM2.toFixed(2)} m²
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5F5950]">
                {isEn ? 'Remaining Reusable Material' : 'Material Reutilizável Sobrante'}
              </dt>
              <dd className="font-mono tabular-nums text-[#1D1C19]">
                {sustainability.remainingUsableM2.toFixed(2)} m²
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5F5950]">
                {isEn ? 'Est. Textile Waste Avoided' : 'Resíduo Têxtil Evitado (Est.)'}
              </dt>
              <dd className="font-mono tabular-nums text-[#2F5A3B]">
                ~{sustainability.estimatedTextileWasteAvoidedKg.toFixed(2)} kg
              </dd>
            </div>
            {sustainability.estimatedCuttingWasteM2 !== undefined && (
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#5F5950]">
                  {isEn ? 'Est. Cutting Waste' : 'Perda de Corte (Est.)'}
                </dt>
                <dd className="font-mono tabular-nums text-[#5F5950]">
                  {sustainability.estimatedCuttingWasteM2.toFixed(2)} m²
                </dd>
              </div>
            )}
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5F5950]">
                {isEn ? 'Additional New Findings' : 'Materiais Adicionais Novos'}
              </dt>
              <dd className="font-mono tabular-nums text-[#1D1C19]">
                {sustainability.additionalMaterialsCount}
              </dd>
            </div>
          </dl>

          <p className="text-[11px] text-[#5F5950] leading-relaxed">
            {sustainability.methodologyNote ||
              (sustainability.isConfirmedMeasurement
                ? isEn
                  ? 'Values based on physically measured panel dimensions.'
                  : 'Valores baseados em dimensões fisicamente medidas dos painéis.'
                : isEn
                  ? 'Indicative estimates until all recovered panels are physically measured in cm.'
                  : 'Valores indicativos até que todos os painéis recuperados sejam medidos fisicamente em cm.')}
          </p>
        </section>
      </div>
    </div>
  );
};
