import type {
  BodyMeasurements,
  DamageRegion,
  FabricType,
  GarmentCategory,
  GarmentCondition,
  Language,
  PanelComponentLocation,
  PanelUsabilityClassification,
  RecoveredPanel,
  StretchLevel,
  TargetGarmentCategory,
} from '../types/studio';
import {
  CATEGORY_LAYER_EASE_CM,
  EUROPEAN_SIZING_PROFILES,
  FIT_EASE_ALLOWANCES_CM,
  getBrandAdjustmentFactor,
  resolveReferenceBody,
  SOURCE_CATEGORY_CONSTRUCTION_META,
  type ExtendedCommercialSize,
  type SizingProfileId,
  type TargetFitOption,
} from '../data/sizeStandards';
import {
  normalizePanelUsability,
  parseLocalizedDamageFromNotes,
  recalculateRecoveredPanel,
} from './panelGeometry';

export type EstimateConfidence = 'low' | 'medium' | 'higher';

export interface FabricRecoveryRangeEstimate {
  grossAreaCm2: number;
  expectedUsableCm2: number;
  usableMinCm2: number;
  usableMaxCm2: number;
  damagedAreaCm2: number;
  seamAndCuttingLossCm2: number;
  confidence: EstimateConfidence;
  confidenceReasonPt: string;
  confidenceReasonEn: string;
  profileId: SizingProfileId;
  profileVersion: string;
  euNumericRef: string;
  isRangeEstimate: boolean;
  summaryPt: string;
  summaryEn: string;
}

export interface RequiredTargetPanelSpec {
  id: string;
  namePt: string;
  nameEn: string;
  quantity: number;
  widthCm: number;
  heightCm: number;
  seamAllowanceCm: number;
  grainDirection: RecoveredPanel['grainDirection'];
  componentRole: 'structural_panel' | 'small_detail';
  areaCm2: number;
}

export interface TargetGarmentRequirementEstimate {
  targetCategory: TargetGarmentCategory;
  targetSize: ExtendedCommercialSize;
  profileId: SizingProfileId;
  profileVersion: string;
  fit: TargetFitOption;
  usedPersonalBodyMeasurements: boolean;
  isUnknownTargetSize: boolean;
  finishedBustOrChestCm: number;
  finishedWaistCm: number;
  finishedHipsCm: number;
  finishedLengthCm: number;
  requiredPanels: RequiredTargetPanelSpec[];
  minContinuousPanelLengthCm: number;
  minContinuousPanelWidthCm: number;
  requiredAreaMinCm2: number;
  requiredAreaMaxCm2: number;
  explanationPt: string;
  explanationEn: string;
}

interface CategoryPanelSpec {
  sectionType: string;
  namePt: string;
  nameEn: string;
  location: PanelComponentLocation;
  shape: RecoveredPanel['shape'];
  grainDirection: RecoveredPanel['grainDirection'];
  defaultUsability: RecoveredPanel['usability'];
  existingSeams?: string[];
  hemmedEdges?: string[];
  /** True for parts naturally exposed to friction/wear when garment condition is 'fair' or 'worn' */
  highWearZone?: boolean;
  computeDims: (b: {
    chest: number;
    waist: number;
    hips: number;
    shoulder: number;
    height: number;
    sleeve: number;
    inseam: number;
    scale: number;
  }) => { lengthCm: number; widthCm: number };
}

/**
 * Category-specific garment component decomposition grounded in real garment construction.
 * Never fabricates non-existent components (e.g., never adds jacket lapels to a T-shirt).
 * Each component is evaluated individually for contour, dismantling margin, localized damage,
 * and 4-tier usability (full_panel / partial_use / details_only / unusable).
 */
