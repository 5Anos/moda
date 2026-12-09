import type {
  BodyMeasurements,
  DesignBrief,
  FinalGarmentMeasurements,
  Language,
  PatternPiece,
  RecoveredPanel,
  SessionSourceGarment,
  TargetGarmentCategory,
} from '../../types/studio';
import {
  estimateTargetGarmentRequirements,
  type TargetGarmentRequirementEstimate,
} from '../garmentSizeEstimator';
import { areAllPanelsPhysicallyMeasured, summarizeGarmentRecovery } from '../textileRecovery';
import { runSmartFabricOptimization } from '../fabricOptimizer';
import { ensurePanelGeometry, normalizePanelUsability } from '../panelGeometry';

/**
 * PROPRIETARY MODULE 9 (FEASIBILITY-CONTROLLED DESIGN GATE)
 *
 * Ensures real component-level panel geometry & separated recovery pools actively CONTROL
 * fashion design proposals.
 * - Uses ONLY valid structural subregions (`full_panel` + intact regions of `partial_use`)
 *   for structural target pieces — NEVER total original garment area, NEVER `unusable` panels,
 *   and NEVER allows `details_only` components to satisfy full-size structural pieces.
 * - Evaluates requested AND candidate adapted target garments independently via real 2D
 *   geometric trial fitting (`runSmartFabricOptimization`), never hardcoding outcomes.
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
  /** Structural full/partial panel usable area (details-only excluded from structural total) */
  totalUsableSourceCm2: number;
  /** Details-only usable fabric pool (small trims, pockets, bindings, short sleeves) */
  detailsOnlySourceCm2: number;
  unusableComponentsCount: number;
  totalUsableSourceMinCm2: number;
  totalUsableSourceMaxCm2: number;
  largestSourcePanelLengthCm: number;
  largestSourcePanelWidthCm: number;
  coverageRatio: number; // usable / requiredMid
  shortfallCm2: number;
  shortfallM2: number;
  allPanelsPhysicallyMeasured: boolean;
  structuralPiecesPlacedRatio: number;
  panelDimensionBlockers: string[];
  additionalMaterialsRequired: string[];
  summaryPt: string;
  summaryEn: string;
  adaptationAdvicePt: string;
  adaptationAdviceEn: string;
}

/**
 * Converts a TargetGarmentRequirementEstimate's required panels into trial PatternPieces
 * and runs the real 2D geometric optimizer against supplied recovered panels.
 */
