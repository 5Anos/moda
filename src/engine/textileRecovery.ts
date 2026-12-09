import type {
  CommercialSize,
  DamageRegion,
  DataProvenance,
  FabricThickness,
  FabricType,
  GarmentCategory,
  GarmentCondition,
  GarmentRecoverySummary,
  PanelUsabilityClassification,
  RecoveredPanel,
  RecoveryRangeSummary,
  SessionSourceGarment,
  SizingProfile,
  SourceMaterialSummary,
  StretchLevel,
} from '../types/studio';
import { estimateSourceGarmentRecovery } from './garmentSizeEstimator';
import { normalizePanelUsability } from './panelGeometry';

/** Standard seam allowance & cutting margin deduction (conservative) */
export const STANDARD_SEAM_ALLOWANCE_CM = 1.5;
export const CUTTING_LOSS_RATIO = 0.14; // 14% conservative edge/irregularity allowance

/**
 * Legacy scalar helper retained for backwards compatibility with scalar unit checks.
 * Real component recovery uses `buildPanelGeometry` and `recalculateRecoveredPanel`
 * in `panelGeometry.ts` so dismantling margins and localized damage are never double-deducted.
 */
export function calculatePanelUsableArea(
  lengthCm: number,
  widthCm: number,
  shape: RecoveredPanel['shape'],
  damagePercent: number,
): { grossAreaCm2: number; usableAreaCm2: number } {
  const safeLength = Math.max(0, lengthCm);
  const safeWidth = Math.max(0, widthCm);
  const grossAreaCm2 = Math.round(safeLength * safeWidth);

  const netLength = Math.max(0, safeLength - STANDARD_SEAM_ALLOWANCE_CM * 2);
  const netWidth = Math.max(0, safeWidth - STANDARD_SEAM_ALLOWANCE_CM * 2);

  const shapeEfficiency =
    shape === 'rectangle'
      ? 0.96
      : shape === 'trapezoid'
        ? 0.86
        : shape === 'curved'
          ? 0.8
          : 0.68;

  const clampedDamage = Math.min(100, Math.max(0, damagePercent));
  const damageFactor = 1 - clampedDamage / 100;
  const cuttingFactor = 1 - CUTTING_LOSS_RATIO;

  const usableAreaCm2 = Math.round(
    netLength * netWidth * shapeEfficiency * damageFactor * cuttingFactor,
  );

  return { grossAreaCm2, usableAreaCm2: Math.max(0, usableAreaCm2) };
}

/**
 * Generates realistic multi-panel fabric breakdown + range estimate for a source garment.
 *
 * STRICT HONESTY RULE:
 * - Derived panels from commercial size or whole-garment flat dimensions NEVER receive
 *   `provenance: 'physically_measured'`.
 * - Commercial-size estimates receive `'standard_size_estimate'` (or `'ai_estimated'` if AI-derived).
 * - Whole-garment user-supplied length/width scales receive `'user_reported_garment'`.
 * - ONLY individual panel measurements directly edited/confirmed by the user or atelier become `'physically_measured'`.
 */
export function decomposeGarmentPanels(params: {
  garmentId: string;
  garmentName: string;
  category: GarmentCategory;
  commercialSize: CommercialSize;
  sizingProfile?: SizingProfile;
  brand?: string;
  fabricType: FabricType;
  mainColor: string;
  mainColorHex: string;
  stretch: StretchLevel;
  condition: GarmentCondition;
  visibleDamage?: string;
  stains?: string;
  panelDamageOverrides?: Record<string, DamageRegion[]>;
  panelUsabilityOverrides?: Record<string, PanelUsabilityClassification>;
  lengthCm?: number;
  widthCm?: number;
  provenance?: DataProvenance;
  hasAiAnalysis?: boolean;
  language?: 'pt-PT' | 'en';
}): RecoveredPanel[] {
  const result = estimateSourceGarmentRecovery({
    garmentId: params.garmentId,
    garmentName: params.garmentName,
    category: params.category,
    commercialSize: params.commercialSize,
    sizingProfile: params.sizingProfile,
    brand: params.brand,
    fabricType: params.fabricType,
    mainColor: params.mainColor,
    mainColorHex: params.mainColorHex,
    stretch: params.stretch,
    condition: params.condition,
    visibleDamage: params.visibleDamage,
    stains: params.stains,
    panelDamageOverrides: params.panelDamageOverrides,
    panelUsabilityOverrides: params.panelUsabilityOverrides,
    lengthCm: params.lengthCm,
    widthCm: params.widthCm,
    hasAiAnalysis: params.hasAiAnalysis || params.provenance === 'ai_estimated',
    language: params.language,
  });

  return result.panels;
}

