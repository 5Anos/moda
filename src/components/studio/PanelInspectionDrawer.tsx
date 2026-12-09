import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Plus, Ruler, X } from 'lucide-react';
import type {
  DamageRegion,
  Language,
  PanelUsabilityClassification,
  RecoveredPanel,
  SessionSourceGarment,
} from '../../types/studio';
import { cm2ToM2, summarizeGarmentRecovery } from '../../engine/textileRecovery';
import {
  createQuickDamageRegion,
  ensurePanelGeometry,
  normalizePanelUsability,
} from '../../engine/panelGeometry';
import { TRANSLATIONS } from '../../i18n/translations';

interface PanelInspectionDrawerProps {
  garment: SessionSourceGarment;
  isExpanded: boolean;
  onToggle: () => void;
  onUpdatePanel: (garmentId: string, panelId: string, updates: Partial<RecoveredPanel>) => void;
  language: Language;
  provenanceLabels: (typeof TRANSLATIONS)['pt-PT']['provenance'];
}

const USABILITY_OPTIONS: Array<{
  value: PanelUsabilityClassification;
  labelPt: string;
  labelEn: string;
  activeClass: string;
}> = [
  {
    value: 'full_panel',
    labelPt: 'Aproveitável',
    labelEn: 'Usable',
    activeClass: 'bg-[#1B6B4A] text-[#FAF8F5] border-[#1B6B4A]',
  },
  {
    value: 'partial_use',
    labelPt: 'Parcialmente aproveitável',
    labelEn: 'Partially usable',
    activeClass: 'bg-[#A15C07] text-[#FAF8F5] border-[#A15C07]',
  },
  {
    value: 'details_only',
    labelPt: 'Apenas para detalhes',
    labelEn: 'Details only',
    activeClass: 'bg-[#8C7355] text-[#FAF8F5] border-[#8C7355]',
  },
  {
    value: 'unusable',
    labelPt: 'Inutilizável',
    labelEn: 'Unusable',
    activeClass: 'bg-[#A82424] text-[#FAF8F5] border-[#A82424]',
  },
];

const DAMAGE_ZONES: Array<{
  zone: 'center' | 'top' | 'bottom' | 'left' | 'right';
  labelPt: string;
  labelEn: string;
}> = [
  { zone: 'center', labelPt: 'Centro', labelEn: 'Center' },
  { zone: 'top', labelPt: 'Topo', labelEn: 'Top' },
  { zone: 'bottom', labelPt: 'Fundo', labelEn: 'Bottom' },
  { zone: 'left', labelPt: 'Esq.', labelEn: 'Left' },
  { zone: 'right', labelPt: 'Dir.', labelEn: 'Right' },
];