function runGeometricTrialForCategory(params: {
  category: TargetGarmentCategory;
  brief: DesignBrief;
  bodyMeasurements?: BodyMeasurements;
  finalGarmentMeasurements?: FinalGarmentMeasurements;
  availablePanels: RecoveredPanel[];
  language: Language;
}): {
  requirement: TargetGarmentRequirementEstimate;
  totalStructuralInstances: number;
  placedStructuralInstances: number;
  structuralPlacedRatio: number;
  unplacedStructuralCount: number;
  structuralRequiredAreaCm2: number;
} {
  const requirement = estimateTargetGarmentRequirements({
    targetCategory: params.category,
    targetSize: params.brief.targetSize ?? 'M',
    profileId: params.brief.targetSizingProfile ?? 'womenswear',
    fit: params.brief.targetFit ?? 'regular',
    length: params.category === params.brief.targetCategory ? params.brief.length : 'standard',
    bodyMeasurements: params.bodyMeasurements,
  });

  const primaryMaterial = params.availablePanels[0]?.material ?? 'unknown';
  const primaryGarmentId = params.availablePanels[0]?.garmentId ?? '';

  const trialPieces: PatternPiece[] = requirement.requiredPanels.map((rp) => ({
    id: rp.id,
    name: params.language === 'en' ? rp.nameEn : rp.namePt,
    quantity: rp.quantity,
    widthCm: rp.widthCm,
    heightCm:
      params.category === params.brief.targetCategory &&
      params.finalGarmentMeasurements?.targetLengthCm &&
      rp.componentRole === 'structural_panel' &&
      rp.heightCm >= requirement.finishedLengthCm * 0.65
        ? Math.min(rp.heightCm, params.finalGarmentMeasurements.targetLengthCm)
        : rp.heightCm,
    seamAllowanceCm: rp.seamAllowanceCm,
    requiredMaterial: 'unknown', // Allow matching across any supplied source fabric during feasibility trial
    sourceGarmentId: primaryGarmentId,
    sourceGarmentName: primaryMaterial,
    grainLocked: rp.componentRole === 'structural_panel',
    stretchRequired: 'none',
    componentRole: rp.componentRole,
  }));

  const report = runSmartFabricOptimization({
    patternPieces: trialPieces,
    availablePanels: params.availablePanels,
    language: params.language,
  });

  const structuralSpecs = requirement.requiredPanels.filter(
    (rp) => rp.componentRole === 'structural_panel',
  );
  const totalStructuralInstances = structuralSpecs.reduce((s, rp) => s + rp.quantity, 0);
  const structuralRequiredAreaCm2 = structuralSpecs.reduce((s, rp) => s + rp.areaCm2, 0);
  const unplacedStructuralCount = report.unplacedPieces.filter(
    (u) => u.componentRole !== 'small_detail',
  ).length;
  const placedStructuralInstances = Math.max(0, totalStructuralInstances - unplacedStructuralCount);
  const structuralPlacedRatio =
    totalStructuralInstances > 0 ? placedStructuralInstances / totalStructuralInstances : 0;

  return {
    requirement,
    totalStructuralInstances,
    placedStructuralInstances,
    structuralPlacedRatio,
    unplacedStructuralCount,
    structuralRequiredAreaCm2,
  };
}

/**
 * Independently evaluates candidate adapted target categories using actual geometric
 * trial fitting on the customer's real recovered panels — NEVER hardcoding feasibility.
 */
function selectBestFeasibleAdaptedCategory(params: {
  requested: TargetGarmentCategory;
  brief: DesignBrief;
  bodyMeasurements?: BodyMeasurements;
  availablePanels: RecoveredPanel[];
  garments: SessionSourceGarment[];
  language: Language;
}): TargetGarmentCategory | undefined {
  const { requested, brief, bodyMeasurements, availablePanels, garments, language } = params;
  const hasStructuredWoven = garments.some(
    (g) => g.category === 'jeans' || g.category === 'trousers' || g.category === 'jacket' || g.category === 'coat',
  );
  const allLightweightKnit =
    garments.length > 0 && garments.every((g) => g.category === 'tshirt' || g.category === 'top');

  const candidates: TargetGarmentCategory[] =
    requested === 'top'
      ? allLightweightKnit
        ? ['skirt']
        : ['corset', 'skirt']
      : hasStructuredWoven
        ? ['corset', 'skirt', 'top']
        : allLightweightKnit
          ? ['top', 'skirt']
          : ['top', 'skirt', 'corset'];

  let bestCategory: TargetGarmentCategory | undefined;
  let bestScore = -1;

  for (const cand of candidates) {
    if (cand === requested) continue;
    const trial = runGeometricTrialForCategory({
      category: cand,
      brief,
      bodyMeasurements,
      availablePanels,
      language,
    });
    if (trial.structuralPlacedRatio > bestScore && trial.placedStructuralInstances > 0) {
      bestScore = trial.structuralPlacedRatio;
      bestCategory = cand;
    }
    if (trial.structuralPlacedRatio >= 1.0) {
      return cand;
    }
  }

  return bestScore >= 0.5 ? bestCategory : undefined;
}