const CATEGORY_TEMPLATES: Record<GarmentCategory, CategoryPanelSpec[]> = {
  tshirt: [
    {
      sectionType: 'front_body',
      namePt: 'Corpo Frontal (T-shirt)',
      nameEn: 'Front Body (T-shirt)',
      location: 'front',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      existingSeams: ['ombros', 'laterais', 'cavas', 'decote'],
      hemmedEdges: ['bainha inferior'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.38 * b.scale),
        widthCm: Math.round(((b.chest + 8) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'back_body',
      namePt: 'Corpo Traseiro (T-shirt)',
      nameEn: 'Back Body (T-shirt)',
      location: 'back',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      existingSeams: ['ombros', 'laterais', 'cavas', 'decote'],
      hemmedEdges: ['bainha inferior'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.39 * b.scale),
        widthCm: Math.round(((b.chest + 8) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda (curta)',
      nameEn: 'Left Sleeve (short)',
      location: 'left_sleeve',
      shape: 'curved',
      grainDirection: 'knit_course',
      defaultUsability: 'trim_only',
      existingSeams: ['cava', 'costura inferior'],
      hemmedEdges: ['bainha da manga'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.34 * b.scale),
        widthCm: Math.round(b.chest * 0.34 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita (curta)',
      nameEn: 'Right Sleeve (short)',
      location: 'right_sleeve',
      shape: 'curved',
      grainDirection: 'knit_course',
      defaultUsability: 'trim_only',
      existingSeams: ['cava', 'costura inferior'],
      hemmedEdges: ['bainha da manga'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.34 * b.scale),
        widthCm: Math.round(b.chest * 0.34 * b.scale),
      }),
    },
    {
      sectionType: 'neckband',
      namePt: 'Gola / Canelado Decote',
      nameEn: 'Neckband / Ribbing',
      location: 'neckline',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'trim_only',
      existingSeams: ['costura de união do decote'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.chest * 0.46 * b.scale),
        widthCm: 5,
      }),
    },
    {
      sectionType: 'hem_band',
      namePt: 'Faixa de Bainha Inferior',
      nameEn: 'Lower Hem Trim Band',
      location: 'hem',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'trim_only',
      hemmedEdges: ['pesponto duplo'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round((b.chest + 8) * b.scale),
        widthCm: 5,
      }),
    },
  ],
  jeans: [
    {
      sectionType: 'front_leg_left',
      namePt: 'Perna Frontal Esquerda',
      nameEn: 'Left Front Leg',
      location: 'leg_front_left',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura exterior', 'entreperna', 'gancho', 'bolso'],
      hemmedEdges: ['bainha inferior'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 18) * b.scale),
        widthCm: Math.round(b.hips * 0.255 * b.scale),
      }),
    },
    {
      sectionType: 'front_leg_right',
      namePt: 'Perna Frontal Direita',
      nameEn: 'Right Front Leg',
      location: 'leg_front_right',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura exterior', 'entreperna', 'gancho', 'bolso'],
      hemmedEdges: ['bainha inferior'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 18) * b.scale),
        widthCm: Math.round(b.hips * 0.255 * b.scale),
      }),
    },
    {
      sectionType: 'back_leg_left',
      namePt: 'Perna Traseira Esquerda',
      nameEn: 'Left Back Leg',
      location: 'leg_back_left',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura exterior', 'entreperna', 'canga traseira'],
      hemmedEdges: ['bainha inferior'],
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 22) * b.scale),
        widthCm: Math.round(b.hips * 0.285 * b.scale),
      }),
    },
    {
      sectionType: 'back_leg_right',
      namePt: 'Perna Traseira Direita',
      nameEn: 'Right Back Leg',
      location: 'leg_back_right',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura exterior', 'entreperna', 'canga traseira'],
      hemmedEdges: ['bainha inferior'],
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 22) * b.scale),
        widthCm: Math.round(b.hips * 0.285 * b.scale),
      }),
    },
    {
      sectionType: 'waistband',
      namePt: 'Cós Estruturado',
      nameEn: 'Structured Waistband',
      location: 'waist',
      shape: 'rectangle',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      existingSeams: ['cós', 'presilhas'],
      computeDims: (b) => ({
        lengthCm: Math.round((b.waist + 6) * b.scale),
        widthCm: 8,
      }),
    },
    {
      sectionType: 'front_pockets',
      namePt: 'Bolsos Frontais e Forros',
      nameEn: 'Front Pockets & Pocket Bags',
      location: 'pocket',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      existingSeams: ['rebites', 'pesponto de bolso'],
      computeDims: () => ({ lengthCm: 16, widthCm: 24 }),
    },
    {
      sectionType: 'back_pockets',
      namePt: 'Bolsos Traseiros',
      nameEn: 'Back Patch Pockets',
      location: 'pocket',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      existingSeams: ['pesponto duplo traseiro'],
      computeDims: () => ({ lengthCm: 16, widthCm: 28 }),
    },
    {
      sectionType: 'back_yoke',
      namePt: 'Canga Traseira (Yoke)',
      nameEn: 'Back Yoke',
      location: 'back',
      shape: 'trapezoid',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      existingSeams: ['costura rebatida dupla'],
      computeDims: (b) => ({ lengthCm: Math.round(b.waist * 0.48 * b.scale), widthCm: 11 }),
    },
    {
      sectionType: 'fly_trim',
      namePt: 'Braguilha e Presilhas',
      nameEn: 'Fly Shield & Belt Loops',
      location: 'placket_cuff',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      existingSeams: ['fecho de braguilha'],
      computeDims: () => ({ lengthCm: 18, widthCm: 8 }),
    },
  ],
  trousers: [
    {
      sectionType: 'front_leg_left',
      namePt: 'Perna Frontal Esquerda',
      nameEn: 'Left Front Leg',
      location: 'leg_front_left',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura exterior', 'entreperna', 'pinças'],
      hemmedEdges: ['bainha inferior'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 20) * b.scale),
        widthCm: Math.round(b.hips * 0.265 * b.scale),
      }),
    },
    {
      sectionType: 'front_leg_right',
      namePt: 'Perna Frontal Direita',
      nameEn: 'Right Front Leg',
      location: 'leg_front_right',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura exterior', 'entreperna', 'pinças'],
      hemmedEdges: ['bainha inferior'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 20) * b.scale),
        widthCm: Math.round(b.hips * 0.265 * b.scale),
      }),
    },
    {
      sectionType: 'back_leg_left',
      namePt: 'Perna Traseira Esquerda',
      nameEn: 'Left Back Leg',
      location: 'leg_back_left',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura exterior', 'entreperna', 'gancho traseiro'],
      hemmedEdges: ['bainha inferior'],
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 24) * b.scale),
        widthCm: Math.round(b.hips * 0.295 * b.scale),
      }),
    },
    {
      sectionType: 'back_leg_right',
      namePt: 'Perna Traseira Direita',
      nameEn: 'Right Back Leg',
      location: 'leg_back_right',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura exterior', 'entreperna', 'gancho traseiro'],
      hemmedEdges: ['bainha inferior'],
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 24) * b.scale),
        widthCm: Math.round(b.hips * 0.295 * b.scale),
      }),
    },
    {
      sectionType: 'waistband',
      namePt: 'Cós de Alfaiataria',
      nameEn: 'Tailored Waistband',
      location: 'waist',
      shape: 'rectangle',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      existingSeams: ['cós entretelado'],
      computeDims: (b) => ({ lengthCm: Math.round((b.waist + 6) * b.scale), widthCm: 8 }),
    },
    {
      sectionType: 'pockets',
      namePt: 'Bolsos e Vistas de Bolso',
      nameEn: 'Pocket Bags & Welts',
      location: 'pocket',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: () => ({ lengthCm: 17, widthCm: 24 }),
    },
    {
      sectionType: 'fly_trim',
      namePt: 'Vista de Fecho / Braguilha',
      nameEn: 'Fly Facing & Closure Trim',
      location: 'placket_cuff',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: () => ({ lengthCm: 18, widthCm: 7 }),
    },
  ],
  shirt: [
    {
      sectionType: 'front_left',
      namePt: 'Frente Esquerda (com Carcela)',
      nameEn: 'Front Left Panel (with Placket)',
      location: 'front',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['carcela frontal', 'ombro', 'lateral', 'cava'],
      hemmedEdges: ['bainha curva'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.41 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'front_right',
      namePt: 'Frente Direita (com Carcela)',
      nameEn: 'Front Right Panel (with Placket)',
      location: 'front',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['carcela de botões', 'ombro', 'lateral', 'cava'],
      hemmedEdges: ['bainha curva'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.41 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Painel das Costas',
      nameEn: 'Back Panel',
      location: 'back',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['encaixe/canga ombros', 'laterais', 'cavas'],
      hemmedEdges: ['bainha curva'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.43 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda (comprida)',
      nameEn: 'Left Sleeve (long)',
      location: 'left_sleeve',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['cava', 'costura inferior', 'abertura punho'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.96 * b.scale),
        widthCm: Math.round(b.chest * 0.36 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita (comprida)',
      nameEn: 'Right Sleeve (long)',
      location: 'right_sleeve',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['cava', 'costura inferior', 'abertura punho'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.96 * b.scale),
        widthCm: Math.round(b.chest * 0.36 * b.scale),
      }),
    },
    {
      sectionType: 'collar',
      namePt: 'Colarinho e Pé de Gola',
      nameEn: 'Collar & Collar Stand',
      location: 'neckline',
      shape: 'curved',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      highWearZone: true,
      computeDims: (b) => ({ lengthCm: Math.round(b.shoulder * 0.96 * b.scale), widthCm: 10 }),
    },
    {
      sectionType: 'cuffs_plackets',
      namePt: 'Punhos e Carcelas',
      nameEn: 'Cuffs & Sleeve Plackets',
      location: 'placket_cuff',
      shape: 'rectangle',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      highWearZone: true,
      computeDims: (b) => ({ lengthCm: Math.round(b.shoulder * 0.72 * b.scale), widthCm: 9 }),
    },
    {
      sectionType: 'chest_pocket',
      namePt: 'Bolso de Peito (se presente)',
      nameEn: 'Chest Pocket (if present)',
      location: 'pocket',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: () => ({ lengthCm: 14, widthCm: 12 }),
    },
  ],
  skirt: [
    {
      sectionType: 'front_panel',
      namePt: 'Painel Frontal da Saia',
      nameEn: 'Front Skirt Panel',
      location: 'front',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['laterais', 'cintura'],
      hemmedEdges: ['bainha inferior'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.42 * b.scale),
        widthCm: Math.round(b.hips * 0.62 * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Painel Traseiro da Saia',
      nameEn: 'Back Skirt Panel',
      location: 'back',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['laterais', 'fecho traseiro', 'cintura'],
      hemmedEdges: ['bainha inferior'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.42 * b.scale),
        widthCm: Math.round(b.hips * 0.62 * b.scale),
      }),
    },
    {
      sectionType: 'waistband',
      namePt: 'Cós da Saia',
      nameEn: 'Skirt Waistband',
      location: 'waist',
      shape: 'rectangle',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({ lengthCm: Math.round((b.waist + 4) * b.scale), widthCm: 7 }),
    },
  ],
  dress: [
    {
      sectionType: 'front_bodice',
      namePt: 'Corpete Frontal',
      nameEn: 'Front Bodice',
      location: 'front',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['ombros', 'laterais', 'cintura', 'pinças'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.25 * b.scale),
        widthCm: Math.round(((b.chest + 6) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'back_bodice',
      namePt: 'Corpete Traseiro',
      nameEn: 'Back Bodice',
      location: 'back',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['fecho traseiro', 'ombros', 'laterais', 'cintura'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.25 * b.scale),
        widthCm: Math.round(((b.chest + 4) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'skirt_front',
      namePt: 'Saia Frontal',
      nameEn: 'Front Skirt',
      location: 'front',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['cintura', 'laterais'],
      hemmedEdges: ['bainha inferior'],
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.44 * b.scale),
        widthCm: Math.round(b.hips * 0.68 * b.scale),
      }),
    },
    {
      sectionType: 'skirt_back',
      namePt: 'Saia Traseira',
      nameEn: 'Back Skirt',
      location: 'back',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['cintura', 'laterais', 'fecho traseiro'],
      hemmedEdges: ['bainha inferior'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.44 * b.scale),
        widthCm: Math.round(b.hips * 0.68 * b.scale),
      }),
    },
    {
      sectionType: 'sleeves_straps',
      namePt: 'Mangas / Alças (se aplicável)',
      nameEn: 'Sleeves / Straps (if present)',
      location: 'left_sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.32 * b.scale),
        widthCm: Math.round(b.chest * 0.26 * b.scale),
      }),
    },
    {
      sectionType: 'waist_section',
      namePt: 'Faixa / Cinto de Cintura',
      nameEn: 'Waist Band / Tie Section',
      location: 'waist',
      shape: 'rectangle',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({
        lengthCm: Math.round((b.waist + 6) * b.scale),
        widthCm: 8,
      }),
    },
    {
      sectionType: 'lining_facings',
      namePt: 'Forro / Vistas Interiores',
      nameEn: 'Lining & Interior Facings',
      location: 'interior',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.16 * b.scale),
        widthCm: Math.round(b.chest * 0.44 * b.scale),
      }),
    },
  ],
  sweater: [
    {
      sectionType: 'front_knit',
      namePt: 'Painel Frontal de Malha',
      nameEn: 'Front Knit Panel',
      location: 'front',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      existingSeams: ['ombros', 'laterais', 'cavas'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.37 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'back_knit',
      namePt: 'Painel Traseiro de Malha',
      nameEn: 'Back Knit Panel',
      location: 'back',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      existingSeams: ['ombros', 'laterais', 'cavas'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.37 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda de Malha',
      nameEn: 'Left Knit Sleeve',
      location: 'left_sleeve',
      shape: 'trapezoid',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.94 * b.scale),
        widthCm: Math.round(b.chest * 0.34 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita de Malha',
      nameEn: 'Right Knit Sleeve',
      location: 'right_sleeve',
      shape: 'trapezoid',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.94 * b.scale),
        widthCm: Math.round(b.chest * 0.34 * b.scale),
      }),
    },
    {
      sectionType: 'rib_trims',
      namePt: 'Canelados (Gola, Punhos e Cós)',
      nameEn: 'Ribbed Trims (Collar, Cuffs & Hem)',
      location: 'neckline',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'trim_only',
      highWearZone: true,
      computeDims: (b) => ({ lengthCm: Math.round(b.chest * 0.52), widthCm: 8 }),
    },
  ],
  jacket: [
    {
      sectionType: 'front_left',
      namePt: 'Frente Esquerda do Casaco',
      nameEn: 'Front Left Jacket Panel',
      location: 'front',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['recorte princesa', 'ombro', 'lateral', 'fecho/botões'],
      hemmedEdges: ['bainha forrada'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.38 * b.scale),
        widthCm: Math.round(((b.chest + 14) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'front_right',
      namePt: 'Frente Direita do Casaco',
      nameEn: 'Front Right Jacket Panel',
      location: 'front',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['recorte princesa', 'ombro', 'lateral', 'fecho/botões'],
      hemmedEdges: ['bainha forrada'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.38 * b.scale),
        widthCm: Math.round(((b.chest + 14) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Costas do Casaco',
      nameEn: 'Jacket Back Panel',
      location: 'back',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura central costas', 'laterais', 'ombros'],
      hemmedEdges: ['bainha forrada'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.39 * b.scale),
        widthCm: Math.round(((b.chest + 14) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda',
      nameEn: 'Left Sleeve',
      location: 'left_sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.96 * b.scale),
        widthCm: Math.round(b.chest * 0.35 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita',
      nameEn: 'Right Sleeve',
      location: 'right_sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.96 * b.scale),
        widthCm: Math.round(b.chest * 0.35 * b.scale),
      }),
    },
    {
      sectionType: 'collar_lapel',
      namePt: 'Gola e Lapelas',
      nameEn: 'Collar & Lapels',
      location: 'neckline',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({ lengthCm: Math.round(b.shoulder * 0.9 * b.scale), widthCm: 12 }),
    },
    {
      sectionType: 'pockets_flaps',
      namePt: 'Bolsos e Abas de Bolso',
      nameEn: 'Pockets & Pocket Flaps',
      location: 'pocket',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: () => ({ lengthCm: 16, widthCm: 28 }),
    },
    {
      sectionType: 'lining_facings',
      namePt: 'Forro e Vistas Interiores',
      nameEn: 'Interior Lining & Facings',
      location: 'interior',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.24 * b.scale),
        widthCm: Math.round(b.chest * 0.35 * b.scale),
      }),
    },
  ],
  coat: [
    {
      sectionType: 'front_left',
      namePt: 'Frente Esquerda do Sobretudo',
      nameEn: 'Front Left Coat Panel',
      location: 'front',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['ombro', 'lateral', 'carcela frontal'],
      hemmedEdges: ['bainha forrada'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.61 * b.scale),
        widthCm: Math.round(((b.chest + 18) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'front_right',
      namePt: 'Frente Direita do Sobretudo',
      nameEn: 'Front Right Coat Panel',
      location: 'front',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['ombro', 'lateral', 'carcela frontal'],
      hemmedEdges: ['bainha forrada'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.61 * b.scale),
        widthCm: Math.round(((b.chest + 18) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Costas do Sobretudo',
      nameEn: 'Coat Back Panel',
      location: 'back',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      existingSeams: ['costura central costas', 'abertura traseira'],
      hemmedEdges: ['bainha forrada'],
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.63 * b.scale),
        widthCm: Math.round(((b.chest + 18) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda',
      nameEn: 'Left Sleeve',
      location: 'left_sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.98 * b.scale),
        widthCm: Math.round(b.chest * 0.38 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita',
      nameEn: 'Right Sleeve',
      location: 'right_sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.98 * b.scale),
        widthCm: Math.round(b.chest * 0.38 * b.scale),
      }),
    },
    {
      sectionType: 'collar_lapel',
      namePt: 'Gola e Lapelas do Sobretudo',
      nameEn: 'Coat Collar & Lapels',
      location: 'neckline',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({ lengthCm: Math.round(b.shoulder * 0.95 * b.scale), widthCm: 14 }),
    },
    {
      sectionType: 'pockets_flaps',
      namePt: 'Bolsos e Abas',
      nameEn: 'Pockets & Flaps',
      location: 'pocket',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: () => ({ lengthCm: 18, widthCm: 30 }),
    },
    {
      sectionType: 'lining_facings',
      namePt: 'Forro Interior e Vistas',
      nameEn: 'Interior Lining & Facings',
      location: 'interior',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.32 * b.scale),
        widthCm: Math.round(b.chest * 0.38 * b.scale),
      }),
    },
  ],
  blouse: [
    {
      sectionType: 'front_panel',
      namePt: 'Frente da Blusa',
      nameEn: 'Blouse Front Panel',
      location: 'front',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.35 * b.scale),
        widthCm: Math.round(((b.chest + 8) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Costas da Blusa',
      nameEn: 'Blouse Back Panel',
      location: 'back',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.36 * b.scale),
        widthCm: Math.round(((b.chest + 8) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda',
      nameEn: 'Left Sleeve',
      location: 'left_sleeve',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.88 * b.scale),
        widthCm: Math.round(b.chest * 0.35 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita',
      nameEn: 'Right Sleeve',
      location: 'right_sleeve',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      highWearZone: true,
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.88 * b.scale),
        widthCm: Math.round(b.chest * 0.35 * b.scale),
      }),
    },
    {
      sectionType: 'collar',
      namePt: 'Gola / Acabamento Decote',
      nameEn: 'Collar / Neckline Trim',
      location: 'neckline',
      shape: 'curved',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({ lengthCm: Math.round(b.shoulder * 0.85 * b.scale), widthCm: 8 }),
    },
  ],
  top: [
    {
      sectionType: 'front_panel',
      namePt: 'Painel Frontal do Top',
      nameEn: 'Top Front Panel',
      location: 'front',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.27 * b.scale),
        widthCm: Math.round(((b.chest + 4) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Painel Traseiro do Top',
      nameEn: 'Top Back Panel',
      location: 'back',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.27 * b.scale),
        widthCm: Math.round(((b.chest + 4) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeves_straps',
      namePt: 'Alças / Acabamento Decote',
      nameEn: 'Straps / Neckline Trim',
      location: 'neckline',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: () => ({ lengthCm: 36, widthCm: 5 }),
    },
  ],
  corset: [
    {
      sectionType: 'front_busk_panels',
      namePt: 'Painéis Frontais Estruturados',
      nameEn: 'Structured Front Panels',
      location: 'front',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.19 * b.scale),
        widthCm: Math.round(b.waist * 0.52 * b.scale),
      }),
    },
    {
      sectionType: 'back_lacing_panels',
      namePt: 'Painéis Traseiros',
      nameEn: 'Back Panels',
      location: 'back',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.18 * b.scale),
        widthCm: Math.round(b.waist * 0.48 * b.scale),
      }),
    },
  ],
  fabric_remnant: [
    {
      sectionType: 'remnant_sheet',
      namePt: 'Retalho Principal de Tecido',
      nameEn: 'Main Fabric Remnant',
      location: 'other',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: () => ({ lengthCm: 100, widthCm: 75 }),
    },
  ],
  other: [
    {
      sectionType: 'main_front',
      namePt: 'Painel Principal A',
      nameEn: 'Primary Panel A',
      location: 'front',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.36 * b.scale),
        widthCm: Math.round(b.chest * 0.5 * b.scale),
      }),
    },
    {
      sectionType: 'main_back',
      namePt: 'Painel Principal B',
      nameEn: 'Primary Panel B',
      location: 'back',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.36 * b.scale),
        widthCm: Math.round(b.chest * 0.5 * b.scale),
      }),
    },
  ],
};