function MiniPanelPolygonPreview({ panel }: { panel: RecoveredPanel }) {
  const tier = normalizePanelUsability(panel);
  const geom = ensurePanelGeometry(panel);
  const w = Math.max(1, panel.widthCm);
  const h = Math.max(1, panel.lengthCm);
  const scale = Math.min(44 / w, 52 / h);
  const svgW = Math.max(24, Math.round(w * scale));
  const svgH = Math.max(24, Math.round(h * scale));
  const pad = 4;

  const toPoints = (pts: Array<{ x: number; y: number }>) =>
    pts.map((pt) => `${(pad + pt.x * scale).toFixed(1)},${(pad + pt.y * scale).toFixed(1)}`).join(' ');

  const fillColor =
    tier === 'unusable'
      ? '#A82424'
      : tier === 'details_only'
        ? '#8C7355'
        : panel.colorHex || '#141413';

  return (
    <svg
      width={svgW + pad * 2}
      height={svgH + pad * 2}
      viewBox={`0 0 ${svgW + pad * 2} ${svgH + pad * 2}`}
      className="shrink-0 bg-[#FAF8F5] border border-[#E5DFD5]"
      role="img"
      aria-label={`${panel.name} contour`}
    >
      <polygon
        points={toPoints(geom.outerContour)}
        fill={fillColor}
        fillOpacity={tier === 'unusable' ? '0.18' : '0.14'}
        stroke={tier === 'unusable' ? '#A82424' : '#5C564F'}
        strokeWidth="0.9"
      />
      {tier !== 'unusable' && (
        <polygon
          points={toPoints(geom.usableContour)}
          fill={fillColor}
          fillOpacity="0.28"
          stroke={tier === 'details_only' ? '#8C7355' : '#141413'}
          strokeWidth="0.8"
          strokeDasharray="2 1.5"
        />
      )}
      {geom.damageExclusions.map((dmg) =>
        dmg.shape === 'ellipse' ? (
          <ellipse
            key={dmg.id}
            cx={pad + (dmg.xCm + dmg.widthCm / 2) * scale}
            cy={pad + (dmg.yCm + dmg.heightCm / 2) * scale}
            rx={Math.max(2, (dmg.widthCm / 2) * scale)}
            ry={Math.max(2, (dmg.heightCm / 2) * scale)}
            fill="#A82424"
            fillOpacity="0.6"
            stroke="#A82424"
            strokeWidth="0.8"
          />
        ) : (
          <rect
            key={dmg.id}
            x={pad + dmg.xCm * scale}
            y={pad + dmg.yCm * scale}
            width={Math.max(3, dmg.widthCm * scale)}
            height={Math.max(3, dmg.heightCm * scale)}
            fill="#A82424"
            fillOpacity="0.55"
            stroke="#A82424"
            strokeWidth="0.8"
          />
        ),
      )}
      {tier === 'unusable' && (
        <>
          <line x1={pad} y1={pad} x2={svgW + pad} y2={svgH + pad} stroke="#A82424" strokeWidth="1.2" />
          <line x1={svgW + pad} y1={pad} x2={pad} y2={svgH + pad} stroke="#A82424" strokeWidth="1.2" />
        </>
      )}
    </svg>
  );
}

/**
 * Simple, calm, expandable panel review drawer inside Step 1 of CreationStudioView.
 * Keeps the default card clean (concise 1-line summary) while giving users effortless
 * one-click control over each component's usability, localized damage, and optional cm measurements.
 */