/**
 * Evaluates whether the supplied source garments can realistically support the customer's
 * requested target garment using real panel geometry & separated recovery pools.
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

  const allPanels: RecoveredPanel[] = garments.flatMap((g) => g.recoveredPanels);
  const recoverySummary = summarizeGarmentRecovery(allPanels);

  const usablePanels = allPanels.filter(
    (p) => normalizePanelUsability(p) !== 'unusable' && p.usableAreaCm2 > 0,
  );
  const structuralPanels = usablePanels.filter((p) => {
    const tier = normalizePanelUsability(p);
    return tier === 'full_panel' || tier === 'partial_use';
  });

  // Strict separation: structural pool NEVER inflated by details_only or unusable panels!
  const totalUsableSourceCm2 = recoverySummary.fullPanelUsableAreaCm2;
  const detailsOnlySourceCm2 = recoverySummary.detailsOnlyUsableAreaCm2;
  const unusableComponentsCount = recoverySummary.componentCounts.unusable;

  const totalUsableSourceMinCm2 =
    totalUsableSourceCm2 === 0
      ? 0
      : garments.reduce((s, g) => {
          const gSum = summarizeGarmentRecovery(g.recoveredPanels);
          if (gSum.fullPanelUsableAreaCm2 === 0) return s;
          return s + (g.recoveryRange?.usableMinCm2 ?? Math.round(gSum.fullPanelUsableAreaCm2 * 0.84));
        }, 0);
  const totalUsableSourceMaxCm2 =
    totalUsableSourceCm2 === 0
      ? 0
      : garments.reduce((s, g) => {
          const gSum = summarizeGarmentRecovery(g.recoveredPanels);
          if (gSum.fullPanelUsableAreaCm2 === 0) return s;
          return s + (g.recoveryRange?.usableMaxCm2 ?? Math.round(gSum.fullPanelUsableAreaCm2 * 1.16));
        }, 0);

  // Measure largest actual continuous intact subregion (NOT outer bounding box!)
  let largestSourcePanelLengthCm = 0;
  let largestSourcePanelWidthCm = 0;
  for (const p of structuralPanels) {
    const geom = ensurePanelGeometry(p);
    for (const sub of geom.usableSubregions) {
      largestSourcePanelLengthCm = Math.max(
        largestSourcePanelLengthCm,
        Math.round(sub.maxInscribedRect.heightCm),
      );
      largestSourcePanelWidthCm = Math.max(
        largestSourcePanelWidthCm,
        Math.round(sub.maxInscribedRect.widthCm),
      );
    }
  }

  // Run REAL 2D geometric trial fitting for the requested target garment
  const trial = runGeometricTrialForCategory({
    category: brief.targetCategory,
    brief,
    bodyMeasurements,
    finalGarmentMeasurements,
    availablePanels: allPanels,
    language,
  });
  const targetRequirement = trial.requirement;

  const effectiveLengthCm =
    finalGarmentMeasurements?.targetLengthCm ?? targetRequirement.finishedLengthCm;
  const requiredMidCm2 = Math.round(
    (targetRequirement.requiredAreaMinCm2 + targetRequirement.requiredAreaMaxCm2) / 2,
  );
  const coverageRatio = requiredMidCm2 > 0 ? totalUsableSourceCm2 / requiredMidCm2 : 0;
  const shortfallCm2 = Math.max(0, requiredMidCm2 - totalUsableSourceCm2);
  const shortfallM2 = Number((shortfallCm2 / 10000).toFixed(2));
  const allPanelsPhysicallyMeasured = areAllPanelsPhysicallyMeasured(usablePanels);

  const panelDimensionBlockers: string[] = [];
  const additionalMaterialsRequired: string[] = [];

  // Case 0: Zero usable structural cloth (e.g. 100% unusable garment or details-only scraps)
  if (structuralPanels.length === 0 || totalUsableSourceCm2 === 0) {
    panelDimensionBlockers.push(
      isEn
        ? 'No usable structural fabric panels remain in the supplied garment(s) (all components are marked unusable or details-only).'
        : 'Não existem painéis estruturais aproveitáveis nas peças fornecidas (todos os componentes estão inutilizáveis ou reservados apenas para detalhes).',
    );
    additionalMaterialsRequired.push(
      isEn
        ? `Supply usable source garments or at least ${(Math.max(0.6, requiredMidCm2 / 10000)).toFixed(2)} m² of intact fabric before generating a garment.`
        : `Forneça peças de origem aproveitáveis ou pelo menos ${(Math.max(0.6, requiredMidCm2 / 10000)).toFixed(2).replace('.', ',')} m² de tecido intacto.`,
    );

    return {
      tier: 'not_feasible_as_requested',
      requestedCategory: brief.targetCategory,
      recommendedAdaptedCategory: undefined,
      targetRequirement,
      totalUsableSourceCm2: 0,
      detailsOnlySourceCm2,
      unusableComponentsCount,
      totalUsableSourceMinCm2: 0,
      totalUsableSourceMaxCm2: 0,
      largestSourcePanelLengthCm: 0,
      largestSourcePanelWidthCm: 0,
      coverageRatio: 0,
      shortfallCm2: requiredMidCm2,
      shortfallM2: Number((requiredMidCm2 / 10000).toFixed(2)),
      allPanelsPhysicallyMeasured: false,
      structuralPiecesPlacedRatio: 0,
      panelDimensionBlockers,
      additionalMaterialsRequired,
      summaryPt:
        'Nenhum painel estrutural aproveitável disponível: as peças fornecidas não têm tecido utilizável suficiente para gerar moldes principais. Adicione peças ou materiais utilizáveis.',
      summaryEn:
        'No usable structural panels available: supplied garments have zero usable main fabric to cut structural patterns. Please provide usable garments or materials.',
      adaptationAdvicePt:
        'Rever a classificação dos componentes ou adicionar peças de origem com painéis intactos.',
      adaptationAdviceEn:
        'Review component usability classifications or supply source garments with intact structural panels.',
    };
  }

  // Geometric trial blocker reporting
  if (trial.unplacedStructuralCount > 0) {
    panelDimensionBlockers.push(
      isEn
        ? `Geometric panel trial: ${trial.unplacedStructuralCount} of ${trial.totalStructuralInstances} structural pattern pieces do not fit inside the intact usable subregions (max continuous intact height ${largestSourcePanelLengthCm} cm × width ${largestSourcePanelWidthCm} cm).`
        : `Teste geométrico de painéis: ${trial.unplacedStructuralCount} de ${trial.totalStructuralInstances} peças estruturais do molde não encaixam nas sub-regiões úteis intactas (altura contínua máxima ${largestSourcePanelLengthCm} cm × largura ${largestSourcePanelWidthCm} cm).`,
    );
  }

  const needsContinuousLongPanel =
    brief.targetCategory === 'dress' ||
    brief.targetCategory === 'coat' ||
    brief.targetCategory === 'trousers';

  if (
    needsContinuousLongPanel &&
    largestSourcePanelLengthCm > 0 &&
    largestSourcePanelLengthCm < effectiveLengthCm * 0.56 &&
    structuralPanels.length < 6
  ) {
    panelDimensionBlockers.push(
      isEn
        ? `Largest intact subregion (${largestSourcePanelLengthCm} cm tall) is shorter than uninterrupted ${brief.targetCategory} panels (~${effectiveLengthCm} cm), requiring horizontal seaming or a shorter garment.`
        : `A maior sub-região intacta (${largestSourcePanelLengthCm} cm de altura) é mais curta do que os painéis contínuos de ${brief.targetCategory} (~${effectiveLengthCm} cm), exigindo recortes horizontais ou uma peça mais curta.`,
    );
  }

  const usableGarments = garments.filter(
    (g) => summarizeGarmentRecovery(g.recoveredPanels).fullPanelUsableAreaCm2 > 0,
  );
  const allSourceAreTshirts =
    usableGarments.length > 0 &&
    usableGarments.every((g) => g.category === 'tshirt' || g.category === 'top');
  if (
    allSourceAreTshirts &&
    (brief.targetCategory === 'coat' ||
      brief.targetCategory === 'jacket' ||
      brief.targetCategory === 'corset')
  ) {
    panelDimensionBlockers.push(
      isEn
        ? 'Lightweight T-shirt jersey lacks structural body for a tailored coat/jacket/corset without heavy fusible interfacing or woven shell reinforcement.'
        : 'Malha fina de T-shirt não tem estrutura para sobretudo/casaco/corpete estruturado sem entretela forte ou tecido plano adicional.',
    );
  }

  let tier: MaterialFeasibilityTier;
  let recommendedAdaptedCategory: TargetGarmentCategory | undefined;

  if (
    trial.structuralPlacedRatio < 0.65 ||
    coverageRatio < 0.68 ||
    (coverageRatio < 0.85 && trial.unplacedStructuralCount >= 2)
  ) {
    tier = 'not_feasible_as_requested';
    recommendedAdaptedCategory = selectBestFeasibleAdaptedCategory({
      requested: brief.targetCategory,
      brief,
      bodyMeasurements,
      availablePanels: allPanels,
      garments: usableGarments,
      language,
    });
    additionalMaterialsRequired.push(
      isEn
        ? `At least +${Math.max(0.35, shortfallM2).toFixed(2)} m² of complementary fabric if keeping full ${brief.targetCategory} silhouette`
        : `Pelo menos +${Math.max(0.35, shortfallM2).toFixed(2)} m² de tecido complementar caso mantenha a silhueta completa`,
    );
  } else if (
    trial.unplacedStructuralCount > 0 ||
    coverageRatio < 0.94 ||
    panelDimensionBlockers.length > 0
  ) {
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
  const detailsM2Str = (detailsOnlySourceCm2 / 10000).toFixed(2);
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

  const detailsSuffixPt =
    detailsOnlySourceCm2 > 0
      ? ` (+ ${detailsM2Str.replace('.', ',')} m² reservados exclusivamente para detalhes/acabamentos)`
      : '';
  const detailsSuffixEn =
    detailsOnlySourceCm2 > 0
      ? ` (+ ${detailsM2Str} m² reserved strictly for small details/trims)`
      : '';

  if (tier === 'not_feasible_as_requested') {
    const adaptedPt = adaptedPtMap[recommendedAdaptedCategory ?? 'top'];
    const adaptedEn = recommendedAdaptedCategory ?? 'top';
    summaryPt = `Material insuficiente para a peça pedida: painéis estruturais úteis (${usableM2Str.replace('.', ',')} m²${detailsSuffixPt}) cobrem apenas ${Math.round(trial.structuralPlacedRatio * 100)}% das peças principais do molde (${reqMinStr.replace('.', ',')}–${reqMaxStr.replace('.', ',')} m²).`;
    summaryEn = `Insufficient material for the requested garment: usable structural panels (${usableM2Str} m²${detailsSuffixEn}) geometrically cover only ${Math.round(trial.structuralPlacedRatio * 100)}% of main pattern pieces (${reqMinStr}–${reqMaxStr} m²).`;
    adaptationAdvicePt = recommendedAdaptedCategory
      ? `Adaptação por geometria real: propomos (1) converter para um ${adaptedPt} exequível só com os painéis intactos disponíveis, (2) manter o pedido acrescentando +${Math.max(0.35, shortfallM2).toFixed(2).replace('.', ',')} m² de tecido complementar, e (3) uma construção modular compacta.`
      : `Material estrutural muito reduzido: adicione pelo menos +${Math.max(0.35, shortfallM2).toFixed(2).replace('.', ',')} m² de tecido complementar ou novas peças de origem.`;
    adaptationAdviceEn = recommendedAdaptedCategory
      ? `Geometry-driven adaptation: we propose (1) adapting to a feasible ${adaptedEn} using only intact supplied panels, (2) keeping the requested garment by adding +${Math.max(0.35, shortfallM2).toFixed(2)} m² complementary fabric, and (3) a compact modular adaptation.`
      : `Structural cloth is very limited: supply at least +${Math.max(0.35, shortfallM2).toFixed(2)} m² complementary fabric or additional source garments.`;
  } else if (tier === 'feasible_with_additional_materials') {
    summaryPt = `Exequível com materiais adicionais: painéis estruturais úteis (~${usableM2Str.replace('.', ',')} m²${detailsSuffixPt}) cobrem ${Math.round(trial.structuralPlacedRatio * 100)}% dos moldes principais (${reqMinStr.replace('.', ',')}–${reqMaxStr.replace('.', ',')} m²).`;
    summaryEn = `Feasible with additional materials: usable structural panels (~${usableM2Str} m²${detailsSuffixEn}) fit ${Math.round(trial.structuralPlacedRatio * 100)}% of main pattern pieces (${reqMinStr}–${reqMaxStr} m²).`;
    adaptationAdvicePt = `Recomenda-se tecido complementar/forro (+${Math.max(0.25, shortfallM2).toFixed(2).replace('.', ',')} m²) ou recortes modulares contrastantes para proteger margens de costura.`;
    adaptationAdviceEn = `Add complementary/contrast or lining fabric (+${Math.max(0.25, shortfallM2).toFixed(2)} m²) or modular contrast paneling to protect seam allowances.`;
  } else if (tier === 'feasible_from_supplied') {
    summaryPt = `Exequível com os painéis fornecidos (medidos fisicamente: ${usableM2Str.replace('.', ',')} m²${detailsSuffixPt} vs. ${reqMinStr.replace('.', ',')}–${reqMaxStr.replace('.', ',')} m²). Aprovação final de produção requer validação de ateliê.`;
    summaryEn = `Feasible using supplied panels (physically measured: ${usableM2Str} m²${detailsSuffixEn} vs. ${reqMinStr}–${reqMaxStr} m²). Final production readiness still requires professional atelier validation.`;
    adaptationAdvicePt =
      'Sub-regiões medidas fisicamente acomodam os moldes principais; respeite o fio direito, o sentido da elasticidade e as zonas excluídas no plano de corte.';
    adaptationAdviceEn =
      'Physically measured subregions accommodate main patterns; preserve grainline, stretch orientation, and excluded damage zones during cutting.';
  } else {
    summaryPt = `Potencialmente exequível (pendente de medição física): painéis estruturais estimados (${usableM2Str.replace('.', ',')} m²${detailsSuffixPt}) encaixam os moldes principais no teste 2D preliminar.`;
    summaryEn = `Potentially feasible pending physical verification: estimated structural panels (${usableM2Str} m²${detailsSuffixEn}) fit main pattern pieces in preliminary 2D trial.`;
    adaptationAdvicePt =
      'Meça os painéis reais após desmanchar as peças e assinale danos localizados antes de cortar.';
    adaptationAdviceEn =
      'Measure actual disassembled panels and mark any localized damage before cutting.';
  }

  return {
    tier,
    requestedCategory: brief.targetCategory,
    recommendedAdaptedCategory,
    targetRequirement,
    totalUsableSourceCm2,
    detailsOnlySourceCm2,
    unusableComponentsCount,
    totalUsableSourceMinCm2,
    totalUsableSourceMaxCm2,
    largestSourcePanelLengthCm,
    largestSourcePanelWidthCm,
    coverageRatio: Number(coverageRatio.toFixed(2)),
    shortfallCm2,
    shortfallM2,
    allPanelsPhysicallyMeasured,
    structuralPiecesPlacedRatio: Number(trial.structuralPlacedRatio.toFixed(2)),
    panelDimensionBlockers,
    additionalMaterialsRequired,
    summaryPt,
    summaryEn,
    adaptationAdvicePt,
    adaptationAdviceEn,
  };
}
