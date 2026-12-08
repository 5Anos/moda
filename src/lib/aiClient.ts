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

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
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
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/analyze-garment', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha na análise de IA.');
  }
  return data.analysis as AiGarmentRecognitionResult;
}

export async function generateDesignProposalsWithAi(params: {
  garments: SessionSourceGarment[];
  brief: DesignBrief;
  bodyMeasurements?: BodyMeasurements;
  finalGarmentMeasurements?: FinalGarmentMeasurements;
  language: Language;
}): Promise<FashionConcept[]> {
  const headers = await getAuthHeaders();
  // Privacy: NEVER send source photos to design generation — send sanitized metadata summaries only
  const sanitizedGarments = params.garments.map(sanitizeSourceGarmentForPersistence);

  const res = await fetch('/api/ai/generate-designs', {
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha na geração de propostas IA.');
  }

  return (data.concepts ?? []).slice(0, 3).map((c: any, idx: number) => ({
    ...c,
    id: c.id || `ai-proposal-${Date.now()}-${idx + 1}`,
    targetCategory: params.brief.targetCategory,
    cutId: params.brief.targetCutId,
    cutLabel: c.cutLabel || params.brief.targetCutLabel,
    validationStage: 'preliminary_technical',
    originalGarmentIds: params.garments.map((g) => g.id),
    visualKind: 'schematic_flat' as const,
    visualSourceNote:
      params.language === 'en'
        ? 'AI design concept with schematic technical flat preview'
        : 'Proposta de design IA com desenho técnico esquemático',
    refinementHistory: [],
    isDemoConcept: false,
  }));
}

export async function refineProposalWithAi(params: {
  concept: FashionConcept;
  instruction: string;
  garments: SessionSourceGarment[];
  language: Language;
}): Promise<FashionConcept> {
  const headers = await getAuthHeaders();
  const sanitizedGarments = params.garments.map(sanitizeSourceGarmentForPersistence);

  const res = await fetch('/api/ai/refine-design', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      concept: params.concept,
      instruction: params.instruction,
      garments: sanitizedGarments,
      language: params.language,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha no refinamento com IA.');
  }
  const refined = data.refined;
  return {
    ...params.concept,
    ...refined,
    validationStage: 'preliminary_technical',
    refinementHistory: [...params.concept.refinementHistory, params.instruction],
  };
}

export async function generateProposalVisualWithAi(params: {
  concept: FashionConcept;
  language: Language;
}): Promise<{ available: boolean; dataUrl?: string; reason?: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/generate-visual', {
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
  if (!res.ok) {
    return {
      available: false,
      reason:
        params.language === 'en'
          ? 'Sign in with Firebase to request live AI visual generation.'
          : 'Inicie sessão no Firebase para gerar imagem por IA em direto.',
    };
  }
  return (await res.json()) as { available: boolean; dataUrl?: string; reason?: string };
}
