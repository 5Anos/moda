import type { DesignBrief, FashionConcept, Garment, Language } from '../types/studio';

export interface AiGarmentRecognitionResult {
  suggestedName: string;
  category: string;
  silhouette: string;
  mainColor: string;
  mainColorHex: string;
  estimatedFabricType: string;
  estimatedThickness: string;
  estimatedStretch: string;
  textureDescription: string;
  visibleConstruction: string[];
  detectedFastenings: string[];
  reusableSections: string[];
  missingMeasurements: string[];
  confidenceNote: string;
}

export async function analyzeGarmentWithAi(params: {
  photos: Array<{ dataUrl: string; angle: string }>;
  notes: string;
  language: Language;
}): Promise<AiGarmentRecognitionResult> {
  const res = await fetch('/api/ai/analyze-garment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha na análise de IA');
  }
  return data.analysis as AiGarmentRecognitionResult;
}

export async function generateDesignConceptsWithAi(params: {
  garments: Garment[];
  brief: DesignBrief;
  language: Language;
}): Promise<FashionConcept[]> {
  const res = await fetch('/api/ai/generate-designs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha na geração de conceitos IA');
  }
  return (data.concepts ?? []).map((c: any, idx: number) => ({
    ...c,
    id: c.id || `ai-concept-${Date.now()}-${idx + 1}`,
    validationStage: 'preliminary_technical',
    originalGarmentIds: params.garments.map((g) => g.id),
    refinementHistory: [],
  }));
}

export async function refineConceptWithAi(params: {
  concept: FashionConcept;
  instruction: string;
  garments: Garment[];
  language: Language;
}): Promise<FashionConcept> {
  const res = await fetch('/api/ai/refine-design', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha no refinamento com IA');
  }
  const refined = data.refined;
  return {
    ...params.concept,
    ...refined,
    validationStage: 'preliminary_technical',
    refinementHistory: [...params.concept.refinementHistory, params.instruction],
  };
}
