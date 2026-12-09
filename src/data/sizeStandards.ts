import type { GarmentCategory, TargetGarmentCategory } from '../types/studio';

export type CommercialSizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL';
export type ExtendedCommercialSize = CommercialSizeCode | 'Other' | 'Unknown';
export type SizingProfileId = 'womenswear' | 'menswear' | 'unisex';
export type TargetFitOption = 'fitted' | 'regular' | 'relaxed' | 'oversized';

export interface ReferenceBodyDimensions {
  size: CommercialSizeCode;
  euNumeric: string;
  bustOrChestCm: number;
  waistCm: number;
  hipsCm: number;
  shoulderWidthCm: number;
  heightCm: number;
  sleeveLengthCm: number;
  inseamCm: number;
}

export interface SizingProfileDataset {
  id: SizingProfileId;
  version: string;
  labelPt: string;
  labelEn: string;
  sourceAttributionPt: string;
  sourceAttributionEn: string;
  disclaimerPt: string;
  disclaimerEn: string;
  sizes: Record<CommercialSizeCode, ReferenceBodyDimensions>;
}

/**
 * Documented, configurable European Reference Sizing Profiles.
 *
 * TECHNICAL & LEGAL HONESTY:
 * - Structured using garment-construction concepts aligned with European sizing nomenclature
 *   (ISO 8559-1 body measurement definitions, ISO 8559-2:2025 primary/secondary dimension concepts,
 *   and ISO 8559-3 table-interval structure).
 * - This is an internal configurable European reference dataset, NOT an official ISO-certified table.
 * - Body measurements are strictly separated from finished garment measurements (which add
 *   category- and fit-specific ease allowances and vary across brands).
 */
