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
  type AtelierDesignBlueprint,
  type DifferentiationReport,
} from './designReasoningEngine';
import {
  buildProposalVisualManifest,
  synthesizeProposalVisual,
  type VisualSynthesisResult,
} from './visualGenerationPipeline';
import {
  analyzeGarmentInternally,
  type InternalVisualGarmentAnalysis,
} from './visualGarmentAnalyzer';
import {
  evaluateFeasibilityForDesignBrief,
  evaluateProposalFeasibility,
  type FeasibilityDesignAssessment,
} from './feasibilityDrivenDesigner';
import {
  ATELIER_PROPRIETARY_MODEL_SPEC,
  getProprietaryModelRuntimeStatus,
} from './proprietaryModelArchitecture';

/**
 * PROPRIETARY ATELIER REVERIE INTELLIGENCE & CREATIVE ENGINE — 12-MODULE ORCHESTRATOR
 *
 * 100% owned and executed inside Atelier Reverie.
 * ZERO runtime dependencies on Gemini, GoogleGenAI, @google/genai, or any external AI API.
 *
 * Coordinates all 12 internal modules end-to-end:
 *   1. Visual garment analysis (browser canvas pixel color/contrast/proportion extraction)
 *   2. Textile & material recognition (honest non-fabricating surface/note cues)
 *   3. Garment-size estimation & EU reference sizing provenance
 *   4. Textile & material recovery estimation (category panel models + unknown-size intervals)
 *   5. Fashion design reasoning (3 proprietary blueprints with material-driven adaptation)
 *   6. Silhouette & garment-construction logic (internal 11-category template library)
 *   7. Fabric & panel compatibility rules (deterministic drape/stretch/wear scoring)
 *   8. Pattern layout & geometry optimization (2D guillotine nesting + curved margins)
 *   9. Material feasibility assessment & feasibility-controlled design gate
 *  10. Creative variation & design differentiation (3-proposal diversity audit)
 *  11. Visual representation & proprietary generative model architecture specification
 *  12. Conversational design refinement (full project context + recalculated feasibility & visuals)
 */

export interface CreativeGenerationResult {
  proposals: FashionConcept[];
  blueprints: [AtelierDesignBlueprint, AtelierDesignBlueprint, AtelierDesignBlueprint];
  feasibilityAssessment: FeasibilityDesignAssessment;
  differentiation: DifferentiationReport;
  mode: 'proprietary_engine';
  externalAiCalls: 0;
  isGenerativeAiVisual: boolean;
  usedSourcePhotosInCompositor: number;
  engineVersion: string;
}

export interface CreativeRefinementResult {
  updated: FashionConcept;
  feasibility: FeasibilityReport;
  compatibility: MaterialCompatibilityReport;
  changesSummary: string;
  externalAiCalls: 0;
}

