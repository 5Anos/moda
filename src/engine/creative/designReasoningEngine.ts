import type {
  BodyMeasurements,
  CreativeEngineMetadata,
  DesignBrief,
  FashionConcept,
  FashionStyle,
  FinalGarmentMeasurements,
  Language,
  MaterialCompatibilityReport,
  SessionSourceGarment,
  TargetGarmentCategory,
  VisualEngineKind,
} from '../../types/studio';
import { AI_RECOMMEND_CUT_ID, getCutsForCategory } from '../../data/cutCatalog';
import { estimateTargetGarmentRequirements } from '../garmentSizeEstimator';
import {
  selectThreeDistinctTemplates,
  type SilhouetteConstructionTemplate,
} from './silhouetteLibrary';
import { evaluateMaterialCompatibility } from './materialCompatibility';
import {
  evaluateFeasibilityForDesignBrief,
  type FeasibilityDesignAssessment,
} from './feasibilityDrivenDesigner';

/**
 * PROPRIETARY MODULES 5 & 10 — ATELIER REVERIE FASHION DESIGN REASONING
 * & CREATIVE DIFFERENTIATION ENGINE
 *
 * Operates 100% inside Atelier Reverie with ZERO external AI dependencies
 * (no Gemini, no OpenAI, no external fashion-design or image APIs).
 *
 * Builds 3 structured, proprietary Atelier Reverie Design Blueprints controlled by:
 * - Physical material feasibility gate (Module 9): when source garments are insufficient
 *   for the requested target garment (e.g. 2 T-shirts for a dress), proactively adapts
 *   proposals rather than pretending an infeasible garment can be produced as-is.
 * - Internal silhouette & construction templates (Module 6)
 * - Fabric & garment-panel compatibility rules (Module 7)
 * - Target sizing & textile recovery bounds (Modules 3 & 4)
 */

export const ATELIER_ENGINE_VERSION = 'atelier-reverie-proprietary-2.0';

export interface AtelierDesignBlueprint {
  blueprintId: string;
  proposalIndex: 0 | 1 | 2;
  directionCode: 'sculpted_atelier' | 'tailored_contrast' | 'modular_hybrid';
  directionTitlePt: string;
  directionTitleEn: string;
  effectiveCategory: TargetGarmentCategory;
  adaptedFromCategory?: TargetGarmentCategory;
  adaptationNoticePt?: string;
  adaptationNoticeEn?: string;
  extraAdditionalMaterialsPt: string[];
  extraAdditionalMaterialsEn: string[];
  feasibilityAssessment: FeasibilityDesignAssessment;
  template: SilhouetteConstructionTemplate;
  targetCutId: string;
  targetCutLabel: string;
  focusStyle: FashionStyle;
  compatibility: MaterialCompatibilityReport;
  preservedSourceDetails: string[];
  targetDimensionsSummary: {
    finishedBustOrChestCm: number;
    finishedWaistCm: number;
    finishedHipsCm: number;
    finishedLengthCm: number;
    requiredAreaMinCm2: number;
    requiredAreaMaxCm2: number;
  };
  directiveSummaryPt: string;
  directiveSummaryEn: string;
}

export interface DifferentiationReport {
  score: number;
  isSufficientlyDistinct: boolean;
  uniqueNamesCount: number;
  uniqueCutsOrSilhouettesCount: number;
  uniquePrimaryGarmentRolesCount: number;
  uniqueComplexitiesCount: number;
  summaryPt: string;
  summaryEn: string;
}

