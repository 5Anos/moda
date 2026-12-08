import type {
  DataProvenance,
  FabricThickness,
  FabricType,
  Garment,
  GarmentCategory,
  GarmentCondition,
  MaterialInventoryItem,
  RecoveredPanel,
  StretchLevel,
} from '../types/studio';

/**
 * Conservative textile recovery anatomy templates per garment category.
 * Dimensions are in centimeters for a baseline commercial size M; scaled conservatively
 * by commercial size ONLY as an initial estimate (never treated as exact measurement).
 */
interface PanelTemplate {
  sectionType: string;
  namePt: string;
  nameEn: string;
  shape: RecoveredPanel['shape'];
  baseLengthCm: number;
  baseWidthCm: number;
  grainDirection: RecoveredPanel['grainDirection'];
  defaultUsability: RecoveredPanel['usability'];
}

const SIZE_ESTIMATE_MULTIPLIER: Record<Garment['commercialSize'], number> = {
  XS: 0.88,
  S: 0.94,
  M: 1.0,
  L: 1.07,
  XL: 1.14,
  XXL: 1.21,
  Other: 1.0,
};

const CONDITION_LOSS_FACTOR: Record<GarmentCondition, number> = {
  excellent: 0.05,
  good: 0.1,
  fair: 0.2,
  worn: 0.35,
};

/** Standard seam allowance & cutting margin deduction (conservative) */
export const STANDARD_SEAM_ALLOWANCE_CM = 1.5;
export const CUTTING_LOSS_RATIO = 0.14; // 14% conservative edge/irregularity allowance

