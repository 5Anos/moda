import type {
  BodyMeasurements,
  FabricType,
  GarmentCategory,
  GarmentCondition,
  Language,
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

export interface TargetGarmentRequirementEstimate {
  targetCategory: TargetGarmentCategory;
  targetSize: ExtendedCommercialSize;
  profileId: SizingProfileId;
  profileVersion: string;
  fit: TargetFitOption;
  usedPersonalBodyMeasurements: boolean;
  finishedBustOrChestCm: number;
  finishedWaistCm: number;
  finishedHipsCm: number;
  finishedLengthCm: number;
  requiredAreaMinCm2: number;
  requiredAreaMaxCm2: number;
  explanationPt: string;
  explanationEn: string;
}

const CONDITION_DAMAGE_PERCENT: Record<GarmentCondition, number> = {
  excellent: 5,
  good: 10,
  fair: 22,
  worn: 36,
};

const SEAM_ALLOWANCE_LOSS_RATIO = 0.16;

interface CategoryPanelSpec {
  sectionType: string;
  namePt: string;
  nameEn: string;
  shape: RecoveredPanel['shape'];
  grainDirection: RecoveredPanel['grainDirection'];
  defaultUsability: RecoveredPanel['usability'];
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
 * Category-specific garment panel construction templates grounded in reference body
 * measurements + realistic construction proportions (NOT a single generic rectangle).
 */
const CATEGORY_TEMPLATES: Record<GarmentCategory, CategoryPanelSpec[]> = {
  tshirt: [
    {
      sectionType: 'front_body',
      namePt: 'Corpo Frontal (T-shirt)',
      nameEn: 'Front Body (T-shirt)',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.38 * b.scale),
        widthCm: Math.round(((b.chest + 8) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'back_body',
      namePt: 'Corpo Traseiro (T-shirt)',
      nameEn: 'Back Body (T-shirt)',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.39 * b.scale),
        widthCm: Math.round(((b.chest + 8) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda',
      nameEn: 'Left Sleeve',
      shape: 'curved',
      grainDirection: 'knit_course',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.36 * b.scale),
        widthCm: Math.round(b.chest * 0.36 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita',
      nameEn: 'Right Sleeve',
      shape: 'curved',
      grainDirection: 'knit_course',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.36 * b.scale),
        widthCm: Math.round(b.chest * 0.36 * b.scale),
      }),
    },
    {
      sectionType: 'neckband',
      namePt: 'Gola / Acabamento Decote',
      nameEn: 'Neckband / Ribbing',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({
        lengthCm: Math.round(b.chest * 0.48 * b.scale),
        widthCm: 5,
      }),
    },
  ],
  jeans: [
    {
      sectionType: 'front_leg_left',
      namePt: 'Perna Frontal Esquerda',
      nameEn: 'Left Front Leg',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 18) * b.scale),
        widthCm: Math.round((b.hips * 0.255) * b.scale),
      }),
    },
    {
      sectionType: 'front_leg_right',
      namePt: 'Perna Frontal Direita',
      nameEn: 'Right Front Leg',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 18) * b.scale),
        widthCm: Math.round((b.hips * 0.255) * b.scale),
      }),
    },
    {
      sectionType: 'back_leg_left',
      namePt: 'Perna Traseira Esquerda',
      nameEn: 'Left Back Leg',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 22) * b.scale),
        widthCm: Math.round((b.hips * 0.285) * b.scale),
      }),
    },
    {
      sectionType: 'back_leg_right',
      namePt: 'Perna Traseira Direita',
      nameEn: 'Right Back Leg',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 22) * b.scale),
        widthCm: Math.round((b.hips * 0.285) * b.scale),
      }),
    },
    {
      sectionType: 'waistband',
      namePt: 'Cós Estruturado',
      nameEn: 'Structured Waistband',
      shape: 'rectangle',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({
        lengthCm: Math.round((b.waist + 6) * b.scale),
        widthCm: 8,
      }),
    },
    {
      sectionType: 'pockets',
      namePt: 'Bolsos Traseiros e Forros',
      nameEn: 'Back Pockets & Pocket Bags',
      shape: 'irregular',
      grainDirection: 'vertical',
      defaultUsability: 'trim_only',
      computeDims: () => ({ lengthCm: 18, widthCm: 30 }),
    },
  ],
  trousers: [
    {
      sectionType: 'front_leg_left',
      namePt: 'Perna Frontal Esquerda',
      nameEn: 'Left Front Leg',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 20) * b.scale),
        widthCm: Math.round((b.hips * 0.265) * b.scale),
      }),
    },
    {
      sectionType: 'front_leg_right',
      namePt: 'Perna Frontal Direita',
      nameEn: 'Right Front Leg',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 20) * b.scale),
        widthCm: Math.round((b.hips * 0.265) * b.scale),
      }),
    },
    {
      sectionType: 'back_leg_left',
      namePt: 'Perna Traseira Esquerda',
      nameEn: 'Left Back Leg',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 24) * b.scale),
        widthCm: Math.round((b.hips * 0.295) * b.scale),
      }),
    },
    {
      sectionType: 'back_leg_right',
      namePt: 'Perna Traseira Direita',
      nameEn: 'Right Back Leg',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round((b.inseam + 24) * b.scale),
        widthCm: Math.round((b.hips * 0.295) * b.scale),
      }),
    },
    {
      sectionType: 'waistband',
      namePt: 'Cós de Alfaiataria',
      nameEn: 'Tailored Waistband',
      shape: 'rectangle',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({ lengthCm: Math.round((b.waist + 6) * b.scale), widthCm: 8 }),
    },
  ],
  shirt: [
    {
      sectionType: 'front_left',
      namePt: 'Frente Esquerda (com Carcela)',
      nameEn: 'Front Left Panel (with Placket)',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.41 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'front_right',
      namePt: 'Frente Direita (com Carcela)',
      nameEn: 'Front Right Panel (with Placket)',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.41 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Painel das Costas',
      nameEn: 'Back Panel',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.43 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda',
      nameEn: 'Left Sleeve',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.96 * b.scale),
        widthCm: Math.round(b.chest * 0.36 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita',
      nameEn: 'Right Sleeve',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.96 * b.scale),
        widthCm: Math.round(b.chest * 0.36 * b.scale),
      }),
    },
    {
      sectionType: 'collar_cuffs',
      namePt: 'Colarinho, Punhos e Carcelas',
      nameEn: 'Collar, Cuffs & Plackets',
      shape: 'irregular',
      grainDirection: 'horizontal',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({ lengthCm: Math.round(b.shoulder * 1.1), widthCm: 10 }),
    },
  ],
  skirt: [
    {
      sectionType: 'front_panel',
      namePt: 'Painel Frontal da Saia',
      nameEn: 'Front Skirt Panel',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.42 * b.scale),
        widthCm: Math.round((b.hips * 0.62) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Painel Traseiro da Saia',
      nameEn: 'Back Skirt Panel',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.42 * b.scale),
        widthCm: Math.round((b.hips * 0.62) * b.scale),
      }),
    },
    {
      sectionType: 'waistband',
      namePt: 'Cós da Saia',
      nameEn: 'Skirt Waistband',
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
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.25 * b.scale),
        widthCm: Math.round(((b.chest + 6) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'back_bodice',
      namePt: 'Corpete Traseiro',
      nameEn: 'Back Bodice',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.25 * b.scale),
        widthCm: Math.round(((b.chest + 4) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'skirt_front',
      namePt: 'Saia Frontal',
      nameEn: 'Front Skirt',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.44 * b.scale),
        widthCm: Math.round((b.hips * 0.68) * b.scale),
      }),
    },
    {
      sectionType: 'skirt_back',
      namePt: 'Saia Traseira',
      nameEn: 'Back Skirt',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.44 * b.scale),
        widthCm: Math.round((b.hips * 0.68) * b.scale),
      }),
    },
  ],
  sweater: [
    {
      sectionType: 'front_knit',
      namePt: 'Painel Frontal de Malha',
      nameEn: 'Front Knit Panel',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.37 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'back_knit',
      namePt: 'Painel Traseiro de Malha',
      nameEn: 'Back Knit Panel',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.37 * b.scale),
        widthCm: Math.round(((b.chest + 12) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda de Malha',
      nameEn: 'Left Knit Sleeve',
      shape: 'trapezoid',
      grainDirection: 'knit_course',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.94 * b.scale),
        widthCm: Math.round(b.chest * 0.34 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita de Malha',
      nameEn: 'Right Knit Sleeve',
      shape: 'trapezoid',
      grainDirection: 'knit_course',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.94 * b.scale),
        widthCm: Math.round(b.chest * 0.34 * b.scale),
      }),
    },
    {
      sectionType: 'rib_trims',
      namePt: 'Canelados (Gola, Punhos e Cós)',
      nameEn: 'Ribbed Trims (Collar, Cuffs & Hem)',
      shape: 'rectangle',
      grainDirection: 'knit_course',
      defaultUsability: 'trim_only',
      computeDims: (b) => ({ lengthCm: Math.round(b.chest * 0.52), widthCm: 8 }),
    },
  ],
  jacket: [
    {
      sectionType: 'front_left',
      namePt: 'Frente Esquerda do Casaco',
      nameEn: 'Front Left Jacket Panel',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.38 * b.scale),
        widthCm: Math.round(((b.chest + 14) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'front_right',
      namePt: 'Frente Direita do Casaco',
      nameEn: 'Front Right Jacket Panel',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.38 * b.scale),
        widthCm: Math.round(((b.chest + 14) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Costas do Casaco',
      nameEn: 'Jacket Back Panel',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.39 * b.scale),
        widthCm: Math.round(((b.chest + 14) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda',
      nameEn: 'Left Sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.96 * b.scale),
        widthCm: Math.round(b.chest * 0.35 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita',
      nameEn: 'Right Sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.96 * b.scale),
        widthCm: Math.round(b.chest * 0.35 * b.scale),
      }),
    },
  ],
  coat: [
    {
      sectionType: 'front_left',
      namePt: 'Frente Esquerda do Sobretudo',
      nameEn: 'Front Left Coat Panel',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.61 * b.scale),
        widthCm: Math.round(((b.chest + 18) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'front_right',
      namePt: 'Frente Direita do Sobretudo',
      nameEn: 'Front Right Coat Panel',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.61 * b.scale),
        widthCm: Math.round(((b.chest + 18) / 4) * b.scale),
      }),
    },
    {
      sectionType: 'back_panel',
      namePt: 'Costas do Sobretudo',
      nameEn: 'Coat Back Panel',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.63 * b.scale),
        widthCm: Math.round(((b.chest + 18) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_left',
      namePt: 'Manga Esquerda',
      nameEn: 'Left Sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.98 * b.scale),
        widthCm: Math.round(b.chest * 0.38 * b.scale),
      }),
    },
    {
      sectionType: 'sleeve_right',
      namePt: 'Manga Direita',
      nameEn: 'Right Sleeve',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.98 * b.scale),
        widthCm: Math.round(b.chest * 0.38 * b.scale),
      }),
    },
  ],
  blouse: [
    {
      sectionType: 'front_panel',
      namePt: 'Frente da Blusa',
      nameEn: 'Blouse Front Panel',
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
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.36 * b.scale),
        widthCm: Math.round(((b.chest + 8) / 2) * b.scale),
      }),
    },
    {
      sectionType: 'sleeves',
      namePt: 'Mangas (Par)',
      nameEn: 'Sleeves (Pair)',
      shape: 'trapezoid',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.sleeve * 0.88 * b.scale),
        widthCm: Math.round(b.chest * 0.36 * b.scale),
      }),
    },
  ],
  top: [
    {
      sectionType: 'front_panel',
      namePt: 'Painel Frontal do Top',
      nameEn: 'Top Front Panel',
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
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.27 * b.scale),
        widthCm: Math.round(((b.chest + 4) / 2) * b.scale),
      }),
    },
  ],
  corset: [
    {
      sectionType: 'front_busk_panels',
      namePt: 'Painéis Frontais Estruturados',
      nameEn: 'Structured Front Panels',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.19 * b.scale),
        widthCm: Math.round((b.waist * 0.52) * b.scale),
      }),
    },
    {
      sectionType: 'back_lacing_panels',
      namePt: 'Painéis Traseiros',
      nameEn: 'Back Panels',
      shape: 'curved',
      grainDirection: 'vertical',
      defaultUsability: 'medium',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.18 * b.scale),
        widthCm: Math.round((b.waist * 0.48) * b.scale),
      }),
    },
  ],
  fabric_remnant: [
    {
      sectionType: 'remnant_sheet',
      namePt: 'Retalho Principal de Tecido',
      nameEn: 'Main Fabric Remnant',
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
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.36 * b.scale),
        widthCm: Math.round((b.chest * 0.5) * b.scale),
      }),
    },
    {
      sectionType: 'main_back',
      namePt: 'Painel Principal B',
      nameEn: 'Primary Panel B',
      shape: 'rectangle',
      grainDirection: 'vertical',
      defaultUsability: 'high',
      computeDims: (b) => ({
        lengthCm: Math.round(b.height * 0.36 * b.scale),
        widthCm: Math.round((b.chest * 0.5) * b.scale),
      }),
    },
  ],
};

