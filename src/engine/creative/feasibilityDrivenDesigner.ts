import type {
  BodyMeasurements,
  DesignBrief,
  FinalGarmentMeasurements,
  Language,
  RecoveredPanel,
  SessionSourceGarment,
  TargetGarmentCategory,
} from '../../types/studio';
import {
  estimateTargetGarmentRequirements,
  type TargetGarmentRequirementEstimate,
} from '../garmentSizeEstimator';
import { areAllPanelsPhysicallyMeasured } from '../textileRecovery';

/**
 * PROPRIETARY MODULE 9 (FEASIBILITY-CONTROLLED DESIGN GATE)
 *
 * Ensures physical material feasibility actively CONTROLS fashion design proposals.
 * The engine must NEVER generate an attractive full dress from two small T-shirts and
 * falsely claim it can be produced without adaptation or additional material.
 *
 * Explicitly distinguishes 4 honest feasibility classifications:
 *  1. `feasible_from_supplied` — physically measured panels satisfy target panels & area.
 *  2. `pending_physical_verification` — estimated panels appear sufficient, pending measurement.
 *  3. `feasible_with_additional_materials` — moderate deficit (10–35%) or missing structural trim.
 *  4. `not_feasible_as_requested` — severe fabric deficit (>35%) or largest panels too small;
 *     triggers proactive design adaptation (e.g., 2 T-shirts -> dress adapts to top / asymmetric mini).
 */

export type MaterialFeasibilityTier =
  | 'feasible_from_supplied'
  | 'pending_physical_verification'
  | 'feasible_with_additional_materials'
  | 'not_feasible_as_requested';

export interface FeasibilityDesignAssessment {
  tier: MaterialFeasibilityTier;
  requestedCategory: TargetGarmentCategory;
  /** When the requested category is infeasible, Atelier Reverie proposes an adapted feasible target category */
  recommendedAdaptedCategory?: TargetGarmentCategory;
  targetRequirement: TargetGarmentRequirementEstimate;
  totalUsableSourceCm2: number;
  totalUsableSourceMinCm2: number;
  totalUsableSourceMaxCm2: number;
  largestSourcePanelLengthCm: number;
  largestSourcePanelWidthCm: number;
  coverageRatio: number; // usable / requiredMid
  shortfallCm2: number;
  shortfallM2: number;
  allPanelsPhysicallyMeasured: boolean;
  panelDimensionBlockers: string[];
  additionalMaterialsRequired: string[];
  summaryPt: string;
  summaryEn: string;
  adaptationAdvicePt: string;
  adaptationAdviceEn: string;
}

function chooseAdaptedFeasibleCategory(
  requested: TargetGarmentCategory,
  usableAreaCm2: number,
  maxPanelLengthCm: number,
  garments: SessionSourceGarment[],
): TargetGarmentCategory {
  const hasKnitOrTshirt = garments.some(
    (g) => g.category === 'tshirt' || g.category === 'top' || g.category === 'sweater',
  );
  const hasStructuredWoven = garments.some(
    (g) => g.category === 'jeans' || g.category === 'trousers' || g.category === 'jacket' || g.category === 'coat',
  );

  // Classic example: 2 T-shirts requested for a dress -> recommend sculpted/asymmetric top
  if (requested === 'dress' || requested === 'coat' || requested === 'two_piece') {
    if (
      usableAreaCm2 < 12500 ||
      maxPanelLengthCm < 72 ||
      (hasKnitOrTshirt && !hasStructuredWoven)
    ) {
      return hasStructuredWoven && !hasKnitOrTshirt ? 'corset' : 'top';
    }
    return hasStructuredWoven ? 'jacket' : 'skirt';
  }
  if (requested === 'trousers' || requested === 'jacket') {
    if (usableAreaCm2 < 8500) return hasStructuredWoven ? 'corset' : 'top';
    return 'skirt';
  }
  if (requested === 'skirt' && usableAreaCm2 < 6500) {
    return 'top';
  }
  return 'top';
}

