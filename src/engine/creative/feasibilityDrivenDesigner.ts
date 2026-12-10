import type {
  BodyMeasurements,
  DesignBrief,
  FashionConcept,
  FeasibilityReport,
  FinalGarmentMeasurements,
  Language,
  MaterialCompatibilityReport,
  PatternPiece,
  RecoveredPanel,
  SessionSourceGarment,
  TargetGarmentCategory,
  ValidationStage,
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
  missingStructuralPieces: string[];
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
  unplacedStructuralNames: string[];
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
  const unplacedStructuralItems = report.unplacedPieces.filter(
    (u) => u.componentRole !== 'small_detail',
  );
  const unplacedStructuralCount = unplacedStructuralItems.length;
  const unplacedStructuralNames = Array.from(
    new Set(unplacedStructuralItems.map((u) => u.pieceName.replace(/\s*\(#\d+\)$/, '').trim())),
  );
  const placedStructuralInstances = Math.max(0, totalStructuralInstances - unplacedStructuralCount);
  const structuralPlacedRatio =
    totalStructuralInstances > 0 ? placedStructuralInstances / totalStructuralInstances : 0;

  return {
    requirement,
    totalStructuralInstances,
    placedStructuralInstances,
    structuralPlacedRatio,
    unplacedStructuralCount,
    unplacedStructuralNames,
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
      missingStructuralPieces: trial.unplacedStructuralNames,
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
      ? `; +${detailsM2Str.replace('.', ',')} m² reservados exclusivamente para detalhes/acabamentos`
      : '';
  const detailsSuffixEn =
    detailsOnlySourceCm2 > 0
      ? `; +${detailsM2Str} m² reserved strictly for small details/trims`
      : '';

  if (tier === 'not_feasible_as_requested') {
    const adaptedPt = adaptedPtMap[recommendedAdaptedCategory ?? 'top'];
    const adaptedEn = recommendedAdaptedCategory ?? 'top';
    const missingListPt =
      trial.unplacedStructuralNames.length > 0
        ? ` Peças estruturais sem painel suficiente: ${trial.unplacedStructuralNames.slice(0, 4).join(', ')}.`
        : '';
    const missingListEn =
      trial.unplacedStructuralNames.length > 0
        ? ` Unplaced structural pieces: ${trial.unplacedStructuralNames.slice(0, 4).join(', ')}.`
        : '';
    summaryPt = `Material insuficiente para a peça pedida: painéis estruturais úteis (${usableM2Str.replace('.', ',')} m²${detailsSuffixPt}) cobrem apenas ${Math.round(trial.structuralPlacedRatio * 100)}% das peças principais do molde (${reqMinStr.replace('.', ',')}–${reqMaxStr.replace('.', ',')} m²).${missingListPt}`;
    summaryEn = `Insufficient material for the requested garment: usable structural panels (${usableM2Str} m²${detailsSuffixEn}) geometrically cover only ${Math.round(trial.structuralPlacedRatio * 100)}% of main pattern pieces (${reqMinStr}–${reqMaxStr} m²).${missingListEn}`;
    adaptationAdvicePt = recommendedAdaptedCategory
      ? `Todas as 3 propostas mantêm a categoria pedida com indicação honesta do défice (+${Math.max(0.35, shortfallM2).toFixed(2).replace('.', ',')} m² de tecido complementar). Se desejar, pode optar voluntariamente por explorar um(a) ${adaptedPt} com os tecidos atuais.`
      : `Material estrutural muito reduzido: adicione pelo menos +${Math.max(0.35, shortfallM2).toFixed(2).replace('.', ',')} m² de tecido complementar ou novas peças de origem.`;
    adaptationAdviceEn = recommendedAdaptedCategory
      ? `All 3 proposals remain in your requested category with honest shortfall disclosure (+${Math.max(0.35, shortfallM2).toFixed(2)} m² complementary fabric). Optionally, you may choose to explore a ${adaptedEn} using only your supplied textiles.`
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
    missingStructuralPieces: trial.unplacedStructuralNames,
    panelDimensionBlockers,
    additionalMaterialsRequired,
    summaryPt,
    summaryEn,
    adaptationAdvicePt,
    adaptationAdviceEn,
  };
}

export interface ProposalFeasibilityEvaluation {
  tier: MaterialFeasibilityTier;
  validationStage: ValidationStage;
  missingStructuralPieces: string[];
  complementaryFabricM2: number;
  optionalAlternativeCategory?: TargetGarmentCategory;
  explanationPt: string;
  explanationEn: string;
}

const CATEGORY_LABEL_PT: Record<TargetGarmentCategory, string> = {
  dress: 'vestido',
  jacket: 'casaco',
  coat: 'sobretudo',
  skirt: 'saia',
  trousers: 'calças',
  top: 'top',
  blouse: 'blusa',
  shirt: 'camisa',
  corset: 'corpete',
  two_piece: 'conjunto de 2 peças',
  custom: 'peça personalizada',
};

/**
 * Individually evaluates a SINGLE generated proposal against its OWN 2D FeasibilityReport,
 * its OWN MaterialCompatibilityReport, and physical measurement status.
 *
 * Strict invariants:
 * - NEVER shares Proposal 1's verdict with Proposals 2 or 3.
 * - NEVER returns `feasible_from_supplied` unless EVERY pattern piece is placed inside valid
 *   panel geometry, zero geometry violations exist, ALL relevant panels are physically measured
 *   in cm (`provenance === 'physically_measured'`), and zero critical material incompatibilities exist.
 */
export function evaluateProposalFeasibility(params: {
  concept: FashionConcept;
  feasibilityReport: FeasibilityReport;
  compatibility: MaterialCompatibilityReport;
  garments: SessionSourceGarment[];
  optionalAlternativeCategory?: TargetGarmentCategory;
  language: Language;
}): ProposalFeasibilityEvaluation {
  const { concept, feasibilityReport, compatibility, optionalAlternativeCategory } = params;

  const totalInstances = concept.patternPieces.reduce(
    (s, p) => s + Math.max(1, Math.round(p.quantity)),
    0,
  );
  const structuralTotal = concept.patternPieces
    .filter((p) => p.componentRole !== 'small_detail')
    .reduce((s, p) => s + Math.max(1, Math.round(p.quantity)), 0);

  const unplacedStructural = feasibilityReport.unplacedPieces.filter(
    (u) => u.componentRole !== 'small_detail',
  );
  const missingStructuralPieces = Array.from(
    new Set(unplacedStructural.map((u) => u.pieceName.replace(/\s*\(#\d+\)$/, '').trim())),
  );

  const missingAreaCm2 = feasibilityReport.unplacedPieces.reduce(
    (s, u) => s + Math.round(u.requiredWidthCm * u.requiredHeightCm),
    0,
  );
  const complementaryFabricM2 =
    feasibilityReport.unplacedPieces.length > 0
      ? Math.max(0.25, Number((missingAreaCm2 / 10000).toFixed(2)))
      : 0;

  const criticalCompatibilityIssues = compatibility.issues.filter((i) => i.severity === 'critical');
  const unplacedStructuralRatio =
    structuralTotal > 0 ? unplacedStructural.length / structuralTotal : 0;
  const unplacedAreaRatio =
    feasibilityReport.totalRequiredAreaCm2 > 0
      ? missingAreaCm2 / feasibilityReport.totalRequiredAreaCm2
      : 0;

  let tier: MaterialFeasibilityTier;
  let validationStage: ValidationStage = feasibilityReport.validationStage;

  if (
    !feasibilityReport.geometryChecksPassed ||
    feasibilityReport.status === 'NOT_FEASIBLE' ||
    unplacedStructuralRatio > 0.35 ||
    unplacedAreaRatio > 0.35
  ) {
    tier = 'not_feasible_as_requested';
    validationStage = 'not_feasible';
  } else if (
    feasibilityReport.unplacedPieces.length > 0 ||
    feasibilityReport.status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS'
  ) {
    tier = 'feasible_with_additional_materials';
    validationStage = 'feasible_with_additional_materials';
  } else if (
    !feasibilityReport.allPanelsPhysicallyMeasured ||
    feasibilityReport.status === 'MEASUREMENTS_REQUIRED'
  ) {
    tier = 'pending_physical_verification';
    validationStage =
      feasibilityReport.validationStage === 'standard_size_estimate'
        ? 'standard_size_estimate'
        : 'measurements_required';
  } else if (
    feasibilityReport.status === 'REQUIRES_ATELIER_VALIDATION' ||
    feasibilityReport.materialCompatibilityIssues.length > 0 ||
    criticalCompatibilityIssues.length > 0
  ) {
    tier = 'pending_physical_verification';
    validationStage = 'requires_atelier_validation';
  } else {
    tier = 'feasible_from_supplied';
    validationStage = feasibilityReport.atelierValidated
      ? 'production_ready'
      : 'technically_evaluated';
  }

  const catPt = CATEGORY_LABEL_PT[concept.targetCategory] ?? concept.targetCategory;
  const catEn = concept.targetCategory;
  const compPt = complementaryFabricM2.toFixed(2).replace('.', ',');
  const compEn = complementaryFabricM2.toFixed(2);
  const missingStrPt =
    missingStructuralPieces.length > 0
      ? missingStructuralPieces.join(', ')
      : feasibilityReport.unplacedPieces
          .map((u) => u.pieceName.replace(/\s*\(#\d+\)$/, '').trim())
          .slice(0, 4)
          .join(', ');
  const missingStrEn = missingStrPt;
  const altPt = optionalAlternativeCategory
    ? ` Se preferir aproveitar apenas os tecidos atuais sem tecido extra, pode explorar opcionalmente um(a) ${CATEGORY_LABEL_PT[optionalAlternativeCategory]}.`
    : '';
  const altEn = optionalAlternativeCategory
    ? ` If you prefer using only supplied textiles with zero extra fabric, you may optionally explore a ${optionalAlternativeCategory}.`
    : '';

  let explanationPt: string;
  let explanationEn: string;

  if (tier === 'not_feasible_as_requested') {
    explanationPt = `Este ${catPt} não pode ser confecionado apenas com os tecidos atuais. Faltam painéis contínuos suficientes para: ${missingStrPt || 'peças estruturais principais'}. Para manter esta proposta, é necessário acrescentar aproximadamente +${compPt} m² de tecido complementar compatível.${altPt}`;
    explanationEn = `This ${catEn} cannot be made using only your supplied textiles. Intact continuous panels are missing for: ${missingStrEn || 'main structural pieces'}. To keep this proposal, add approximately +${compEn} m² of compatible complementary fabric.${altEn}`;
  } else if (tier === 'feasible_with_additional_materials') {
    explanationPt = `Esta proposta de ${catPt} encaixa ${totalInstances - feasibilityReport.unplacedPieces.length} de ${totalInstances} moldes nos tecidos fornecidos, mas requer aproximadamente +${compPt} m² de tecido complementar para: ${missingStrPt || 'as peças restantes'}.`;
    explanationEn = `This ${catEn} proposal fits ${totalInstances - feasibilityReport.unplacedPieces.length} of ${totalInstances} pattern pieces onto supplied textiles, requiring approximately +${compEn} m² of complementary fabric for: ${missingStrEn || 'remaining pieces'}.`;
  } else if (tier === 'pending_physical_verification') {
    if (
      feasibilityReport.allPanelsPhysicallyMeasured &&
      (criticalCompatibilityIssues.length > 0 ||
        feasibilityReport.materialCompatibilityIssues.length > 0)
    ) {
      explanationPt = `O encaixe 2D deste ${catPt} foi concluído, mas existem alertas críticos de compatibilidade têxtil/elasticidade que exigem validação presencial de ateliê antes da confeção.`;
      explanationEn = `2D nesting for this ${catEn} succeeded, but critical textile or stretch compatibility alerts require hands-on atelier review before cutting.`;
    } else {
      explanationPt = `Encaixe geométrico 2D preliminar concluído para este ${catPt}, mas ainda não existem medições físicas reais (cm) de todos os painéis desmanchados. Meça fisicamente os painéis antes de confirmar a exequibilidade técnica.`;
      explanationEn = `Preliminary 2D geometric nesting succeeded for this ${catEn}, but physical centimeter measurements of all dismantled panels are still pending. Measure the real panels before confirming technical feasibility.`;
    }
  } else {
    explanationPt = `Exequível a nível técnico 2D com os painéis medidos fisicamente (${totalInstances}/${totalInstances} peças encaixadas, sobreposição zero). A aprovação final de confeção requer validação de ateliê parceiro.`;
    explanationEn = `Technically feasible in 2D using physically measured panels (${totalInstances}/${totalInstances} pieces placed, zero overlaps). Final production sign-off requires partner atelier validation.`;
  }

  return {
    tier,
    validationStage,
    missingStructuralPieces,
    complementaryFabricM2,
    optionalAlternativeCategory:
      tier === 'not_feasible_as_requested' ? optionalAlternativeCategory : undefined,
    explanationPt,
    explanationEn,
  };
}