const DIRECTION_PROFILES: Array<{
  code: AtelierDesignBlueprint['directionCode'];
  pt: string;
  en: string;
  directivePt: string;
  directiveEn: string;
}> = [
  {
    code: 'sculpted_atelier',
    pt: 'Arquitetura Escultórica de Ateliê',
    en: 'Sculpted Atelier Architecture',
    directivePt:
      'Ancorar o tecido mais estruturado nos painéis de sustentação, valorizar recortes arquitetónicos limpos e acabamentos de alta-costura.',
    directiveEn:
      'Anchor the most structured textile on load-bearing zones, emphasize architectural seaming, and apply couture-grade interior finishes.',
  },
  {
    code: 'tailored_contrast',
    pt: 'Alfaiataria em Contraste Têxtil',
    en: 'Tailored Textural Contrast',
    directivePt:
      'Inverter a hierarquia cromática e de textura das peças de origem com bloqueio de cor equilibrado e preservação de detalhes icónicos originais.',
    directiveEn:
      'Invert the chromatic and textural hierarchy of source garments with balanced color-blocking and preserved iconic original details.',
  },
  {
    code: 'modular_hybrid',
    pt: 'Construção Modular de Alto Aproveitamento',
    en: 'High-Yield Modular Construction',
    directivePt:
      'Dividir a peça em módulos compactos que encaixam nos painéis recuperados mais estreitos, privilegiando menor desperdício e execução acessível.',
    directiveEn:
      'Subdivide the garment into compact modular blocks nesting efficiently on narrower panels with reduced waste and approachable assembly.',
  },
];

/**
 * Generates 3 proprietary, feasibility-controlled, genuinely differentiated
 * Atelier Reverie Design Blueprints.
 */