export const EUROPEAN_SIZING_PROFILES: Record<SizingProfileId, SizingProfileDataset> = {
  womenswear: {
    id: 'womenswear',
    version: 'EU-REF-2026.1-W',
    labelPt: 'Senhora (Referência Europeia)',
    labelEn: 'Womenswear (European Reference)',
    sourceAttributionPt:
      'Perfil de referência europeu interno (EU-REF-2026.1-W), estruturado segundo conceitos de medição corporal ISO 8559-1 / ISO 8559-2:2025 / ISO 8559-3 (sem certificação oficial ISO).',
    sourceAttributionEn:
      'Internal European reference sizing profile (EU-REF-2026.1-W), structured around ISO 8559-1 / ISO 8559-2:2025 / ISO 8559-3 measurement concepts (not an officially certified ISO dataset).',
    disclaimerPt:
      'Valores de referência corporal aproximados; as medidas reais de cada peça variam consoante a marca, o corte e a folga.',
    disclaimerEn:
      'Approximate reference body dimensions; finished garment dimensions vary significantly by brand, cut, and ease.',
    sizes: {
      XS: { size: 'XS', euNumeric: '34', bustOrChestCm: 80, waistCm: 64, hipsCm: 88, shoulderWidthCm: 37, heightCm: 164, sleeveLengthCm: 58, inseamCm: 76 },
      S: { size: 'S', euNumeric: '36', bustOrChestCm: 84, waistCm: 68, hipsCm: 92, shoulderWidthCm: 38, heightCm: 166, sleeveLengthCm: 59, inseamCm: 77 },
      M: { size: 'M', euNumeric: '38–40', bustOrChestCm: 90, waistCm: 74, hipsCm: 98, shoulderWidthCm: 40, heightCm: 168, sleeveLengthCm: 60, inseamCm: 78 },
      L: { size: 'L', euNumeric: '42', bustOrChestCm: 96, waistCm: 80, hipsCm: 104, shoulderWidthCm: 41.5, heightCm: 170, sleeveLengthCm: 61, inseamCm: 79 },
      XL: { size: 'XL', euNumeric: '44–46', bustOrChestCm: 104, waistCm: 88, hipsCm: 112, shoulderWidthCm: 43, heightCm: 171, sleeveLengthCm: 62, inseamCm: 79 },
      XXL: { size: 'XXL', euNumeric: '48', bustOrChestCm: 112, waistCm: 96, hipsCm: 120, shoulderWidthCm: 44.5, heightCm: 172, sleeveLengthCm: 62.5, inseamCm: 80 },
      XXXL: { size: 'XXXL', euNumeric: '50–52', bustOrChestCm: 120, waistCm: 105, hipsCm: 128, shoulderWidthCm: 46, heightCm: 172, sleeveLengthCm: 63, inseamCm: 80 },
    },
  },
  menswear: {
    id: 'menswear',
    version: 'EU-REF-2026.1-M',
    labelPt: 'Homem (Referência Europeia)',
    labelEn: 'Menswear (European Reference)',
    sourceAttributionPt:
      'Perfil de referência europeu interno (EU-REF-2026.1-M), estruturado segundo conceitos de medição corporal ISO 8559-1 / ISO 8559-2:2025 / ISO 8559-3 (sem certificação oficial ISO).',
    sourceAttributionEn:
      'Internal European reference sizing profile (EU-REF-2026.1-M), structured around ISO 8559-1 / ISO 8559-2:2025 / ISO 8559-3 measurement concepts (not an officially certified ISO dataset).',
    disclaimerPt:
      'Valores de referência corporal aproximados; as medidas reais de cada peça variam consoante a marca, o corte e a folga.',
    disclaimerEn:
      'Approximate reference body dimensions; finished garment dimensions vary significantly by brand, cut, and ease.',
    sizes: {
      XS: { size: 'XS', euNumeric: '44', bustOrChestCm: 88, waistCm: 74, hipsCm: 90, shoulderWidthCm: 42, heightCm: 172, sleeveLengthCm: 61, inseamCm: 79 },
      S: { size: 'S', euNumeric: '46', bustOrChestCm: 94, waistCm: 80, hipsCm: 95, shoulderWidthCm: 44, heightCm: 175, sleeveLengthCm: 63, inseamCm: 80 },
      M: { size: 'M', euNumeric: '48–50', bustOrChestCm: 100, waistCm: 86, hipsCm: 100, shoulderWidthCm: 46, heightCm: 178, sleeveLengthCm: 64.5, inseamCm: 81 },
      L: { size: 'L', euNumeric: '52', bustOrChestCm: 106, waistCm: 92, hipsCm: 106, shoulderWidthCm: 48, heightCm: 180, sleeveLengthCm: 66, inseamCm: 82 },
      XL: { size: 'XL', euNumeric: '54–56', bustOrChestCm: 114, waistCm: 100, hipsCm: 112, shoulderWidthCm: 50, heightCm: 182, sleeveLengthCm: 67, inseamCm: 83 },
      XXL: { size: 'XXL', euNumeric: '58', bustOrChestCm: 122, waistCm: 108, hipsCm: 118, shoulderWidthCm: 52, heightCm: 183, sleeveLengthCm: 68, inseamCm: 83 },
      XXXL: { size: 'XXXL', euNumeric: '60–62', bustOrChestCm: 130, waistCm: 116, hipsCm: 125, shoulderWidthCm: 54, heightCm: 184, sleeveLengthCm: 68.5, inseamCm: 84 },
    },
  },
  unisex: {
    id: 'unisex',
    version: 'EU-REF-2026.1-U',
    labelPt: 'Unissexo (Referência Europeia)',
    labelEn: 'Unisex (European Reference)',
    sourceAttributionPt:
      'Perfil de referência europeu interno (EU-REF-2026.1-U), estruturado segundo conceitos de medição corporal ISO 8559-1 / ISO 8559-2:2025 / ISO 8559-3 (sem certificação oficial ISO).',
    sourceAttributionEn:
      'Internal European reference sizing profile (EU-REF-2026.1-U), structured around ISO 8559-1 / ISO 8559-2:2025 / ISO 8559-3 measurement concepts (not an officially certified ISO dataset).',
    disclaimerPt:
      'Valores de referência corporal aproximados; as medidas reais de cada peça variam consoante a marca, o corte e a folga.',
    disclaimerEn:
      'Approximate reference body dimensions; finished garment dimensions vary significantly by brand, cut, and ease.',
    sizes: {
      XS: { size: 'XS', euNumeric: '34 / 44', bustOrChestCm: 84, waistCm: 69, hipsCm: 89, shoulderWidthCm: 39.5, heightCm: 168, sleeveLengthCm: 59.5, inseamCm: 77 },
      S: { size: 'S', euNumeric: '36 / 46', bustOrChestCm: 89, waistCm: 74, hipsCm: 94, shoulderWidthCm: 41, heightCm: 171, sleeveLengthCm: 61, inseamCm: 78.5 },
      M: { size: 'M', euNumeric: '38–40 / 48–50', bustOrChestCm: 95, waistCm: 80, hipsCm: 99, shoulderWidthCm: 43, heightCm: 174, sleeveLengthCm: 62.5, inseamCm: 80 },
      L: { size: 'L', euNumeric: '42 / 52', bustOrChestCm: 101, waistCm: 86, hipsCm: 105, shoulderWidthCm: 45, heightCm: 176, sleeveLengthCm: 64, inseamCm: 81 },
      XL: { size: 'XL', euNumeric: '44–46 / 54–56', bustOrChestCm: 109, waistCm: 94, hipsCm: 112, shoulderWidthCm: 47, heightCm: 178, sleeveLengthCm: 65, inseamCm: 81.5 },
      XXL: { size: 'XXL', euNumeric: '48 / 58', bustOrChestCm: 117, waistCm: 102, hipsCm: 119, shoulderWidthCm: 49, heightCm: 179, sleeveLengthCm: 66, inseamCm: 82 },
      XXXL: { size: 'XXXL', euNumeric: '50–52 / 60–62', bustOrChestCm: 125, waistCm: 110, hipsCm: 126, shoulderWidthCm: 51, heightCm: 180, sleeveLengthCm: 66.5, inseamCm: 82.5 },
    },
  },
};

