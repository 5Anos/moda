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
  VisualEngineKind,
} from '../../types/studio';
import { AI_RECOMMEND_CUT_ID, getCutsForCategory } from '../../data/cutCatalog';
import { estimateTargetGarmentRequirements } from '../garmentSizeEstimator';
import {
  selectThreeDistinctTemplates,
  type SilhouetteConstructionTemplate,
} from './silhouetteLibrary';
import { evaluateMaterialCompatibility } from './materialCompatibility';

/**
 * PROPRIETARY MODULES 4 & 8 — ATELIER REVERIE FASHION DESIGN REASONING
 * & CREATIVE DIFFERENTIATION ENGINE
 *
 * Builds 3 structured, proprietary Atelier Reverie Design Blueprints grounded in:
 * - Internal silhouette & construction templates (Module 5)
 * - Fabric & garment-panel compatibility rules (Module 6)
 * - Target sizing & textile recovery bounds (Modules 2 & 3)
 * - Customer style direction, cut catalog, and preserved original details
 *
 * Also quantitatively evaluates creative differentiation across the 3 proposals
 * so Atelier Reverie guarantees 3 genuinely distinct fashion directions rather than
 * minor cosmetic paraphrases.
 */

export const ATELIER_ENGINE_VERSION = 'atelier-reverie-engine-1.0';

export interface AtelierDesignBlueprint {
  blueprintId: string;
  proposalIndex: 0 | 1 | 2;
  directionCode: 'sculpted_atelier' | 'tailored_contrast' | 'modular_hybrid';
  directionTitlePt: string;
  directionTitleEn: string;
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
 * Generates 3 proprietary, differentiated Atelier Reverie Design Blueprints
 * used both to steer Google Gemini reasoning AND to power Atelier Reverie's
 * internal deterministic synthesizer.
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
  const templates = selectThreeDistinctTemplates(brief.targetCategory, variationIndex);
  const availableCuts = getCutsForCategory(brief.targetCategory);
  const fallbackStyles: FashionStyle[] = ['minimalist', 'elegant', 'avant_garde'];
  const stylePool: FashionStyle[] =
    brief.styles.length > 0 ? brief.styles : fallbackStyles;

  const targetReq = estimateTargetGarmentRequirements({
    targetCategory: brief.targetCategory,
    targetSize: brief.targetSize ?? 'M',
    profileId: brief.targetSizingProfile ?? 'womenswear',
    fit: brief.targetFit ?? 'regular',
    length: brief.length,
    bodyMeasurements,
  });

  const finishedLengthCm =
    finalGarmentMeasurements?.targetLengthCm ?? targetReq.finishedLengthCm;
  const finishedBustOrChestCm =
    finalGarmentMeasurements?.targetBustOrChestCm ?? targetReq.finishedBustOrChestCm;
  const finishedWaistCm =
    finalGarmentMeasurements?.targetWaistCm ?? targetReq.finishedWaistCm;
  const finishedHipsCm =
    finalGarmentMeasurements?.targetHipCm ?? targetReq.finishedHipsCm;