function inferStretchDirection(
  grainDirection: RecoveredPanel['grainDirection'],
  stretch: StretchLevel,
): RecoveredPanel['stretchDirection'] {
  if (stretch === 'none') return 'none';
  if (grainDirection === 'knit_course') return 'crosswise';
  if (stretch === 'high') return 'four_way';
  return 'crosswise';
}

/**
 * Generates category-specific recovered panel estimates with real 2D geometry,
 * component-specific dismantling margins, localized damage evaluation (NEVER uniform across
 * unrelated panels), 4-tier individual usability classification, and realistic recovery range.
 *
 * STRICT PROVENANCE RULE:
 * - Standard size-based estimates -> 'standard_size_estimate'
 * - General flat garment dimensions supplied by user -> 'user_reported_garment' (NEVER 'physically_measured')
 * - Only individually measured panels explicitly supplied by user may be marked 'physically_measured'
 */
export function estimateSourceGarmentRecovery(params: {
  garmentId: string;
  garmentName: string;
  category: GarmentCategory;
  commercialSize: ExtendedCommercialSize;
  sizingProfile?: SizingProfileId;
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
  language?: Language;
}): {
  panels: RecoveredPanel[];
  range: FabricRecoveryRangeEstimate;
} {
  const profileId: SizingProfileId = params.sizingProfile ?? 'womenswear';
  const { body, isExactSizeMatch, isUnknownSize, uncertaintyBand, profile } = resolveReferenceBody(
    params.commercialSize,
    profileId,
  );
  const brandAdj = getBrandAdjustmentFactor(params.brand);
  const templates = CATEGORY_TEMPLATES[params.category] ?? CATEGORY_TEMPLATES.other;
  const meta = SOURCE_CATEGORY_CONSTRUCTION_META[params.category] ?? SOURCE_CATEGORY_CONSTRUCTION_META.other;

  const hasUserLength = Boolean(params.lengthCm && params.lengthCm > 15);
  const hasUserWidth = Boolean(params.widthCm && params.widthCm > 15);
  const hasUserFlatDims = hasUserLength && hasUserWidth;

  const buildDimInput = (ref: typeof body) => ({
    chest: ref.bustOrChestCm,
    waist: ref.waistCm,
    hips: ref.hipsCm,
    shoulder: ref.shoulderWidthCm,
    height: ref.heightCm,
    sleeve: ref.sleeveLengthCm,
    inseam: ref.inseamCm,
    scale: brandAdj.scale,
  });

  const dimInput = buildDimInput(body);

  const baselinePrimary = templates[0].computeDims(dimInput);
  const lengthScale = hasUserLength
    ? Math.min(1.65, Math.max(0.55, params.lengthCm! / Math.max(15, baselinePrimary.lengthCm)))
    : 1.0;
  const widthScale = hasUserWidth
    ? Math.min(
        1.65,
        Math.max(
          0.55,
          params.widthCm! /
            Math.max(
              15,
              baselinePrimary.widthCm * (params.category === 'jeans' || params.category === 'trousers' ? 1.8 : 1.0),
            ),
        ),
      )
    : 1.0;

  // NEVER mark derived whole-garment panels as 'physically_measured'!
  const derivedProvenance: RecoveredPanel['provenance'] = hasUserFlatDims
    ? 'user_reported_garment'
    : params.hasAiAnalysis
      ? 'ai_estimated'
      : 'standard_size_estimate';

  const scaledDims = templates.map((tpl) => {
    const baseDims = tpl.computeDims(dimInput);
    return {
      sectionType: tpl.sectionType,
      lengthCm: Math.max(4, Math.round(baseDims.lengthCm * lengthScale)),
      widthCm: Math.max(4, Math.round(baseDims.widthCm * widthScale)),
    };
  });

  // Parse localized damage clues from visibleDamage / stains so ONLY mentioned components are affected
  const parsedLocalizedDamage = parseLocalizedDamageFromNotes({
    visibleDamage: params.visibleDamage,
    stains: params.stains,
    availableSections: scaledDims,
  });

  const hasExplicitLocalizedNotes =
    Object.keys(parsedLocalizedDamage).length > 0 ||
    Boolean(params.panelDamageOverrides && Object.keys(params.panelDamageOverrides).length > 0);

  const panels: RecoveredPanel[] = templates.map((tpl, idx) => {
    const dims = scaledDims[idx];
    const explicitRegions =
      params.panelDamageOverrides?.[tpl.sectionType] ??
      parsedLocalizedDamage[tpl.sectionType] ??
      [];

    // Condition wear is NEVER applied uniformly to intact unrelated panels:
    // - If localized damage was specified, unrelated intact panels remain at 0% damage.
    // - If garment condition is 'fair' or 'worn' with NO specific component notes,
    //   apply realistic wear ONLY to high-friction components (knees/hems/sleeves/collars).
    let panelDamagePercent = 0;
    if (explicitRegions.length === 0 && !hasExplicitLocalizedNotes) {
      if (params.condition === 'worn' && tpl.highWearZone) {
        panelDamagePercent = 24;
      } else if (params.condition === 'fair' && tpl.highWearZone) {
        panelDamagePercent = 14;
      }
    }

    const stretchDirection = inferStretchDirection(tpl.grainDirection, params.stretch);
    const rotationRestricted =
      tpl.grainDirection === 'knit_course' ||
      stretchDirection === 'crosswise' ||
      stretchDirection === 'lengthwise';

    const basePanel: RecoveredPanel = {
      id: `${params.garmentId}_panel_${idx + 1}`,
      garmentId: params.garmentId,
      garmentName: params.garmentName,
      name: params.language === 'en' ? tpl.nameEn : tpl.namePt,
      sectionType: tpl.sectionType,
      location: tpl.location,
      shape: tpl.shape,
      lengthCm: dims.lengthCm,
      widthCm: dims.widthCm,
      grossAreaCm2: dims.lengthCm * dims.widthCm,
      usableAreaCm2: 0,
      material: params.fabricType,
      color: params.mainColor,
      colorHex: params.mainColorHex,
      grainDirection: tpl.grainDirection,
      stretch: params.stretch,
      stretchDirection,
      rotationRestricted,
      existingSeams: tpl.existingSeams,
      hemmedEdges: tpl.hemmedEdges,
      damagePercent: panelDamagePercent,
      damageRegions: explicitRegions,
      usability: tpl.defaultUsability,
      provenance: derivedProvenance,
      confirmedDisassembled: false,
    };

    const explicitUsability = params.panelUsabilityOverrides?.[tpl.sectionType];

    return recalculateRecoveredPanel(basePanel, {
      damageRegions: explicitRegions,
      damagePercent: panelDamagePercent,
      usabilityClassification: explicitUsability,
      userOverriddenUsability: Boolean(explicitUsability),
      provenance: derivedProvenance,
      language: params.language,
    });
  });

  // Structural usable area ONLY counts full_panel + valid subregions of partial_use
  // (details_only is tracked separately and unusable contributes 0).
  const grossAreaCm2 = panels.reduce((sum, p) => sum + p.grossAreaCm2, 0);
  const fullPanelUsableCm2 = panels.reduce((sum, p) => {
    const tier = normalizePanelUsability(p);
    return tier === 'full_panel' || tier === 'partial_use' ? sum + p.usableAreaCm2 : sum;
  }, 0);
  const detailsOnlyUsableCm2 = panels.reduce((sum, p) => {
    const tier = normalizePanelUsability(p);
    return tier === 'details_only' ? sum + p.usableAreaCm2 : sum;
  }, 0);

  const expectedUsableCm2 = fullPanelUsableCm2;
  const damagedAreaCm2 = panels.reduce((sum, p) => sum + (p.excludedDamageAreaCm2 ?? 0), 0);
  const seamAndCuttingLossCm2 = panels.reduce(
    (sum, p) => sum + (p.dismantlingLossCm2 ?? 0) + (p.cuttingLossCm2 ?? 0),
    0,
  );

  // Determine honest variance band & confidence based on actual information quality.
  let usableMinCm2: number;
  let usableMaxCm2: number;

  if (expectedUsableCm2 === 0) {
    usableMinCm2 = 0;
    usableMaxCm2 = 0;
  } else if (isUnknownSize && uncertaintyBand && !hasUserFlatDims) {
    const minDimInput = buildDimInput(uncertaintyBand.minBody);
    const maxDimInput = buildDimInput(uncertaintyBand.maxBody);

    const computeStructuralAtBody = (inp: typeof dimInput) =>
      templates.reduce((sum, tpl) => {
        const d = tpl.computeDims(inp);
        const rec = recalculateRecoveredPanel({
          id: 'tmp',
          garmentId: params.garmentId,
          garmentName: params.garmentName,
          name: tpl.namePt,
          sectionType: tpl.sectionType,
          shape: tpl.shape,
          lengthCm: Math.max(4, Math.round(d.lengthCm * lengthScale)),
          widthCm: Math.max(4, Math.round(d.widthCm * widthScale)),
          grossAreaCm2: 0,
          usableAreaCm2: 0,
          material: params.fabricType,
          color: params.mainColor,
          colorHex: params.mainColorHex,
          grainDirection: tpl.grainDirection,
          stretch: params.stretch,
          damagePercent: 0,
          usability: tpl.defaultUsability,
          provenance: derivedProvenance,
          confirmedDisassembled: false,
        });
        const tier = normalizePanelUsability(rec);
        return tier === 'full_panel' || tier === 'partial_use' ? sum + rec.usableAreaCm2 : sum;
      }, 0);

    const minBodyUsable = computeStructuralAtBody(minDimInput);
    const maxBodyUsable = computeStructuralAtBody(maxDimInput);
    usableMinCm2 = Math.max(
      0,
      Math.min(Math.round(minBodyUsable * 0.82), Math.round(expectedUsableCm2 * 0.62)),
    );
    usableMaxCm2 = Math.max(
      Math.round(maxBodyUsable * 1.16),
      Math.round(expectedUsableCm2 * 1.4),
    );
  } else {
    let variance = meta.varianceBand;
    if (!isExactSizeMatch) variance += 0.14;
    if (params.fabricType === 'unknown') variance += 0.04;
    if (params.hasAiAnalysis) variance -= 0.03;
    if (brandAdj.matched) variance -= 0.02;
    if (hasUserFlatDims) variance -= 0.07;
    variance = Math.min(0.42, Math.max(0.08, variance));

    usableMinCm2 = Math.max(0, Math.round(expectedUsableCm2 * (1 - variance)));
    usableMaxCm2 = Math.round(expectedUsableCm2 * (1 + variance));
  }

  let confidence: EstimateConfidence = 'low';
  let confidenceReasonPt = '';
  let confidenceReasonEn = '';

  if (hasUserFlatDims && params.fabricType !== 'unknown') {
    confidence = 'higher';
    confidenceReasonPt =
      'Confiança mais elevada: baseada nas medidas gerais da peça informadas por si, decomposição por componentes e exclusão de margens de desmanche (ainda sem medição física individual de cada painel).';
    confidenceReasonEn =
      'Higher confidence: based on your reported flat garment measurements, component decomposition, and dismantling margins (individual disassembled panels are not yet physically measured).';
  } else if (isExactSizeMatch && (params.fabricType !== 'unknown' || params.hasAiAnalysis)) {
    confidence = 'medium';
    confidenceReasonPt = `Confiança média: estimativa por componente baseada na categoria, tamanho comercial ${params.commercialSize} (perfil ${profile.version}) e material. As medidas reais variam entre marcas.`;
    confidenceReasonEn = `Medium confidence: component-level estimate from category, commercial size ${params.commercialSize} (${profile.version}), and material. Actual dimensions vary across brands.`;
  } else if (isUnknownSize && !hasUserFlatDims) {
    confidence = 'low';
    confidenceReasonPt =
      'Confiança reduzida (tamanho comercial desconhecido): intervalo amplo calculado de S a XL (EU 36–46). Não assumimos tamanho M exato — meça a peça ou indique o tamanho da etiqueta.';
    confidenceReasonEn =
      'Low confidence (unknown commercial size): wide uncertainty interval spanning S to XL (EU 36–46). Exact size M is NOT assumed — measure the garment or enter its label size.';
  } else {
    confidence = 'low';
    confidenceReasonPt =
      'Confiança reduzida: tecido desconhecido ou peça irregular. Indique o tamanho comercial ou medidas opcionais para afinar a estimativa.';
    confidenceReasonEn =
      'Low confidence: unknown fabric or irregular remnant. Provide commercial size or optional measurements to refine this range.';
  }

  const minM2 = (usableMinCm2 / 10000).toFixed(2);
  const maxM2 = (usableMaxCm2 / 10000).toFixed(2);
  const detailsM2 = (detailsOnlyUsableCm2 / 10000).toFixed(2);
  const minM2Pt = minM2.replace('.', ',');
  const maxM2Pt = maxM2.replace('.', ',');
  const detailsM2Pt = detailsM2.replace('.', ',');

  return {
    panels,
    range: {
      grossAreaCm2,
      expectedUsableCm2,
      usableMinCm2,
      usableMaxCm2,
      damagedAreaCm2,
      seamAndCuttingLossCm2,
      confidence,
      confidenceReasonPt,
      confidenceReasonEn,
      profileId,
      profileVersion: profile.version,
      euNumericRef: isUnknownSize && !hasUserFlatDims ? 'S–XL (Incerto)' : body.euNumeric,
      isRangeEstimate: true,
      summaryPt:
        detailsOnlyUsableCm2 > 0
          ? `Painéis principais estimados: aprox. ${minM2Pt}–${maxM2Pt} m² (+ ${detailsM2Pt} m² apenas para detalhes)`
          : `Painéis principais estimados: aprox. ${minM2Pt}–${maxM2Pt} m²`,
      summaryEn:
        detailsOnlyUsableCm2 > 0
          ? `Estimated structural panels: approx. ${minM2}–${maxM2} m² (+ ${detailsM2} m² details only)`
          : `Estimated structural panels: approx. ${minM2}–${maxM2} m²`,
    },
  };
}

