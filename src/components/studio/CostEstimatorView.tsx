import React, { useMemo, useState } from 'react';
import { Calculator, Leaf, ArrowRight } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import {
  calculateGarmentCost,
  calculateSustainabilityMetrics,
  DEFAULT_COST_ASSUMPTIONS,
} from '../../engine/costEstimator';
import type { CostAssumptions } from '../../types/studio';

export const CostEstimatorView: React.FC = () => {
  const {
    t,
    language,
    garments,
    activeProject,
    platformConfig,
    saveProject,
    setActiveSection,
  } = useStudio();

  const [assumptions, setAssumptions] = useState<CostAssumptions>(() => ({
    ...DEFAULT_COST_ASSUMPTIONS,
    ...(activeProject?.costAssumptions ?? {}),
    tailorHourlyRateEur:
      activeProject?.costAssumptions?.tailorHourlyRateEur ?? platformConfig.defaultHourlyRateEur,
    vatPercent: activeProject?.costAssumptions?.vatPercent ?? platformConfig.defaultVatPercent,
    platformFeePercent:
      activeProject?.costAssumptions?.platformFeePercent ?? platformConfig.defaultPlatformFeePercent,
    deliveryEur: activeProject?.costAssumptions?.deliveryEur ?? platformConfig.defaultDeliveryEur,
  }));

  const [isUserAdjusted, setIsUserAdjusted] = useState(false);

  const selectedConcept = useMemo(() => {
    if (!activeProject) return null;
    return (
      activeProject.concepts.find((c) => c.id === activeProject.selectedConceptId) ??
      activeProject.concepts[0] ??
      null
    );
  }, [activeProject]);

  const sourceGarments = useMemo(() => {
    if (!activeProject) return garments;
    return garments.filter((g) => activeProject.brief.selectedGarmentIds.includes(g.id));
  }, [activeProject, garments]);

  const diyCost = useMemo(() => {
    if (!selectedConcept) return null;
    return calculateGarmentCost({
      concept: selectedConcept,
      feasibility: activeProject?.feasibilityReport ?? selectedConcept.feasibilityReport,
      assumptions,
      productionMode: 'diy',
      priceStage: isUserAdjusted ? 'user_adjusted' : 'estimated',
      language,
    });
  }, [activeProject, assumptions, isUserAdjusted, language, selectedConcept]);

  const atelierCost = useMemo(() => {
    if (!selectedConcept) return null;
    return calculateGarmentCost({
      concept: selectedConcept,
      feasibility: activeProject?.feasibilityReport ?? selectedConcept.feasibilityReport,
      assumptions,
      productionMode: 'atelier',
      priceStage: isUserAdjusted ? 'user_adjusted' : 'estimated',
      language,
    });
  }, [activeProject, assumptions, isUserAdjusted, language, selectedConcept]);

  const sustainability = useMemo(() => {
    if (!selectedConcept) return null;
    return calculateSustainabilityMetrics({
      sourceGarments,
      feasibility: activeProject?.feasibilityReport ?? selectedConcept.feasibilityReport,
      additionalMaterialsCount: selectedConcept.additionalMaterials.length,
    });
  }, [activeProject, selectedConcept, sourceGarments]);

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
    setActiveSection('atelier');
  };

  if (!activeProject || !selectedConcept || !diyCost || !atelierCost || !sustainability) {
    return (
      <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
        <Calculator className="w-6 h-6 text-[#8C7355] mx-auto" />
        <h1 className="font-editorial text-3xl text-[#141413] font-normal">{t.cost.title}</h1>
        <p className="text-sm text-[#5C564F] max-w-xl mx-auto">
          {t.patterns.noProjectSelected}
        </p>
        <button
          type="button"
          onClick={() => setActiveSection('designer')}
          className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
        >
          {t.nav.designer}
        </button>
      </div>
    );
  }

  const fmt = (n: number) => `€${n.toFixed(2)}`;

  const renderBreakdownRows = (cost: typeof diyCost) => (
    <dl className="divide-y divide-[#F2EDE6] text-xs">
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5C564F]">{t.cost.recoveredMaterials}</dt>
        <dd className="font-mono tabular-nums text-[#1B6B4A] font-medium">
          {fmt(cost.recoveredMaterialsEur)}
        </dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5C564F]">{t.cost.additionalFabric}</dt>
        <dd className="font-mono tabular-nums text-[#141413]">{fmt(cost.additionalFabricEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5C564F]">{t.cost.accessories}</dt>
        <dd className="font-mono tabular-nums text-[#141413]">
          {fmt(cost.accessoriesAndFindingsEur)}
        </dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5C564F]">
          {t.cost.labor} ({cost.laborHours}h)
        </dt>
        <dd className="font-mono tabular-nums text-[#141413]">{fmt(cost.laborEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5C564F]">{t.cost.productionService}</dt>
        <dd className="font-mono tabular-nums text-[#141413]">{fmt(cost.productionServiceEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5C564F]">{t.cost.delivery}</dt>
        <dd className="font-mono tabular-nums text-[#141413]">{fmt(cost.deliveryEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5C564F]">
          {t.cost.platformFee} ({assumptions.platformFeePercent}%)
        </dt>
        <dd className="font-mono tabular-nums text-[#141413]">{fmt(cost.platformFeeEur)}</dd>
      </div>
      <div className="py-2.5 flex justify-between">
        <dt className="text-[#5C564F]">
          {t.cost.taxes} ({assumptions.vatPercent}%)
        </dt>
        <dd className="font-mono tabular-nums text-[#141413]">{fmt(cost.taxesEur)}</dd>
      </div>
    </dl>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8C7355]">
            {activeProject.title} ·{' '}
            {isUserAdjusted
              ? language === 'en'
                ? 'User-adjusted estimate'
                : 'Estimativa ajustada pelo utilizador'
              : language === 'en'
                ? 'Estimated price'
                : 'Preço estimado'}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.cost.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.cost.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void handleSaveEstimateAndProceed()}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{t.cost.requestAtelierQuote}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Option A vs Option B Side-by-Side Comparison */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Option A: DIY */}
        <section className="bg-white border border-[#E5DFD5] p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5DFD5]">
              <div>
                <p className="text-xs text-[#8C7355]">{t.cost.optionA}</p>
                <h2 className="font-editorial text-2xl text-[#141413] mt-1">
                  {activeProject.title}
                </h2>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-[#5C564F] block">{t.cost.estimatedTotal}</span>
                <span className="font-mono text-2xl text-[#141413] font-medium tabular-nums">
                  {fmt(diyCost.finalPriceEur)}
                </span>
              </div>
            </div>
            {renderBreakdownRows(diyCost)}
          </div>
          <p className="text-[11px] text-[#5C564F] pt-3 border-t border-[#E5DFD5]">{diyCost.notes}</p>
        </section>

        {/* Option B: Professional Atelier */}
        <section className="bg-white border border-[#141413] p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5DFD5]">
              <div>
                <p className="text-xs text-[#8C7355]">{t.cost.optionB}</p>
                <h2 className="font-editorial text-2xl text-[#141413] mt-1">
                  {activeProject.title}
                </h2>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-[#5C564F] block">{t.cost.estimatedTotal}</span>
                <span className="font-mono text-2xl text-[#141413] font-medium tabular-nums">
                  {fmt(atelierCost.finalPriceEur)}
                </span>
              </div>
            </div>
            {renderBreakdownRows(atelierCost)}
          </div>
          <p className="text-[11px] text-[#5C564F] pt-3 border-t border-[#E5DFD5]">
            {atelierCost.notes}
          </p>
        </section>
      </div>

      {/* Configurable Pricing Assumptions + Sustainability Report */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 bg-white border border-[#E5DFD5] p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl text-[#141413] font-normal">
              {t.cost.assumptionsTitle}
            </h2>
            <p className="text-xs text-[#5C564F]">{t.cost.priceStageNotice}</p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="ca-rate" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Tailor Rate (€/h)' : 'Taxa Costureiro (€/h)'}
              </label>
              <input
                id="ca-rate"
                type="number"
                step="0.5"
                value={assumptions.tailorHourlyRateEur}
                onChange={(e) => updateAssumption('tailorHourlyRateEur', Number(e.target.value))}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ca-fabric" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Extra Fabric (€/m²)' : 'Tecido Extra (€/m²)'}
              </label>
              <input
                id="ca-fabric"
                type="number"
                step="0.5"
                value={assumptions.additionalFabricEurPerM2}
                onChange={(e) =>
                  updateAssumption('additionalFabricEurPerM2', Number(e.target.value))
                }
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ca-lining" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Lining (€)' : 'Forro (€)'}
              </label>
              <input
                id="ca-lining"
                type="number"
                step="0.5"
                value={assumptions.liningEur}
                onChange={(e) => updateAssumption('liningEur', Number(e.target.value))}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ca-delivery" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Delivery (€)' : 'Envio (€)'}
              </label>
              <input
                id="ca-delivery"
                type="number"
                step="0.5"
                value={assumptions.deliveryEur}
                onChange={(e) => updateAssumption('deliveryEur', Number(e.target.value))}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ca-platform" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Platform Fee (%)' : 'Comissão (%)'}
              </label>
              <input
                id="ca-platform"
                type="number"
                step="1"
                value={assumptions.platformFeePercent}
                onChange={(e) => updateAssumption('platformFeePercent', Number(e.target.value))}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ca-vat" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'VAT / Tax (%)' : 'IVA Aplicável (%)'}
              </label>
              <input
                id="ca-vat"
                type="number"
                step="1"
                value={assumptions.vatPercent}
                onChange={(e) => updateAssumption('vatPercent', Number(e.target.value))}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Sustainability & Circular Fashion Card */}
        <section className="lg:col-span-5 bg-white border border-[#E5DFD5] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Leaf className="w-4 h-4 text-[#1B6B4A]" />
            <h2 className="font-editorial text-2xl text-[#141413] font-normal">
              {t.cost.sustainabilityTitle}
            </h2>
          </div>

          <dl className="divide-y divide-[#F2EDE6] text-xs">
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5C564F]">
                {language === 'en' ? 'Garments Reused' : 'Peças Reutilizadas'}
              </dt>
              <dd className="font-mono tabular-nums text-[#141413] font-medium">
                {sustainability.garmentsReusedCount}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5C564F]">
                {language === 'en' ? 'Recovered Usable Fabric' : 'Tecido Útil Recuperado'}
              </dt>
              <dd className="font-mono tabular-nums text-[#141413]">
                {sustainability.recoveredFabricM2.toFixed(2)} m²
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5C564F]">
                {language === 'en' ? 'Fabric Used in New Garment' : 'Tecido Utilizado na Nova Peça'}
              </dt>
              <dd className="font-mono tabular-nums text-[#1B6B4A] font-medium">
                {sustainability.fabricUsedM2.toFixed(2)} m²
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5C564F]">
                {language === 'en' ? 'Remaining Reusable Material' : 'Material Reutilizável Sobrante'}
              </dt>
              <dd className="font-mono tabular-nums text-[#141413]">
                {sustainability.remainingUsableM2.toFixed(2)} m²
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5C564F]">
                {language === 'en'
                  ? 'Est. Textile Waste Avoided'
                  : 'Resíduo Têxtil Evitado (Est.)'}
              </dt>
              <dd className="font-mono tabular-nums text-[#1B6B4A]">
                ~{sustainability.estimatedTextileWasteAvoidedKg.toFixed(2)} kg
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[#5C564F]">
                {language === 'en' ? 'Additional New Findings' : 'Materiais Adicionais Novos'}
              </dt>
              <dd className="font-mono tabular-nums text-[#141413]">
                {sustainability.additionalMaterialsCount}
              </dd>
            </div>
          </dl>

          <p className="text-[11px] text-[#5C564F]">
            {sustainability.isConfirmedMeasurement
              ? language === 'en'
                ? 'Values based on physically confirmed garment dimensions and GSM.'
                : 'Valores baseados em dimensões fisicamente confirmadas e gramagem (GSM).'
              : language === 'en'
                ? 'Estimated values based on garment area and fabric GSM; confirm panel disassembly for verified totals.'
                : 'Valores estimados com base na área e gramagem (GSM); confirme a desmontagem dos painéis para dados verificados.'}
          </p>
        </section>
      </div>
    </div>
  );
};
