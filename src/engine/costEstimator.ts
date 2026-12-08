import type {
  CostAssumptions,
  CostBreakdown,
  FashionConcept,
  FeasibilityReport,
  Language,
  SessionSourceGarment,
  SourceMaterialSummary,
  SustainabilityMetrics,
  TargetGarmentCategory,
} from '../types/studio';
import { cm2ToM2, estimateFabricGsm } from './textileRecovery';

export const DEFAULT_COST_ASSUMPTIONS: CostAssumptions = {
  tailorHourlyRateEur: 18.0,
  additionalFabricEurPerM2: 14.0,
  liningEur: 6.5,
  threadEur: 3.5,
  zipperAndFasteningsEur: 4.5,
  decorativeTrimsEur: 3.0,
  atelierServiceFeeEur: 15.0,
  deliveryEur: 6.5,
  platformFeePercent: 8,
  vatPercent: 23, // Portugal continental standard IVA (configurable)
};

const CATEGORY_BASE_LABOR_HOURS: Record<TargetGarmentCategory, number> = {
  top: 2.5,
  skirt: 3.5,
  shirt: 4.5,
  blouse: 4.5,
  trousers: 5.0,
  dress: 5.5,
  corset: 6.5,
  jacket: 7.0,
  two_piece: 7.5,
  coat: 8.5,
  custom: 5.0,
};

const COMPLEXITY_MULTIPLIER: Record<FashionConcept['complexity'], number> = {
  simple: 0.85,
  intermediate: 1.0,
  couture: 1.4,
};

/** Hours of careful seam unpicking, pressing, and panel preparation per reused source garment */
export const DISMANTLING_HOURS_PER_SOURCE_GARMENT = 0.45;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Dynamically calculates realistic sewing & construction labor hours from garment category,
 * complexity, total pattern piece count, lining/trim details, and source garment dismantling work.
 * Never falls back to an arbitrary fixed constant (like 4 hours) across unrelated garments.
 */
export function estimateDynamicLaborHours(params: {
  concept: FashionConcept;
  sourceGarmentsCount?: number;
}): { constructionHours: number; dismantlingPrepHours: number; totalHours: number } {
  const { concept } = params;
  const baseByCategory = CATEGORY_BASE_LABOR_HOURS[concept.targetCategory] ?? 5.0;
  const complexityMult = COMPLEXITY_MULTIPLIER[concept.complexity] ?? 1.0;

  const totalPieceInstances = concept.patternPieces.reduce(
    (sum, p) => sum + Math.max(1, Math.round(p.quantity)),
    0,
  );
  const extraPanelHours = Math.max(0, totalPieceInstances - 6) * 0.25;

  const hasLining = concept.additionalMaterials.some((m) => /forro|lining/i.test(m));
  const hasBoningOrStructuredTrim = concept.additionalMaterials.some((m) =>
    /barbatana|boning|ilhos|grommet|lapela|entretela|interfacing/i.test(m),
  );
  const detailHours = (hasLining ? 1.1 : 0) + (hasBoningOrStructuredTrim ? 0.6 : 0);

  const computedConstruction = (baseByCategory + extraPanelHours + detailHours) * complexityMult;

  // If AI provided an explicit labor estimate, blend conservatively without letting tiny/huge outliers distort
  const constructionHours =
    concept.estimatedLaborHours !== null &&
    Number.isFinite(concept.estimatedLaborHours) &&
    concept.estimatedLaborHours > 0
      ? round2(Math.max(baseByCategory * 0.65, (computedConstruction + concept.estimatedLaborHours) / 2))
      : round2(computedConstruction);

  const sourceCount = Math.max(
    1,
    params.sourceGarmentsCount ?? concept.originalGarmentIds.length ?? concept.fabricAllocations.length,
  );
  const dismantlingPrepHours = round2(sourceCount * DISMANTLING_HOURS_PER_SOURCE_GARMENT);

  return {
    constructionHours,
    dismantlingPrepHours,
    totalHours: round2(constructionHours + dismantlingPrepHours),
  };
}

/**
 * Calculates itemized production cost for either DIY (Option A) or Professional Atelier (Option B).
 * Uses dynamic labor hours, source garment dismantling/prep effort, actual material shortfall,
 * and configurable assumptions. Shows realistic min/max range when measurements are still preliminary.
 */
