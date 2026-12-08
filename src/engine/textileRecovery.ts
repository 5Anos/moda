import type {
  CommercialSize,
  DataProvenance,
  FabricThickness,
  FabricType,
  GarmentCategory,
  GarmentCondition,
  RecoveredPanel,
  RecoveryRangeSummary,
  SessionSourceGarment,
  SizingProfile,
  SourceMaterialSummary,
  StretchLevel,
} from '../types/studio';
import { estimateSourceGarmentRecovery } from './garmentSizeEstimator';

/** Standard seam allowance & cutting margin deduction (conservative) */
export const STANDARD_SEAM_ALLOWANCE_CM = 1.5;
export const CUTTING_LOSS_RATIO = 0.14; // 14% conservative edge/irregularity allowance

/**
 * Computes conservative usable cutting area for a single fabric panel,
 * deducting seam allowance on all 4 edges, irregular shape factor, damage %, and cutting loss.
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
 * Computes the 4 separate textile recovery records:
 * 1. Original garment dimensions (gross area)
 * 2. Estimated recoverable fabric
 * 3. Confirmed recovered fabric (ONLY from individually physically measured panels)
 * 4. Usable cutting area
 */
export function summarizeGarmentRecovery(panels: RecoveredPanel[]): {
  originalAreaCm2: number;
  estimatedRecoverableAreaCm2: number;
  confirmedRecoveredAreaCm2: number;
  usableCuttingAreaCm2: number;
} {
  let originalAreaCm2 = 0;
  let estimatedRecoverableAreaCm2 = 0;
  let confirmedRecoveredAreaCm2 = 0;
  let usableCuttingAreaCm2 = 0;

  for (const panel of panels) {
    originalAreaCm2 += panel.grossAreaCm2;
    if (panel.usability !== 'unusable') {
      const recovered = Math.round(panel.grossAreaCm2 * (1 - panel.damagePercent / 100));
      estimatedRecoverableAreaCm2 += recovered;
      // HONESTY RULE: Clicking "disassembled" alone without physical panel measurements
      // must NOT inflate confirmed recovered area.
      if (panel.provenance === 'physically_measured') {
        confirmedRecoveredAreaCm2 += recovered;
      }
      usableCuttingAreaCm2 += panel.usableAreaCm2;
    }
  }

  return {
    originalAreaCm2,
    estimatedRecoverableAreaCm2,
    confirmedRecoveredAreaCm2,
    usableCuttingAreaCm2,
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
  const usable = panels.filter((p) => p.usability !== 'unusable' && p.usableAreaCm2 > 0);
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