/**
 * Evaluates whether the supplied source garments can realistically support the customer's
 * requested target garment BEFORE locking the 3 design blueprints.
 */
export function evaluateFeasibilityForDesignBrief(params: {
  garments: SessionSourceGarment[];
  brief: DesignBrief;
  bodyMeasurements?: BodyMeasurements;
  finalGarmentMeasurements?: FinalGarmentMeasurements;
  language: Language;
}): FeasibilityDesignAssessment {
  const { garments, brief, bodyMeasurements, finalGarmentMeasurements, language } = params;
  const isEn = language === 'en';

  const targetRequirement = estimateTargetGarmentRequirements({
    targetCategory: brief.targetCategory,
    targetSize: brief.targetSize ?? 'M',
    profileId: brief.targetSizingProfile ?? 'womenswear',
    fit: brief.targetFit ?? 'regular',
    length: brief.length,
    bodyMeasurements,
  });

  // Respect explicit final garment target length if user provided it
  const effectiveLengthCm =
    finalGarmentMeasurements?.targetLengthCm ?? targetRequirement.finishedLengthCm;

  const usablePanels: RecoveredPanel[] = garments
    .flatMap((g) => g.recoveredPanels)
    .filter((p) => p.usability !== 'unusable' && p.usableAreaCm2 > 0);

  const structuralPanels = usablePanels.filter((p) => p.usability !== 'trim_only');
  const totalUsableSourceCm2 = usablePanels.reduce((s, p) => s + p.usableAreaCm2, 0);
  const totalUsableSourceMinCm2 = garments.reduce(
    (s, g) => s + (g.recoveryRange?.usableMinCm2 ?? Math.round(g.usableCuttingAreaCm2 * 0.84)),
    0,
  );
  const totalUsableSourceMaxCm2 = garments.reduce(
    (s, g) => s + (g.recoveryRange?.usableMaxCm2 ?? Math.round(g.usableCuttingAreaCm2 * 1.16)),
    0,
  );

  const largestSourcePanelLengthCm = structuralPanels.reduce(
    (max, p) => Math.max(max, p.lengthCm),
    0,
  );
  const largestSourcePanelWidthCm = structuralPanels.reduce(
    (max, p) => Math.max(max, p.widthCm),
    0,
  );

  // Account for extra cutting overhead when piecing from multiple small source garments
  const requiredMidCm2 = Math.round(
    (targetRequirement.requiredAreaMinCm2 + targetRequirement.requiredAreaMaxCm2) / 2,
  );
  const coverageRatio = requiredMidCm2 > 0 ? totalUsableSourceCm2 / requiredMidCm2 : 0;
  const shortfallCm2 = Math.max(0, requiredMidCm2 - totalUsableSourceCm2);
  const shortfallM2 = Number((shortfallCm2 / 10000).toFixed(2));
  const allPanelsPhysicallyMeasured = areAllPanelsPhysicallyMeasured(usablePanels);

  const panelDimensionBlockers: string[] = [];
  const additionalMaterialsRequired: string[] = [];

  // Check if longest required continuous target panel exceeds largest available source panel
  const needsContinuousLongPanel =
    brief.targetCategory === 'dress' ||
    brief.targetCategory === 'coat' ||
    brief.targetCategory === 'trousers';

  if (
    needsContinuousLongPanel &&
    largestSourcePanelLengthCm > 0 &&
    largestSourcePanelLengthCm < effectiveLengthCm * 0.58 &&
    structuralPanels.length < 6
  ) {
    panelDimensionBlockers.push(
      isEn
        ? `Largest source panel (${largestSourcePanelLengthCm} cm) is too short for uninterrupted ${brief.targetCategory} panels (~${effectiveLengthCm} cm), requiring horizontal waist/tier seaming or a shorter target garment.`
        : `O maior painel disponível (${largestSourcePanelLengthCm} cm) é demasiado curto para painéis contínuos de ${brief.targetCategory} (~${effectiveLengthCm} cm), exigindo cortes horizontais com costuras ou adaptação para uma peça mais curta.`,
    );
  }

  // Check severe stretch / structural mismatch for outerwear/tailoring
  const allSourceAreTshirts =
    garments.length > 0 && garments.every((g) => g.category === 'tshirt' || g.category === 'top');
  if (allSourceAreTshirts && (brief.targetCategory === 'coat' || brief.targetCategory === 'jacket' || brief.targetCategory === 'corset')) {
    panelDimensionBlockers.push(
      isEn
        ? 'Lightweight T-shirt jersey lacks structural body for a tailored coat/jacket/corset without heavy fusible interfacing or woven shell reinforcement.'
        : 'Malha fina de T-shirt não tem estrutura para sobretudo/casaco/corpete estruturado sem entretela forte ou tecido plano adicional.',
    );
  }

  let tier: MaterialFeasibilityTier;
  let recommendedAdaptedCategory: TargetGarmentCategory | undefined;

  if (coverageRatio < 0.72 || (coverageRatio < 0.85 && panelDimensionBlockers.length > 0)) {
    tier = 'not_feasible_as_requested';
    recommendedAdaptedCategory = chooseAdaptedFeasibleCategory(
      brief.targetCategory,
      totalUsableSourceCm2,
      largestSourcePanelLengthCm,
      garments,
    );
    additionalMaterialsRequired.push(
      isEn
        ? `At least +${Math.max(0.35, shortfallM2).toFixed(2)} m² of complementary fabric if keeping full ${brief.targetCategory} silhouette`
        : `Pelo menos +${Math.max(0.35, shortfallM2).toFixed(2)} m² de tecido complementar caso mantenha a silhueta completa`,
    );
  } else if (coverageRatio < 0.96 || panelDimensionBlockers.length > 0) {
    tier = 'feasible_with_additional_materials';
    const addM2 = Math.max(0.25, shortfallM2);
    additionalMaterialsRequired.push(
      isEn
        ? `+${addM2.toFixed(2)} m² complementary contrast/lining fabric (and matching interfacing/closures)`
        : `+${addM2.toFixed(2)} m² de tecido complementar/contraste ou forro (e entretela/fechos compatíveis)`,
    );
  } else if (allPanelsPhysicallyMeasured) {
    tier = 'feasible_from_supplied';
  } else {
    tier = 'pending_physical_verification';
  }

  const usableM2Str = (totalUsableSourceCm2 / 10000).toFixed(2);
  const reqMinStr = (targetRequirement.requiredAreaMinCm2 / 10000).toFixed(2);
  const reqMaxStr = (targetRequirement.requiredAreaMaxCm2 / 10000).toFixed(2);

  let summaryPt = '';
  let summaryEn = '';
  let adaptationAdvicePt = '';
  let adaptationAdviceEn = '';

  const adaptedPtMap: Record<TargetGarmentCategory, string> = {
    top: 'top escultórico/assimétrico',
    skirt: 'saia midi/mini em painéis',
    corset: 'corpete estruturado',
    jacket: 'casaco curto em blocos de tecido',
    dress: 'vestido curto modular',
    shirt: 'camisa híbrida',
    blouse: 'blusa drapeada',
    trousers: 'calças curtas',
    coat: 'casaco médio',
    two_piece: 'conjunto curto',
    custom: 'peça modular adaptada',
  };

  if (tier === 'not_feasible_as_requested') {
    const adaptedPt = adaptedPtMap[recommendedAdaptedCategory ?? 'top'];
    const adaptedEn = recommendedAdaptedCategory ?? 'top';
    summaryPt = `Material insuficiente para a peça pedida: tecido útil estimado (${usableM2Str.replace('.', ',')} m²) é inferior ao necessário (${reqMinStr.replace('.', ',')}–${reqMaxStr.replace('.', ',')} m², cobertura ${Math.round(coverageRatio * 100)}%).`;
    summaryEn = `Insufficient material for the requested garment: estimated usable fabric (${usableM2Str} m²) is below required range (${reqMinStr}–${reqMaxStr} m², ${Math.round(coverageRatio * 100)}% coverage).`;
    adaptationAdvicePt = `Adaptação automática do motor: propomos (1) converter para um ${adaptedPt} exequível só com as peças fornecidas, (2) manter o pedido acrescentando +${Math.max(0.35, shortfallM2).toFixed(2).replace('.', ',')} m² de tecido complementar, e (3) uma peça híbrida/assimétrica compacta.`;
    adaptationAdviceEn = `Automatic engine adaptation: we propose (1) adapting to a feasible ${adaptedEn} using only the supplied garments, (2) keeping the requested garment by adding +${Math.max(0.35, shortfallM2).toFixed(2)} m² complementary fabric, and (3) a compact modular/asymmetric adaptation.`;
  } else if (tier === 'feasible_with_additional_materials') {
    summaryPt = `Exequível com materiais adicionais: tecido disponível (~${usableM2Str.replace('.', ',')} m²) cobre ${Math.round(coverageRatio * 100)}% da necessidade (${reqMinStr.replace('.', ',')}–${reqMaxStr.replace('.', ',')} m²).`;
    summaryEn = `Feasible with additional materials: available fabric (~${usableM2Str} m²) covers ${Math.round(coverageRatio * 100)}% of requirement (${reqMinStr}–${reqMaxStr} m²).`;
    adaptationAdvicePt = `Recomenda-se tecido complementar/forro (+${Math.max(0.25, shortfallM2).toFixed(2).replace('.', ',')} m²) ou cortes modulares com painéis contrastantes para garantir margens de costura.`;
    adaptationAdviceEn = `Add complementary/contrast or lining fabric (+${Math.max(0.25, shortfallM2).toFixed(2)} m²) or modular contrast paneling to protect seam allowances.`;
  } else if (tier === 'feasible_from_supplied') {
    summaryPt = `Exequível com as peças fornecidas (painéis medidos fisicamente: ${usableM2Str.replace('.', ',')} m² vs. ${reqMinStr.replace('.', ',')}–${reqMaxStr.replace('.', ',')} m²). Aprovação final de produção requer validação de ateliê.`;
    summaryEn = `Feasible using supplied garments (physically measured panels: ${usableM2Str} m² vs. ${reqMinStr}–${reqMaxStr} m²). Final production readiness still requires professional atelier validation.`;
    adaptationAdvicePt = 'Painéis físicos confirmam área útil suficiente; respeite fio direito e sentido da elasticidade no plano de corte.';
    adaptationAdviceEn = 'Physically measured panels confirm sufficient usable area; preserve grainline and stretch orientation during cutting.';
  } else {
    summaryPt = `Potencialmente exequível (pendente de medição física): área estimada (${usableM2Str.replace('.', ',')} m²) cobre o intervalo previsto (${reqMinStr.replace('.', ',')}–${reqMaxStr.replace('.', ',')} m²).`;
    summaryEn = `Potentially feasible pending physical verification: estimated usable fabric (${usableM2Str} m²) covers target range (${reqMinStr}–${reqMaxStr} m²).`;
    adaptationAdvicePt = 'Meça os painéis reais após desmanchar as peças para confirmar o encaixe definitivo antes de cortar.';
    adaptationAdviceEn = 'Measure actual disassembled panels to confirm final cutting layout before cutting.';
  }

  return {
    tier,
    requestedCategory: brief.targetCategory,
    recommendedAdaptedCategory,
    targetRequirement,
    totalUsableSourceCm2,
    totalUsableSourceMinCm2,
    totalUsableSourceMaxCm2,
    largestSourcePanelLengthCm,
    largestSourcePanelWidthCm,
    coverageRatio: Number(coverageRatio.toFixed(2)),
    shortfallCm2,
    shortfallM2,
    allPanelsPhysicallyMeasured,
    panelDimensionBlockers,
    additionalMaterialsRequired,
    summaryPt,
    summaryEn,
    adaptationAdvicePt,
    adaptationAdviceEn,
  };
}
