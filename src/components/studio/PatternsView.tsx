import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Printer,
  RefreshCw,
  Ruler,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { runSmartFabricOptimization } from '../../engine/fabricOptimizer';
import { cm2ToM2 } from '../../engine/textileRecovery';
import { TechnicalFlatIllustration } from '../GarmentIllustration';
import type { BodyMeasurements } from '../../types/studio';

export const PatternsView: React.FC = () => {
  const {
    t,
    language,
    garments,
    activeProject,
    profile,
    saveProject,
    updateBodyMeasurements,
    setActiveSection,
  } = useStudio();

  const [bodyDraft, setBodyDraft] = useState<BodyMeasurements>(
    activeProject?.bodyMeasurements ?? profile.bodyMeasurements,
  );
  const [savingBody, setSavingBody] = useState(false);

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

  const report = useMemo(() => {
    if (!selectedConcept) return null;
    return (
      activeProject?.feasibilityReport ??
      selectedConcept.feasibilityReport ??
      runSmartFabricOptimization({
        patternPieces: selectedConcept.patternPieces,
        availablePanels: sourceGarments.flatMap((g) => g.recoveredPanels),
        additionalMaterials: selectedConcept.additionalMaterials,
        language,
      })
    );
  }, [activeProject, language, selectedConcept, sourceGarments]);

  const handleRecalculate = async () => {
    if (!activeProject || !selectedConcept) return;
    const allPanels = sourceGarments.flatMap((g) => g.recoveredPanels);
    const freshReport = runSmartFabricOptimization({
      patternPieces: selectedConcept.patternPieces,
      availablePanels: allPanels,
      additionalMaterials: selectedConcept.additionalMaterials,
      language,
    });
    const allMeasured =
      sourceGarments.length > 0 &&
      sourceGarments.every((g) => g.disassemblyConfirmed || g.provenance === 'physically_measured');

    const nextStage =
      freshReport.status === 'FEASIBLE' && allMeasured
        ? 'production_ready'
        : freshReport.status === 'FEASIBLE'
          ? 'technically_evaluated'
          : 'preliminary_technical';

    await saveProject({
      ...activeProject,
      validationStage: nextStage,
      feasibilityReport: freshReport,
      concepts: activeProject.concepts.map((c) =>
        c.id === selectedConcept.id
          ? { ...c, validationStage: nextStage, feasibilityReport: freshReport }
          : c,
      ),
      status: freshReport.status === 'FEASIBLE' ? 'evaluated' : activeProject.status,
    });
  };

  const handleSaveBodyMeasurements = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBody(true);
    try {
      await updateBodyMeasurements(bodyDraft);
      if (activeProject) {
        await saveProject({ ...activeProject, bodyMeasurements: bodyDraft });
      }
    } finally {
      setSavingBody(false);
    }
  };

  if (!activeProject || !selectedConcept || !report) {
    return (
      <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
        <Ruler className="w-6 h-6 text-[#8C7355] mx-auto" />
        <h1 className="font-editorial text-3xl text-[#141413] font-normal">
          {t.patterns.title}
        </h1>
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

  // Ease allowances distinguishing body measurements from finished garment measurements
  const easeCm =
    bodyDraft.easePreference === 'close' ? 2 : bodyDraft.easePreference === 'relaxed' ? 8 : 4;
  const activeLayouts = report.panelLayouts.filter((l) => l.placements.length > 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8C7355]">
            {activeProject.title} · {t.validationStages[activeProject.validationStage]}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.patterns.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.patterns.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 no-print">
          <button
            type="button"
            onClick={() => void handleRecalculate()}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.patterns.runOptimizer}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t.patterns.printPatternSheet}</span>
          </button>
        </div>
      </div>

      {/* Garment Feasibility Report */}
      <section className="bg-white border border-[#E5DFD5] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {report.status === 'FEASIBLE' ? (
              <CheckCircle2 className="w-5 h-5 text-[#1B6B4A] shrink-0" />
            ) : report.status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS' ? (
              <AlertTriangle className="w-5 h-5 text-[#A15C07] shrink-0" />
            ) : (
              <XCircle className="w-5 h-5 text-[#A82424] shrink-0" />
            )}
            <div>
              <p className="text-xs text-[#5C564F]">{t.patterns.feasibilityTitle}</p>
              <h2
                className={`font-mono text-base font-medium ${
                  report.status === 'FEASIBLE'
                    ? 'text-[#1B6B4A]'
                    : report.status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS'
                      ? 'text-[#A15C07]'
                      : 'text-[#A82424]'
                }`}
              >
                {t.feasibilityStatuses[report.status]}
              </h2>
            </div>
          </div>

          <span className="text-xs text-[#5C564F]">
            {t.validationStages[activeProject.validationStage]}
          </span>
        </div>

        <p className="text-sm text-[#141413] leading-relaxed">{report.summary}</p>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-4 border-t border-[#E5DFD5]">
          <div>
            <span className="text-[11px] text-[#5C564F] block">
              {language === 'en' ? 'Required Area' : 'Área Necessária'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#141413]">
              {cm2ToM2(report.totalRequiredAreaCm2).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5C564F] block">
              {language === 'en' ? 'Allocated Area' : 'Área Alocada'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#1B6B4A]">
              {cm2ToM2(report.totalAllocatedAreaCm2).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5C564F] block">
              {language === 'en' ? 'Remaining Material' : 'Material Sobrante'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#141413]">
              {cm2ToM2(report.remainingUsableAreaCm2).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5C564F] block">
              {language === 'en' ? 'Cutting Loss' : 'Perda de Corte'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#5C564F]">
              {cm2ToM2(report.cuttingLossAreaCm2).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5C564F] block">
              {language === 'en' ? 'Utilization' : 'Aproveitamento'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#141413] font-medium">
              {report.utilizationPercent}%
            </span>
          </div>
        </div>

        {(report.technicalLimitations.length > 0 || report.unplacedPieces.length > 0) && (
          <div className="pt-4 border-t border-[#E5DFD5] grid md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2">
              <p className="font-medium text-[#141413]">
                {language === 'en' ? 'Technical Limitations & Diagnostics' : 'Limitações Técnicas e Diagnóstico'}
              </p>
              <ul className="space-y-1.5 text-[#5C564F] list-disc pl-4">
                {report.technicalLimitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-medium text-[#141413]">
                {language === 'en' ? 'Recommended Modifications' : 'Modificações Recomendadas'}
              </p>
              <ul className="space-y-1.5 text-[#5C564F] list-disc pl-4">
                {report.recommendedModifications.map((mod, idx) => (
                  <li key={idx}>{mod}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {report.alternativeDesigns.length > 0 && (
          <div className="pt-4 border-t border-[#E5DFD5] text-xs space-y-2">
            <p className="font-medium text-[#A15C07]">{t.patterns.alternativesTitle}</p>
            <ul className="space-y-1 text-[#5C564F] list-disc pl-4">
              {report.alternativeDesigns.map((alt, idx) => (
                <li key={idx}>{alt}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Real 2D SVG Cutting Layout Nesting Diagrams */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl text-[#141413] font-normal">
            {t.patterns.cuttingLayoutTitle}
          </h2>
          <span className="font-mono text-xs text-[#5C564F] tabular-nums">
            {activeLayouts.length} {language === 'en' ? 'active panels' : 'painéis ativos'}
          </span>
        </div>

        <div
          className={
            activeLayouts.length === 2 || activeLayouts.length === 4
              ? 'grid md:grid-cols-2 gap-5'
              : 'grid md:grid-cols-2 xl:grid-cols-3 gap-5'
          }
        >
          {activeLayouts.map((layout) => {
            const scale = Math.min(240 / Math.max(1, layout.panelWidthCm), 220 / Math.max(1, layout.panelHeightCm));
            const svgW = Math.max(120, Math.round(layout.panelWidthCm * scale));
            const svgH = Math.max(120, Math.round(layout.panelHeightCm * scale));

            return (
              <div key={layout.panelId} className="bg-white border border-[#E5DFD5] p-5 space-y-3">
                <div className="flex items-start justify-between gap-2 text-xs">
                  <div>
                    <p className="font-medium text-[#141413]">{layout.panelName}</p>
                    <p className="text-[#5C564F]">
                      {layout.garmentName} · {layout.panelWidthCm}×{layout.panelHeightCm} cm
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[#1B6B4A]">
                    {layout.utilizationPercent}%
                  </span>
                </div>

                <div className="bg-[#FAF8F5] border border-[#E5DFD5] p-4 flex items-center justify-center min-h-[220px]">
                  <svg
                    width={svgW + 20}
                    height={svgH + 24}
                    viewBox={`0 0 ${svgW + 20} ${svgH + 24}`}
                    role="img"
                    aria-label={`${layout.panelName} cutting layout`}
                  >
                    {/* Fabric panel boundary */}
                    <rect
                      x="10"
                      y="10"
                      width={svgW}
                      height={svgH}
                      fill={layout.colorHex}
                      fillOpacity="0.16"
                      stroke="#141413"
                      strokeWidth="1.2"
                    />
                    {/* Grain line arrow */}
                    <line
                      x1={svgW + 15}
                      y1="18"
                      x2={svgW + 15}
                      y2={svgH}
                      stroke="#8C7355"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                    {/* Packed 2D Pattern Pieces */}
                    {layout.placements.map((pl, idx) => {
                      const px = 10 + pl.xCm * scale;
                      const py = 10 + pl.yCm * scale;
                      const pw = pl.widthCm * scale;
                      const ph = pl.heightCm * scale;
                      return (
                        <g key={`${pl.pieceId}-${pl.instanceIndex}-${idx}`}>
                          <rect
                            x={px}
                            y={py}
                            width={pw}
                            height={ph}
                            fill={layout.colorHex}
                            fillOpacity="0.72"
                            stroke="#FAF8F5"
                            strokeWidth="1.2"
                          />
                          <text
                            x={px + pw / 2}
                            y={py + ph / 2}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#FAF8F5"
                            fontSize="8"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            #{idx + 1}
                          </text>
                        </g>
                      );
                    })}
                    <text
                      x="10"
                      y={svgH + 21}
                      fill="#5C564F"
                      fontSize="8"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {layout.grainDirection} · {layout.placements.length}{' '}
                      {language === 'en' ? 'pieces' : 'peças'}
                    </text>
                  </svg>
                </div>

                <ul className="text-[11px] text-[#5C564F] space-y-1 font-mono tabular-nums">
                  {layout.placements.map((pl, idx) => (
                    <li key={`${pl.pieceId}-${idx}`} className="flex justify-between">
                      <span className="truncate pr-2">
                        #{idx + 1} {pl.pieceName}
                      </span>
                      <span>
                        {pl.widthCm}×{pl.heightCm} cm
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Technical Front & Back Drawings + Body vs Garment Measurements */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E5DFD5] p-6 space-y-4">
          <h2 className="font-editorial text-2xl text-[#141413] font-normal">
            {language === 'en'
              ? 'Technical Front & Back Drawings'
              : 'Desenhos Técnicos Frontal e Traseiro'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-2">
              <TechnicalFlatIllustration
                concept={selectedConcept}
                view="front"
                targetCategory={activeProject.brief.targetCategory}
              />
            </div>
            <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-2">
              <TechnicalFlatIllustration
                concept={selectedConcept}
                view="back"
                targetCategory={activeProject.brief.targetCategory}
              />
            </div>
          </div>
        </div>

        {/* Body Measurements vs Garment Measurements */}
        <form
          onSubmit={handleSaveBodyMeasurements}
          className="lg:col-span-5 bg-white border border-[#E5DFD5] p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl text-[#141413] font-normal">
              {t.patterns.bodyMeasurementsTitle}
            </h2>
            <p className="text-xs text-[#5C564F]">{t.patterns.bodyVsGarmentNotice}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="bm-bust" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Body Bust (cm)' : 'Peito Corporal (cm)'}
              </label>
              <input
                id="bm-bust"
                type="number"
                value={bodyDraft.bustCm}
                onChange={(e) => setBodyDraft((p) => ({ ...p, bustCm: Number(e.target.value) || 0 }))}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
              <span className="text-[11px] text-[#8C7355] font-mono tabular-nums">
                {language === 'en' ? 'Garment: ' : 'Molde: '}
                {bodyDraft.bustCm + easeCm} cm
              </span>
            </div>

            <div>
              <label htmlFor="bm-waist" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Body Waist (cm)' : 'Cintura Corporal (cm)'}
              </label>
              <input
                id="bm-waist"
                type="number"
                value={bodyDraft.waistCm}
                onChange={(e) => setBodyDraft((p) => ({ ...p, waistCm: Number(e.target.value) || 0 }))}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
              <span className="text-[11px] text-[#8C7355] font-mono tabular-nums">
                {language === 'en' ? 'Garment: ' : 'Molde: '}
                {bodyDraft.waistCm + Math.round(easeCm * 0.6)} cm
              </span>
            </div>

            <div>
              <label htmlFor="bm-hips" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Body Hips (cm)' : 'Anca Corporal (cm)'}
              </label>
              <input
                id="bm-hips"
                type="number"
                value={bodyDraft.hipsCm}
                onChange={(e) => setBodyDraft((p) => ({ ...p, hipsCm: Number(e.target.value) || 0 }))}
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono tabular-nums"
              />
              <span className="text-[11px] text-[#8C7355] font-mono tabular-nums">
                {language === 'en' ? 'Garment: ' : 'Molde: '}
                {bodyDraft.hipsCm + easeCm + 2} cm
              </span>
            </div>

            <div>
              <label htmlFor="bm-ease" className="block text-[#5C564F] mb-1">
                {language === 'en' ? 'Wearing Ease' : 'Folga de Vestibilidade'}
              </label>
              <select
                id="bm-ease"
                value={bodyDraft.easePreference}
                onChange={(e) =>
                  setBodyDraft((p) => ({
                    ...p,
                    easePreference: e.target.value as BodyMeasurements['easePreference'],
                  }))
                }
                className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-xs"
              >
                <option value="close">{language === 'en' ? 'Close (+2 cm)' : 'Ajustada (+2 cm)'}</option>
                <option value="standard">{language === 'en' ? 'Standard (+4 cm)' : 'Clássica (+4 cm)'}</option>
                <option value="relaxed">{language === 'en' ? 'Relaxed (+8 cm)' : 'Ampla (+8 cm)'}</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingBody}
            className="w-full py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer no-print"
          >
            {savingBody
              ? t.common.loading
              : language === 'en'
                ? 'Save Body Measurements'
                : 'Guardar Medidas Corporais'}
          </button>
        </form>
      </div>

      {/* Pattern Piece Inventory & Sewing Sequence */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E5DFD5] overflow-x-auto">
          <div className="p-5 border-b border-[#E5DFD5]">
            <h2 className="font-editorial text-2xl text-[#141413] font-normal">
              {t.patterns.patternInventoryTitle}
            </h2>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5DFD5] text-[#5C564F]">
                <th className="py-3 px-4 font-medium">
                  {language === 'en' ? 'Pattern Piece' : 'Peça de Molde'}
                </th>
                <th className="py-3 px-3 font-medium">
                  {language === 'en' ? 'Source Garment' : 'Peça de Origem'}
                </th>
                <th className="py-3 px-3 font-medium text-right">
                  {language === 'en' ? 'Qty' : 'Qtd'}
                </th>
                <th className="py-3 px-3 font-medium text-right">
                  {language === 'en' ? 'Size (cm)' : 'Medida (cm)'}
                </th>
                <th className="py-3 px-4 font-medium text-right">
                  {language === 'en' ? 'Seam Allow.' : 'Margem'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE6]">
              {selectedConcept.patternPieces.map((pp) => (
                <tr key={pp.id}>
                  <td className="py-3 px-4 font-medium text-[#141413]">{pp.name}</td>
                  <td className="py-3 px-3 text-[#5C564F]">{pp.sourceGarmentName}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">×{pp.quantity}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">
                    {pp.widthCm} × {pp.heightCm}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right">
                    +{pp.seamAllowanceCm} cm
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5DFD5] p-6 space-y-5">
          <h2 className="font-editorial text-2xl text-[#141413] font-normal">
            {t.patterns.sewingSequenceTitle}
          </h2>
          <div className="space-y-3 text-xs">
            <p className="font-medium text-[#141413]">
              {language === 'en' ? 'Cutting Instructions' : 'Instruções de Corte'}
            </p>
            <ul className="space-y-1.5 text-[#5C564F] list-disc pl-4">
              {selectedConcept.cuttingInstructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-3 pt-4 border-t border-[#E5DFD5] text-xs">
            <p className="font-medium text-[#141413]">
              {language === 'en' ? 'Sewing & Assembly Order' : 'Sequência de Costura e Montagem'}
            </p>
            <ol className="space-y-2 text-[#5C564F]">
              {selectedConcept.sewingSequence.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
            <p className="pt-2 text-[#8C7355]">{selectedConcept.assemblyNotes}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
