import type {
  BodyMeasurements,
  DesignBrief,
  FashionConcept,
  FeasibilityReport,
  FinalGarmentMeasurements,
  Language,
  MaterialCompatibilityReport,
  SessionSourceGarment,
  TargetGarmentCategory,
  VisualViewAngle,
} from '../../types/studio';
import {
  analyzeGarmentWithAi,
  generateDesignProposalsWithAi,
  refineProposalWithAi,
  type AiGarmentRecognitionResult,
} from '../../lib/aiClient';
import { decomposeGarmentWithRange, summarizeGarmentRecovery } from '../textileRecovery';
import { estimateTargetGarmentRequirements } from '../garmentSizeEstimator';
import { runSmartFabricOptimization } from '../fabricOptimizer';
import {
  generateLocalCreativeProposals,
  refineProposalLocally,
} from '../localCreativeEngine';
import {
  getTemplatesForCategory,
  selectThreeDistinctTemplates,
  type SilhouetteConstructionTemplate,
} from './silhouetteLibrary';
import { evaluateMaterialCompatibility } from './materialCompatibility';
import {
  ATELIER_ENGINE_VERSION,
  attachCreativeEngineMetadata,
  buildProprietaryDesignBlueprints,
  evaluateProposalDifferentiation,
  serializeBlueprintsForAi,
  type AtelierDesignBlueprint,
  type DifferentiationReport,
} from './designReasoningEngine';
import {
  extractConsentedReferencePhotos,
  synthesizeProposalVisual,
  type VisualSynthesisResult,
} from './visualGenerationPipeline';

/**
 * PROPRIETARY ATELIER REVERIE CREATIVE ENGINE — MASTER 10-MODULE ORCHESTRATOR
 *
 * Self-contained creative platform architecture owned by Atelier Reverie.
 * Coordinates all 10 mandatory internal modules end-to-end:
 *
 *   1. Visual garment analysis (multimodal Google Gemini analysis of real source photos)
 *   2. Textile & material recovery estimation (EU-calibrated ranges + recovered panels)
 *   3. Garment sizing & measurement provenance (independent target size + body measurements)
 *   4. Fashion design reasoning (3 proprietary architectural design blueprints)
 *   5. Silhouette & garment-construction logic (internal 11-category template library)
 *   6. Fabric & garment-panel compatibility (deterministic drape/stretch/wear rules)
 *   7. Material feasibility assessment (2D rectangular nesting & panel sufficiency)
 *   8. Creative variation & design differentiation (quantitative 3-proposal diversity audit)
 *   9. Visual design generation (unified pipeline: Google AI photo-conditioned + internal compositor)
 *  10. Conversational design refinement (full project context + synchronized feasibility & visuals)
 *
 * Strictly zero integration with third-party external image platforms.
 */

export interface CreativeGenerationResult {
  proposals: FashionConcept[];
  blueprints: [AtelierDesignBlueprint, AtelierDesignBlueprint, AtelierDesignBlueprint];
  differentiation: DifferentiationReport;
  mode: 'live_ai' | 'local_engine';
  underlyingReasoningModel?: string;
  usedSourcePhotosInReasoning: number;
  engineVersion: string;
}

export interface CreativeRefinementResult {
  updated: FashionConcept;
  feasibility: FeasibilityReport;
  compatibility: MaterialCompatibilityReport;
  changesSummary: string;
  usedGoogleAi: boolean;
  underlyingModel?: string;
}