/**
 * Convenience helper returning both the decomposed panels and the realistic recovery range summary.
 */
export function decomposeGarmentWithRange(params: {
  garmentId: string;
  garmentName: string;
  category: GarmentCategory;
  commercialSize: CommercialSize;
  sizingProfile?: SizingProfile;
  brand?: string;
  fabricType: FabricType;
  mainColor: string;
  mainColorHex: string;
  stretch: StretchLevel;
  condition: GarmentCondition;
  visibleDamage?: string;
  stains?: string;
  panelDamageOverrides?: Record<string, DamageRegion[]>;
  panelUsabilityOverrides?: Record<string, PanelUsabilityClassification>;
  lengthCm?: number;
  widthCm?: number;
  hasAiAnalysis?: boolean;
  language?: 'pt-PT' | 'en';
}): { panels: RecoveredPanel[]; range: RecoveryRangeSummary; provenance: DataProvenance } {
  const result = estimateSourceGarmentRecovery(params);
  return {
    panels: result.panels,
    range: result.range,
    provenance: result.panels[0]?.provenance ?? 'standard_size_estimate',
  };
}

/**
 * Checks whether a user actually modified panel physical measurements so saving an unchanged
 * prefilled estimate never falsely upgrades provenance to `'physically_measured'`.
 */
export function isPanelMeasurementChanged(
  prev: Pick<RecoveredPanel, 'lengthCm' | 'widthCm' | 'damagePercent'>,
  next: { lengthCm: number; widthCm: number; damagePercent?: number },
): boolean {
  const nextDamage = next.damagePercent ?? prev.damagePercent;
  return (
    Math.abs(prev.lengthCm - next.lengthCm) >= 0.1 ||
    Math.abs(prev.widthCm - next.widthCm) >= 0.1 ||
    Math.abs(prev.damagePercent - nextDamage) >= 0.1
  );
}

/**
 * Computes rigorous, non-double-counted, pool-separated textile recovery accounting:
 * - Deduplicates panels by `panel.id` so a component is never counted twice.
 * - `unusable` components contribute ZERO usable fabric (both pools = 0).
 * - `details_only` components go ONLY into `detailsOnlyUsableAreaCm2` (never inflating `fullPanelUsableAreaCm2` / `usableCuttingAreaCm2`).
 * - `full_panel` and valid remaining subregions of `partial_use` go into `fullPanelUsableAreaCm2`.
 * - `confirmedRecoveredAreaCm2` ONLY counts non-unusable panels with `provenance === 'physically_measured'`
 *   (`confirmedDisassembled` alone NEVER promotes an estimate to confirmed physical fabric).
 */