export function calculateGarmentCost(params: {
  concept: FashionConcept;
  feasibility?: FeasibilityReport;
  assumptions: CostAssumptions;
  productionMode: 'diy' | 'atelier';
  sourceGarmentsCount?: number;
  priceStage?: CostBreakdown['priceStage'];
  language?: Language;
}): CostBreakdown {
  const { concept, feasibility, assumptions, productionMode } = params;
  const isEn = params.language === 'en';

  // 1. Customer's own recovered textiles cost €0.00 in raw fabric acquisition,
  //    but dismantling & pressing labor is accounted for explicitly below in Atelier mode.
  const recoveredMaterialsEur = 0;

  // 2. Additional fabric required based on actual unplaced area from optimizer
  const shortageCm2 = feasibility
    ? Math.max(0, feasibility.totalRequiredAreaCm2 - feasibility.totalAllocatedAreaCm2)
    : 0;
  const extraFabricM2 =
    shortageCm2 > 0
      ? Math.max(0.35, cm2ToM2(shortageCm2) * 1.15)
      : concept.additionalMaterials.some((m) =>
            /tecido|fabric|forro|lining|tule|tulle|organza/i.test(m),
          )
        ? 0.5
        : 0;
  const additionalFabricEur = round2(extraFabricM2 * assumptions.additionalFabricEurPerM2);

  // 3. Accessories & findings (lining, thread, zippers, buttons, trims)
  const needsLining =
    concept.complexity !== 'simple' ||
    concept.additionalMaterials.some((m) => /forro|lining/i.test(m));
  const needsTrims = concept.additionalMaterials.length >= 2;
  const accessoriesAndFindingsEur = round2(
    assumptions.threadEur +
      assumptions.zipperAndFasteningsEur +
      (needsLining ? assumptions.liningEur : 0) +
      (needsTrims ? assumptions.decorativeTrimsEur : 0),
  );

  // 4. Dynamic Labor + Source Garment Dismantling/Preparation
  const laborCalc = estimateDynamicLaborHours({
    concept,
    sourceGarmentsCount: params.sourceGarmentsCount,
  });
  const laborHours = laborCalc.totalHours;
  const dismantlingPrepHours = laborCalc.dismantlingPrepHours;

  const dismantlingPrepEur =
    productionMode === 'atelier'
      ? round2(dismantlingPrepHours * assumptions.tailorHourlyRateEur)
      : 0;

  const constructionLaborEur =
    productionMode === 'atelier'
      ? round2(laborCalc.constructionHours * assumptions.tailorHourlyRateEur)
      : 0;

  const laborEur = round2(constructionLaborEur + dismantlingPrepEur);

  // 5. Production service & 6. Delivery & 7. Platform fee (Atelier only)
  const productionServiceEur =
    productionMode === 'atelier' ? round2(assumptions.atelierServiceFeeEur) : 0;
  const deliveryEur = productionMode === 'atelier' ? round2(assumptions.deliveryEur) : 0;

  const prePlatformBase =
    recoveredMaterialsEur +
    additionalFabricEur +
    accessoriesAndFindingsEur +
    laborEur +
    productionServiceEur;

  const platformFeeEur =
    productionMode === 'atelier'
      ? round2(prePlatformBase * (assumptions.platformFeePercent / 100))
      : 0;

  const subtotalEur = round2(prePlatformBase + deliveryEur + platformFeeEur);
  const taxesEur = round2(subtotalEur * (assumptions.vatPercent / 100));
  const finalPriceEur = round2(subtotalEur + taxesEur);

  const isMeasured = Boolean(feasibility?.allPanelsPhysicallyMeasured);
  const spreadRatio = isMeasured ? 0.06 : 0.15;
  const estimatedMinEur = round2(finalPriceEur * (1 - spreadRatio));
  const estimatedMaxEur = round2(finalPriceEur * (1 + spreadRatio));
  const priceStage = params.priceStage ?? 'estimated';
  const isEstimatedRange = priceStage === 'estimated' || priceStage === 'user_adjusted';

  const notes =
    productionMode === 'diy'
      ? isEn
        ? `Indicative DIY estimate (${laborCalc.constructionHours}h sewing + ${dismantlingPrepHours}h garment unpicking/prep by yourself). Covers haberdashery & ${assumptions.vatPercent}% VAT.`
        : `Estimativa indicativa DIY (${laborCalc.constructionHours}h confeção + ${dismantlingPrepHours}h desmanche/preparação próprios). Inclui retrosaria complementar e IVA de ${assumptions.vatPercent}%.`
      : isEn
        ? `Indicative atelier range €${estimatedMinEur.toFixed(2)}–€${estimatedMaxEur.toFixed(2)} (${laborCalc.constructionHours}h sewing + ${dismantlingPrepHours}h unpicking/prep × €${assumptions.tailorHourlyRateEur.toFixed(2)}/h + ${assumptions.vatPercent}% VAT). Not a binding quotation until confirmed by a partner atelier.`
        : `Intervalo indicativo de ateliê €${estimatedMinEur.toFixed(2)}–€${estimatedMaxEur.toFixed(2)} (${laborCalc.constructionHours}h costura + ${dismantlingPrepHours}h desmanche/preparação × €${assumptions.tailorHourlyRateEur.toFixed(2)}/h + IVA ${assumptions.vatPercent}%). Não é orçamento vinculativo até confirmação de um ateliê.`;

  return {
    productionMode,
    priceStage,
    recoveredMaterialsEur,
    additionalFabricEur,
    accessoriesAndFindingsEur,
    laborHours,
    laborEur,
    dismantlingPrepHours,
    dismantlingPrepEur,
    productionServiceEur,
    deliveryEur,
    platformFeeEur,
    subtotalEur,
    taxesEur,
    finalPriceEur,
    estimatedMinEur,
    estimatedMaxEur,
    isEstimatedRange,
    currency: 'EUR',
    notes,
  };
}