export function buildProprietaryDesignBlueprints(params: {
  garments: SessionSourceGarment[];
  brief: DesignBrief;
  bodyMeasurements?: BodyMeasurements;
  finalGarmentMeasurements?: FinalGarmentMeasurements;
  language: Language;
  variationIndex?: number;
}): [AtelierDesignBlueprint, AtelierDesignBlueprint, AtelierDesignBlueprint] {
  const {
    garments,
    brief,
    bodyMeasurements,
    finalGarmentMeasurements,
    language,
    variationIndex = 0,
  } = params;
  const isEn = language === 'en';
  const fallbackStyles: FashionStyle[] = ['minimalist', 'elegant', 'avant_garde'];
  const stylePool: FashionStyle[] =
    Array.isArray(brief.styles) && brief.styles.length > 0 ? brief.styles : fallbackStyles;

  // MODULE 9 GATE: Material feasibility actively controls the 3 design blueprints
  const feasibilityAssessment = evaluateFeasibilityForDesignBrief({
    garments,
    brief,
    bodyMeasurements,
    finalGarmentMeasurements,
    language,
  });

  const requestedTemplates = selectThreeDistinctTemplates(brief.targetCategory, variationIndex);
  const optionalAlternativeCategory = feasibilityAssessment.recommendedAdaptedCategory;

  const shortfallM2 = Math.max(0.35, feasibilityAssessment.shortfallM2);
  const shortfallPt = shortfallM2.toFixed(2).replace('.', ',');
  const shortfallEn = shortfallM2.toFixed(2);

  const blueprints = ([0, 1, 2] as const).map((idx) => {
    const dir = DIRECTION_PROFILES[idx];

    // MANDATORY PRODUCT RULE: NEVER automatically change the customer's requested category!
    // All 3 proposals MUST belong strictly to `brief.targetCategory`.
    const effectiveCategory: TargetGarmentCategory = brief.targetCategory;
    const adaptedFromCategory: TargetGarmentCategory | undefined = undefined;
    let adaptationNoticePt: string | undefined;
    let adaptationNoticeEn: string | undefined;
    const extraAdditionalMaterialsPt: string[] = [];
    const extraAdditionalMaterialsEn: string[] = [];

    if (feasibilityAssessment.tier === 'not_feasible_as_requested') {
      if (idx === 0) {
        adaptationNoticePt = `Proposta na categoria pedida com especificação honesta do défice têxtil: os tecidos fornecidos não cobrem integralmente todos os painéis estruturais sem tecido complementar (+${shortfallPt} m²).`;
        adaptationNoticeEn = `Keeps the requested garment category with honest shortfall disclosure: supplied textiles do not cover every structural panel without complementary fabric (+${shortfallEn} m²).`;
        extraAdditionalMaterialsPt.push(
          `Tecido complementar obrigatório (+${shortfallPt} m²) para os painéis estruturais em falta`,
        );
        extraAdditionalMaterialsEn.push(
          `Required complementary fabric (+${shortfallEn} m²) for missing structural panels`,
        );
      } else if (idx === 1) {
        adaptationNoticePt = `Construção bicolor com recortes planeados na mesma categoria: combina os painéis recuperados com +${shortfallPt} m² de tecido complementar contrastante para fechar os moldes em falta.`;
        adaptationNoticeEn = `Planned color-block paneling in the requested category: pairs recovered panels with +${shortfallEn} m² of contrasting complementary fabric to cover missing sections.`;
        extraAdditionalMaterialsPt.push(
          `Tecido complementar contrastante (+${shortfallPt} m²) para secções em falta e forro/vistas`,
        );
        extraAdditionalMaterialsEn.push(
          `Contrasting complementary fabric (+${shortfallEn} m²) for missing sections and facings`,
        );
      } else {
        adaptationNoticePt = `Construção modular compacta dentro da mesma categoria: reduz o comprimento e divide painéis em recortes verticais/horizontais para maximizar os tecidos fornecidos (validada individualmente).`;
        adaptationNoticeEn = `Compact modular construction within the requested category: shortens length and subdivides panels into planned seams to maximize supplied cloth (validated individually).`;
      }
    } else if (feasibilityAssessment.tier === 'feasible_with_additional_materials') {
      const addM2 = Math.max(0.25, feasibilityAssessment.shortfallM2);
      if (idx === 0 || idx === 1) {
        adaptationNoticePt = `Cobertura têxtil de ${Math.round(feasibilityAssessment.coverageRatio * 100)}%: requer +${addM2.toFixed(2).replace('.', ',')} m² de tecido complementar ou forro para garantir margens de costura seguras.`;
        adaptationNoticeEn = `${Math.round(feasibilityAssessment.coverageRatio * 100)}% textile coverage: requires +${addM2.toFixed(2)} m² complementary/lining fabric to protect seam allowances.`;
        extraAdditionalMaterialsPt.push(
          `Tecido complementar / contraste (+${addM2.toFixed(2).replace('.', ',')} m²) para vistas, forro ou painel lateral`,
        );
        extraAdditionalMaterialsEn.push(
          `Complementary / contrast fabric (+${addM2.toFixed(2)} m²) for facings, lining, or side splice`,
        );
      } else {
        adaptationNoticePt =
          'Versão modular compacta na mesma categoria, otimizada para reduzir ao mínimo a necessidade de tecido complementar.';
        adaptationNoticeEn =
          'Compact modular variant in the requested category, optimized to minimize supplementary fabric requirements.';
      }
    }

    const template = requestedTemplates[idx];
    void optionalAlternativeCategory;

    const availableCuts = getCutsForCategory(effectiveCategory);
    let chosenCut = availableCuts[idx % availableCuts.length];
    if (brief.targetCutId !== AI_RECOMMEND_CUT_ID && idx === 0) {
      chosenCut = availableCuts.find((c) => c.id === brief.targetCutId) ?? chosenCut;
    } else if (availableCuts.length >= 3) {
      const preferred = template.preferredCutIds
        .map((id) => availableCuts.find((c) => c.id === id))
        .find(Boolean);
      chosenCut = preferred ?? availableCuts[(idx + variationIndex) % availableCuts.length];
    }

    const targetCutId = chosenCut?.id ?? brief.targetCutId;
    const targetCutLabel = chosenCut
      ? isEn
        ? chosenCut.labelEn
        : chosenCut.labelPt
      : brief.targetCutLabel;

    const focusStyle =
      stylePool[idx % stylePool.length] ?? fallbackStyles[idx % fallbackStyles.length];

    const compatibility = evaluateMaterialCompatibility({
      garments,
      template,
      language,
      variationIndex,
    });

    const targetReqForCategory = estimateTargetGarmentRequirements({
      targetCategory: effectiveCategory,
      targetSize: brief.targetSize ?? 'M',
      profileId: brief.targetSizingProfile ?? 'womenswear',
      fit: brief.targetFit ?? 'regular',
      length: brief.length,
      bodyMeasurements,
    });

    const finishedLengthCm =
      finalGarmentMeasurements?.targetLengthCm ?? targetReqForCategory.finishedLengthCm;
    const finishedBustOrChestCm =
      finalGarmentMeasurements?.targetBustOrChestCm ?? targetReqForCategory.finishedBustOrChestCm;
    const finishedWaistCm =
      finalGarmentMeasurements?.targetWaistCm ?? targetReqForCategory.finishedWaistCm;
    const finishedHipsCm =
      finalGarmentMeasurements?.targetHipCm ?? targetReqForCategory.finishedHipsCm;

    const primaryRole = compatibility.roleAssignments[0];
    const secondaryRole = compatibility.roleAssignments[1];

    const directiveSummaryPt = `${dir.directivePt} Corte base: ${targetCutLabel}. Tecido âncora: ${primaryRole?.garmentName ?? 'origem'} (${primaryRole?.fabricType ?? 'tecido'}); contraste: ${secondaryRole?.garmentName ?? 'origem'}. Costura: ${template.seamArchitecturePt}.${adaptationNoticePt ? ` ${adaptationNoticePt}` : ''}`;
    const directiveSummaryEn = `${dir.directiveEn} Base cut: ${targetCutLabel}. Anchor cloth: ${primaryRole?.garmentName ?? 'source'} (${primaryRole?.fabricType ?? 'fabric'}); contrast: ${secondaryRole?.garmentName ?? 'source'}. Seams: ${template.seamArchitectureEn}.${adaptationNoticeEn ? ` ${adaptationNoticeEn}` : ''}`;

    return {
      blueprintId: `ar-bp-${effectiveCategory}-${idx + 1}-v${variationIndex}`,
      proposalIndex: idx,
      directionCode: dir.code,
      directionTitlePt: dir.pt,
      directionTitleEn: dir.en,
      effectiveCategory,
      adaptedFromCategory,
      adaptationNoticePt,
      adaptationNoticeEn,
      extraAdditionalMaterialsPt,
      extraAdditionalMaterialsEn,
      feasibilityAssessment,
      template,
      targetCutId,
      targetCutLabel,
      focusStyle,
      compatibility,
      preservedSourceDetails: compatibility.preservedSourceDetails,
      targetDimensionsSummary: {
        finishedBustOrChestCm,
        finishedWaistCm,
        finishedHipsCm,
        finishedLengthCm,
        requiredAreaMinCm2: targetReqForCategory.requiredAreaMinCm2,
        requiredAreaMaxCm2: targetReqForCategory.requiredAreaMaxCm2,
      },
      directiveSummaryPt,
      directiveSummaryEn,
    };
  });

  return blueprints as [AtelierDesignBlueprint, AtelierDesignBlueprint, AtelierDesignBlueprint];
}