const CATEGORY_PANEL_TEMPLATES: Record<GarmentCategory, PanelTemplate[]> = {
  jeans: [
    { sectionType: 'front_leg_left', namePt: 'Perna Frontal Esquerda', nameEn: 'Front Left Leg Panel', shape: 'trapezoid', baseLengthCm: 92, baseWidthCm: 24, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'front_leg_right', namePt: 'Perna Frontal Direita', nameEn: 'Front Right Leg Panel', shape: 'trapezoid', baseLengthCm: 92, baseWidthCm: 24, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_leg_left', namePt: 'Perna Traseira Esquerda', nameEn: 'Back Left Leg Panel', shape: 'trapezoid', baseLengthCm: 96, baseWidthCm: 27, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_leg_right', namePt: 'Perna Traseira Direita', nameEn: 'Back Right Leg Panel', shape: 'trapezoid', baseLengthCm: 96, baseWidthCm: 27, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'waistband', namePt: 'Cós Estruturado', nameEn: 'Structured Waistband', shape: 'rectangle', baseLengthCm: 80, baseWidthCm: 8, grainDirection: 'horizontal', defaultUsability: 'trim_only' },
    { sectionType: 'pockets', namePt: 'Bolsos Traseiros (Par)', nameEn: 'Back Pockets (Pair)', shape: 'irregular', baseLengthCm: 18, baseWidthCm: 30, grainDirection: 'vertical', defaultUsability: 'trim_only' },
  ],
  trousers: [
    { sectionType: 'front_leg_left', namePt: 'Perna Frontal Esquerda', nameEn: 'Front Left Leg', shape: 'trapezoid', baseLengthCm: 94, baseWidthCm: 25, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'front_leg_right', namePt: 'Perna Frontal Direita', nameEn: 'Front Right Leg', shape: 'trapezoid', baseLengthCm: 94, baseWidthCm: 25, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_leg_left', namePt: 'Perna Traseira Esquerda', nameEn: 'Back Left Leg', shape: 'trapezoid', baseLengthCm: 98, baseWidthCm: 28, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_leg_right', namePt: 'Perna Traseira Direita', nameEn: 'Back Right Leg', shape: 'trapezoid', baseLengthCm: 98, baseWidthCm: 28, grainDirection: 'vertical', defaultUsability: 'high' },
  ],
  skirt: [
    { sectionType: 'front_panel', namePt: 'Painel Frontal da Saia', nameEn: 'Front Skirt Panel', shape: 'trapezoid', baseLengthCm: 72, baseWidthCm: 62, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_panel', namePt: 'Painel Traseiro da Saia', nameEn: 'Back Skirt Panel', shape: 'trapezoid', baseLengthCm: 72, baseWidthCm: 62, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'waistband', namePt: 'Cós da Saia', nameEn: 'Skirt Waistband', shape: 'rectangle', baseLengthCm: 74, baseWidthCm: 7, grainDirection: 'horizontal', defaultUsability: 'trim_only' },
  ],
  dress: [
    { sectionType: 'front_bodice', namePt: 'Corpete Frontal', nameEn: 'Front Bodice', shape: 'curved', baseLengthCm: 42, baseWidthCm: 46, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_bodice', namePt: 'Corpete Traseiro', nameEn: 'Back Bodice', shape: 'curved', baseLengthCm: 42, baseWidthCm: 44, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'skirt_front', namePt: 'Saia Frontal', nameEn: 'Front Skirt', shape: 'trapezoid', baseLengthCm: 78, baseWidthCm: 68, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'skirt_back', namePt: 'Saia Traseira', nameEn: 'Back Skirt', shape: 'trapezoid', baseLengthCm: 78, baseWidthCm: 68, grainDirection: 'vertical', defaultUsability: 'high' },
  ],
  shirt: [
    { sectionType: 'front_left', namePt: 'Frente Esquerda', nameEn: 'Front Left Panel', shape: 'rectangle', baseLengthCm: 66, baseWidthCm: 27, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'front_right', namePt: 'Frente Direita', nameEn: 'Front Right Panel', shape: 'rectangle', baseLengthCm: 66, baseWidthCm: 27, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_panel', namePt: 'Painel das Costas', nameEn: 'Back Panel', shape: 'rectangle', baseLengthCm: 68, baseWidthCm: 52, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'sleeve_left', namePt: 'Manga Esquerda', nameEn: 'Left Sleeve', shape: 'trapezoid', baseLengthCm: 58, baseWidthCm: 34, grainDirection: 'vertical', defaultUsability: 'medium' },
    { sectionType: 'sleeve_right', namePt: 'Manga Direita', nameEn: 'Right Sleeve', shape: 'trapezoid', baseLengthCm: 58, baseWidthCm: 34, grainDirection: 'vertical', defaultUsability: 'medium' },
    { sectionType: 'collar_cuffs', namePt: 'Colarinho e Punhos', nameEn: 'Collar & Cuffs', shape: 'irregular', baseLengthCm: 42, baseWidthCm: 10, grainDirection: 'horizontal', defaultUsability: 'trim_only' },
  ],
  tshirt: [
    { sectionType: 'front_body', namePt: 'Corpo Frontal', nameEn: 'Front Body', shape: 'rectangle', baseLengthCm: 62, baseWidthCm: 48, grainDirection: 'knit_course', defaultUsability: 'high' },
    { sectionType: 'back_body', namePt: 'Corpo Traseiro', nameEn: 'Back Body', shape: 'rectangle', baseLengthCm: 62, baseWidthCm: 48, grainDirection: 'knit_course', defaultUsability: 'high' },
    { sectionType: 'sleeves', namePt: 'Mangas Curtas (Par)', nameEn: 'Short Sleeves (Pair)', shape: 'curved', baseLengthCm: 22, baseWidthCm: 34, grainDirection: 'knit_course', defaultUsability: 'trim_only' },
  ],
  sweater: [
    { sectionType: 'front_knit', namePt: 'Painel Frontal de Malha', nameEn: 'Front Knit Panel', shape: 'rectangle', baseLengthCm: 60, baseWidthCm: 50, grainDirection: 'knit_course', defaultUsability: 'high' },
    { sectionType: 'back_knit', namePt: 'Painel Traseiro de Malha', nameEn: 'Back Knit Panel', shape: 'rectangle', baseLengthCm: 60, baseWidthCm: 50, grainDirection: 'knit_course', defaultUsability: 'high' },
    { sectionType: 'sleeve_left', namePt: 'Manga Esquerda de Malha', nameEn: 'Left Knit Sleeve', shape: 'trapezoid', baseLengthCm: 56, baseWidthCm: 32, grainDirection: 'knit_course', defaultUsability: 'medium' },
    { sectionType: 'sleeve_right', namePt: 'Manga Direita de Malha', nameEn: 'Right Knit Sleeve', shape: 'trapezoid', baseLengthCm: 56, baseWidthCm: 32, grainDirection: 'knit_course', defaultUsability: 'medium' },
    { sectionType: 'rib_trims', namePt: 'Canelados (Gola e Punhos)', nameEn: 'Ribbed Trims (Collar & Cuffs)', shape: 'rectangle', baseLengthCm: 48, baseWidthCm: 8, grainDirection: 'knit_course', defaultUsability: 'trim_only' },
  ],
  jacket: [
    { sectionType: 'front_left', namePt: 'Frente Esquerda do Casaco', nameEn: 'Front Left Jacket Panel', shape: 'curved', baseLengthCm: 62, baseWidthCm: 28, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'front_right', namePt: 'Frente Direita do Casaco', nameEn: 'Front Right Jacket Panel', shape: 'curved', baseLengthCm: 62, baseWidthCm: 28, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_panel', namePt: 'Costas do Casaco', nameEn: 'Jacket Back Panel', shape: 'curved', baseLengthCm: 64, baseWidthCm: 50, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'sleeve_left', namePt: 'Manga Esquerda', nameEn: 'Left Sleeve', shape: 'curved', baseLengthCm: 58, baseWidthCm: 32, grainDirection: 'vertical', defaultUsability: 'medium' },
    { sectionType: 'sleeve_right', namePt: 'Manga Direita', nameEn: 'Right Sleeve', shape: 'curved', baseLengthCm: 58, baseWidthCm: 32, grainDirection: 'vertical', defaultUsability: 'medium' },
  ],
  coat: [
    { sectionType: 'front_left', namePt: 'Frente Esquerda do Sobretudo', nameEn: 'Front Left Coat Panel', shape: 'trapezoid', baseLengthCm: 102, baseWidthCm: 32, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'front_right', namePt: 'Frente Direita do Sobretudo', nameEn: 'Front Right Coat Panel', shape: 'trapezoid', baseLengthCm: 102, baseWidthCm: 32, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_panel', namePt: 'Costas do Sobretudo', nameEn: 'Coat Back Panel', shape: 'trapezoid', baseLengthCm: 105, baseWidthCm: 56, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'sleeve_left', namePt: 'Manga Esquerda', nameEn: 'Left Sleeve', shape: 'curved', baseLengthCm: 60, baseWidthCm: 36, grainDirection: 'vertical', defaultUsability: 'medium' },
    { sectionType: 'sleeve_right', namePt: 'Manga Direita', nameEn: 'Right Sleeve', shape: 'curved', baseLengthCm: 60, baseWidthCm: 36, grainDirection: 'vertical', defaultUsability: 'medium' },
  ],
  blouse: [
    { sectionType: 'front_panel', namePt: 'Frente da Blusa', nameEn: 'Blouse Front Panel', shape: 'curved', baseLengthCm: 58, baseWidthCm: 48, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_panel', namePt: 'Costas da Blusa', nameEn: 'Blouse Back Panel', shape: 'curved', baseLengthCm: 60, baseWidthCm: 48, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'sleeves', namePt: 'Mangas (Par)', nameEn: 'Sleeves (Pair)', shape: 'trapezoid', baseLengthCm: 54, baseWidthCm: 34, grainDirection: 'vertical', defaultUsability: 'medium' },
  ],
  top: [
    { sectionType: 'front_panel', namePt: 'Painel Frontal do Top', nameEn: 'Top Front Panel', shape: 'curved', baseLengthCm: 44, baseWidthCm: 42, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'back_panel', namePt: 'Painel Traseiro do Top', nameEn: 'Top Back Panel', shape: 'curved', baseLengthCm: 44, baseWidthCm: 42, grainDirection: 'vertical', defaultUsability: 'high' },
  ],
  corset: [
    { sectionType: 'front_busk_panels', namePt: 'Painéis Frontais Estruturados', nameEn: 'Structured Front Panels', shape: 'curved', baseLengthCm: 32, baseWidthCm: 38, grainDirection: 'vertical', defaultUsability: 'medium' },
    { sectionType: 'back_lacing_panels', namePt: 'Painéis Traseiros', nameEn: 'Back Panels', shape: 'curved', baseLengthCm: 30, baseWidthCm: 36, grainDirection: 'vertical', defaultUsability: 'medium' },
  ],
  other: [
    { sectionType: 'main_front', namePt: 'Painel Principal A', nameEn: 'Primary Panel A', shape: 'rectangle', baseLengthCm: 60, baseWidthCm: 45, grainDirection: 'vertical', defaultUsability: 'high' },
    { sectionType: 'main_back', namePt: 'Painel Principal B', nameEn: 'Primary Panel B', shape: 'rectangle', baseLengthCm: 60, baseWidthCm: 45, grainDirection: 'vertical', defaultUsability: 'high' },
  ],
};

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

  // Deduct seam allowance from each side (2 * 1.5 cm = 3 cm per axis)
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
 * Generates realistic multi-panel fabric breakdown for an existing garment.
 * Uses physical measurements when supplied; otherwise produces conservative AI-estimated panels
 * clearly labeled as 'ai_estimated' (never pretending commercial size is an exact measurement).
 */
export function decomposeGarmentPanels(params: {
  garmentId: string;
  garmentName: string;
  category: GarmentCategory;
  commercialSize: Garment['commercialSize'];
  fabricType: FabricType;
  mainColor: string;
  mainColorHex: string;
  stretch: StretchLevel;
  condition: GarmentCondition;
  lengthCm?: number;
  widthCm?: number;
  provenance: DataProvenance;
  language?: 'pt-PT' | 'en';
}): RecoveredPanel[] {
  const templates = CATEGORY_PANEL_TEMPLATES[params.category] ?? CATEGORY_PANEL_TEMPLATES.other;
  const sizeMult = SIZE_ESTIMATE_MULTIPLIER[params.commercialSize] ?? 1.0;
  const baseDamage = Math.round((CONDITION_LOSS_FACTOR[params.condition] ?? 0.1) * 100);

  // If user gave physical garment length/width, scale proportionally to the primary panel
  const primaryTemplate = templates[0];
  const lengthScale =
    params.lengthCm && params.lengthCm > 15 && primaryTemplate
      ? params.lengthCm / primaryTemplate.baseLengthCm
      : sizeMult;
  const widthScale =
    params.widthCm && params.widthCm > 15 && primaryTemplate
      ? params.widthCm / (primaryTemplate.baseWidthCm * (params.category === 'jeans' || params.category === 'trousers' ? 1.8 : 1.0))
      : sizeMult;

  const clampedLengthScale = Math.min(1.6, Math.max(0.6, lengthScale));
  const clampedWidthScale = Math.min(1.6, Math.max(0.6, widthScale));

  return templates.map((tpl, idx) => {
    const lengthCm = Math.round(tpl.baseLengthCm * clampedLengthScale);
    const widthCm = Math.round(tpl.baseWidthCm * clampedWidthScale);
    const { grossAreaCm2, usableAreaCm2 } = calculatePanelUsableArea(
      lengthCm,
      widthCm,
      tpl.shape,
      baseDamage,
    );

    const usability: RecoveredPanel['usability'] =
      baseDamage >= 50
        ? 'unusable'
        : usableAreaCm2 < 350
          ? 'trim_only'
          : tpl.defaultUsability;

    return {
      id: `${params.garmentId}_panel_${idx + 1}`,
      garmentId: params.garmentId,
      garmentName: params.garmentName,
      name: params.language === 'en' ? tpl.nameEn : tpl.namePt,
      sectionType: tpl.sectionType,
      shape: tpl.shape,
      lengthCm,
      widthCm,
      grossAreaCm2,
      usableAreaCm2,
      material: params.fabricType,
      color: params.mainColor,
      colorHex: params.mainColorHex,
      grainDirection: tpl.grainDirection,
      stretch: params.stretch,
      damagePercent: baseDamage,
      usability,
      provenance: params.provenance,
      confirmedDisassembled: false,
    };
  });
}

/**
 * Computes the 4 separate textile recovery records required by specification:
 * 1. Original garment dimensions (gross area)
 * 2. Estimated recoverable fabric
 * 3. Confirmed recovered fabric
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
      if (panel.confirmedDisassembled || panel.provenance === 'physically_measured') {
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
export function detectMissingMeasurements(garment: Pick<Garment, 'category' | 'measurements' | 'weightGsm'>): string[] {
  const missing: string[] = [];
  if (!garment.measurements.lengthCm) missing.push('lengthCm');
  if (!garment.measurements.widthCm) missing.push('widthCm');
  if ((garment.category === 'jeans' || garment.category === 'trousers' || garment.category === 'skirt') && !garment.measurements.waistCm) {
    missing.push('waistCm');
  }
  if ((garment.category === 'shirt' || garment.category === 'sweater' || garment.category === 'jacket' || garment.category === 'coat') && !garment.measurements.chestCm) {
    missing.push('chestCm');
  }
  if (!garment.weightGsm) missing.push('weightGsm');
  return missing;
}

/**
 * Converts confirmed disassembled panels of a garment into Material Inventory items.
 */
export function createInventoryFromGarment(garment: Garment, ownerId: string, nowIso: string): MaterialInventoryItem[] {
  return garment.recoveredPanels
    .filter((p) => p.usability !== 'unusable' && p.usableAreaCm2 > 0)
    .map((panel) => ({
      id: `inv_${panel.id}`,
      ownerId,
      garmentId: garment.id,
      garmentName: garment.name,
      panelId: panel.id,
      panelName: panel.name,
      material: panel.material,
      color: panel.color,
      colorHex: panel.colorHex,
      lengthCm: panel.lengthCm,
      widthCm: panel.widthCm,
      grainDirection: panel.grainDirection,
      stretch: panel.stretch,
      totalAreaCm2: panel.usableAreaCm2,
      reservedAreaCm2: 0,
      consumedAreaCm2: 0,
      remainingAreaCm2: panel.usableAreaCm2,
      associatedProjectIds: [],
      provenance: panel.provenance,
      updatedAt: nowIso,
    }));
}

/**
 * Safely reserves or consumes material without double-counting.
 */
export function reserveMaterialInventory(
  item: MaterialInventoryItem,
  areaCm2: number,
  projectId: string,
  nowIso: string,
): MaterialInventoryItem {
  if (item.associatedProjectIds.includes(projectId)) {
    return item; // Prevent double-counting the same project
  }
  const reservable = Math.min(item.remainingAreaCm2, Math.max(0, Math.round(areaCm2)));
  return {
    ...item,
    reservedAreaCm2: item.reservedAreaCm2 + reservable,
    remainingAreaCm2: Math.max(0, item.totalAreaCm2 - item.consumedAreaCm2 - (item.reservedAreaCm2 + reservable)),
    associatedProjectIds: [...item.associatedProjectIds, projectId],
    updatedAt: nowIso,
  };
}

export function consumeReservedInventory(
  item: MaterialInventoryItem,
  areaCm2: number,
  nowIso: string,
): MaterialInventoryItem {
  const toConsume = Math.min(item.totalAreaCm2 - item.consumedAreaCm2, Math.max(0, Math.round(areaCm2)));
  const releasedReserved = Math.min(item.reservedAreaCm2, toConsume);
  const newReserved = item.reservedAreaCm2 - releasedReserved;
  const newConsumed = item.consumedAreaCm2 + toConsume;
  return {
    ...item,
    reservedAreaCm2: newReserved,
    consumedAreaCm2: newConsumed,
    remainingAreaCm2: Math.max(0, item.totalAreaCm2 - newConsumed - newReserved),
    updatedAt: nowIso,
  };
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
  };
  const mult = thickness === 'light' ? 0.78 : thickness === 'heavy' ? 1.25 : 1.0;
  return Math.round((base[fabricType] ?? 200) * mult);
}

export function cm2ToM2(areaCm2: number): number {
  return Number((areaCm2 / 10000).toFixed(2));
}