/**
 * Transparent circular-fashion sustainability metrics grounded strictly in measured/estimated
 * fabric areas and GSM. Zero unsupported CO2, water, or environmental certification claims.
 */
export function calculateSustainabilityMetrics(params: {
  sourceGarments: Array<
    Pick<
      SessionSourceGarment | SourceMaterialSummary,
      'usableCuttingAreaCm2' | 'weightGsm' | 'fabricType' | 'thickness' | 'provenance' | 'recoveredPanels'
    >
  >;
  feasibility?: FeasibilityReport;
  additionalMaterialsCount: number;
  language?: Language;
}): SustainabilityMetrics {
  const { sourceGarments, feasibility, additionalMaterialsCount } = params;
  const isEn = params.language === 'en';
  const recoveredCm2 = sourceGarments.reduce((s, g) => s + g.usableCuttingAreaCm2, 0);
  const usedCm2 = feasibility
    ? feasibility.totalAllocatedAreaCm2
    : Math.round(recoveredCm2 * 0.65);
  const remainingCm2 = Math.max(0, recoveredCm2 - usedCm2);
  const cuttingWasteCm2 = feasibility ? feasibility.cuttingLossAreaCm2 : Math.round(usedCm2 * 0.14);

  const avgGsm =
    sourceGarments.length > 0
      ? sourceGarments.reduce(
          (sum, g) => sum + (g.weightGsm ?? estimateFabricGsm(g.fabricType, g.thickness)),
          0,
        ) / sourceGarments.length
      : 220;

  const usedM2 = cm2ToM2(usedCm2);
  const estimatedTextileWasteAvoidedKg = Number(((usedM2 * avgGsm) / 1000).toFixed(2));
  const isConfirmedMeasurement =
    sourceGarments.length > 0 &&
    sourceGarments.every((g) =>
      g.recoveredPanels.some((p) => p.provenance === 'physically_measured'),
    );

  const methodologyNote = isEn
    ? `Calculated solely from ${isConfirmedMeasurement ? 'measured' : 'estimated'} reused textile surface (${usedM2} m²) × ~${Math.round(avgGsm)} g/m² fabric weight. Does not assert CO₂ or water-saving claims.`
    : `Calculado exclusivamente a partir da área têxtil reaproveitada ${isConfirmedMeasurement ? 'medida' : 'estimada'} (${usedM2} m²) × ~${Math.round(avgGsm)} g/m². Não inclui alegações não auditadas de CO₂ ou poupança hídrica.`;

  return {
    garmentsReusedCount: sourceGarments.length,
    recoveredFabricM2: cm2ToM2(recoveredCm2),
    fabricUsedM2: usedM2,
    remainingUsableM2: cm2ToM2(remainingCm2),
    estimatedCuttingWasteM2: cm2ToM2(cuttingWasteCm2),
    estimatedTextileWasteAvoidedKg,
    additionalMaterialsCount,
    isConfirmedMeasurement,
    methodologyNote,
  };
}
