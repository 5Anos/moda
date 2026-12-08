import { auth } from './firebase';
import type {
  AtelierApprovalRecord,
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
  fabricAppearance?: string;
  patternsAndPrints?: string;
  drapeClues?: string;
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
  detailsWorthPreserving?: string[];
  missingMeasurements: string[];
  confidenceNote: string;
}

export interface ServerConfigHealth {
  ok: boolean;
  environment: string;
  geminiApiKeyConfigured: boolean;
  geminiTextModel: string;
  geminiImageModelConfigured: boolean;
  geminiImageModel: string | null;
  firebaseAdminConfigured: boolean;
  stripeSecretConfigured: boolean;
  stripeWebhookConfigured: boolean;
  corsOriginsConfigured: boolean;
  checkedAt: string;
}

export interface StripeCheckoutResponse {
  available: boolean;
  checkoutUrl?: string;
  sessionId?: string;
  missingEnvVars?: string[];
  reason?: string;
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
  atelierBlueprints?: Array<Record<string, unknown>>;
  referencePhotos?: Array<{ dataUrl: string; angle?: string; label?: string }>;
  aiProcessingConsent?: boolean;
}): Promise<{ concepts: FashionConcept[]; model?: string; usedReferencePhotos: number }> {
  const endpoint = '/api/ai/generate-designs';
  const headers = await getAuthHeaders();
  // Privacy: always sanitize garment records; attach transient source photos ONLY when explicitly consented
  const sanitizedGarments = params.garments.map(sanitizeSourceGarmentForPersistence);
  const consentedPhotos =
    params.aiProcessingConsent && Array.isArray(params.referencePhotos)
      ? params.referencePhotos.slice(0, 4)
      : [];

  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      garments: sanitizedGarments,
      brief: params.brief,
      bodyMeasurements: params.bodyMeasurements,
      finalGarmentMeasurements: params.finalGarmentMeasurements,
      atelierBlueprints: params.atelierBlueprints ?? [],
      referencePhotos: consentedPhotos,
      aiProcessingConsent: Boolean(params.aiProcessingConsent),
      language: params.language,
    }),
  });

  const data = await parseApiJsonResponse<{
    concepts?: unknown[];
    model?: string;
    usedReferencePhotos?: number;
  }>(res, params.language, endpoint);

  const concepts = normalizeAiConcepts(
    data.concepts ?? [],
    params.brief,
    params.garments,
    params.language,
  );

  // HONESTY RULE: Require 3 distinct concepts; never silently substitute or pad with demo concepts
  if (concepts.length < 3) {
    throw new Error(
      params.language === 'en'
        ? `Google Gemini returned ${concepts.length} valid concept(s) instead of 3. Please retry.`
        : `O Google Gemini devolveu apenas ${concepts.length} proposta(s) válida(s) em vez de 3. Por favor tente novamente.`,
    );
  }

  return {
    concepts: concepts.slice(0, 3),
    model: typeof data.model === 'string' ? data.model : undefined,
    usedReferencePhotos: Number(data.usedReferencePhotos) || 0,
  };
}

export async function refineProposalWithAi(params: {
  concept: FashionConcept;
  instruction: string;
  garments: SessionSourceGarment[];
  brief?: DesignBrief;
  referencePhotos?: Array<{ dataUrl: string; angle?: string; label?: string }>;
  aiProcessingConsent?: boolean;
  language: Language;
}): Promise<{ concept: FashionConcept; model?: string }> {
  const endpoint = '/api/ai/refine-design';
  const headers = await getAuthHeaders();
  const sanitizedGarments = params.garments.map(sanitizeSourceGarmentForPersistence);
  const consentedPhotos =
    params.aiProcessingConsent && Array.isArray(params.referencePhotos)
      ? params.referencePhotos.slice(0, 4)
      : [];

  // Strip in-memory base64 visual data from concept payload before sending JSON to text refinement route
  const conceptContext = {
    ...params.concept,
    previewImageUrl: undefined,
    creativeEngine: params.concept.creativeEngine
      ? {
          ...params.concept.creativeEngine,
          generatedViews: undefined,
        }
      : undefined,
  };

  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      concept: conceptContext,
      instruction: params.instruction,
      garments: sanitizedGarments,
      brief: params.brief,
      referencePhotos: consentedPhotos,
      aiProcessingConsent: Boolean(params.aiProcessingConsent),
      language: params.language,
    }),
  });

  const data = await parseApiJsonResponse<{ refined?: Partial<FashionConcept>; model?: string }>(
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
    concept: {
      ...params.concept,
      ...data.refined,
      validationStage: 'preliminary_technical',
      refinementHistory: [...params.concept.refinementHistory, params.instruction],
    },
    model: typeof data.model === 'string' ? data.model : undefined,
  };
}