/**
 * Quantitatively evaluates creative variation and differentiation across the 3 proposals.
 */
export function evaluateProposalDifferentiation(
  concepts: FashionConcept[],
  language: Language,
): DifferentiationReport {
  const isEn = language === 'en';
  const normalizedNames = new Set(
    concepts.map((c) => c.name.trim().toLowerCase().replace(/\s+/g, ' ')).filter(Boolean),
  );
  const normalizedSilhouettes = new Set(
    concepts
      .map((c) => `${c.targetCategory}|${c.cutLabel}|${c.silhouette}`.trim().toLowerCase())
      .filter(Boolean),
  );
  const primaryGarmentRoles = new Set(
    concepts
      .map((c) => c.fabricAllocations[0]?.garmentId || c.patternPieces[0]?.sourceGarmentId || '')
      .filter(Boolean),
  );
  const complexities = new Set(concepts.map((c) => c.complexity));
  const pieceCounts = new Set(concepts.map((c) => c.patternPieces.length));

  let score = 0;
  score += Math.min(3, normalizedNames.size) * 12; // max 36
  score += Math.min(3, normalizedSilhouettes.size) * 12; // max 36
  score += Math.min(3, complexities.size) * 6; // max 18
  score += primaryGarmentRoles.size >= 2 ? 6 : 2; // max 6
  score += pieceCounts.size >= 2 ? 4 : 2; // max 4

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  const isSufficientlyDistinct =
    concepts.length === 3 && normalizedNames.size === 3 && normalizedSilhouettes.size >= 2;

  const summaryPt = isSufficientlyDistinct
    ? `Diferenciação confirmada (${finalScore}/100): 3 propostas distintas em silhueta, complexidade (${complexities.size} níveis) e arquitetura de painéis.`
    : `Diferenciação parcial (${finalScore}/100): recomenda-se regenerar para ampliar a variedade entre as 3 opções.`;

  const summaryEn = isSufficientlyDistinct
    ? `Confirmed differentiation (${finalScore}/100): 3 distinct proposals spanning silhouettes, complexity (${complexities.size} levels), and panel architecture.`
    : `Partial differentiation (${finalScore}/100): regenerate to expand architectural contrast across the 3 options.`;

  void isEn;

  return {
    score: finalScore,
    isSufficientlyDistinct,
    uniqueNamesCount: normalizedNames.size,
    uniqueCutsOrSilhouettesCount: normalizedSilhouettes.size,
    uniquePrimaryGarmentRolesCount: primaryGarmentRoles.size,
    uniqueComplexitiesCount: complexities.size,
    summaryPt,
    summaryEn,
  };
}