function computePanelAreas(lengthCm: number, widthCm: number, shape: RecoveredPanel['shape'], damagePercent: number) {
  const safeL = Math.max(0, lengthCm);
  const safeW = Math.max(0, widthCm);
  const grossAreaCm2 = Math.round(safeL * safeW);
  const netL = Math.max(0, safeL - 3);
  const netW = Math.max(0, safeW - 3);
  const shapeFactor =
    shape === 'rectangle' ? 0.96 : shape === 'trapezoid' ? 0.86 : shape === 'curved' ? 0.8 : 0.68;
  const damageFactor = 1 - Math.min(95, Math.max(0, damagePercent)) / 100;
  const usableAreaCm2 = Math.round(netL * netW * shapeFactor * damageFactor * (1 - SEAM_ALLOWANCE_LOSS_RATIO));
  return { grossAreaCm2, usableAreaCm2: Math.max(0, usableAreaCm2) };
}

/**
 * Generates category-specific recovered panel estimates AND a realistic recovery range
 * (minimum to maximum usable fabric in m²) with an honest confidence level.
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
  lengthCm?: number;
  widthCm?: number;
  hasAiAnalysis?: boolean;
  language?: Language;
}): {
  panels: RecoveredPanel[];
  range: FabricRecoveryRangeEstimate;
} {
  const profileId: SizingProfileId = params.sizingProfile ?? 'womenswear';
  const { body, isExactSizeMatch, profile } = resolveReferenceBody(params.commercialSize, profileId);
  const brandAdj = getBrandAdjustmentFactor(params.brand);
  const templates = CATEGORY_TEMPLATES[params.category] ?? CATEGORY_TEMPLATES.other;
  const meta = SOURCE_CATEGORY_CONSTRUCTION_META[params.category] ?? SOURCE_CATEGORY_CONSTRUCTION_META.other;
  const baseDamage = CONDITION_DAMAGE_PERCENT[params.condition] ?? 10;

  const hasUserLength = Boolean(params.lengthCm && params.lengthCm > 15);
  const hasUserWidth = Boolean(params.widthCm && params.widthCm > 15);
  const hasUserFlatDims = hasUserLength && hasUserWidth;

  const dimInput = {
    chest: body.bustOrChestCm,
    waist: body.waistCm,
    hips: body.hipsCm,
    shoulder: body.shoulderWidthCm,
    height: body.heightCm,
    sleeve: body.sleeveLengthCm,
    inseam: body.inseamCm,
    scale: brandAdj.scale,
  };

  const baselinePrimary = templates[0].computeDims(dimInput);
  const lengthScale = hasUserLength ? Math.min(1.65, Math.max(0.55, params.lengthCm! / Math.max(15, baselinePrimary.lengthCm))) : 1.0;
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

  const panels: RecoveredPanel[] = templates.map((tpl, idx) => {
    const baseDims = tpl.computeDims(dimInput);
    const lengthCm = Math.max(5, Math.round(baseDims.lengthCm * lengthScale));
    const widthCm = Math.max(5, Math.round(baseDims.widthCm * widthScale));
    const { grossAreaCm2, usableAreaCm2 } = computePanelAreas(lengthCm, widthCm, tpl.shape, baseDamage);

    const usability: RecoveredPanel['usability'] =
      baseDamage >= 50 ? 'unusable' : usableAreaCm2 < 320 ? 'trim_only' : tpl.defaultUsability;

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
      provenance: derivedProvenance,
      confirmedDisassembled: false,
    };
  });

  const grossAreaCm2 = panels.reduce((sum, p) => sum + p.grossAreaCm2, 0);
  const expectedUsableCm2 = panels.reduce((sum, p) => sum + (p.usability === 'unusable' ? 0 : p.usableAreaCm2), 0);
  const damagedAreaCm2 = Math.round(grossAreaCm2 * (baseDamage / 100));
  const seamAndCuttingLossCm2 = Math.max(0, grossAreaCm2 - damagedAreaCm2 - expectedUsableCm2);

  // Determine honest variance band & confidence based on actual information quality (not merely photo existence)
  let variance = meta.varianceBand;
  if (!isExactSizeMatch) variance += 0.1;
  if (params.fabricType === 'unknown') variance += 0.04;
  if (params.hasAiAnalysis) variance -= 0.03;
  if (brandAdj.matched) variance -= 0.02;
  if (hasUserFlatDims) variance -= 0.07;
  variance = Math.min(0.35, Math.max(0.08, variance));

  const usableMinCm2 = Math.max(0, Math.round(expectedUsableCm2 * (1 - variance)));
  const usableMaxCm2 = Math.round(expectedUsableCm2 * (1 + variance));

  let confidence: EstimateConfidence = 'low';
  let confidenceReasonPt = '';
  let confidenceReasonEn = '';

  if (hasUserFlatDims && params.fabricType !== 'unknown') {
    confidence = 'higher';
    confidenceReasonPt =
      'Confiança mais elevada: baseada nas medidas gerais da peça informadas por si, categoria, estado e tipo de tecido (ainda sem medição individual de painéis desmanchados).';
    confidenceReasonEn =
      'Higher confidence: based on your reported flat garment measurements, category, condition, and fabric type (individual disassembled panels are not yet physically measured).';
  } else if (isExactSizeMatch && (params.fabricType !== 'unknown' || params.hasAiAnalysis)) {
    confidence = 'medium';
    confidenceReasonPt = `Confiança média: estimativa baseada no tipo de peça, tamanho comercial ${params.commercialSize} (perfil ${profile.version}), estado e material. As medidas variam entre marcas.`;
    confidenceReasonEn = `Medium confidence: estimate based on garment category, commercial size ${params.commercialSize} (${profile.version}), condition, and material. Actual dimensions vary across brands.`;
  } else {
    confidence = 'low';
    confidenceReasonPt =
      'Confiança reduzida: tamanho comercial indefinido, tecido desconhecido ou peça irregular. Indique o tamanho comercial ou medidas opcionais para afinar a estimativa.';
    confidenceReasonEn =
      'Low confidence: undefined commercial size, unknown fabric, or irregular remnant. Provide commercial size or optional measurements to refine this range.';
  }

  const minM2 = (usableMinCm2 / 10000).toFixed(2);
  const maxM2 = (usableMaxCm2 / 10000).toFixed(2);
  const minM2Pt = minM2.replace('.', ',');
  const maxM2Pt = maxM2.replace('.', ',');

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
      euNumericRef: body.euNumeric,
      isRangeEstimate: true,
      summaryPt: `Tecido aproveitável estimado: aprox. ${minM2Pt}–${maxM2Pt} m²`,
      summaryEn: `Estimated usable fabric: approx. ${minM2}–${maxM2} m²`,
    },
  };
}

/**
 * Independently estimates target garment finished dimensions and fabric requirement range
 * from target commercial size + fit + optional personal body measurements.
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
  const { body, profile } = resolveReferenceBody(params.targetSize, profileId);
  const fitEase = FIT_EASE_ALLOWANCES_CM[params.fit] ?? FIT_EASE_ALLOWANCES_CM.regular;
  const layerEase = CATEGORY_LAYER_EASE_CM[params.targetCategory] ?? 4;

  const bm = params.bodyMeasurements;
  const usedPersonalBodyMeasurements = Boolean(bm?.bustCm || bm?.waistCm || bm?.hipsCm);

  const baseChest = bm?.bustCm ?? body.bustOrChestCm;
  const baseWaist = bm?.waistCm ?? body.waistCm;
  const baseHips = bm?.hipsCm ?? body.hipsCm;
  const baseHeight = bm?.heightCm ?? body.heightCm;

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

  // Estimate surface area envelope (cm²) needed for target garment category
  const sleeveExtraCm2 =
    params.targetCategory === 'coat' || params.targetCategory === 'jacket'
      ? 4800
      : params.targetCategory === 'shirt' || params.targetCategory === 'blouse'
        ? 3800
        : 0;
  const mainCircumference =
    params.targetCategory === 'skirt' || params.targetCategory === 'trousers'
      ? Math.max(finishedHipsCm, finishedWaistCm) * 1.2
      : Math.max(finishedBustOrChestCm, finishedHipsCm) * 1.15;

  const baseRequiredCm2 = Math.round(mainCircumference * finishedLengthCm * 1.18 + sleeveExtraCm2);
  const requiredAreaMinCm2 = Math.round(baseRequiredCm2 * 0.88);
  const requiredAreaMaxCm2 = Math.round(baseRequiredCm2 * 1.16);

  const explanationPt = usedPersonalBodyMeasurements
    ? `Calculado com base nas suas medidas corporais pessoais + folga ${fitEase.labelPt.toLowerCase()} (perfil ${profile.version}).`
    : `Calculado com base no tamanho alvo ${params.targetSize} (EU ${body.euNumeric}, perfil ${profile.version}) + folga ${fitEase.labelPt.toLowerCase()}.`;

  const explanationEn = usedPersonalBodyMeasurements
    ? `Calculated from your personal body measurements + ${fitEase.labelEn.toLowerCase()} ease (${profile.version}).`
    : `Calculated from target size ${params.targetSize} (EU ${body.euNumeric}, ${profile.version}) + ${fitEase.labelEn.toLowerCase()} ease.`;

  return {
    targetCategory: params.targetCategory,
    targetSize: params.targetSize,
    profileId,
    profileVersion: profile.version,
    fit: params.fit,
    usedPersonalBodyMeasurements,
    finishedBustOrChestCm,
    finishedWaistCm,
    finishedHipsCm,
    finishedLengthCm,
    requiredAreaMinCm2,
    requiredAreaMaxCm2,
    explanationPt,
    explanationEn,
  };
}

export function listSizingProfiles() {
  return Object.values(EUROPEAN_SIZING_PROFILES);
}
