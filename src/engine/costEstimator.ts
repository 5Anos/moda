import type {
  CostAssumptions,
  CostBreakdown,
  FashionConcept,
  FeasibilityReport,
  Language,
  SessionSourceGarment,
  SourceMaterialSummary,
  SustainabilityMetrics,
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

const COMPLEXITY_MULTIPLIER: Record<FashionConcept['complexity'], number> = {
  simple: 0.9,
  intermediate: 1.0,
  couture: 1.35,
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Calculates itemized production cost for either DIY (Option A) or Professional Atelier (Option B).
 * Uses actual project material shortfall, pattern complexity, and configurable assumptions.
 * Explicitly separates estimated / user_adjusted / confirmed_quotation / paid stages.
 */
export function calculateGarmentCost(params: {
  concept: FashionConcept;
  feasibility?: FeasibilityReport;
  assumptions: CostAssumptions;
  productionMode: 'diy' | 'atelier';
  priceStage?: CostBreakdown['priceStage'];
  language?: Language;
}): CostBreakdown {
  const { concept, feasibility, assumptions, productionMode } = params;
  const isEn = params.language === 'en';

  // 1. Recovered materials from the customer's own source garments cost €0.00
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

  // 4. Labor (DIY = €0 cash labor; Atelier = billed hours * rate * complexity)
  const baseHours = Math.max(1.5, concept.estimatedLaborHours || 3.5);
  const adjustedHours = round2(baseHours * (COMPLEXITY_MULTIPLIER[concept.complexity] ?? 1.0));
  const laborEur =
    productionMode === 'atelier'
      ? round2(adjustedHours * assumptions.tailorHourlyRateEur)
      : 0;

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

  const notes =
    productionMode === 'diy'
      ? isEn
        ? `Indicative DIY estimate (${adjustedHours}h self-sewing). Covers additional haberdashery & ${assumptions.vatPercent}% configurable VAT.`
        : `Estimativa indicativa para confeção própria (${adjustedHours}h estimadas). Inclui retrosaria complementar e IVA configurável de ${assumptions.vatPercent}%.`
      : isEn
        ? `Indicative atelier estimate (${adjustedHours}h × €${assumptions.tailorHourlyRateEur.toFixed(2)}/h + ${assumptions.vatPercent}% VAT). Not a binding quotation until confirmed by a partner atelier.`
        : `Estimativa indicativa de ateliê (${adjustedHours}h × €${assumptions.tailorHourlyRateEur.toFixed(2)}/h + IVA ${assumptions.vatPercent}%). Não constitui orçamento vinculativo até confirmação por um ateliê.`;

  return {
    productionMode,
    priceStage: params.priceStage ?? 'estimated',
    recoveredMaterialsEur,
    additionalFabricEur,
    accessoriesAndFindingsEur,
    laborHours: adjustedHours,
    laborEur,
    productionServiceEur,
    deliveryEur,
    platformFeeEur,
    subtotalEur,
    taxesEur,
    finalPriceEur,
    currency: 'EUR',
    notes,
  };
}

/**
 * Transparent circular-fashion sustainability metrics grounded in measured/estimated fabric areas and GSM.
 */
export function calculateSustainabilityMetrics(params: {
  sourceGarments: Array<Pick<SessionSourceGarment | SourceMaterialSummary, 'usableCuttingAreaCm2' | 'weightGsm' | 'fabricType' | 'thickness' | 'provenance' | 'recoveredPanels'>>;
  feasibility?: FeasibilityReport;
  additionalMaterialsCount: number;
}): SustainabilityMetrics {
  const { sourceGarments, feasibility, additionalMaterialsCount } = params;
  const recoveredCm2 = sourceGarments.reduce((s, g) => s + g.usableCuttingAreaCm2, 0);
  const usedCm2 = feasibility
    ? feasibility.totalAllocatedAreaCm2
    : Math.round(recoveredCm2 * 0.65);
  const remainingCm2 = Math.max(0, recoveredCm2 - usedCm2);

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

  return {
    garmentsReusedCount: sourceGarments.length,
    recoveredFabricM2: cm2ToM2(recoveredCm2),
    fabricUsedM2: usedM2,
    remainingUsableM2: cm2ToM2(remainingCm2),
    estimatedTextileWasteAvoidedKg,
    additionalMaterialsCount,
    isConfirmedMeasurement,
  };
}