export const AtelierReverieCreativeEngine = {
  version: ATELIER_ENGINE_VERSION,

  // Proprietary Visual Model Architecture & Honest Runtime Status
  getProprietaryModelSpec() {
    return ATELIER_PROPRIETARY_MODEL_SPEC;
  },
  getProprietaryModelRuntimeStatus,

  // MODULES 1 & 2: Internal Visual Garment Analysis & Textile Cue Recognition (Zero External AI)
  async analyzeSourceGarment(params: {
    garmentId?: string;
    photos: Array<{ dataUrl: string; angle: string }>;
    notes: string;
    language: Language;
  }): Promise<InternalVisualGarmentAnalysis> {
    return analyzeGarmentInternally(params);
  },

  // MODULE 3 & 4: Textile & Material Recovery Estimation + Sizing Provenance
  estimateTextileRecovery: decomposeGarmentWithRange,
  summarizeTextileRecovery: summarizeGarmentRecovery,
  resolveTargetSizing: estimateTargetGarmentRequirements,

  // MODULE 5: Fashion Design Reasoning (3 proprietary feasibility-controlled blueprints)
  buildDesignBlueprints: buildProprietaryDesignBlueprints,

  // MODULE 6: Silhouette & Garment-Construction Logic
  getConstructionTemplates(category: TargetGarmentCategory): SilhouetteConstructionTemplate[] {
    return getTemplatesForCategory(category);
  },
  selectThreeConstructionTemplates: selectThreeDistinctTemplates,

  // MODULE 7: Fabric & Garment-Panel Compatibility
  evaluateMaterialCompatibility,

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

  // MODULE 8: Pattern Layout & 2D Feasibility Assessment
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

  // MODULE 9: Pre-Design Feasibility Gate (Material Feasibility Controls Design)
  assessDesignBriefFeasibility: evaluateFeasibilityForDesignBrief,

  // MODULE 10: Creative Variation & Differentiation Verification
  verifyDifferentiation: evaluateProposalDifferentiation,

  // UNIFIED ORCHESTRATION: Generate Exactly 3 Distinct, Feasibility-Controlled Proposals
  async generateThreeProposals(params: {
    garments: SessionSourceGarment[];
    brief: DesignBrief;
    bodyMeasurements?: BodyMeasurements;
    finalGarmentMeasurements?: FinalGarmentMeasurements;
    language: Language;
    variationIndex?: number;
    renderVisuals?: boolean;
  }): Promise<CreativeGenerationResult> {
    const {
      garments,
      brief,
      bodyMeasurements,
      finalGarmentMeasurements,
      language,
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

    // Step A: Execute Module 5 + Module 9 (feasibility-controlled proprietary blueprints)
    const blueprints = buildProprietaryDesignBlueprints({
      garments,
      brief,
      bodyMeasurements,
      finalGarmentMeasurements,
      language,
      variationIndex,
    });
    const feasibilityAssessment = blueprints[0].feasibilityAssessment;

    // Step B: Synthesize 3 genuinely distinct proposals from the blueprints (ZERO external AI calls)
    const rawConcepts = generateLocalCreativeProposals({
      garments,
      brief,
      bodyMeasurements,
      finalGarmentMeasurements,
      language,
      variationIndex,
      blueprints,
    });

    // Step C: Execute Module 8 + Module 9 INDIVIDUALLY on every single proposal!
    // Proposal 1's verdict is NEVER blindly copied onto Proposals 2 or 3.
    const perProposalEvaluations = [] as ReturnType<typeof evaluateProposalFeasibility>[];
    const perProposalManifests = [] as ReturnType<typeof buildProposalVisualManifest>[];

    const withFeasibility = rawConcepts.slice(0, 3).map((concept, idx) => {
      const bp = blueprints[idx] ?? blueprints[0];
      const feasibilityReport = runSmartFabricOptimization({
        patternPieces: concept.patternPieces,
        availablePanels: garments.flatMap((g) => g.recoveredPanels),
        additionalMaterials: concept.additionalMaterials,
        language,
      });

      const evaluation = evaluateProposalFeasibility({
        concept,
        feasibilityReport,
        compatibility: bp.compatibility,
        garments,
        optionalAlternativeCategory: feasibilityAssessment.recommendedAdaptedCategory,
        language,
      });
      perProposalEvaluations.push(evaluation);

      const nonComplementaryMaterials = concept.additionalMaterials.filter(
        (m) =>
          !m.toLowerCase().includes('tecido complementar') &&
          !m.toLowerCase().includes('complementary fabric') &&
          !m.toLowerCase().includes('complementary / contrast fabric'),
      );
      const additionalMaterials =
        evaluation.complementaryFabricM2 > 0
          ? [
              language === 'en'
                ? `Complementary fabric (+${evaluation.complementaryFabricM2.toFixed(2)} m²) for unplaced pattern pieces`
                : `Tecido complementar (+${evaluation.complementaryFabricM2.toFixed(2).replace('.', ',')} m²) para peças de molde em falta`,
              ...nonComplementaryMaterials,
            ]
          : nonComplementaryMaterials;

      const evaluatedConcept: FashionConcept = {
        ...concept,
        targetCategory: brief.targetCategory,
        additionalMaterials,
        feasibilityReport,
        validationStage: evaluation.validationStage,
      };

      const manifest = buildProposalVisualManifest({
        concept: evaluatedConcept,
        feasibilityReport,
        garments,
        feasibilityTier: evaluation.tier,
        complementaryFabricM2: evaluation.complementaryFabricM2,
        missingStructuralPieces: evaluation.missingStructuralPieces,
        language,
      });
      perProposalManifests.push(manifest);

      return evaluatedConcept;
    });

    // Step D: Attach honest per-proposal metadata + validated ProposalVisualManifest + Module 10 differentiation audit
    const withMetadata = attachCreativeEngineMetadata({
      concepts: withFeasibility,
      blueprints,
      visualEngineKind: typeof document !== 'undefined' ? 'atelier_procedural_compositor' : 'atelier_technical_flat',
      usedSourceReferencePhotos: 0,
      language,
      perProposalEvaluations,
      perProposalManifests,
    });

    const differentiation = evaluateProposalDifferentiation(withMetadata, language);

    // Step E: Module 11 — Render honest procedural studio previews bound strictly to each proposal's manifest
    let usedSourcePhotosInCompositor = 0;
    const finalProposals = renderVisuals
      ? await Promise.all(
          withMetadata.map(async (concept, idx) => {
            const synth = await synthesizeProposalVisual({
              concept,
              garments,
              proposalIndex: idx,
              view: 'front',
              language,
              variationSeed: variationIndex,
              manifest: perProposalManifests[idx],
            });
            usedSourcePhotosInCompositor = Math.max(
              usedSourcePhotosInCompositor,
              synth.usedSourceReferencePhotos,
            );
            return synth.concept;
          }),
        )
      : withMetadata;

    return {
      proposals: finalProposals,
      blueprints,
      feasibilityAssessment,
      differentiation,
      mode: 'proprietary_engine',
      externalAiCalls: 0,
      isGenerativeAiVisual: false,
      usedSourcePhotosInCompositor,
      engineVersion: ATELIER_ENGINE_VERSION,
    };
  },

  // MODULE 11: On-Demand View Preview (front / back / side / detail)
  async generateProposalVisual(params: {
    concept: FashionConcept;
    garments: SessionSourceGarment[];
    proposalIndex: number;
    view: VisualViewAngle;
    language: Language;
    variationSeed?: number;
  }): Promise<VisualSynthesisResult> {
    return synthesizeProposalVisual(params);
  },

  // MODULE 12: Context-Preserving Conversational Design Refinement (Zero External AI)
  async refineProposalWithContext(params: {
    concept: FashionConcept;
    instruction: string;
    garments: SessionSourceGarment[];
    brief: DesignBrief;
    proposalIndex: number;
    language: Language;
    reRenderVisual?: boolean;
  }): Promise<CreativeRefinementResult> {
    const {
      concept,
      instruction,
      garments,
      brief,
      proposalIndex,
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

    const templates = getTemplatesForCategory(concept.targetCategory ?? brief.targetCategory);
    const activeTemplate =
      templates.find((t) => t.id === concept.creativeEngine?.constructionTemplateId) ??
      templates[proposalIndex % templates.length];

    const localResult = refineProposalLocally({
      concept,
      instruction: cleanInstruction,
      garments,
      language,
    });

    const compatibility = evaluateMaterialCompatibility({
      garments,
      template: activeTemplate,
      language,
    });
    const feasibility = runSmartFabricOptimization({
      patternPieces: localResult.updated.patternPieces,
      availablePanels: garments.flatMap((g) => g.recoveredPanels),
      additionalMaterials: localResult.updated.additionalMaterials,
      language,
    });

    const evaluation = evaluateProposalFeasibility({
      concept: localResult.updated,
      feasibilityReport: feasibility,
      compatibility,
      garments,
      optionalAlternativeCategory: localResult.updated.creativeEngine?.optionalAlternativeCategory,
      language,
    });

    const refinedManifest = buildProposalVisualManifest({
      concept: {
        ...localResult.updated,
        feasibilityReport: feasibility,
        validationStage: evaluation.validationStage,
      },
      feasibilityReport: feasibility,
      garments,
      feasibilityTier: evaluation.tier,
      complementaryFabricM2: evaluation.complementaryFabricM2,
      missingStructuralPieces: evaluation.missingStructuralPieces,
      language,
    });

    let updatedConcept: FashionConcept = {
      ...localResult.updated,
      feasibilityReport: feasibility,
      validationStage: evaluation.validationStage,
      creativeEngine: localResult.updated.creativeEngine
        ? {
            ...localResult.updated.creativeEngine,
            compatibilityScore: compatibility.overallScore,
            compatibilityGrade: compatibility.grade,
            compatibilitySummary: isEn ? compatibility.summaryEn : compatibility.summaryPt,
            compatibilityMitigations: compatibility.issues.map((i) =>
              isEn ? i.mitigationEn : i.mitigationPt,
            ),
            preservedSourceDetails: compatibility.preservedSourceDetails,
            feasibilityTier: evaluation.tier,
            feasibilityExplanation: isEn ? evaluation.explanationEn : evaluation.explanationPt,
            missingStructuralPieces: evaluation.missingStructuralPieces,
            complementaryFabricM2: evaluation.complementaryFabricM2,
            visualManifest: refinedManifest,
            generatedViews: undefined,
          }
        : undefined,
    };

    if (reRenderVisual) {
      const synth = await synthesizeProposalVisual({
        concept: updatedConcept,
        garments,
        proposalIndex,
        view: 'front',
        language,
        manifest: refinedManifest,
      });
      updatedConcept = synth.concept;
    }

    return {
      updated: updatedConcept,
      feasibility,
      compatibility,
      changesSummary: localResult.changesSummary,
      externalAiCalls: 0,
    };
  },
};