/**
 * Attaches complete, honest Atelier Reverie Proprietary Engine metadata to each concept.
 * Explicitly distinguishes operational procedural/technical previews from trained generative AI weights.
 */
export interface PerProposalFeasibilityOverride {
  tier: import('./feasibilityDrivenDesigner').MaterialFeasibilityTier;
  explanationPt: string;
  explanationEn: string;
  missingStructuralPieces: string[];
  complementaryFabricM2: number;
  optionalAlternativeCategory?: TargetGarmentCategory;
}

export function attachCreativeEngineMetadata(params: {
  concepts: FashionConcept[];
  blueprints: AtelierDesignBlueprint[];
  visualEngineKind: VisualEngineKind;
  usedSourceReferencePhotos?: number;
  language: Language;
  perProposalEvaluations?: PerProposalFeasibilityOverride[];
  perProposalManifests?: Array<import('../../types/studio').ProposalVisualManifest | undefined>;
}): FashionConcept[] {
  const {
    concepts,
    blueprints,
    visualEngineKind,
    usedSourceReferencePhotos = 0,
    language,
    perProposalEvaluations,
    perProposalManifests,
  } = params;
  const isEn = language === 'en';
  const diffReport = evaluateProposalDifferentiation(concepts, language);
  const isGenerativeAiVisual = visualEngineKind === 'atelier_generative_model';

  return concepts.map((concept, idx) => {
    const bp = blueprints[idx] ?? blueprints[0];
    const perEval = perProposalEvaluations?.[idx];
    const manifest = perProposalManifests?.[idx] ?? concept.creativeEngine?.visualManifest;
    const visualDisclosure = buildHonestVisualDisclosure({
      visualEngineKind,
      usedSourceReferencePhotos,
      language,
    });

    const resolvedTier = perEval?.tier ?? bp.feasibilityAssessment.tier;
    const resolvedExplanation = perEval
      ? isEn
        ? perEval.explanationEn
        : perEval.explanationPt
      : isEn
        ? bp.feasibilityAssessment.summaryEn
        : bp.feasibilityAssessment.summaryPt;

    const creativeEngine: CreativeEngineMetadata = {
      engineVersion: ATELIER_ENGINE_VERSION,
      blueprintId: bp.blueprintId,
      constructionTemplateId: bp.template.id,
      constructionTemplateName: isEn ? bp.template.nameEn : bp.template.namePt,
      seamArchitecture: isEn ? bp.template.seamArchitectureEn : bp.template.seamArchitecturePt,
      closureSpec: isEn ? bp.template.closureSpecEn : bp.template.closureSpecPt,
      preservedSourceDetails: bp.preservedSourceDetails,
      compatibilityScore: bp.compatibility.overallScore,
      compatibilityGrade: bp.compatibility.grade,
      compatibilitySummary: isEn ? bp.compatibility.summaryEn : bp.compatibility.summaryPt,
      compatibilityMitigations: bp.compatibility.issues.map((i) =>
        isEn ? i.mitigationEn : i.mitigationPt,
      ),
      differentiationScore: diffReport.score,
      differentiationSummary: isEn ? diffReport.summaryEn : diffReport.summaryPt,
      reasoningBackend: 'atelier_proprietary_engine',
      visualEngineKind,
      isGenerativeAiVisual,
      usedSourceReferencePhotos,
      visualDisclosure,
      feasibilityTier: resolvedTier,
      feasibilityExplanation: resolvedExplanation,
      missingStructuralPieces: perEval?.missingStructuralPieces ?? [],
      complementaryFabricM2: perEval?.complementaryFabricM2 ?? 0,
      optionalAlternativeCategory:
        perEval?.optionalAlternativeCategory ?? bp.feasibilityAssessment.recommendedAdaptedCategory,
      adaptedFromCategory: undefined,
      adaptationNotice:
        resolvedTier === 'not_feasible_as_requested' ||
        resolvedTier === 'feasible_with_additional_materials'
          ? resolvedExplanation
          : isEn
            ? bp.adaptationNoticeEn
            : bp.adaptationNoticePt,
      visualManifest: manifest,
      generatedViews: concept.creativeEngine?.generatedViews,
    };

    return {
      ...concept,
      creativeEngine,
    };
  });
}

