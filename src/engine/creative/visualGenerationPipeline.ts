import type {
  FashionConcept,
  Language,
  SessionSourceGarment,
  VisualEngineKind,
  VisualViewAngle,
} from '../../types/studio';
import { buildHonestVisualDisclosure } from './designReasoningEngine';
import { getProprietaryModelRuntimeStatus } from './proprietaryModelArchitecture';

/**
 * PROPRIETARY MODULE 11 — ATELIER REVERIE UNIFIED VISUAL PIPELINE
 *
 * 100% self-contained inside Atelier Reverie. ZERO calls to Gemini, GoogleGenAI,
 * Banana, Stability, OpenAI, Replicate, or any external image-generation service.
 *
 * Honest Runtime Status:
 * - Proprietary generative neural weights (`atelier_generative_model`) are formally
 *   specified in `proprietaryModelArchitecture.ts` and are NOT yet trained or deployed.
 * - Operational rendering uses Atelier Reverie's internal procedural textile compositor
 *   (`atelier_procedural_compositor`), sampling real fabric pixels from uploaded source
 *   garment photos onto studio drapery, or falls back to deterministic technical flats
 *   (`atelier_technical_flat`) in non-browser environments.
 * - Every synthesized output explicitly sets `isGenerativeAiVisual: false` and attaches
 *   an honest disclosure distinguishing procedural/technical previews from generative AI.
 */

export interface ConsentedReferencePhoto {
  dataUrl: string;
  angle: string;
  label: string;
  garmentId: string;
}

export interface VisualSynthesisResult {
  concept: FashionConcept;
  view: VisualViewAngle;
  visualEngineKind: VisualEngineKind;
  isGenerativeAiVisual: boolean;
  usedSourceReferencePhotos: number;
  disclosure: string;
  fallbackReason?: string;
}

/**
 * Extracts up to `maxCount` real, customer-uploaded transient source garment photos
 * ONLY when explicit processing consent is granted.
 */
export function extractConsentedReferencePhotos(
  garments: SessionSourceGarment[],
  aiProcessingConsent: boolean,
  maxCount = 4,
): ConsentedReferencePhoto[] {
  if (!aiProcessingConsent) return [];
  const refs: ConsentedReferencePhoto[] = [];

  for (const g of garments) {
    if (refs.length >= maxCount) break;
    const candidate =
      g.tempPhotos.find((p) => p.angle === 'front' && Boolean(p.transientDataUrl)) ??
      g.tempPhotos.find((p) => Boolean(p.transientDataUrl));
    if (candidate?.transientDataUrl) {
      refs.push({
        dataUrl: candidate.transientDataUrl,
        angle: candidate.angle,
        label: `${g.name} (${g.fabricType}, ${g.mainColor})`,
        garmentId: g.id,
      });
    }
  }

  for (const g of garments) {
    if (refs.length >= maxCount) break;
    const closeup = g.tempPhotos.find(
      (p) =>
        p.angle === 'fabric_closeup' &&
        Boolean(p.transientDataUrl) &&
        !refs.some((r) => r.dataUrl === p.transientDataUrl),
    );
    if (closeup?.transientDataUrl) {
      refs.push({
        dataUrl: closeup.transientDataUrl,
        angle: closeup.angle,
        label: `${g.name} close-up (${g.fabricType}, ${g.mainColor})`,
        garmentId: g.id,
      });
    }
  }

  return refs;
}

/**
 * Synthesizes an honest procedural studio preview (or technical flat in headless Node)
 * for a single proposal and camera angle (`front`, `back`, `side`, `detail`).
 * Zero external AI calls. Never claims procedural output is generative AI.
 */
export async function synthesizeProposalVisual(params: {
  concept: FashionConcept;
  garments: SessionSourceGarment[];
  proposalIndex: number;
  view?: VisualViewAngle;
  language: Language;
  variationSeed?: number;
}): Promise<VisualSynthesisResult> {
  const {
    concept,
    garments,
    proposalIndex,
    view = 'front',
    language,
    variationSeed = 0,
  } = params;

  const modelStatus = getProprietaryModelRuntimeStatus();
  const fallbackReason = modelStatus.generativeInferenceAvailable
    ? undefined
    : language === 'en'
      ? 'Proprietary generative model weights are not yet trained/deployed; using internal procedural textile compositor.'
      : 'Pesos do modelo generativo próprio ainda não treinados/implementados; a usar compositor têxtil procedural interno.';

  // Layer 1 (Operational in Browser): Atelier Reverie Internal Procedural Textile Compositor
  if (typeof document !== 'undefined') {
    try {
      const { renderRealisticProposalPhoto } = await import('../realisticGarmentCompositor');
      const viewSeedOffset =
        view === 'front' ? 0 : view === 'back' ? 11 : view === 'side' ? 23 : 37;
      const rendered = await renderRealisticProposalPhoto({
        concept,
        garments,
        proposalIndex,
        variationSeed: variationSeed + viewSeedOffset,
      });

      const visualEngineKind: VisualEngineKind = 'atelier_procedural_compositor';
      const disclosure = buildHonestVisualDisclosure({
        visualEngineKind,
        usedSourceReferencePhotos: rendered.usedRealPhotosCount,
        language,
      });

      const nextViews = {
        ...(concept.creativeEngine?.generatedViews ?? {}),
        [view]: rendered.dataUrl,
      };

      const updatedConcept: FashionConcept = {
        ...concept,
        previewImageUrl: rendered.dataUrl,
        visualKind: 'local_realistic',
        visualSourceNote: disclosure,
        creativeEngine: concept.creativeEngine
          ? {
              ...concept.creativeEngine,
              visualEngineKind,
              isGenerativeAiVisual: false,
              underlyingVisualModel: undefined,
              usedSourceReferencePhotos: rendered.usedRealPhotosCount,
              visualDisclosure: disclosure,
              generatedViews: nextViews,
            }
          : undefined,
      };

      return {
        concept: updatedConcept,
        view,
        visualEngineKind,
        isGenerativeAiVisual: false,
        usedSourceReferencePhotos: rendered.usedRealPhotosCount,
        disclosure,
        fallbackReason,
      };
    } catch {
      // Fall through cleanly to technical flat schematic
    }
  }

  // Layer 2 (Headless / Fallback): Deterministic Technical Flat Schematic
  const visualEngineKind: VisualEngineKind = 'atelier_technical_flat';
  const disclosure = buildHonestVisualDisclosure({
    visualEngineKind,
    usedSourceReferencePhotos: 0,
    language,
  });

  return {
    concept: {
      ...concept,
      visualKind: 'schematic_flat',
      visualSourceNote: disclosure,
      creativeEngine: concept.creativeEngine
        ? {
            ...concept.creativeEngine,
            visualEngineKind,
            isGenerativeAiVisual: false,
            underlyingVisualModel: undefined,
            usedSourceReferencePhotos: 0,
            visualDisclosure: disclosure,
          }
        : undefined,
    },
    view,
    visualEngineKind,
    isGenerativeAiVisual: false,
    usedSourceReferencePhotos: 0,
    disclosure,
    fallbackReason,
  };
}