/**
 * Builds realistic category-specific required pattern panels for a target garment,
 * tagging structural panels vs. small details explicitly.
 */
function buildRequiredTargetPanels(params: {
  targetCategory: TargetGarmentCategory;
  finishedBustOrChestCm: number;
  finishedWaistCm: number;
  finishedHipsCm: number;
  finishedLengthCm: number;
  sleeveLengthCm: number;
  inseamCm: number;
}): RequiredTargetPanelSpec[] {
  const {
    targetCategory,
    finishedBustOrChestCm: chest,
    finishedWaistCm: waist,
    finishedHipsCm: hips,
    finishedLengthCm: len,
    sleeveLengthCm: sleeve,
    inseamCm: inseam,
  } = params;
  const sa = 1.5;

  const make = (
    id: string,
    namePt: string,
    nameEn: string,
    quantity: number,
    widthCm: number,
    heightCm: number,
    grainDirection: RecoveredPanel['grainDirection'] = 'vertical',
    componentRole: 'structural_panel' | 'small_detail' = 'structural_panel',
  ): RequiredTargetPanelSpec => {
    const w = Math.max(6, Math.round(widthCm));
    const h = Math.max(6, Math.round(heightCm));
    return {
      id,
      namePt,
      nameEn,
      quantity,
      widthCm: w,
      heightCm: h,
      seamAllowanceCm: sa,
      grainDirection,
      componentRole,
      areaCm2: Math.round((w + sa * 2) * (h + sa * 2) * quantity),
    };
  };

  switch (targetCategory) {
    case 'dress': {
      const bodiceH = Math.round(len * 0.36);
      const skirtH = Math.max(36, len - bodiceH);
      return [
        make('req_front_bodice', 'Corpete Frontal', 'Front Bodice', 1, chest * 0.52, bodiceH),
        make('req_back_bodice', 'Corpete Traseiro', 'Back Bodice', 2, chest * 0.27, bodiceH),
        make('req_skirt_front', 'Saia Frontal', 'Front Skirt Panel', 1, hips * 0.64, skirtH),
        make('req_skirt_back', 'Saia Traseira', 'Back Skirt Panel', 2, hips * 0.34, skirtH),
        make('req_facings', 'Vistas / Decote e Cós', 'Neckline Facings & Waist Band', 2, chest * 0.32, 10, 'horizontal', 'small_detail'),
      ];
    }
    case 'skirt':
      return [
        make('req_skirt_front', 'Painel Frontal da Saia', 'Front Skirt Panel', 1, hips * 0.58, len),
        make('req_skirt_back', 'Painel Traseiro da Saia', 'Back Skirt Panel', 2, hips * 0.31, len),
        make('req_waistband', 'Cós Estruturado', 'Waistband', 1, waist + 6, 9, 'horizontal', 'small_detail'),
      ];
    case 'trousers': {
      const legLen = Math.max(len, inseam + 22);
      return [
        make('req_front_legs', 'Pernas Frontais', 'Front Legs', 2, hips * 0.27, legLen),
        make('req_back_legs', 'Pernas Traseiras', 'Back Legs', 2, hips * 0.31, legLen + 3),
        make('req_waistband', 'Cós', 'Waistband', 1, waist + 8, 9, 'horizontal', 'small_detail'),
        make('req_pockets', 'Bolsos e Carcela', 'Pocket Bags & Fly Shield', 2, 16, 20, 'vertical', 'small_detail'),
      ];
    }
    case 'jacket':
      return [
        make('req_front_panels', 'Frentes do Casaco', 'Jacket Front Panels', 2, chest * 0.29, len),
        make('req_back_panel', 'Costas do Casaco', 'Jacket Back Panel', 1, chest * 0.54, len + 2),
        make('req_sleeves', 'Mangas Estruturadas', 'Structured Sleeves', 2, chest * 0.36, sleeve * 0.96),
        make('req_lapel_collar', 'Gola, Lapelas e Vistas', 'Collar, Lapels & Facings', 2, 14, len * 0.72, 'vertical', 'small_detail'),
      ];
    case 'coat':
      return [
        make('req_front_panels', 'Frentes do Sobretudo', 'Coat Front Panels', 2, chest * 0.31, len),
        make('req_back_panels', 'Costas do Sobretudo', 'Coat Back Panels', 2, chest * 0.29, len + 2),
        make('req_sleeves', 'Mangas de Sobretudo', 'Coat Sleeves', 2, chest * 0.38, sleeve),
        make('req_collar_facing', 'Gola e Vistas Frontais', 'Collar & Front Facings', 2, 16, len * 0.78, 'vertical', 'small_detail'),
      ];
    case 'shirt':
    case 'blouse':
      return [
        make('req_fronts', 'Frentes', 'Front Panels', 2, chest * 0.28, len),
        make('req_back', 'Costas', 'Back Panel', 1, chest * 0.54, len + 2),
        make('req_sleeves', 'Mangas', 'Sleeves', 2, chest * 0.34, sleeve * 0.94),
        make('req_collar_cuffs', 'Colarinho, Punhos e Carcela', 'Collar, Cuffs & Placket', 2, 30, 10, 'horizontal', 'small_detail'),
      ];
    case 'corset':
      return [
        make('req_center_front', 'Painéis Frontais Centrais', 'Center Front Panels', 2, waist * 0.16, len),
        make('req_side_panels', 'Painéis Laterais', 'Side Panels', 2, waist * 0.18, len - 2),
        make('req_back_panels', 'Painéis Traseiros', 'Back Lacing Panels', 2, waist * 0.17, len - 1),
      ];
    case 'two_piece': {
      const topH = Math.round(len * 0.42);
      const botH = Math.max(38, len - topH);
      return [
        make('req_top_front', 'Top Frontal', 'Top Front', 1, chest * 0.52, topH),
        make('req_top_back', 'Top Traseiro', 'Top Back', 1, chest * 0.52, topH),
        make('req_bottom_front', 'Saia/Calça Frontal', 'Bottom Front', 1, hips * 0.58, botH),
        make('req_bottom_back', 'Saia/Calça Traseira', 'Bottom Back', 2, hips * 0.31, botH),
      ];
    }
    case 'top':
    default:
      return [
        make('req_top_front', 'Painéis Frontais do Top', 'Front Top Panels', 2, chest * 0.25, len * 0.9),
        make('req_top_back', 'Painéis Traseiros do Top', 'Back Top Panels', 2, chest * 0.25, len * 0.92),
        make('req_facings', 'Vistas / Alças', 'Facings / Straps', 2, chest * 0.26, 9, 'horizontal', 'small_detail'),
      ];
  }
}

