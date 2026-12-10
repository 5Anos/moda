import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Plus,
  Ruler,
  X,
} from 'lucide-react';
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
  shortPt: string;
  shortEn: string;
  activeClass: string;
  badgeClass: string;
}> = [
  {
    value: 'full_panel',
    labelPt: 'Aproveitável',
    labelEn: 'Usable',
    shortPt: 'Aproveitável',
    shortEn: 'Usable',
    activeClass: 'bg-[#3A4222] text-[#FAF7F2] border-[#3A4222]',
    badgeClass: 'bg-[#E6EDE0] text-[#2F4F2F] border-[#C9D8BE]',
  },
  {
    value: 'partial_use',
    labelPt: 'Parcialmente aproveitável',
    labelEn: 'Partially usable',
    shortPt: 'Parcial',
    shortEn: 'Partial',
    activeClass: 'bg-[#9A5B13] text-[#FAF7F2] border-[#9A5B13]',
    badgeClass: 'bg-[#FBF1DF] text-[#8A4F0B] border-[#EAD3AC]',
  },
  {
    value: 'details_only',
    labelPt: 'Apenas detalhes',
    labelEn: 'Details only',
    shortPt: 'Apenas detalhes',
    shortEn: 'Details only',
    activeClass: 'bg-[#7A6347] text-[#FAF7F2] border-[#7A6347]',
    badgeClass: 'bg-[#F4ECE0] text-[#6E583D] border-[#E1D4C0]',
  },
  {
    value: 'unusable',
    labelPt: 'Inutilizável',
    labelEn: 'Unusable',
    shortPt: 'Inutilizável',
    shortEn: 'Unusable',
    activeClass: 'bg-[#9E2A2B] text-[#FAF7F2] border-[#9E2A2B]',
    badgeClass: 'bg-[#FBEAEA] text-[#9E2A2B] border-[#ECCACA]',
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

function MiniPanelPolygonPreview({
  panel,
  size = 'md',
}: {
  panel: RecoveredPanel;
  size?: 'sm' | 'md';
}) {
  const tier = normalizePanelUsability(panel);
  const geom = ensurePanelGeometry(panel);
  const w = Math.max(1, panel.widthCm);
  const h = Math.max(1, panel.lengthCm);
  const maxW = size === 'sm' ? 42 : 48;
  const maxH = size === 'sm' ? 46 : 54;
  const scale = Math.min(maxW / w, maxH / h);
  const svgW = Math.max(24, Math.round(w * scale));
  const svgH = Math.max(24, Math.round(h * scale));
  const pad = 4;

  const toPoints = (pts: Array<{ x: number; y: number }>) =>
    pts
      .map((pt) => `${(pad + pt.x * scale).toFixed(1)},${(pad + pt.y * scale).toFixed(1)}`)
      .join(' ');

  const fillColor =
    tier === 'unusable'
      ? '#9E2A2B'
      : tier === 'details_only'
        ? '#7A6347'
        : panel.colorHex || '#3A4222';

  return (
    <svg
      width={svgW + pad * 2}
      height={svgH + pad * 2}
      viewBox={`0 0 ${svgW + pad * 2} ${svgH + pad * 2}`}
      className="shrink-0 bg-[#F7F3EC] border border-[#E3DBD0] rounded-lg"
      role="img"
      aria-label={`${panel.name} contour`}
    >
      <polygon
        points={toPoints(geom.outerContour)}
        fill={fillColor}
        fillOpacity={tier === 'unusable' ? '0.16' : '0.18'}
        stroke={tier === 'unusable' ? '#9E2A2B' : '#5F5950'}
        strokeWidth="0.9"
      />
      {tier !== 'unusable' && (
        <polygon
          points={toPoints(geom.usableContour)}
          fill={fillColor}
          fillOpacity="0.28"
          stroke={tier === 'details_only' ? '#7A6347' : '#3A4222'}
          strokeWidth="0.85"
          strokeDasharray="2 1.5"
        />
      )}
      {geom.damageExclusions.map((dmg) =>
        dmg.shape === 'ellipse' ? (
          <ellipse
            key={dmg.id}
            cx={pad + (dmg.xCm + dmg.widthCm / 2) * scale}
            cy={pad + (dmg.yCm + dmg.heightCm / 2) * scale}
            rx={Math.max(2.2, (dmg.widthCm / 2) * scale)}
            ry={Math.max(2.2, (dmg.heightCm / 2) * scale)}
            fill="#9E2A2B"
            fillOpacity="0.65"
            stroke="#9E2A2B"
            strokeWidth="0.8"
          />
        ) : (
          <rect
            key={dmg.id}
            x={pad + dmg.xCm * scale}
            y={pad + dmg.yCm * scale}
            width={Math.max(3, dmg.widthCm * scale)}
            height={Math.max(3, dmg.heightCm * scale)}
            fill="#9E2A2B"
            fillOpacity="0.58"
            stroke="#9E2A2B"
            strokeWidth="0.8"
          />
        ),
      )}
      {tier === 'unusable' && (
        <>
          <line
            x1={pad}
            y1={pad}
            x2={svgW + pad}
            y2={svgH + pad}
            stroke="#9E2A2B"
            strokeWidth="1.15"
          />
          <line
            x1={svgW + pad}
            y1={pad}
            x2={pad}
            y2={svgH + pad}
            stroke="#9E2A2B"
            strokeWidth="1.15"
          />
        </>
      )}
    </svg>
  );
}

/**
 * Editorial visual Material Analysis strip + expandable component review drawer.
 * Displays each recovered garment panel as an honest scannable card (matching Atelier Reverie's
 * editorial aesthetic) while giving effortless one-click control over 4-tier usability,
 * localized damage exclusion, and optional physical cm measurements.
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

  const getOptionMeta = (tier: PanelUsabilityClassification) =>
    USABILITY_OPTIONS.find((o) => o.value === tier) ?? USABILITY_OPTIONS[0];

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
    <div className="space-y-3 pt-2.5 border-t border-[#E3DBD0]">
      {/* Visual Material Analysis Strip (always scannable) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D1C19]">
            <Layers className="w-3.5 h-3.5 text-[#3A4222] shrink-0" />
            <span>{isEn ? 'Material Analysis' : 'Análise do Material'}</span>
          </span>
          <span className="text-[11px] font-mono text-[#5F5950] tabular-nums">
            · {fmtM2(summary.fullPanelUsableAreaCm2)} {isEn ? 'main' : 'principais'}
            {summary.detailsOnlyUsableAreaCm2 > 0
              ? ` · ${fmtM2(summary.detailsOnlyUsableAreaCm2)} ${isEn ? 'details' : 'detalhes'}`
              : ''}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggle}
          className="text-[11px] font-medium text-[#3A4222] hover:text-[#1D1C19] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
        >
          <Ruler className="w-3.5 h-3.5" />
          <span>
            {isExpanded
              ? isEn
                ? 'Done editing'
                : 'Concluir edição'
              : isEn
                ? `Edit panels (${garment.recoveredPanels.length})`
                : `Editar painéis (${garment.recoveredPanels.length})`}
          </span>
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Horizontal Editorial Component Cards Overview (2-col grid prevents awkward text truncation) */}
      {!isExpanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {garment.recoveredPanels.map((panel) => {
            const tier = normalizePanelUsability(panel);
            const meta = getOptionMeta(tier);
            const isMeasured = panel.provenance === 'physically_measured';
            return (
              <button
                key={panel.id}
                type="button"
                onClick={onToggle}
                className="text-left bg-[#FDFBF7] border border-[#E3DBD0] hover:border-[#3A4222]/50 rounded-xl p-2.5 flex items-center gap-3 transition-colors cursor-pointer"
              >
                <div className="w-14 h-14 rounded-lg bg-[#F4EFE6] flex items-center justify-center shrink-0">
                  <MiniPanelPolygonPreview panel={panel} size="sm" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-medium text-[#1D1C19] leading-snug line-clamp-2">
                    {panel.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${meta.badgeClass}`}
                    >
                      {tier === 'unusable' ? (
                        <X className="w-2.5 h-2.5" />
                      ) : (
                        <Check className="w-2.5 h-2.5" />
                      )}
                      <span>{isEn ? meta.shortEn : meta.shortPt}</span>
                    </span>
                  </div>
                  <span className="block text-[10px] font-mono text-[#5F5950] tabular-nums">
                    {tier === 'unusable'
                      ? isEn
                        ? '0 cm² usable'
                        : '0 cm² úteis'
                      : `${isMeasured ? '' : '≈ '}${panel.widthCm} × ${panel.lengthCm} cm`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Expanded Detailed Panel Usability, Localized Damage & Measurement Editor */}
      {isExpanded && (
        <div className="space-y-3 pt-1">
          {/* 3-stat honest accounting summary */}
          <div className="grid grid-cols-3 gap-2 bg-[#FDFBF7] border border-[#E3DBD0] rounded-xl p-3 text-[11px]">
            <div>
              <span className="block text-[#5F5950]">
                {isEn ? 'Main panels' : 'Moldes principais'}
              </span>
              <span className="font-mono font-semibold text-[#3A4222] tabular-nums">
                {fmtM2(summary.fullPanelUsableAreaCm2)}
              </span>
            </div>
            <div>
              <span className="block text-[#5F5950]">
                {isEn ? 'Details only' : 'Apenas detalhes'}
              </span>
              <span className="font-mono font-semibold text-[#7A6347] tabular-nums">
                {fmtM2(summary.detailsOnlyUsableAreaCm2)}
              </span>
            </div>
            <div>
              <span className="block text-[#5F5950]">
                {isEn ? 'Excluded / Loss' : 'Excluído / Desmanche'}
              </span>
              <span className="font-mono font-medium text-[#5F5950] tabular-nums">
                {fmtM2(
                  summary.excludedDamageAreaCm2 +
                    summary.unusableComponentAreaCm2 +
                    summary.dismantlingLossAreaCm2,
                )}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[#5F5950] leading-relaxed">
            {isEn
              ? 'Mark damaged or unusable parts individually so intact panels are never penalized. Only panels whose cm dimensions you edit become "Physically measured".'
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
                  className={`bg-[#FDFBF7] border rounded-xl p-3 space-y-2.5 ${
                    tier === 'unusable'
                      ? 'border-[#9E2A2B]/40 bg-[#FBEAEA]/35'
                      : 'border-[#E3DBD0]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <MiniPanelPolygonPreview panel={panel} size="md" />

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#1D1C19] truncate">
                            {panel.name}
                          </p>
                          <p className="text-[10px] font-mono text-[#5F5950] tabular-nums">
                            {panel.provenance === 'physically_measured' ? '' : '≈ '}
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
                            className="w-13 bg-white border border-[#DDD4C6] rounded-md px-1.5 py-0.5 font-mono text-[11px] text-[#1D1C19] tabular-nums focus:border-[#3A4222] focus:outline-none"
                          />
                          <span className="text-[10px] text-[#5F5950]">×</span>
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
                            className="w-13 bg-white border border-[#DDD4C6] rounded-md px-1.5 py-0.5 font-mono text-[11px] text-[#1D1C19] tabular-nums focus:border-[#3A4222] focus:outline-none"
                          />
                          <span className="text-[10px] text-[#5F5950]">cm</span>
                        </div>
                      </div>

                      {/* 4 mandatory simple one-click usability actions */}
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {USABILITY_OPTIONS.map((opt) => {
                          const active = tier === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleSetUsability(panel, opt.value)}
                              className={`px-2.5 py-1 rounded-md text-[10px] font-medium border transition-colors cursor-pointer ${
                                active
                                  ? opt.activeClass
                                  : 'bg-[#F7F3EC] text-[#5F5950] border-[#E3DBD0] hover:border-[#3A4222] hover:text-[#1D1C19]'
                              }`}
                            >
                              {isEn ? opt.labelEn : opt.labelPt}
                            </button>
                          );
                        })}
                      </div>

                      {/* Existing localized damage regions + quick add button */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {regions.map((reg) => (
                          <span
                            key={reg.id}
                            className="inline-flex items-center gap-1 text-[10px] rounded-md bg-[#FBEAEA] text-[#9E2A2B] border border-[#9E2A2B]/30 px-2 py-0.5"
                          >
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>
                              {reg.locationLabel} ({reg.widthCm}×{reg.heightCm} cm)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveDamageZone(panel, reg.id)}
                              className="hover:text-[#1D1C19] cursor-pointer"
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
                            className="inline-flex items-center gap-1 text-[10px] text-[#5F5950] hover:text-[#9E2A2B] underline cursor-pointer"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            <span>{isEn ? 'Mark hole / stain' : 'Marcar furo / mancha'}</span>
                          </button>
                        )}
                      </div>

                      {isPickingDamage && (
                        <div className="flex flex-wrap items-center gap-1 bg-[#F7F3EC] border border-[#E3DBD0] rounded-lg p-1.5 text-[10px]">
                          <span className="text-[#5F5950] mr-1">
                            {isEn ? 'Zone:' : 'Zona do dano:'}
                          </span>
                          {DAMAGE_ZONES.map((z) => (
                            <button
                              key={z.zone}
                              type="button"
                              onClick={() => handleAddDamageZone(panel, z.zone, 'hole')}
                              className="px-2 py-0.5 rounded bg-white border border-[#E3DBD0] hover:border-[#9E2A2B] hover:text-[#9E2A2B] cursor-pointer"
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