export function buildHonestVisualDisclosure(params: {
  visualEngineKind: VisualEngineKind;
  usedSourceReferencePhotos: number;
  language: Language;
}): string {
  const { visualEngineKind, usedSourceReferencePhotos, language } = params;
  const isEn = language === 'en';

  switch (visualEngineKind) {
    case 'atelier_generative_model':
      return isEn
        ? `Atelier Reverie Proprietary Generative Model · Visual synthesized from trained internal weights referencing ${usedSourceReferencePhotos} source garment photo(s).`
        : `Modelo Generativo Próprio Atelier Reverie · Visual sintetizado por pesos internos treinados com referência a ${usedSourceReferencePhotos} fotografia(s) das peças de origem.`;
    case 'atelier_procedural_compositor':
      return isEn
        ? usedSourceReferencePhotos > 0
          ? `Procedural Preview (Not Generative AI) · Atelier Reverie Internal Textile Compositor sampling fabric swatches from ${usedSourceReferencePhotos} uploaded photo(s) onto studio drapery. No external AI service used.`
          : `Procedural Preview (Not Generative AI) · Atelier Reverie Internal Textile Compositor rendering woven fabric drapery from garment specifications. Proprietary generative neural weights are specified in architecture and not yet trained/deployed.`
        : usedSourceReferencePhotos > 0
          ? `Pré-visualização Procedural (Não é IA Generativa) · Compositor Têxtil Interno Atelier Reverie com amostragem direta de ${usedSourceReferencePhotos} fotografia(s) carregada(s) sobre estúdio. Sem serviços externos de IA.`
          : `Pré-visualização Procedural (Não é IA Generativa) · Compositor Têxtil Interno Atelier Reverie gerado a partir das especificações dos tecidos. Os pesos neurais generativos próprios estão especificados na arquitetura, ainda não treinados/implementados.`;
    case 'atelier_technical_flat':
    default:
      return isEn
        ? 'Technical Schematic Preview (Not Generative AI) · Atelier Reverie deterministic flat pattern blueprint.'
        : 'Pré-visualização Técnica Esquemática (Não é IA Generativa) · Desenho técnico determinístico de modelagem Atelier Reverie.';
  }
}
