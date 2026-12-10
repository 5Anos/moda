import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Printer,
  RefreshCw,
  Ruler,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { runSmartFabricOptimization } from '../../engine/fabricOptimizer';
import {
  cm2ToM2,
  isPanelMeasurementChanged,
  summarizeGarmentRecovery,
} from '../../engine/textileRecovery';
import {
  normalizePanelUsability,
  recalculateRecoveredPanel,
} from '../../engine/panelGeometry';
import { requestAtelierProjectApproval } from '../../lib/aiClient';
import { TechnicalFlatIllustration } from '../GarmentIllustration';
import type {
  AtelierApprovalRecord,
  BodyMeasurements,
  PanelCuttingLayout,
  PanelUsabilityClassification,
} from '../../types/studio';
import { EMPTY_BODY_MEASUREMENTS } from '../../data/seedStudio';

function buildCuttingPlanSvg(projectTitle: string, layouts: PanelCuttingLayout[]): string {
  const cols = 2;
  const cardW = 360;
  const cardH = 320;
  const pad = 24;
  const rows = Math.max(1, Math.ceil(layouts.length / cols));
  const totalW = cols * cardW + (cols + 1) * pad;
  const totalH = 72 + rows * cardH + (rows + 1) * pad;

  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const cards = layouts
    .map((layout, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const ox = pad + col * (cardW + pad);
      const oy = 64 + pad + row * (cardH + pad);
      const scale = Math.min(
        (cardW - 48) / Math.max(1, layout.panelWidthCm),
        (cardH - 96) / Math.max(1, layout.panelHeightCm),
      );
      const rectW = Math.round(layout.panelWidthCm * scale);
      const rectH = Math.round(layout.panelHeightCm * scale);
      const piecesSvg = layout.placements
        .map((pl, idx) => {
          const px = ox + 20 + pl.xCm * scale;
          const py = oy + 52 + pl.yCm * scale;
          const pw = pl.widthCm * scale;
          const ph = pl.heightCm * scale;
          return `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="${esc(layout.colorHex)}" fill-opacity="0.72" stroke="#FAF8F5" stroke-width="1.2" />
<text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="#FAF8F5" font-size="9" font-family="monospace">#${idx + 1}</text>`;
        })
        .join('\n');

      const contourSvg =
        layout.outerContour && layout.outerContour.length >= 3
          ? `<polygon points="${layout.outerContour
              .map((pt) => `${(ox + 20 + pt.x * scale).toFixed(1)},${(oy + 52 + pt.y * scale).toFixed(1)}`)
              .join(' ')}" fill="${esc(layout.colorHex)}" fill-opacity="0.14" stroke="#141413" stroke-width="1.2" />`
          : `<rect x="${ox + 20}" y="${oy + 52}" width="${rectW}" height="${rectH}" fill="${esc(layout.colorHex)}" fill-opacity="0.14" stroke="#141413" stroke-width="1.2" />`;
      const usableContourSvg =
        layout.usableContour && layout.usableContour.length >= 3
          ? `<polygon points="${layout.usableContour
              .map((pt) => `${(ox + 20 + pt.x * scale).toFixed(1)},${(oy + 52 + pt.y * scale).toFixed(1)}`)
              .join(' ')}" fill="none" stroke="#8C7355" stroke-width="0.9" stroke-dasharray="3 2" />`
          : '';
      const damageSvg = (layout.damageExclusions ?? [])
        .map((dmg) =>
          dmg.shape === 'ellipse'
            ? `<ellipse cx="${(ox + 20 + (dmg.xCm + dmg.widthCm / 2) * scale).toFixed(1)}" cy="${(oy + 52 + (dmg.yCm + dmg.heightCm / 2) * scale).toFixed(1)}" rx="${Math.max(2, (dmg.widthCm / 2) * scale).toFixed(1)}" ry="${Math.max(2, (dmg.heightCm / 2) * scale).toFixed(1)}" fill="#A82424" fill-opacity="0.45" stroke="#A82424" stroke-width="1" />`
            : `<rect x="${(ox + 20 + dmg.xCm * scale).toFixed(1)}" y="${(oy + 52 + dmg.yCm * scale).toFixed(1)}" width="${Math.max(3, dmg.widthCm * scale).toFixed(1)}" height="${Math.max(3, dmg.heightCm * scale).toFixed(1)}" fill="#A82424" fill-opacity="0.4" stroke="#A82424" stroke-width="1" />`,
        )
        .join('\n');

      return `<g>
  <rect x="${ox}" y="${oy}" width="${cardW}" height="${cardH}" fill="#FFFFFF" stroke="#E5DFD5" stroke-width="1" />
  <text x="${ox + 16}" y="${oy + 22}" fill="#141413" font-size="11" font-family="sans-serif" font-weight="600">${esc(layout.panelName)} (${layout.panelWidthCm}x${layout.panelHeightCm} cm)</text>
  <text x="${ox + 16}" y="${oy + 38}" fill="#5C564F" font-size="9" font-family="monospace">${esc(layout.garmentName)} · ${layout.utilizationPercent}% · ${esc(layout.grainDirection)}</text>
  ${contourSvg}
  ${usableContourSvg}
  ${damageSvg}
  ${piecesSvg}
</g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <rect width="100%" height="100%" fill="#FAF8F5" />
  <text x="${pad}" y="32" fill="#141413" font-size="16" font-family="Georgia, serif">ATELIER REVERIE — ${esc(projectTitle)}</text>
  <text x="${pad}" y="50" fill="#8C7355" font-size="10" font-family="monospace">PRELIMINARY 2D POLYGON-CONTOUR CUTTING LAYOUT — VALIDATE CURVED SEAMS PHYSICALLY BEFORE CUTTING</text>
  ${cards}
</svg>`;
}

export const PatternsView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    t,
    language,
    firebaseUser,
    isPartner,
    isAdmin,
    activeProject,
    profile,
    saveProject,
    applyAtelierApproval,
    startNewCreationSession,
  } = useStudio();

  const isEn = language === 'en';
  const canIssueAtelierApproval = isPartner || isAdmin;

  const [bodyDraft, setBodyDraft] = useState<BodyMeasurements>(
    activeProject?.bodyMeasurements ?? profile.bodyMeasurements ?? EMPTY_BODY_MEASUREMENTS,
  );
  const [savingBody, setSavingBody] = useState(false);
  const [approvingAtelier, setApprovingAtelier] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [editingPanel, setEditingPanel] = useState<{
    materialId: string;
    panelId: string;
    lengthCm: string;
    widthCm: string;
  } | null>(null);

  useEffect(() => {
    setBodyDraft(
      activeProject?.bodyMeasurements ?? profile.bodyMeasurements ?? EMPTY_BODY_MEASUREMENTS,
    );
    setEditingPanel(null);
    setApprovalError(null);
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

  const report = useMemo(() => {
    if (!selectedConcept) return null;
    return (
      activeProject?.feasibilityReport ??
      selectedConcept.feasibilityReport ??
      runSmartFabricOptimization({
        patternPieces: selectedConcept.patternPieces,
        availablePanels: sourceMaterials.flatMap((m) => m.recoveredPanels),
        additionalMaterials: selectedConcept.additionalMaterials,
        atelierApproval: activeProject?.atelierApproval,
        language,
      })
    );
  }, [activeProject, language, selectedConcept, sourceMaterials]);

  const handleRecalculate = async () => {
    if (!activeProject || !selectedConcept) return;
    const allPanels = sourceMaterials.flatMap((m) => m.recoveredPanels);

    const freshReport = runSmartFabricOptimization({
      patternPieces: selectedConcept.patternPieces,
      availablePanels: allPanels,
      additionalMaterials: selectedConcept.additionalMaterials,
      atelierApproval: activeProject.atelierApproval,
      language,
    });

    await saveProject({
      ...activeProject,
      atelierValidated: freshReport.atelierValidated,
      validationStage: freshReport.validationStage,
      feasibilityReport: freshReport,
      concepts: activeProject.concepts.map((c) =>
        c.id === selectedConcept.id
          ? {
              ...c,
              validationStage: freshReport.validationStage,
              feasibilityReport: freshReport,
            }
          : c,
      ),
      status:
        freshReport.status === 'FEASIBLE' ? 'evaluated' : activeProject.status,
    });
  };

  const handleIssueAtelierApproval = async () => {
    if (!activeProject || !canIssueAtelierApproval) return;
    setApprovalError(null);
    setApprovingAtelier(true);
    try {
      const checks = [
        isEn ? 'Physical fabric panels verified' : 'Painéis físicos de tecido verificados',
        isEn ? 'Curved seams & grainlines reviewed' : 'Costuras curvas e fio direito revistos',
        isEn ? 'Seam allowances & trims confirmed' : 'Margens de costura e aviamentos confirmados',
      ];
      let approval: AtelierApprovalRecord;
      if (firebaseUser) {
        approval = await requestAtelierProjectApproval({
          projectId: activeProject.id,
          projectVersion: activeProject.projectVersion ?? 1,
          checksCompleted: checks,
          conditions: isEn
            ? 'Approved by verified atelier professional after technical review.'
            : 'Validado por profissional de ateliê após revisão técnica.',
          language,
        });
      } else {
        approval = {
          id: `appr_demo_${Date.now()}`,
          projectId: activeProject.id,
          approvedByUid: profile.uid,
          approvedByEmail: profile.email,
          approvedByRole: isAdmin ? 'admin' : 'partner',
          approvedAt: new Date().toISOString(),
          projectVersion: activeProject.projectVersion ?? 1,
          checksCompleted: checks,
          conditions: isEn
            ? 'Demo preview atelier sign-off (sign in with verified partner/admin role in production).'
            : 'Validação de demonstração (em produção requer conta de parceiro/administrador verificada).',
        };
      }
      await applyAtelierApproval(activeProject.id, approval);
    } catch (err) {
      setApprovalError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not issue professional atelier approval.'
            : 'Não foi possível emitir a validação profissional de ateliê.',
      );
    } finally {
      setApprovingAtelier(false);
    }
  };

  const handleSaveMeasuredPanel = async () => {
    if (!activeProject || !selectedConcept || !editingPanel) return;
    const lengthCm = Math.max(5, Number(editingPanel.lengthCm) || 10);
    const widthCm = Math.max(5, Number(editingPanel.widthCm) || 10);

    const nextMaterials = activeProject.sourceMaterials.map((m) => {
      if (m.id !== editingPanel.materialId) return m;
      const nextPanels = m.recoveredPanels.map((p) => {
        if (p.id !== editingPanel.panelId) return p;
        // HONESTY RULE: Saving unchanged prefilled dimensions must NEVER falsely promote to physically_measured
        const changed = isPanelMeasurementChanged(p, { lengthCm, widthCm });
        return recalculateRecoveredPanel(p, {
          lengthCm,
          widthCm,
          provenance: changed ? 'physically_measured' : p.provenance,
          confirmedDisassembled: changed ? true : p.confirmedDisassembled,
          language,
        });
      });
      const summary = summarizeGarmentRecovery(nextPanels);
      return { ...m, recoveredPanels: nextPanels, ...summary };
    });

    const freshReport = runSmartFabricOptimization({
      patternPieces: selectedConcept.patternPieces,
      availablePanels: nextMaterials.flatMap((m) => m.recoveredPanels),
      additionalMaterials: selectedConcept.additionalMaterials,
      atelierApproval: activeProject.atelierApproval,
      language,
    });

    await saveProject({
      ...activeProject,
      sourceMaterials: nextMaterials,
      validationStage: freshReport.validationStage,
      feasibilityReport: freshReport,
      concepts: activeProject.concepts.map((c) =>
        c.id === selectedConcept.id
          ? {
              ...c,
              validationStage: freshReport.validationStage,
              feasibilityReport: freshReport,
            }
          : c,
      ),
    });
    setEditingPanel(null);
  };

  const handleUpdateProjectPanelTier = async (
    materialId: string,
    panelId: string,
    tier: PanelUsabilityClassification,
  ) => {
    if (!activeProject || !selectedConcept) return;
    const nextMaterials = activeProject.sourceMaterials.map((m) => {
      if (m.id !== materialId) return m;
      const nextPanels = m.recoveredPanels.map((p) =>
        p.id === panelId
          ? recalculateRecoveredPanel(p, {
              usabilityClassification: tier,
              userOverriddenUsability: true,
              language,
            })
          : p,
      );
      const summary = summarizeGarmentRecovery(nextPanels);
      return { ...m, recoveredPanels: nextPanels, ...summary };
    });

    const freshReport = runSmartFabricOptimization({
      patternPieces: selectedConcept.patternPieces,
      availablePanels: nextMaterials.flatMap((m) => m.recoveredPanels),
      additionalMaterials: selectedConcept.additionalMaterials,
      atelierApproval: activeProject.atelierApproval,
      language,
    });

    await saveProject({
      ...activeProject,
      sourceMaterials: nextMaterials,
      validationStage: freshReport.validationStage,
      feasibilityReport: freshReport,
      concepts: activeProject.concepts.map((c) =>
        c.id === selectedConcept.id
          ? {
              ...c,
              validationStage: freshReport.validationStage,
              feasibilityReport: freshReport,
            }
          : c,
      ),
    });
  };

  const handleSaveBodyMeasurements = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    setSavingBody(true);
    try {
      await saveProject({ ...activeProject, bodyMeasurements: bodyDraft });
    } finally {
      setSavingBody(false);
    }
  };

  const handleExportSvg = () => {
    if (!activeProject || !report) return;
    const activeLayouts = report.panelLayouts.filter((l) => l.placements.length > 0);
    const svg = buildCuttingPlanSvg(activeProject.title, activeLayouts);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atelier-reverie-cutting-plan-${activeProject.id}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeProject || !selectedConcept || !report) {
    return (
      <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-10 text-center space-y-4">
        <Ruler className="w-6 h-6 text-[#6B7349] mx-auto" />
        <h2 className="font-editorial text-3xl text-[#1D1C19] font-normal">
          {t.patterns.title}
        </h2>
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

  const easeCm =
    bodyDraft.easePreference === 'close' ? 2 : bodyDraft.easePreference === 'relaxed' ? 8 : 4;
  const activeLayouts = report.panelLayouts.filter((l) => l.placements.length > 0);

  return (
    <div className="space-y-8">
      <div
        className={`flex flex-col md:flex-row md:items-end md:justify-between gap-4 ${
          embedded ? '' : 'pb-6 border-b border-[#E3DBD0]'
        }`}
      >
        {!embedded ? (
          <div className="space-y-1.5">
            <p className="text-xs text-[#7F6B4E]">
              {activeProject.title} · {t.validationStages[activeProject.validationStage]}
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#1D1C19] font-normal">
              {t.patterns.title}
            </h1>
            <p className="text-sm text-[#5F5950] max-w-2xl">{t.patterns.subtitle}</p>
          </div>
        ) : (
          <p className="text-xs text-[#5F5950] max-w-xl">{t.patterns.subtitle}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={() => void handleRecalculate()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#3A4222] text-[#3A4222] bg-[#FDFBF7] text-xs font-medium hover:bg-[#EFE9DE] whitespace-nowrap transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.patterns.runOptimizer}</span>
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#C9BFAF] bg-[#FDFBF7] text-[#1D1C19] text-xs font-medium hover:bg-[#EFE9DE] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.patterns.exportSvgLayout}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t.patterns.printPatternSheet}</span>
          </button>
        </div>
      </div>

      {/* Rectangular Approximation Disclaimer */}
      <div className="rounded-xl bg-[#EFE9DE]/80 border border-[#E3DBD0] p-4 flex items-start gap-3 text-xs text-[#5F5950]">
        <AlertTriangle className="w-4 h-4 text-[#7F6B4E] shrink-0 mt-0.5" />
        <span>{t.patterns.rectangularDisclaimer}</span>
      </div>

      {/* Garment Feasibility Report */}
      <section className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {report.status === 'FEASIBLE' ? (
              <CheckCircle2 className="w-5 h-5 text-[#2F5A3B] shrink-0" />
            ) : report.status === 'NOT_FEASIBLE' ? (
              <XCircle className="w-5 h-5 text-[#9E2A2B] shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-[#8A5A12] shrink-0" />
            )}
            <div>
              <p className="text-xs text-[#5F5950]">{t.patterns.feasibilityTitle}</p>
              <h2
                className={`font-mono text-base font-medium ${
                  report.status === 'FEASIBLE'
                    ? 'text-[#2F5A3B]'
                    : report.status === 'NOT_FEASIBLE'
                      ? 'text-[#9E2A2B]'
                      : 'text-[#8A5A12]'
                }`}
              >
                {t.feasibilityStatuses[report.status]}
              </h2>
            </div>
          </div>

          {/* Verified Professional Atelier Validation Status (ZERO customer self-certification checkbox) */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-[#5F5950] font-mono">
              {t.validationStages[activeProject.validationStage]}
            </span>
            {activeProject.atelierApproval ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#2F5A3B] rounded-lg border border-[#2F5A3B]/35 px-3 py-1.5 bg-[#F1F6F2]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {isEn ? 'Verified by Atelier' : 'Validado por Ateliê'} (
                  {activeProject.atelierApproval.approvedByEmail})
                </span>
              </span>
            ) : canIssueAtelierApproval ? (
              <button
                type="button"
                disabled={approvingAtelier || !report.allPanelsPhysicallyMeasured || !report.geometryChecksPassed}
                onClick={() => void handleIssueAtelierApproval()}
                className="inline-flex items-center gap-1.5 text-xs text-[#FAF7F2] rounded-lg bg-[#3A4222] px-3.5 py-2 hover:bg-[#2E351A] disabled:opacity-40 cursor-pointer no-print"
                title={
                  !report.allPanelsPhysicallyMeasured
                    ? isEn
                      ? 'All panels must be physically measured before professional sign-off.'
                      : 'Todos os painéis têm de ser medidos fisicamente antes da validação profissional.'
                    : undefined
                }
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#D8D1C2]" />
                <span>
                  {approvingAtelier
                    ? t.common.loading
                    : isEn
                      ? 'Issue Professional Atelier Sign-Off'
                      : 'Emitir Validação Profissional de Ateliê'}
                </span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#7F6B4E] rounded-lg border border-[#E3DBD0] px-3 py-1.5 bg-[#F7F3EC]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {isEn
                    ? 'Awaiting Professional Atelier Review'
                    : 'Aguarda Revisão Profissional de Ateliê'}
                </span>
              </span>
            )}
          </div>
        </div>

        {approvalError && (
          <p className="text-xs text-[#7F1D1D] rounded-lg border border-[#9E2A2B]/30 bg-[#FDF3F2] px-3 py-2">
            {approvalError}
          </p>
        )}

        <p className="text-sm text-[#1D1C19] leading-relaxed">{report.summary}</p>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-4 pt-4 border-t border-[#E3DBD0]">
          <div>
            <span className="text-[11px] text-[#5F5950] block">
              {isEn ? 'Structural Panels' : 'Painéis Principais'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#1D1C19]">
              {cm2ToM2(report.fullPanelAvailableAreaCm2 ?? report.totalAvailableAreaCm2).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5F5950] block">
              {isEn ? 'Details Pool' : 'Apenas Detalhes'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#7F6B4E]">
              {cm2ToM2(report.detailsOnlyAvailableAreaCm2 ?? 0).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5F5950] block">
              {isEn ? 'Required Area' : 'Área Necessária'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#1D1C19]">
              {cm2ToM2(report.totalRequiredAreaCm2).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5F5950] block">
              {isEn ? 'Allocated Area' : 'Área Alocada'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#2F5A3B]">
              {cm2ToM2(report.totalAllocatedAreaCm2).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5F5950] block">
              {isEn ? 'Damage / Dismantling' : 'Dano / Desmanche'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#5F5950]">
              {cm2ToM2((report.excludedDamageAreaCm2 ?? 0) + (report.dismantlingLossAreaCm2 ?? 0)).toFixed(2)} m²
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5F5950] block">
              {isEn ? 'Utilization' : 'Aproveitamento'}
            </span>
            <span className="font-mono text-base tabular-nums text-[#1D1C19] font-medium">
              {report.utilizationPercent}%
            </span>
          </div>
        </div>

        {report.missingMeasurements.length > 0 && (
          <div className="pt-4 border-t border-[#E5DFD5] text-xs space-y-2">
            <p className="font-medium text-[#A15C07]">
              {isEn
                ? 'Unmeasured Panels (measure below to unlock technical validation)'
                : 'Painéis por Medir Fisicamente (edite abaixo em cm para validação técnica)'}
            </p>
            <ul className="space-y-1 text-[#5C564F] list-disc pl-4">
              {report.missingMeasurements.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        {(report.technicalLimitations.length > 0 || report.unplacedPieces.length > 0) && (
          <div className="pt-4 border-t border-[#E5DFD5] grid md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2">
              <p className="font-medium text-[#141413]">
                {isEn ? 'Technical Limitations & Diagnostics' : 'Limitações Técnicas e Diagnóstico'}
              </p>
              <ul className="space-y-1.5 text-[#5C564F] list-disc pl-4">
                {report.technicalLimitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-medium text-[#141413]">
                {isEn ? 'Recommended Modifications' : 'Modificações Recomendadas'}
              </p>
              <ul className="space-y-1.5 text-[#5C564F] list-disc pl-4">
                {report.recommendedModifications.map((mod, idx) => (
                  <li key={idx}>{mod}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Inline Physical Panel Measurement Editor on the Accepted Project */}
      {sourceMaterials.length > 0 && (
        <section className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4 no-print">
          <h2 className="font-editorial text-xl text-[#1D1C19] font-normal">
            {isEn
              ? 'Source Fabric Panels (confirm physical measurements in cm)'
              : 'Painéis dos Materiais de Origem (confirmar medições físicas em cm)'}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#E3DBD0] text-[#5F5950]">
                  <th className="py-2 px-3 font-medium">{isEn ? 'Material' : 'Material'}</th>
                  <th className="py-2 px-3 font-medium">{isEn ? 'Panel' : 'Painel'}</th>
                  <th className="py-2 px-3 font-medium">{isEn ? 'Usability' : 'Aproveitamento'}</th>
                  <th className="py-2 px-3 font-medium">{isEn ? 'Dimensions' : 'Dimensões'}</th>
                  <th className="py-2 px-3 font-medium">{isEn ? 'Provenance' : 'Origem'}</th>
                  <th className="py-2 px-3 text-right font-medium">{t.common.edit}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DE]">
                {sourceMaterials.flatMap((m) =>
                  m.recoveredPanels.map((p) => {
                    const isEdit =
                      editingPanel?.materialId === m.id && editingPanel?.panelId === p.id;
                    const tier = normalizePanelUsability(p);
                    return (
                      <tr key={p.id} className={tier === 'unusable' ? 'opacity-60 bg-[#FDF3F2]/50' : ''}>
                        <td className="py-2.5 px-3 text-[#5F5950]">{m.name}</td>
                        <td className="py-2.5 px-3 font-medium text-[#1D1C19]">{p.name}</td>
                        <td className="py-2.5 px-3">
                          <select
                            value={tier}
                            onChange={(e) =>
                              void handleUpdateProjectPanelTier(
                                m.id,
                                p.id,
                                e.target.value as PanelUsabilityClassification,
                              )
                            }
                            aria-label={`${p.name} usability`}
                            className="rounded-md bg-[#F7F3EC] border border-[#D8CFC2] px-2 py-1 text-[11px] text-[#1D1C19]"
                          >
                            <option value="full_panel">
                              {isEn ? 'Usable (full)' : 'Aproveitável'}
                            </option>
                            <option value="partial_use">
                              {isEn ? 'Partially usable' : 'Parcialmente aproveitável'}
                            </option>
                            <option value="details_only">
                              {isEn ? 'Details only' : 'Apenas para detalhes'}
                            </option>
                            <option value="unusable">
                              {isEn ? 'Unusable (0 cm²)' : 'Inutilizável (0 cm²)'}
                            </option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">
                          {isEdit ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                value={editingPanel.lengthCm}
                                onChange={(e) =>
                                  setEditingPanel({ ...editingPanel, lengthCm: e.target.value })
                                }
                                className="w-16 rounded border border-[#3A4222] bg-[#F7F3EC] px-1.5 py-0.5"
                              />
                              <span>×</span>
                              <input
                                type="number"
                                value={editingPanel.widthCm}
                                onChange={(e) =>
                                  setEditingPanel({ ...editingPanel, widthCm: e.target.value })
                                }
                                className="w-16 rounded border border-[#3A4222] bg-[#F7F3EC] px-1.5 py-0.5"
                              />
                            </div>
                          ) : (
                            `${p.lengthCm} × ${p.widthCm} cm`
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[10px] text-[#5F5950]">
                          {t.provenance[p.provenance]}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {isEdit ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleSaveMeasuredPanel()}
                                className="px-2.5 py-1 rounded bg-[#3A4222] text-[#FAF7F2] cursor-pointer"
                              >
                                {t.common.save}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPanel(null)}
                                className="px-2.5 py-1 rounded border border-[#D8CFC2] cursor-pointer"
                              >
                                {t.common.cancel}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingPanel({
                                  materialId: m.id,
                                  panelId: p.id,
                                  lengthCm: String(p.lengthCm),
                                  widthCm: String(p.widthCm),
                                })
                              }
                              className="underline underline-offset-4 text-[#3A4222] hover:text-[#1D1C19] cursor-pointer"
                            >
                              {isEn ? 'Measure' : 'Medir'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Real 2D SVG Cutting Layout Nesting Diagrams */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
            {t.patterns.cuttingLayoutTitle}
          </h2>
          <span className="font-mono text-xs text-[#5F5950] tabular-nums">
            {activeLayouts.length} {isEn ? 'active panels' : 'painéis ativos'}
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
            const scale = Math.min(
              240 / Math.max(1, layout.panelWidthCm),
              220 / Math.max(1, layout.panelHeightCm),
            );
            const svgW = Math.max(120, Math.round(layout.panelWidthCm * scale));
            const svgH = Math.max(120, Math.round(layout.panelHeightCm * scale));

            return (
              <div
                key={layout.panelId}
                className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2 text-xs">
                  <div>
                    <p className="font-medium text-[#1D1C19]">{layout.panelName}</p>
                    <p className="text-[#5F5950]">
                      {layout.garmentName} · {layout.panelWidthCm}×{layout.panelHeightCm} cm
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[#2F5A3B]">
                    {layout.utilizationPercent}%
                  </span>
                </div>

                <div className="rounded-xl bg-[#F7F3EC] border border-[#E3DBD0] p-4 flex items-center justify-center min-h-[220px]">
                  <svg
                    width={svgW + 20}
                    height={svgH + 24}
                    viewBox={`0 0 ${svgW + 20} ${svgH + 24}`}
                    role="img"
                    aria-label={`${layout.panelName} cutting layout`}
                  >
                    {layout.outerContour && layout.outerContour.length >= 3 ? (
                      <polygon
                        points={layout.outerContour
                          .map((pt) => `${(10 + pt.x * scale).toFixed(1)},${(10 + pt.y * scale).toFixed(1)}`)
                          .join(' ')}
                        fill={layout.colorHex}
                        fillOpacity="0.14"
                        stroke="#141413"
                        strokeWidth="1.2"
                      />
                    ) : (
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
                    )}
                    {layout.usableContour && layout.usableContour.length >= 3 && (
                      <polygon
                        points={layout.usableContour
                          .map((pt) => `${(10 + pt.x * scale).toFixed(1)},${(10 + pt.y * scale).toFixed(1)}`)
                          .join(' ')}
                        fill="none"
                        stroke="#8C7355"
                        strokeWidth="0.9"
                        strokeDasharray="3 2"
                      />
                    )}
                    {(layout.damageExclusions ?? []).map((dmg) =>
                      dmg.shape === 'ellipse' ? (
                        <ellipse
                          key={dmg.id}
                          cx={10 + (dmg.xCm + dmg.widthCm / 2) * scale}
                          cy={10 + (dmg.yCm + dmg.heightCm / 2) * scale}
                          rx={Math.max(2, (dmg.widthCm / 2) * scale)}
                          ry={Math.max(2, (dmg.heightCm / 2) * scale)}
                          fill="#A82424"
                          fillOpacity="0.45"
                          stroke="#A82424"
                          strokeWidth="1"
                        />
                      ) : (
                        <rect
                          key={dmg.id}
                          x={10 + dmg.xCm * scale}
                          y={10 + dmg.yCm * scale}
                          width={Math.max(3, dmg.widthCm * scale)}
                          height={Math.max(3, dmg.heightCm * scale)}
                          fill="#A82424"
                          fillOpacity="0.4"
                          stroke="#A82424"
                          strokeWidth="1"
                        />
                      ),
                    )}
                    <line
                      x1={svgW + 15}
                      y1="18"
                      x2={svgW + 15}
                      y2={svgH}
                      stroke="#8C7355"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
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
                      {isEn ? 'pieces' : 'peças'}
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
        <div className="lg:col-span-7 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
          <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
            {isEn
              ? 'Technical Front & Back Drawings'
              : 'Desenhos Técnicos Frontal e Traseiro'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-2">
              <TechnicalFlatIllustration
                concept={selectedConcept}
                view="front"
                targetCategory={activeProject.brief.targetCategory}
              />
            </div>
            <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-2">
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
          className="lg:col-span-5 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
              {t.patterns.bodyMeasurementsTitle}
            </h2>
            <p className="text-xs text-[#5F5950]">{t.patterns.bodyVsGarmentNotice}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="bm-bust" className="block text-[#5F5950] mb-1">
                {isEn ? 'Body Bust (cm)' : 'Peito Corporal (cm)'}
              </label>
              <input
                id="bm-bust"
                type="number"
                value={bodyDraft.bustCm ?? ''}
                onChange={(e) =>
                  setBodyDraft((p) => ({
                    ...p,
                    bustCm: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
              {bodyDraft.bustCm && (
                <span className="text-[11px] text-[#7F6B4E] font-mono tabular-nums">
                  {isEn ? 'Garment: ' : 'Molde: '}
                  {bodyDraft.bustCm + easeCm} cm
                </span>
              )}
            </div>

            <div>
              <label htmlFor="bm-waist" className="block text-[#5F5950] mb-1">
                {isEn ? 'Body Waist (cm)' : 'Cintura Corporal (cm)'}
              </label>
              <input
                id="bm-waist"
                type="number"
                value={bodyDraft.waistCm ?? ''}
                onChange={(e) =>
                  setBodyDraft((p) => ({
                    ...p,
                    waistCm: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
              {bodyDraft.waistCm && (
                <span className="text-[11px] text-[#7F6B4E] font-mono tabular-nums">
                  {isEn ? 'Garment: ' : 'Molde: '}
                  {bodyDraft.waistCm + Math.round(easeCm * 0.6)} cm
                </span>
              )}
            </div>

            <div>
              <label htmlFor="bm-hips" className="block text-[#5F5950] mb-1">
                {isEn ? 'Body Hips (cm)' : 'Anca Corporal (cm)'}
              </label>
              <input
                id="bm-hips"
                type="number"
                value={bodyDraft.hipsCm ?? ''}
                onChange={(e) =>
                  setBodyDraft((p) => ({
                    ...p,
                    hipsCm: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-[#3A4222]"
              />
              {bodyDraft.hipsCm && (
                <span className="text-[11px] text-[#7F6B4E] font-mono tabular-nums">
                  {isEn ? 'Garment: ' : 'Molde: '}
                  {bodyDraft.hipsCm + easeCm + 2} cm
                </span>
              )}
            </div>

            <div>
              <label htmlFor="bm-ease" className="block text-[#5F5950] mb-1">
                {isEn ? 'Wearing Ease' : 'Folga de Vestibilidade'}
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
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#F7F3EC] px-3 py-2 text-xs focus:outline-none focus:border-[#3A4222]"
              >
                <option value="close">{isEn ? 'Close (+2 cm)' : 'Ajustada (+2 cm)'}</option>
                <option value="standard">{isEn ? 'Standard (+4 cm)' : 'Clássica (+4 cm)'}</option>
                <option value="relaxed">{isEn ? 'Relaxed (+8 cm)' : 'Ampla (+8 cm)'}</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingBody}
            className="w-full py-2.5 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-xs font-medium transition-colors cursor-pointer no-print"
          >
            {savingBody
              ? t.common.loading
              : isEn
                ? 'Save Measurements to Project'
                : 'Guardar Medidas neste Projeto'}
          </button>
        </form>
      </div>

      {/* Pattern Piece Inventory & Sewing Sequence */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl overflow-x-auto">
          <div className="p-5 border-b border-[#E3DBD0]">
            <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
              {t.patterns.patternInventoryTitle}
            </h2>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E3DBD0] text-[#5F5950] bg-[#F7F3EC]/60">
                <th className="py-3 px-4 font-medium">
                  {isEn ? 'Pattern Piece' : 'Peça de Molde'}
                </th>
                <th className="py-3 px-3 font-medium">
                  {isEn ? 'Source Material' : 'Material de Origem'}
                </th>
                <th className="py-3 px-3 font-medium text-right">
                  {isEn ? 'Qty' : 'Qtd'}
                </th>
                <th className="py-3 px-3 font-medium text-right">
                  {isEn ? 'Size (cm)' : 'Medida (cm)'}
                </th>
                <th className="py-3 px-4 font-medium text-right">
                  {isEn ? 'Seam Allow.' : 'Margem'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DE]">
              {selectedConcept.patternPieces.map((pp) => (
                <tr key={pp.id}>
                  <td className="py-3 px-4 font-medium text-[#1D1C19]">{pp.name}</td>
                  <td className="py-3 px-3 text-[#5F5950]">{pp.sourceGarmentName}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">×{pp.quantity}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">
                    {pp.widthCm !== null && pp.heightCm !== null
                      ? `${pp.widthCm} × ${pp.heightCm}`
                      : '—'}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right">
                    {pp.seamAllowanceCm !== null ? `+${pp.seamAllowanceCm} cm` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-5">
          <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
            {t.patterns.sewingSequenceTitle}
          </h2>
          <div className="space-y-3 text-xs">
            <p className="font-medium text-[#1D1C19]">
              {isEn ? 'Cutting Instructions' : 'Instruções de Corte'}
            </p>
            <ul className="space-y-1.5 text-[#5F5950] list-disc pl-4">
              {selectedConcept.cuttingInstructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-3 pt-4 border-t border-[#E3DBD0] text-xs">
            <p className="font-medium text-[#1D1C19]">
              {isEn ? 'Sewing & Assembly Order' : 'Sequência de Costura e Montagem'}
            </p>
            <ol className="space-y-2 text-[#5F5950]">
              {selectedConcept.sewingSequence.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
            <p className="pt-2 text-[#7F6B4E]">{selectedConcept.assemblyNotes}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