/**
 * Wearing ease allowances (in cm added to body circumference) to separate
 * body dimensions from finished garment dimensions.
 */
export const FIT_EASE_ALLOWANCES_CM: Record<
  TargetFitOption,
  { chestEaseCm: number; waistEaseCm: number; hipEaseCm: number; labelPt: string; labelEn: string }
> = {
  fitted: { chestEaseCm: 2, waistEaseCm: 1.5, hipEaseCm: 2.5, labelPt: 'Ajustado', labelEn: 'Fitted' },
  regular: { chestEaseCm: 6, waistEaseCm: 4, hipEaseCm: 5, labelPt: 'Regular', labelEn: 'Regular' },
  relaxed: { chestEaseCm: 12, waistEaseCm: 9, hipEaseCm: 10, labelPt: 'Descontraído', labelEn: 'Relaxed' },
  oversized: { chestEaseCm: 20, waistEaseCm: 16, hipEaseCm: 16, labelPt: 'Oversized', labelEn: 'Oversized' },
};

/**
 * Extra category-specific construction ease (e.g., coats/jackets layer over other garments).
 */
export const CATEGORY_LAYER_EASE_CM: Record<TargetGarmentCategory, number> = {
  dress: 2,
  skirt: 1.5,
  trousers: 2,
  jacket: 8,
  coat: 12,
  shirt: 4,
  blouse: 4,
  top: 2,
  corset: -2, // Negative ease for structured corsetry
  two_piece: 4,
  custom: 4,
};

/**
 * Optional brand-fit scale adjustments (configurable reference multipliers for known fit profiles).
 * Defaults to 1.0 when brand is unknown.
 */
export const KNOWN_BRAND_FIT_ADJUSTMENTS: Record<string, { scale: number; note: string }> = {
  zara: { scale: 0.97, note: 'Slightly fitted European high-street cut' },
  mango: { scale: 0.99, note: 'Standard European high-street cut' },
  cos: { scale: 1.06, note: 'Relaxed architectural Scandinavian cut' },
  'h&m': { scale: 1.01, note: 'Standard European casual cut' },
  levis: { scale: 1.0, note: 'Standard structured denim grading' },
  "levi's": { scale: 1.0, note: 'Standard structured denim grading' },
  massimo_dutti: { scale: 0.98, note: 'Tailored Iberian cut' },
  uniqlo: { scale: 1.01, note: 'Relaxed everyday block' },
};

export const COMMERCIAL_SIZE_LIST: CommercialSizeCode[] = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'XXXL',
];

export interface UnknownSizeUncertaintyBand {
  minSize: CommercialSizeCode;
  maxSize: CommercialSizeCode;
  minBody: ReferenceBodyDimensions;
  maxBody: ReferenceBodyDimensions;
  varianceRatio: number;
}