export const AtelierReverieCreativeEngine = {
  version: ATELIER_ENGINE_VERSION,

  // MODULE 1: Visual Garment Analysis (actual customer photos, zero substitution with generic text)
  async analyzeSourceGarment(params: {
    photos: Array<{ dataUrl: string; angle: string }>;
    notes: string;
    aiProcessingConsent: boolean;
    language: Language;
  }): Promise<AiGarmentRecognitionResult> {
    return analyzeGarmentWithAi(params);
  },

  // MODULE 2: Textile & Material Recovery Estimation
  estimateTextileRecovery: decomposeGarmentWithRange,
  summarizeTextileRecovery: summarizeGarmentRecovery,

  // MODULE 3: Garment Sizing & Measurement Provenance
  resolveTargetSizing: estimateTargetGarmentRequirements,

  // MODULE 4: Fashion Design Reasoning (3 proprietary blueprints)
  buildDesignBlueprints: buildProprietaryDesignBlueprints,

  // MODULE 5: Silhouette & Garment-Construction Logic
  getConstructionTemplates(category: TargetGarmentCategory): SilhouetteConstructionTemplate[] {
    return getTemplatesForCategory(category);
  },
  selectThreeConstructionTemplates: selectThreeDistinctTemplates,

  // MODULE 6: Fabric & Garment-Panel Compatibility
  evaluateMaterialCompatibility,

  /**
   * Computes a Step-2 preview compatibility assessment across the primary template
   * for the customer's selected target category and source garments.
   */
  previewBriefCompatibility(params: {
    garments: SessionSourceGarment[];
    targetCategory: TargetGarmentCategory;
    language: Language;
  }): MaterialCompatibilityReport {
    const [primaryTemplate] = selectThreeDistinctTemplates(params.targetCategory, 0);
    return evaluateMaterialCompatibility({
      garments: params.garments,
      template: primaryTemplate,
      language: params.language,
      variationIndex: 0,
    });
  },

  // MODULE 7: Material Feasibility Assessment (2D panel layout & area/stretch checks)
  assessMaterialFeasibility(params: {
    concept: FashionConcept;
    garments: SessionSourceGarment[];
    language: Language;
  }): FeasibilityReport {
    return runSmartFabricOptimization({
      patternPieces: params.concept.patternPieces,
      availablePanels: params.garments.flatMap((g) => g.recoveredPanels),
      additionalMaterials: params.concept.additionalMaterials,
      language: params.language,
    });
  },

  // MODULE 8: Creative Variation & Differentiation Verification
  verifyDifferentiation: evaluateProposalDifferentiation,

  // MODULES 4–9 UNIFIED ORCHESTRATION: Generate Exactly 3 Distinct Proposals + Feasibility + Visuals
  async generateThreeProposals(params: {
    garments: SessionSourceGarment[];
    brief: DesignBrief;
    bodyMeasurements?: BodyMeasurements;
    finalGarmentMeasurements?: FinalGarmentMeasurements;
    language: Language;
    preferGoogleAi: boolean;
    isAuthenticated: boolean;
    aiProcessingConsent: boolean;
    variationIndex?: number;
    renderVisuals?: boolean;
  }): Promise<CreativeGenerationResult> {
    const {
      garments,
      brief,
      bodyMeasurements,
      finalGarmentMeasurements,
      language,
      preferGoogleAi,
      isAuthenticated,
      aiProcessingConsent,
      variationIndex = 0,
      renderVisuals = true,
    } = params;

    if (garments.length === 0) {
      throw new Error(
        language === 'en'
          ? 'Add at least one source garment before running the Atelier Reverie Creative Engine.'
          : 'Adicione pelo menos uma peça de origem antes de executar o Motor Criativo Atelier Reverie.',
      );
    }

    // Step A: Always execute Atelier Reverie's proprietary fashion reasoning & compatibility blueprints first
    const blueprints = buildProprietaryDesignBlueprints({
      garments,
      brief,
      bodyMeasurements,
      finalGarmentMeasurements,
      language,
      variationIndex,
    });

    const consentedPhotos = extractConsentedReferencePhotos(garments, aiProcessingConsent, 4);
    let rawConcepts: FashionConcept[];
    let mode: 'live_ai' | 'local_engine';
    let underlyingReasoningModel: string | undefined;
    let usedSourcePhotosInReasoning = 0;

    if (preferGoogleAi && isAuthenticated) {
      // Combine Atelier Reverie's proprietary blueprints + actual consented customer photos with Google Gemini reasoning
      const serializedBlueprints = serializeBlueprintsForAi(blueprints, language);
      const aiResult = await generateDesignProposalsWithAi({
        garments,
        brief,
        bodyMeasurements,
        finalGarmentMeasurements,
        language,
        atelierBlueprints: serializedBlueprints,
        referencePhotos: consentedPhotos.map((p) => ({
          dataUrl: p.dataUrl,
          angle: p.angle,
          label: p.label,
        })),
        aiProcessingConsent,
      });
      rawConcepts = aiResult.concepts;
      underlyingReasoningModel = aiResult.model;
      usedSourcePhotosInReasoning = aiResult.usedReferencePhotos;
      mode = 'live_ai';
    } else {
      // 100% browser-native Atelier Reverie deterministic synthesizer steered by the exact same blueprints
      rawConcepts = generateLocalCreativeProposals({
        garments,
        brief,
        bodyMeasurements,
        finalGarmentMeasurements,
        language,
        variationIndex,
        blueprints,
      });
      mode = 'local_engine';
    }

    // Step B: Run Module 7 (2D material feasibility) on every proposal
    const withFeasibility = rawConcepts.slice(0, 3).map((concept) => {
      const feasibilityReport = runSmartFabricOptimization({
        patternPieces: concept.patternPieces,
        availablePanels: garments.flatMap((g) => g.recoveredPanels),
        additionalMaterials: concept.additionalMaterials,
        language,
      });
      return {
        ...concept,
        feasibilityReport,
        validationStage: feasibilityReport.validationStage,
      };
    });

    // Step C: Attach proprietary metadata + Module 8 differentiation verification
    const withMetadata = attachCreativeEngineMetadata({
      concepts: withFeasibility,
      blueprints,
      reasoningBackend:
        mode === 'live_ai' ? 'atelier_engine_with_google_gemini' : 'atelier_engine_offline',
      underlyingReasoningModel,
      visualEngineKind: 'atelier_internal_compositor',
      usedSourceReferencePhotos: usedSourcePhotosInReasoning,
      language,
    });

    const differentiation = evaluateProposalDifferentiation(withMetadata, language);

    // Step D: Module 9 — Generate consistent initial studio visuals via the unified visual pipeline
    // (For immediate responsive preview of all 3 proposals, render Atelier Reverie's fast realistic
    // fabric-sampled studio composite first; user can also trigger multi-view Google AI synthesis per view.)
    const finalProposals = renderVisuals
      ? await Promise.all(
          withMetadata.map(async (concept, idx) => {
            const synth = await synthesizeProposalVisual({
              concept,
              garments,
              proposalIndex: idx,
              view: 'front',
              preferGoogleAiVisual: false, // Instant 3-card local realistic draping; Google AI visual synthesis runs on demand or per view without blocking 3x45s
              isAuthenticated,
              aiProcessingConsent,
              language,
              variationSeed: variationIndex,
            });
            return synth.concept;
          }),
        )
      : withMetadata;

    return {
      proposals: finalProposals,
      blueprints,
      differentiation,
      mode,
      underlyingReasoningModel,
      usedSourcePhotosInReasoning,
      engineVersion: ATELIER_ENGINE_VERSION,
    };
  },

  // MODULE 9: Synthesize On-Demand View (front / back / side / detail)
  async generateProposalVisual(params: {
    concept: FashionConcept;
    garments: SessionSourceGarment[];
    proposalIndex: number;
    view: VisualViewAngle;
    preferGoogleAiVisual: boolean;
    isAuthenticated: boolean;
    aiProcessingConsent: boolean;
    language: Language;
    variationSeed?: number;
  }): Promise<VisualSynthesisResult> {
    return synthesizeProposalVisual(params);
  },

  // MODULE 10: Context-Preserving Conversational Design Refinement
  async refineProposalWithContext(params: {
    concept: FashionConcept;
    instruction: string;
    garments: SessionSourceGarment[];
    brief: DesignBrief;
    proposalIndex: number;
    useGoogleAi: boolean;
    isAuthenticated: boolean;
    aiProcessingConsent: boolean;
    language: Language;
    reRenderVisual?: boolean;
  }): Promise<CreativeRefinementResult> {
    const {
      concept,
      instruction,
      garments,
      brief,
      proposalIndex,
      useGoogleAi,
      isAuthenticated,
      aiProcessingConsent,
      language,
      reRenderVisual = true,
    } = params;

    const isEn = language === 'en';
    const cleanInstruction = instruction.trim();
    if (!cleanInstruction) {
      throw new Error(
        isEn ? 'Provide a refinement instruction.' : 'Indique uma instrução de refinamento.',
      );
    }

    // Locate the active construction template so refinement preserves structural consistency
    const templates = getTemplatesForCategory(brief.targetCategory);
    const activeTemplate =
      templates.find((t) => t.id === concept.creativeEngine?.constructionTemplateId) ??
      templates[proposalIndex % templates.length];

    let updatedConcept: FashionConcept;
    let changesSummary: string;
    let usedGoogleAi = false;
    let underlyingModel: string | undefined;

    if (useGoogleAi && isAuthenticated) {
      const consentedPhotos = extractConsentedReferencePhotos(garments, aiProcessingConsent, 4);
      const aiRefined = await refineProposalWithAi({
        concept,
        instruction: cleanInstruction,
        garments,
        brief,
        language,
        referencePhotos: consentedPhotos.map((p) => ({
          dataUrl: p.dataUrl,
          angle: p.angle,
          label: p.label,
        })),
        aiProcessingConsent,
      });
      updatedConcept = aiRefined.concept;
      underlyingModel = aiRefined.model;
      usedGoogleAi = true;
      changesSummary = isEn
        ? `Atelier Reverie Creative Engine (assisted by ${underlyingModel ?? 'Google Gemini'}) refined the design while preserving full project context and recalculated 2D cutting feasibility.`
        : `Motor Criativo Atelier Reverie (assistido por ${underlyingModel ?? 'Google Gemini'}) refinou o design preservando todo o contexto do projeto e recalculou a viabilidade de corte 2D.`;
    } else {
      const localResult = refineProposalLocally({
        concept,
        instruction: cleanInstruction,
        garments,
        language,
      });
      updatedConcept = localResult.updated;
      changesSummary = localResult.changesSummary;
    }

    // Re-evaluate Module 6 (material compatibility) and Module 7 (2D feasibility) after refinement
    const compatibility = evaluateMaterialCompatibility({
      garments,
      template: activeTemplate,
      language,
    });
    const feasibility = runSmartFabricOptimization({
      patternPieces: updatedConcept.patternPieces,
      availablePanels: garments.flatMap((g) => g.recoveredPanels),
      additionalMaterials: updatedConcept.additionalMaterials,
      language,
    });

    updatedConcept = {
      ...updatedConcept,
      feasibilityReport: feasibility,
      validationStage: feasibility.validationStage,
      creativeEngine: updatedConcept.creativeEngine
        ? {
            ...updatedConcept.creativeEngine,
            compatibilityScore: compatibility.overallScore,
            compatibilityGrade: compatibility.grade,
            compatibilitySummary: isEn ? compatibility.summaryEn : compatibility.summaryPt,
            compatibilityMitigations: compatibility.issues.map((i) =>
              isEn ? i.mitigationEn : i.mitigationPt,
            ),
            preservedSourceDetails: compatibility.preservedSourceDetails,
            // Clear stale cached alternate views since garment geometry/fabrics changed
            generatedViews: undefined,
          }
        : undefined,
    };

    // Synchronize visual preview with the refined garment construction & fabric allocations
    if (reRenderVisual) {
      const synth = await synthesizeProposalVisual({
        concept: updatedConcept,
        garments,
        proposalIndex,
        view: 'front',
        preferGoogleAiVisual: false,
        isAuthenticated,
        aiProcessingConsent,
        language,
      });
      updatedConcept = synth.concept;
    }

    return {
      updated: updatedConcept,
      feasibility,
      compatibility,
      changesSummary,
      usedGoogleAi,
      underlyingModel,
    };
  },
};