export async function generateProposalVisualWithAi(params: {
  concept: FashionConcept;
  referencePhotos?: Array<{ dataUrl: string; angle?: string; label?: string }>;
  view?: 'front' | 'back' | 'side' | 'detail';
  aiProcessingConsent?: boolean;
  language: Language;
}): Promise<{
  available: boolean;
  dataUrl?: string;
  model?: string;
  reason?: string;
  usedReferencePhotos?: number;
}> {
  const endpoint = '/api/ai/generate-visual';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      conceptName: params.concept.name,
      description: params.concept.description,
      targetCategory: params.concept.targetCategory,
      cutLabel: params.concept.cutLabel,
      style: params.concept.style,
      silhouette: params.concept.silhouette,
      materialsUsed: params.concept.materialsUsed,
      fabricAllocations: params.concept.fabricAllocations,
      paletteHexes: params.concept.paletteHexes,
      constructionTemplateName: params.concept.creativeEngine?.constructionTemplateName,
      seamArchitecture: params.concept.creativeEngine?.seamArchitecture,
      closureSpec: params.concept.creativeEngine?.closureSpec,
      preservedSourceDetails: params.concept.creativeEngine?.preservedSourceDetails ?? [],
      view: params.view ?? 'front',
      aiProcessingConsent: Boolean(params.aiProcessingConsent),
      referencePhotos: (params.referencePhotos ?? []).slice(0, 4),
      language: params.language,
    }),
  });

  try {
    return await parseApiJsonResponse<{
      available: boolean;
      dataUrl?: string;
      model?: string;
      reason?: string;
      usedReferencePhotos?: number;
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

export async function fetchAdminConfigHealth(language: Language): Promise<ServerConfigHealth> {
  const endpoint = '/api/admin/config-health';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'GET',
    headers,
  });
  return parseApiJsonResponse<ServerConfigHealth>(res, language, endpoint);
}

export async function requestAtelierProjectApproval(params: {
  projectId: string;
  projectVersion: number;
  checksCompleted: string[];
  conditions: string;
  language: Language;
}): Promise<AtelierApprovalRecord> {
  const endpoint = '/api/atelier/approve-project';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      projectId: params.projectId,
      projectVersion: params.projectVersion,
      checksCompleted: params.checksCompleted,
      conditions: params.conditions,
      language: params.language,
    }),
  });
  const data = await parseApiJsonResponse<{ approval?: AtelierApprovalRecord }>(
    res,
    params.language,
    endpoint,
  );
  if (!data.approval) {
    throw new Error(
      params.language === 'en'
        ? 'Atelier approval endpoint returned an incomplete response.'
        : 'O servidor de validação de ateliê devolveu uma resposta incompleta.',
    );
  }
  return data.approval;
}

export async function createStripeCheckoutSession(params: {
  mode: 'credit_pack' | 'subscription' | 'atelier_order';
  itemId: string;
  title: string;
  amountEur: number;
  projectId?: string;
  orderId?: string;
  language: Language;
}): Promise<StripeCheckoutResponse> {
  const endpoint = '/api/payments/checkout';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const rawText = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    return {
      available: false,
      reason:
        params.language === 'en'
          ? 'Payment server is unavailable on this deployment.'
          : 'O servidor de pagamentos está indisponível nesta publicação.',
    };
  }
  if (!res.ok) {
    return {
      available: false,
      missingEnvVars: Array.isArray(parsed.missingEnvVars)
        ? (parsed.missingEnvVars as string[])
        : undefined,
      reason:
        typeof parsed.error === 'string'
          ? parsed.error
          : typeof parsed.reason === 'string'
            ? parsed.reason
            : params.language === 'en'
              ? 'Stripe payments are not configured on this server.'
              : 'Os pagamentos Stripe não estão configurados neste servidor.',
    };
  }
  return {
    available: Boolean(parsed.available ?? parsed.checkoutUrl),
    checkoutUrl: typeof parsed.checkoutUrl === 'string' ? parsed.checkoutUrl : undefined,
    sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : undefined,
    reason: typeof parsed.reason === 'string' ? parsed.reason : undefined,
  };
}