  const blueprints = ([0, 1, 2] as const).map((idx) => {
    const template = templates[idx];
    const dir = DIRECTION_PROFILES[idx];

    // Pick cut: if user chose AI Recommend, pick 3 distinct cuts matching each template's preferred cuts
    let chosenCut = availableCuts[idx % availableCuts.length];
    if (brief.targetCutId !== AI_RECOMMEND_CUT_ID) {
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

    const primaryRole = compatibility.roleAssignments[0];
    const secondaryRole = compatibility.roleAssignments[1];

    const directiveSummaryPt = `${dir.directivePt} Corte base: ${targetCutLabel}. Tecido âncora: ${primaryRole?.garmentName ?? 'origem'} (${primaryRole?.fabricType ?? 'tecido'}); contraste: ${secondaryRole?.garmentName ?? 'origem'}. Costura: ${template.seamArchitecturePt}.`;
    const directiveSummaryEn = `${dir.directiveEn} Base cut: ${targetCutLabel}. Anchor cloth: ${primaryRole?.garmentName ?? 'source'} (${primaryRole?.fabricType ?? 'fabric'}); contrast: ${secondaryRole?.garmentName ?? 'source'}. Seams: ${template.seamArchitectureEn}.`;

    return {
      blueprintId: `ar-bp-${brief.targetCategory}-${idx + 1}-v${variationIndex}`,
      proposalIndex: idx,
      directionCode: dir.code,
      directionTitlePt: dir.pt,
      directionTitleEn: dir.en,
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
        requiredAreaMinCm2: targetReq.requiredAreaMinCm2,
        requiredAreaMaxCm2: targetReq.requiredAreaMaxCm2,
      },
      directiveSummaryPt,
      directiveSummaryEn,
    };
  });

  return blueprints as [AtelierDesignBlueprint, AtelierDesignBlueprint, AtelierDesignBlueprint];
}

/**
 * Compact serializable blueprint summary sent to Google Gemini backend so AI reasoning
 * builds directly on top of Atelier Reverie's proprietary construction & compatibility rules.
 */
export function serializeBlueprintsForAi(
  blueprints: AtelierDesignBlueprint[],
  language: Language,
): Array<Record<string, unknown>> {
  const isEn = language === 'en';
  return blueprints.map((bp) => ({
    blueprintId: bp.blueprintId,
    proposalIndex: bp.proposalIndex + 1,
    direction: isEn ? bp.directionTitleEn : bp.directionTitlePt,
    constructionTemplateId: bp.template.id,
    constructionTemplateName: isEn ? bp.template.nameEn : bp.template.namePt,
    silhouetteProfile: isEn ? bp.template.silhouetteProfileEn : bp.template.silhouetteProfilePt,
    targetCutLabel: bp.targetCutLabel,
    focusStyle: bp.focusStyle,
    complexity: bp.template.complexity,
    drapeProfile: bp.template.drapeProfile,
    seamArchitecture: isEn ? bp.template.seamArchitectureEn : bp.template.seamArchitecturePt,
    closureSpec: isEn ? bp.template.closureSpecEn : bp.template.closureSpecPt,
    grainRules: isEn ? bp.template.grainRulesEn : bp.template.grainRulesPt,
    compatibilityScore: bp.compatibility.overallScore,
    compatibilityMitigations: bp.compatibility.issues.map((i) =>
      isEn ? i.mitigationEn : i.mitigationPt,
    ),
    roleAssignments: bp.compatibility.roleAssignments.map((r) => ({
      slot: r.slot,
      garmentId: r.garmentId,
      garmentName: r.garmentName,
      fabricType: r.fabricType,
    })),
    preservedSourceDetails: bp.preservedSourceDetails,
    targetDimensions: bp.targetDimensionsSummary,
    directive: isEn ? bp.directiveSummaryEn : bp.directiveSummaryPt,
  }));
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
      .map((c) => `${c.cutLabel}|${c.silhouette}`.trim().toLowerCase())
      .filter(Boolean),
  );
  const primaryGarmentRoles = new Set(
    concepts
      .map((c) => c.fabricAllocations[0]?.garmentId || c.patternPieces[0]?.sourceGarmentId || '')
      .filter(Boolean),
  );
  const complexities = new Set(concepts.map((c) => c.complexity));
  const pieceCounts = new Set(concepts.map((c) => c.patternPieces.length));

  // Weighted differentiation score (0..100)
  let score = 0;
  score += Math.min(3, normalizedNames.size) * 12; // max 36
  score += Math.min(3, normalizedSilhouettes.size) * 12; // max 36
  score += Math.min(3, complexities.size) * 6; // max 18
  score += primaryGarmentRoles.size >= 2 ? 6 : 2; // max 6 (single garment still gets baseline)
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
 * Attaches complete, honest Atelier Reverie Creative Engine metadata to each concept.
 * Never claims a proprietary neural image model was trained; clearly distinguishes
 * Atelier Reverie's proprietary orchestration engine from any underlying Google AI model.
 */
