import type {
  FashionConcept,
  Language,
  SessionSourceGarment,
  VisualEngineKind,
  VisualViewAngle,
} from '../../types/studio';
import { generateProposalVisualWithAi } from '../../lib/aiClient';
import { buildHonestVisualDisclosure } from './designReasoningEngine';

/**
 * PROPRIETARY MODULE 9 — ATELIER REVERIE UNIFIED VISUAL-GENERATION PIPELINE
 *
 * Self-contained visual synthesis orchestrator owned by Atelier Reverie.
 * Zero integration with, dependency on, or redirection to external third-party
 * image-generation platforms.
 *
 * Two internally supported synthesis layers:
 * 1. Supported Google AI image generation (via Atelier Reverie's own server route
 *    `/api/ai/generate-visual`), conditioned directly on the customer's actual
 *    consented source garment photographs + Atelier Reverie's construction blueprint.
 * 2. Atelier Reverie's internal realistic textile compositor (`realisticGarmentCompositor`),
 *    sampling real pixel swatches directly from uploaded customer garment photos
 *    and draping them onto studio ghost-mannequin drapery with live seams & refinements.
 *
 * Always produces an honest disclosure distinguishing Atelier Reverie's creative
 * engine from the underlying Google AI model (never claiming a custom-trained model).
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
  underlyingVisualModel?: string;
  usedSourceReferencePhotos: number;
  disclosure: string;
  fallbackReason?: string;
}

/**
 * Extracts up to `maxCount` real, customer-uploaded transient source garment photos
 * ONLY when explicit `aiProcessingConsent` is granted.
 */
export function extractConsentedReferencePhotos(
  garments: SessionSourceGarment[],
  aiProcessingConsent: boolean,
  maxCount = 4,
): ConsentedReferencePhoto[] {
  if (!aiProcessingConsent) return [];
  const refs: ConsentedReferencePhoto[] = [];

  // Pass 1: take the best primary photo from each garment so all source textiles are represented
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

  // Pass 2: if slots remain, include fabric close-ups for richer weave/print fidelity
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
 * Synthesizes a realistic visual representation for a single proposal and camera view
 * (`front`, `back`, `side`, `detail`) while preserving complete blueprint, material,
 * and source-photo fidelity.
 */
export async function synthesizeProposalVisual(params: {
  concept: FashionConcept;
  garments: SessionSourceGarment[];
  proposalIndex: number;
  view?: VisualViewAngle;
  preferGoogleAiVisual: boolean;
  isAuthenticated: boolean;
  aiProcessingConsent: boolean;
  language: Language;
  variationSeed?: number;
}): Promise<VisualSynthesisResult> {
  const {
    concept,
    garments,
    proposalIndex,
    view = 'front',
    preferGoogleAiVisual,
    isAuthenticated,
    aiProcessingConsent,
    language,
    variationSeed = 0,
  } = params;

  const refPhotos = extractConsentedReferencePhotos(garments, aiProcessingConsent, 4);
  let fallbackReason: string | undefined;

  // Layer 1: Supported Google AI image generation inside Google AI environment
  if (preferGoogleAiVisual && isAuthenticated) {
    try {
      const res = await generateProposalVisualWithAi({
        concept,
        referencePhotos: refPhotos.map((r) => ({
          dataUrl: r.dataUrl,
          angle: r.angle,
          label: r.label,
        })),
        view,
        aiProcessingConsent,
        language,
      });

      if (res.available && res.dataUrl) {
        const usedPhotos = res.usedReferencePhotos ?? 0;
        const visualEngineKind: VisualEngineKind =
          usedPhotos > 0 ? 'google_ai_image_conditioned' : 'google_ai_text_guided';
        const disclosure = buildHonestVisualDisclosure({
          visualEngineKind,
          underlyingVisualModel: res.model,
          usedSourceReferencePhotos: usedPhotos,
          language,
        });

        const nextViews = {
          ...(concept.creativeEngine?.generatedViews ?? {}),
          [view]: res.dataUrl,
        };

        const updatedConcept: FashionConcept = {
          ...concept,
          previewImageUrl: res.dataUrl,
          visualKind: 'ai_generated',
          visualSourceNote: disclosure,
          creativeEngine: concept.creativeEngine
            ? {
                ...concept.creativeEngine,
                visualEngineKind,
                underlyingVisualModel: res.model,
                usedSourceReferencePhotos: usedPhotos,
                visualDisclosure: disclosure,
                generatedViews: nextViews,
              }
            : undefined,
        };

        return {
          concept: updatedConcept,
          view,
          visualEngineKind,
          underlyingVisualModel: res.model,
          usedSourceReferencePhotos: usedPhotos,
          disclosure,
        };
      }
      fallbackReason = res.reason;
    } catch (err) {
      fallbackReason = err instanceof Error ? err.message : undefined;
    }
  }

  // Layer 2: Atelier Reverie Internal Realistic Textile Compositor (browser-native, samples real uploaded photos)
  if (typeof document !== 'undefined') {
    try {
      const { renderRealisticProposalPhoto } = await import('../realisticGarmentCompositor');
      const rendered = await renderRealisticProposalPhoto({
        concept,
        garments,
        proposalIndex,
        variationSeed,
      });

      const visualEngineKind: VisualEngineKind = 'atelier_internal_compositor';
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
        usedSourceReferencePhotos: rendered.usedRealPhotosCount,
        disclosure,
        fallbackReason,
      };
    } catch {
      // Fall through to technical flat schematic cleanly
    }
  }

  // Layer 3: Technical Flat Schematic fallback (non-browser/headless environments)
  const visualEngineKind: VisualEngineKind = 'technical_flat';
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
            usedSourceReferencePhotos: 0,
            visualDisclosure: disclosure,
          }
        : undefined,
    },
    view,
    visualEngineKind,
    usedSourceReferencePhotos: 0,
    disclosure,
    fallbackReason,
  };
}