export function resolveReferenceBody(
  size: ExtendedCommercialSize,
  profileId: SizingProfileId = 'womenswear',
): {
  body: ReferenceBodyDimensions;
  isExactSizeMatch: boolean;
  isUnknownSize: boolean;
  uncertaintyBand?: UnknownSizeUncertaintyBand;
  profile: SizingProfileDataset;
} {
  const profile = EUROPEAN_SIZING_PROFILES[profileId] ?? EUROPEAN_SIZING_PROFILES.womenswear;
  if (size in profile.sizes) {
    return {
      body: profile.sizes[size as CommercialSizeCode],
      isExactSizeMatch: true,
      isUnknownSize: false,
      profile,
    };
  }
  // HONEST UNCERTAINTY MODEL: Do NOT silently assume Unknown/Other equals exact size M.
  // Compute an explicit S-to-XL uncertainty interval (midpoint used only for geometric center,
  // while recovery & requirement calculators must expand across minBody..maxBody with low confidence).
  const minBody = profile.sizes.S;
  const maxBody = profile.sizes.XL;
  const midpointBody: ReferenceBodyDimensions = {
    size: 'M',
    euNumeric: `${minBody.euNumeric}–${maxBody.euNumeric} (Indefinido)`,
    bustOrChestCm: Math.round((minBody.bustOrChestCm + maxBody.bustOrChestCm) / 2),
    waistCm: Math.round((minBody.waistCm + maxBody.waistCm) / 2),
    hipsCm: Math.round((minBody.hipsCm + maxBody.hipsCm) / 2),
    shoulderWidthCm: Number(((minBody.shoulderWidthCm + maxBody.shoulderWidthCm) / 2).toFixed(1)),
    heightCm: Math.round((minBody.heightCm + maxBody.heightCm) / 2),
    sleeveLengthCm: Number(((minBody.sleeveLengthCm + maxBody.sleeveLengthCm) / 2).toFixed(1)),
    inseamCm: Math.round((minBody.inseamCm + maxBody.inseamCm) / 2),
  };
  return {
    body: midpointBody,
    isExactSizeMatch: false,
    isUnknownSize: true,
    uncertaintyBand: {
      minSize: 'S',
      maxSize: 'XL',
      minBody,
      maxBody,
      varianceRatio: 0.36,
    },
    profile,
  };
}

export function getBrandAdjustmentFactor(brand?: string): { scale: number; matched: boolean } {
  if (!brand?.trim()) return { scale: 1.0, matched: false };
  const normalized = brand.trim().toLowerCase().replace(/\s+/g, '_');
  const exact = KNOWN_BRAND_FIT_ADJUSTMENTS[normalized] ?? KNOWN_BRAND_FIT_ADJUSTMENTS[brand.trim().toLowerCase()];
  if (exact) return { scale: exact.scale, matched: true };
  return { scale: 1.0, matched: false };
}

/**
 * Typical source garment ease & proportion hints used when estimating panel dimensions
 * from a commercial size alone.
 */
export const SOURCE_CATEGORY_CONSTRUCTION_META: Record<
  GarmentCategory,
  {
    varianceBand: number; // +/- percentage band representing brand & style variance
    defaultEaseChestCm: number;
    defaultLengthRatioOfHeight: number;
    typicalPanelCount: number;
  }
> = {
  tshirt: { varianceBand: 0.16, defaultEaseChestCm: 8, defaultLengthRatioOfHeight: 0.39, typicalPanelCount: 5 },
  jeans: { varianceBand: 0.14, defaultEaseChestCm: 0, defaultLengthRatioOfHeight: 0.59, typicalPanelCount: 6 },
  trousers: { varianceBand: 0.15, defaultEaseChestCm: 0, defaultLengthRatioOfHeight: 0.6, typicalPanelCount: 5 },
  shirt: { varianceBand: 0.15, defaultEaseChestCm: 10, defaultLengthRatioOfHeight: 0.42, typicalPanelCount: 7 },
  skirt: { varianceBand: 0.22, defaultEaseChestCm: 0, defaultLengthRatioOfHeight: 0.42, typicalPanelCount: 4 },
  dress: { varianceBand: 0.22, defaultEaseChestCm: 6, defaultLengthRatioOfHeight: 0.64, typicalPanelCount: 5 },
  sweater: { varianceBand: 0.18, defaultEaseChestCm: 12, defaultLengthRatioOfHeight: 0.39, typicalPanelCount: 5 },
  jacket: { varianceBand: 0.17, defaultEaseChestCm: 12, defaultLengthRatioOfHeight: 0.4, typicalPanelCount: 6 },
  coat: { varianceBand: 0.18, defaultEaseChestCm: 16, defaultLengthRatioOfHeight: 0.62, typicalPanelCount: 6 },
  blouse: { varianceBand: 0.18, defaultEaseChestCm: 8, defaultLengthRatioOfHeight: 0.37, typicalPanelCount: 4 },
  top: { varianceBand: 0.18, defaultEaseChestCm: 4, defaultLengthRatioOfHeight: 0.29, typicalPanelCount: 3 },
  corset: { varianceBand: 0.15, defaultEaseChestCm: -2, defaultLengthRatioOfHeight: 0.21, typicalPanelCount: 4 },
  fabric_remnant: { varianceBand: 0.28, defaultEaseChestCm: 0, defaultLengthRatioOfHeight: 0.6, typicalPanelCount: 1 },
  other: { varianceBand: 0.25, defaultEaseChestCm: 6, defaultLengthRatioOfHeight: 0.4, typicalPanelCount: 2 },
};