export function attachCreativeEngineMetadata(params: {
  concepts: FashionConcept[];
  blueprints: AtelierDesignBlueprint[];
  reasoningBackend: CreativeEngineMetadata['reasoningBackend'];
  underlyingReasoningModel?: string;
  visualEngineKind: VisualEngineKind;
  underlyingVisualModel?: string;
  usedSourceReferencePhotos?: number;
  language: Language;
}): FashionConcept[] {
  const {
    concepts,
    blueprints,
    reasoningBackend,
    underlyingReasoningModel,
    visualEngineKind,
    underlyingVisualModel,
    usedSourceReferencePhotos = 0,
    language,
  } = params;
  const isEn = language === 'en';
  const diffReport = evaluateProposalDifferentiation(concepts, language);

  return concepts.map((concept, idx) => {
    const bp = blueprints[idx] ?? blueprints[0];
    const visualDisclosure = buildHonestVisualDisclosure({
      visualEngineKind,
      underlyingVisualModel,
      usedSourceReferencePhotos,
      language,
    });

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
      reasoningBackend,
      underlyingReasoningModel,
      visualEngineKind,
      underlyingVisualModel,
      usedSourceReferencePhotos,
      visualDisclosure,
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
  underlyingVisualModel?: string;
  usedSourceReferencePhotos: number;
  language: Language;
}): string {
  const { visualEngineKind, underlyingVisualModel, usedSourceReferencePhotos, language } = params;
  const isEn = language === 'en';
  const modelTag = underlyingVisualModel ? ` (${underlyingVisualModel})` : '';

  switch (visualEngineKind) {
    case 'google_ai_image_conditioned':
      return isEn
        ? `Atelier Reverie Creative Engine · Visual synthesis powered by Google AI model${modelTag}, directly referencing ${usedSourceReferencePhotos} uploaded source garment photo(s).`
        : `Motor Criativo Atelier Reverie · Síntese visual assistida por modelo Google AI${modelTag}, utilizando diretamente ${usedSourceReferencePhotos} fotografia(s) das suas peças de origem.`;
    case 'google_ai_text_guided':
      return isEn
        ? `Atelier Reverie Creative Engine · Visual synthesis powered by Google AI model${modelTag} guided by your garment blueprint (upload & consent photos for direct textile visual reference).`
        : `Motor Criativo Atelier Reverie · Síntese visual assistida por modelo Google AI${modelTag} guiada pelo plano construtivo da sessão (carregue e consinta fotos para referência visual direta dos tecidos).`;
    case 'atelier_internal_compositor':
      return isEn
        ? usedSourceReferencePhotos > 0
          ? `Atelier Reverie Creative Engine · Internal Textile Compositor directly sampling fabric pixels from ${usedSourceReferencePhotos} uploaded source garment photo(s) onto studio drapery.`
          : `Atelier Reverie Creative Engine · Internal Textile Compositor rendering woven fabric drapery from your garment specifications (no external image service used).`
        : usedSourceReferencePhotos > 0
          ? `Motor Criativo Atelier Reverie · Compositor Têxtil Interno com amostragem direta dos tecidos de ${usedSourceReferencePhotos} fotografia(s) carregada(s) sobre base de estúdio.`
          : `Motor Criativo Atelier Reverie · Compositor Têxtil Interno gerado a partir das especificações dos seus tecidos (sem serviços externos de imagem).`;
    case 'technical_flat':
    default:
      return isEn
        ? 'Atelier Reverie Creative Engine · Technical flat schematic blueprint view.'
        : 'Motor Criativo Atelier Reverie · Vista técnica esquemática de modelagem.';
  }
}
