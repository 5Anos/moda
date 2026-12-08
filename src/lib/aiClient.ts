import { auth } from './firebase';
import type {
  BodyMeasurements,
  DesignBrief,
  FashionConcept,
  FinalGarmentMeasurements,
  Language,
  SessionSourceGarment,
} from '../types/studio';
import { sanitizeSourceGarmentForPersistence } from './imagePrivacy';
import { normalizeAiConcepts, parseApiJsonResponse, resolveApiUrl } from './apiResponse';

export interface AiGarmentRecognitionResult {
  suggestedName: string;
  category: string;
  silhouette: string;
  mainColor: string;
  mainColorHex: string;
  estimatedFabricType: string;
  suggestedComposition: string;
  estimatedThickness: string;
  estimatedStretch: string;
  textureDescription: string;
  visibleConstruction: string[];
  detectedFastenings: string[];
  reusableSections: string[];
  missingMeasurements: string[];
  confidenceNote: string;
}

const API_BASE_URL =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
    : undefined;

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const user = auth.currentUser;
  if (user) {
    const idToken = await user.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export async function analyzeGarmentWithAi(params: {
  photos: Array<{ dataUrl: string; angle: string }>;
  notes: string;
  aiProcessingConsent: boolean;
  language: Language;
}): Promise<AiGarmentRecognitionResult> {
  const endpoint = '/api/ai/analyze-garment';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await parseApiJsonResponse<{ analysis: AiGarmentRecognitionResult }>(
    res,
    params.language,
    endpoint,
  );
  if (!data.analysis) {
    throw new Error(
      params.language === 'en'
        ? 'AI analysis returned an incomplete response.'
        : 'A análise de IA devolveu uma resposta incompleta.',
    );
  }
  return data.analysis;
}

export async function generateDesignProposalsWithAi(params: {
  garments: SessionSourceGarment[];
  brief: DesignBrief;
  bodyMeasurements?: BodyMeasurements;
  finalGarmentMeasurements?: FinalGarmentMeasurements;
  language: Language;
}): Promise<FashionConcept[]> {
  const endpoint = '/api/ai/generate-designs';
  const headers = await getAuthHeaders();
  // Privacy: NEVER send source photos to design generation — send sanitized metadata summaries only
  const sanitizedGarments = params.garments.map(sanitizeSourceGarmentForPersistence);

  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      garments: sanitizedGarments,
      brief: params.brief,
      bodyMeasurements: params.bodyMeasurements,
      finalGarmentMeasurements: params.finalGarmentMeasurements,
      language: params.language,
    }),
  });

  const data = await parseApiJsonResponse<{ concepts?: unknown[]; model?: string }>(
    res,
    params.language,
    endpoint,
  );

  const concepts = normalizeAiConcepts(
    data.concepts ?? [],
    params.brief,
    params.garments,
    params.language,
  );

  if (concepts.length === 0) {
    throw new Error(
      params.language === 'en'
        ? 'Gemini did not return any design concepts. Please try again.'
        : 'O Google Gemini não devolveu propostas de design. Tente novamente.',
    );
  }

  return concepts;
}

export async function refineProposalWithAi(params: {
  concept: FashionConcept;
  instruction: string;
  garments: SessionSourceGarment[];
  language: Language;
}): Promise<FashionConcept> {
  const endpoint = '/api/ai/refine-design';
  const headers = await getAuthHeaders();
  const sanitizedGarments = params.garments.map(sanitizeSourceGarmentForPersistence);

  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      concept: params.concept,
      instruction: params.instruction,
      garments: sanitizedGarments,
      language: params.language,
    }),
  });

  const data = await parseApiJsonResponse<{ refined?: Partial<FashionConcept> }>(
    res,
    params.language,
    endpoint,
  );

  if (!data.refined) {
    throw new Error(
      params.language === 'en'
        ? 'AI refinement returned an incomplete response.'
        : 'O refinamento com IA devolveu uma resposta incompleta.',
    );
  }

  return {
    ...params.concept,
    ...data.refined,
    validationStage: 'preliminary_technical',
    refinementHistory: [...params.concept.refinementHistory, params.instruction],
  };
}

export async function generateProposalVisualWithAi(params: {
  concept: FashionConcept;
  language: Language;
}): Promise<{ available: boolean; dataUrl?: string; reason?: string }> {
  const endpoint = '/api/ai/generate-visual';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      conceptName: params.concept.name,
      description: params.concept.description,
      silhouette: params.concept.silhouette,
      paletteHexes: params.concept.paletteHexes,
      language: params.language,
    }),
  });

  try {
    return await parseApiJsonResponse<{
      available: boolean;
      dataUrl?: string;
      reason?: string;
    }>(res, params.language, endpoint);
  } catch (err) {
    return {
      available: false,
      reason:
        err instanceof Error
          ? err.message
          : params.language === 'en'
            ? 'Live AI visual generation is unavailable right now.'
            : 'A geração de imagem IA em direto está indisponível neste momento.',
    };
  }
}