export function summarizeGarmentRecovery(panels: RecoveredPanel[]): GarmentRecoverySummary {
  const seenIds = new Set<string>();
  let originalAreaCm2 = 0;
  let dismantlingLossAreaCm2 = 0;
  let remainingAfterDismantlingAreaCm2 = 0;
  let excludedDamageAreaCm2 = 0;
  let unusableComponentAreaCm2 = 0;
  let cuttingLossAreaCm2 = 0;
  let fullPanelUsableAreaCm2 = 0;
  let detailsOnlyUsableAreaCm2 = 0;
  let confirmedRecoveredAreaCm2 = 0;

  const componentCounts = {
    fullPanel: 0,
    partialUse: 0,
    detailsOnly: 0,
    unusable: 0,
  };

  for (const panel of panels) {
    if (seenIds.has(panel.id)) continue;
    seenIds.add(panel.id);

    const gross = Math.max(0, Math.round(panel.grossAreaCm2));
    const tier = normalizePanelUsability(panel);
    const dismantlingLoss = Math.max(
      0,
      Math.round(
        panel.dismantlingLossCm2 ??
          panel.geometry?.dismantlingLossAreaCm2 ??
          Math.max(0, gross - Math.round(gross * 0.88)),
      ),
    );
    const afterDismantling = Math.max(
      0,
      Math.round(
        panel.remainingAfterDismantlingCm2 ??
          panel.geometry?.netContourAreaCm2 ??
          Math.max(0, gross - dismantlingLoss),
      ),
    );
    const excludedDmg = Math.max(
      0,
      Math.round(
        panel.excludedDamageAreaCm2 ??
          panel.geometry?.excludedDamageAreaCm2 ??
          Math.round(afterDismantling * (Math.min(100, Math.max(0, panel.damagePercent)) / 100)),
      ),
    );

    originalAreaCm2 += gross;
    dismantlingLossAreaCm2 += dismantlingLoss;
    remainingAfterDismantlingAreaCm2 += afterDismantling;
    excludedDamageAreaCm2 += excludedDmg;

    if (tier === 'unusable') {
      componentCounts.unusable += 1;
      unusableComponentAreaCm2 += gross;
      continue;
    }

    const usable = Math.max(0, Math.round(panel.usableAreaCm2));
    const cutLoss = Math.max(0, Math.round(panel.cuttingLossCm2 ?? 0));
    cuttingLossAreaCm2 += cutLoss;

    if (tier === 'details_only') {
      componentCounts.detailsOnly += 1;
      detailsOnlyUsableAreaCm2 += usable;
    } else if (tier === 'partial_use') {
      componentCounts.partialUse += 1;
      fullPanelUsableAreaCm2 += usable;
    } else {
      componentCounts.fullPanel += 1;
      fullPanelUsableAreaCm2 += usable;
    }

    // HONESTY RULE: Clicking "disassembled" alone without physical panel measurements
    // must NOT inflate confirmed recovered area.
    if (panel.provenance === 'physically_measured') {
      confirmedRecoveredAreaCm2 += usable;
    }
  }

  const estimatedRecoverableAreaCm2 = fullPanelUsableAreaCm2 + detailsOnlyUsableAreaCm2;
  const usableCuttingAreaCm2 = fullPanelUsableAreaCm2;

  return {
    originalAreaCm2,
    dismantlingLossAreaCm2,
    remainingAfterDismantlingAreaCm2,
    excludedDamageAreaCm2,
    unusableComponentAreaCm2,
    cuttingLossAreaCm2,
    fullPanelUsableAreaCm2,
    detailsOnlyUsableAreaCm2,
    estimatedRecoverableAreaCm2,
    confirmedRecoveredAreaCm2,
    usableCuttingAreaCm2,
    componentCounts,
  };
}

/**
 * Detects missing physical measurements so the system never invents exact fabric quantities.
 */
export function detectMissingMeasurements(
  garment: Pick<
    SessionSourceGarment | SourceMaterialSummary,
    'category' | 'measurements' | 'weightGsm' | 'compositionConfirmed'
  >,
): string[] {
  const missing: string[] = [];
  if (!garment.measurements.lengthCm) missing.push('lengthCm');
  if (!garment.measurements.widthCm) missing.push('widthCm');
  if (
    (garment.category === 'jeans' || garment.category === 'trousers' || garment.category === 'skirt') &&
    !garment.measurements.waistCm
  ) {
    missing.push('waistCm');
  }
  if (
    (garment.category === 'shirt' ||
      garment.category === 'sweater' ||
      garment.category === 'jacket' ||
      garment.category === 'coat') &&
    !garment.measurements.chestCm
  ) {
    missing.push('chestCm');
  }
  if (!garment.weightGsm) missing.push('weightGsm');
  if (!garment.compositionConfirmed) missing.push('composition');
  return missing;
}

/**
 * Verifies whether all usable panels across a set of garments have physically measured dimensions.
 */
export function areAllPanelsPhysicallyMeasured(panels: RecoveredPanel[]): boolean {
  const usable = panels.filter(
    (p) => normalizePanelUsability(p) !== 'unusable' && p.usableAreaCm2 > 0,
  );
  if (usable.length === 0) return false;
  return usable.every((p) => p.provenance === 'physically_measured');
}

export function estimateFabricGsm(fabricType: FabricType, thickness: FabricThickness): number {
  const base: Record<FabricType, number> = {
    denim: 360,
    wool: 280,
    leather: 480,
    cotton: 165,
    linen: 185,
    polyester: 150,
    silk: 95,
    elastane: 190,
    mixed: 210,
    unknown: 200,
  };
  const mult = thickness === 'light' ? 0.78 : thickness === 'heavy' ? 1.25 : 1.0;
  return Math.round((base[fabricType] ?? 200) * mult);
}

export function cm2ToM2(areaCm2: number): number {
  return Number((areaCm2 / 10000).toFixed(2));
}