/**
 * Independently estimates target garment finished dimensions, required pattern panels,
 * and fabric requirement range from target commercial size + fit + optional personal body measurements.
 * Source garment sizes NEVER dictate target garment dimensions.
 */
export function estimateTargetGarmentRequirements(params: {
  targetCategory: TargetGarmentCategory;
  targetSize: ExtendedCommercialSize;
  profileId?: SizingProfileId;
  fit: TargetFitOption;
  length?: 'mini' | 'midi' | 'maxi' | 'cropped' | 'standard';
  bodyMeasurements?: BodyMeasurements;
}): TargetGarmentRequirementEstimate {
  const profileId: SizingProfileId = params.profileId ?? 'womenswear';
  const { body, isUnknownSize, profile } = resolveReferenceBody(params.targetSize, profileId);
  const fitEase = FIT_EASE_ALLOWANCES_CM[params.fit] ?? FIT_EASE_ALLOWANCES_CM.regular;
  const layerEase = CATEGORY_LAYER_EASE_CM[params.targetCategory] ?? 4;

  const bm = params.bodyMeasurements;
  const usedPersonalBodyMeasurements = Boolean(bm?.bustCm || bm?.waistCm || bm?.hipsCm);

  const baseChest = bm?.bustCm ?? body.bustOrChestCm;
  const baseWaist = bm?.waistCm ?? body.waistCm;
  const baseHips = bm?.hipsCm ?? body.hipsCm;
  const baseHeight = bm?.heightCm ?? body.heightCm;
  const baseSleeve = bm?.armLengthCm ?? body.sleeveLengthCm;
  const baseInseam = bm?.inseamCm ?? body.inseamCm;

  const finishedBustOrChestCm = Math.round(baseChest + fitEase.chestEaseCm + layerEase);
  const finishedWaistCm = Math.round(baseWaist + fitEase.waistEaseCm + Math.max(0, layerEase * 0.5));
  const finishedHipsCm = Math.round(baseHips + fitEase.hipEaseCm + Math.max(0, layerEase * 0.6));

  const lengthRatio: Record<TargetGarmentCategory, number> = {
    dress: params.length === 'mini' ? 0.52 : params.length === 'maxi' ? 0.78 : 0.64,
    skirt: params.length === 'mini' ? 0.27 : params.length === 'maxi' ? 0.56 : 0.42,
    trousers: params.length === 'cropped' ? 0.52 : 0.61,
    jacket: params.length === 'cropped' ? 0.29 : 0.39,
    coat: params.length === 'maxi' ? 0.7 : 0.6,
    shirt: params.length === 'cropped' ? 0.29 : 0.41,
    blouse: params.length === 'cropped' ? 0.28 : 0.37,
    top: params.length === 'cropped' ? 0.24 : 0.31,
    corset: 0.21,
    two_piece: 0.62,
    custom: 0.5,
  };

  const finishedLengthCm = Math.round(baseHeight * (lengthRatio[params.targetCategory] ?? 0.48));

  const requiredPanels = buildRequiredTargetPanels({
    targetCategory: params.targetCategory,
    finishedBustOrChestCm,
    finishedWaistCm,
    finishedHipsCm,
    finishedLengthCm,
    sleeveLengthCm: baseSleeve,
    inseamCm: baseInseam,
  });

  const panelSumAreaCm2 = requiredPanels.reduce((s, p) => s + p.areaCm2, 0);
  const minContinuousPanelLengthCm = requiredPanels.reduce((m, p) => Math.max(m, p.heightCm), 0);
  const minContinuousPanelWidthCm = requiredPanels.reduce((m, p) => Math.max(m, p.widthCm), 0);

  const lowFactor = isUnknownSize && !usedPersonalBodyMeasurements ? 0.88 : 1.06;
  const highFactor = isUnknownSize && !usedPersonalBodyMeasurements ? 1.44 : 1.26;
  const requiredAreaMinCm2 = Math.round(panelSumAreaCm2 * lowFactor);
  const requiredAreaMaxCm2 = Math.round(panelSumAreaCm2 * highFactor);

  const explanationPt = usedPersonalBodyMeasurements
    ? `Calculado com base nas suas medidas corporais pessoais + folga ${fitEase.labelPt.toLowerCase()} e ${requiredPanels.length} grupos de painéis necessários (perfil ${profile.version}).`
    : isUnknownSize
      ? `Tamanho alvo indefinido: intervalo amplo (S–XL, perfil ${profile.version}) sobre ${requiredPanels.length} grupos de painéis. Indique tamanho alvo ou medidas pessoais.`
      : `Calculado com base no tamanho alvo ${params.targetSize} (EU ${body.euNumeric}, perfil ${profile.version}) + folga ${fitEase.labelPt.toLowerCase()} sobre ${requiredPanels.length} grupos de painéis.`;

  const explanationEn = usedPersonalBodyMeasurements
    ? `Calculated from your personal body measurements + ${fitEase.labelEn.toLowerCase()} ease across ${requiredPanels.length} required panel groups (${profile.version}).`
    : isUnknownSize
      ? `Undefined target size: wide uncertainty band (S–XL, ${profile.version}) across ${requiredPanels.length} required panel groups. Provide target size or body measurements.`
      : `Calculated from target size ${params.targetSize} (EU ${body.euNumeric}, ${profile.version}) + ${fitEase.labelEn.toLowerCase()} ease across ${requiredPanels.length} required panel groups.`;

  return {
    targetCategory: params.targetCategory,
    targetSize: params.targetSize,
    profileId,
    profileVersion: profile.version,
    fit: params.fit,
    usedPersonalBodyMeasurements,
    isUnknownTargetSize: isUnknownSize && !usedPersonalBodyMeasurements,
    finishedBustOrChestCm,
    finishedWaistCm,
    finishedHipsCm,
    finishedLengthCm,
    requiredPanels,
    minContinuousPanelLengthCm,
    minContinuousPanelWidthCm,
    requiredAreaMinCm2,
    requiredAreaMaxCm2,
    explanationPt,
    explanationEn,
  };
}

export function listSizingProfiles() {
  return Object.values(EUROPEAN_SIZING_PROFILES);
}