export const PanelInspectionDrawer: React.FC<PanelInspectionDrawerProps> = ({
  garment,
  isExpanded,
  onToggle,
  onUpdatePanel,
  language,
  provenanceLabels,
}) => {
  const isEn = language === 'en';
  const [damagePickerPanelId, setDamagePickerPanelId] = useState<string | null>(null);
  const summary = summarizeGarmentRecovery(garment.recoveredPanels);

  const fmtM2 = (cm2: number) => {
    const val = cm2ToM2(cm2).toFixed(2);
    return isEn ? `${val} m²` : `${val.replace('.', ',')} m²`;
  };

  const handleSetUsability = (panel: RecoveredPanel, tier: PanelUsabilityClassification) => {
    onUpdatePanel(garment.id, panel.id, {
      usabilityClassification: tier,
      userOverriddenUsability: true,
    });
  };

  const handleAddDamageZone = (
    panel: RecoveredPanel,
    zone: 'center' | 'top' | 'bottom' | 'left' | 'right',
    kind: DamageRegion['kind'] = 'hole',
  ) => {
    const existing = panel.damageRegions ?? [];
    const newRegion = createQuickDamageRegion({
      panelWidthCm: panel.widthCm,
      panelLengthCm: panel.lengthCm,
      zone,
      kind,
    });
    onUpdatePanel(garment.id, panel.id, {
      damageRegions: [...existing, newRegion],
      userOverriddenUsability: false,
    });
    setDamagePickerPanelId(null);
  };

  const handleRemoveDamageZone = (panel: RecoveredPanel, regionId: string) => {
    const remaining = (panel.damageRegions ?? []).filter((r) => r.id !== regionId);
    onUpdatePanel(garment.id, panel.id, {
      damageRegions: remaining,
      userOverriddenUsability: false,
    });
  };

  return (
    <div className="space-y-2">
      {/* Compact separated pool summary + expand toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD5]/80">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-[#5C564F] tabular-nums">
          <span className="text-[#141413]">
            {isEn ? 'Main panels:' : 'Moldes principais:'}{' '}
            <strong>{fmtM2(summary.fullPanelUsableAreaCm2)}</strong>
          </span>
          {summary.detailsOnlyUsableAreaCm2 > 0 && (
            <span className="text-[#8C7355]">
              {isEn ? 'Details:' : 'Detalhes:'} {fmtM2(summary.detailsOnlyUsableAreaCm2)}
            </span>
          )}
          {summary.componentCounts.unusable > 0 && (
            <span className="text-[#A82424]">
              {summary.componentCounts.unusable} {isEn ? 'unusable' : 'inutilizável(is)'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggle}
          className="text-[11px] text-[#141413] hover:text-[#8C7355] inline-flex items-center gap-1 underline cursor-pointer"
        >
          <Ruler className="w-3.5 h-3.5 text-[#8C7355]" />
          <span>
            {isExpanded
              ? isEn
                ? 'Hide components'
                : 'Ocultar componentes'
              : isEn
                ? `Review components & damage (${garment.recoveredPanels.length})`
                : `Rever componentes e danos (${garment.recoveredPanels.length})`}
          </span>
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-2 space-y-3 border-t border-[#E5DFD5] pt-3">
          {/* 3-stat honest accounting summary */}
          <div className="grid grid-cols-3 gap-2 bg-white border border-[#E5DFD5] p-2.5 text-[11px]">
            <div>
              <span className="block text-[#5C564F]">
                {isEn ? 'Full / Partial' : 'Moldes principais'}
              </span>
              <span className="font-mono font-medium text-[#1B6B4A] tabular-nums">
                {fmtM2(summary.fullPanelUsableAreaCm2)}
              </span>
            </div>
            <div>
              <span className="block text-[#5C564F]">
                {isEn ? 'Details only' : 'Apenas detalhes'}
              </span>
              <span className="font-mono font-medium text-[#8C7355] tabular-nums">
                {fmtM2(summary.detailsOnlyUsableAreaCm2)}
              </span>
            </div>
            <div>
              <span className="block text-[#5C564F]">
                {isEn ? 'Excluded / Loss' : 'Excluído / Desmanche'}
              </span>
              <span className="font-mono font-medium text-[#5C564F] tabular-nums">
                {fmtM2(
                  summary.excludedDamageAreaCm2 +
                    summary.unusableComponentAreaCm2 +
                    summary.dismantlingLossAreaCm2,
                )}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[#5C564F] leading-relaxed">
            {isEn
              ? 'Mark damaged or unusable parts individually so intact panels are never unfairly penalized. Only panels whose cm dimensions you edit are marked "Physically measured".'
              : 'Assinale partes danificadas ou inutilizáveis individualmente sem penalizar os painéis intactos. Apenas painéis com medidas em cm alteradas passam a "Medido fisicamente".'}
          </p>

          <div className="space-y-2.5">
            {garment.recoveredPanels.map((panel) => {
              const tier = normalizePanelUsability(panel);
              const regions = panel.damageRegions ?? [];
              const subCount = panel.geometry?.usableSubregions.length ?? 0;
              const isPickingDamage = damagePickerPanelId === panel.id;

              return (
                <div
                  key={panel.id}
                  className={`bg-white border p-3 space-y-2.5 ${
                    tier === 'unusable' ? 'border-[#A82424]/40 bg-[#FEF2F2]/40' : 'border-[#E5DFD5]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <MiniPanelPolygonPreview panel={panel} />

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#141413] truncate">{panel.name}</p>
                          <p className="text-[10px] font-mono text-[#5C564F] tabular-nums">
                            {panel.lengthCm}×{panel.widthCm} cm ·{' '}
                            {tier === 'unusable'
                              ? isEn
                                ? '0 cm² usable'
                                : '0 cm² úteis'
                              : `${panel.usableAreaCm2} cm²`}
                            {subCount > 1
                              ? isEn
                                ? ` · ${subCount} subregions`
                                : ` · ${subCount} sub-regiões`
                              : ''}{' '}
                            · {provenanceLabels[panel.provenance]}
                          </p>
                        </div>

                        {/* Compact optional physical cm measurement inputs */}
                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="number"
                            min={4}
                            max={250}
                            value={panel.lengthCm}
                            onChange={(e) =>
                              onUpdatePanel(garment.id, panel.id, {
                                lengthCm: Number(e.target.value) || panel.lengthCm,
                              })
                            }
                            aria-label={`${panel.name} length cm`}
                            className="w-14 bg-[#FAF8F5] border border-[#E5DFD5] px-1.5 py-0.5 font-mono text-[11px] text-[#141413] tabular-nums"
                          />
                          <span className="text-[10px] text-[#5C564F]">×</span>
                          <input
                            type="number"
                            min={4}
                            max={250}
                            value={panel.widthCm}
                            onChange={(e) =>
                              onUpdatePanel(garment.id, panel.id, {
                                widthCm: Number(e.target.value) || panel.widthCm,
                              })
                            }
                            aria-label={`${panel.name} width cm`}
                            className="w-14 bg-[#FAF8F5] border border-[#E5DFD5] px-1.5 py-0.5 font-mono text-[11px] text-[#141413] tabular-nums"
                          />
                          <span className="text-[10px] text-[#5C564F]">cm</span>
                        </div>
                      </div>

                      {/* 4 mandatory simple one-click usability actions */}
                      <div className="flex flex-wrap gap-1 pt-1">
                        {USABILITY_OPTIONS.map((opt) => {
                          const active = tier === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleSetUsability(panel, opt.value)}
                              className={`px-2 py-1 text-[10px] border transition-colors cursor-pointer ${
                                active
                                  ? opt.activeClass
                                  : 'bg-[#FAF8F5] text-[#5C564F] border-[#E5DFD5] hover:border-[#141413] hover:text-[#141413]'
                              }`}
                            >
                              {isEn ? opt.labelEn : opt.labelPt}
                            </button>
                          );
                        })}
                      </div>

                      {/* Existing localized damage regions + quick add button */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {regions.map((reg) => (
                          <span
                            key={reg.id}
                            className="inline-flex items-center gap-1 text-[10px] bg-[#FEF2F2] text-[#A82424] border border-[#A82424]/30 px-1.5 py-0.5"
                          >
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>
                              {reg.locationLabel} ({reg.widthCm}×{reg.heightCm} cm)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveDamageZone(panel, reg.id)}
                              className="hover:text-[#141413] cursor-pointer"
                              aria-label={isEn ? 'Remove damage mark' : 'Remover marca de dano'}
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}

                        {tier !== 'unusable' && (
                          <button
                            type="button"
                            onClick={() =>
                              setDamagePickerPanelId((cur) => (cur === panel.id ? null : panel.id))
                            }
                            className="inline-flex items-center gap-1 text-[10px] text-[#5C564F] hover:text-[#A82424] underline cursor-pointer"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            <span>{isEn ? 'Mark hole / stain' : 'Marcar furo / mancha'}</span>
                          </button>
                        )}
                      </div>

                      {isPickingDamage && (
                        <div className="flex flex-wrap items-center gap-1 bg-[#FAF8F5] border border-[#E5DFD5] p-1.5 text-[10px]">
                          <span className="text-[#5C564F] mr-1">
                            {isEn ? 'Zone:' : 'Zona do dano:'}
                          </span>
                          {DAMAGE_ZONES.map((z) => (
                            <button
                              key={z.zone}
                              type="button"
                              onClick={() => handleAddDamageZone(panel, z.zone, 'hole')}
                              className="px-2 py-0.5 bg-white border border-[#E5DFD5] hover:border-[#A82424] hover:text-[#A82424] cursor-pointer"
                            >
                              {isEn ? z.labelEn : z.labelPt}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
