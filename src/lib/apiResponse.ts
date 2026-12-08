import type {
  DesignBrief,
  FabricType,
  FashionConcept,
  FashionStyle,
  Language,
  SessionSourceGarment,
  StretchLevel,
} from '../types/studio';

const VALID_STYLES = new Set<FashionStyle>([
  'rock',
  'punk',
  'gothic',
  'elegant',
  'luxury',
  'party',
  'vintage',
  'bohemian',
  'minimalist',
  'casual',
  'streetwear',
  'avant_garde',
  'romantic',
  'futuristic',
]);

const VALID_FABRICS = new Set<FabricType>([
  'denim',
  'cotton',
  'linen',
  'wool',
  'polyester',
  'silk',
  'leather',
  'elastane',
  'mixed',
  'unknown',
]);

const VALID_COMPLEXITIES = new Set<FashionConcept['complexity']>([
  'simple',
  'intermediate',
  'couture',
]);

const VALID_STRETCHES = new Set<StretchLevel>(['none', 'low', 'medium', 'high']);

/**
 * Resolves an API endpoint path against an optional VITE_API_BASE_URL.
 * Uses same-origin `/api/...` by default (required for AI Studio / Cloud Run full-stack deployment).
 */
export function resolveApiUrl(endpoint: string, apiBaseUrl?: string): string {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const trimmedBase = (apiBaseUrl ?? '').trim().replace(/\/+$/, '');
  if (!trimmedBase) {
    return normalizedEndpoint;
  }
  return `${trimmedBase}${normalizedEndpoint}`;
}

function looksLikeHtml(contentType: string, rawText: string): boolean {
  const ct = contentType.toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml')) {
    return true;
  }
  const trimmed = rawText.trimStart().toLowerCase();
  return (
    trimmed.startsWith('<!doctype html') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head') ||
    trimmed.startsWith('<body') ||
    trimmed.startsWith('<title')
  );
}

/**
 * Safely parses a fetch Response as JSON.
 * Verifies Content-Type and HTTP status before calling JSON.parse so unexpected HTML pages
 * (404/405 static hosting pages, Vite SPA fallbacks, or 502/503/504 proxy error pages)
 * produce clear, actionable error messages instead of "Unexpected token '<'".
 */
export async function parseApiJsonResponse<T extends Record<string, any>>(
  res: Response,
  language: Language,
  endpoint = '/api',
): Promise<T> {
  const isEn = language === 'en';
  const contentType = res.headers.get('content-type') || '';
  const rawText = await res.text();
  const isJsonContentType = contentType.toLowerCase().includes('application/json');
  const htmlDetected = looksLikeHtml(contentType, rawText);

  if (htmlDetected) {
    if (res.status === 405 || res.status === 404) {
      throw new Error(
        isEn
          ? `The AI backend endpoint (${endpoint}) returned an HTML HTTP ${res.status} page instead of JSON. Static hosts (such as GitHub Pages) cannot run the Node/Express AI server—open the full-stack Atelier Reverie server or configure VITE_API_BASE_URL.`
          : `O servidor de IA (${endpoint}) devolveu uma página HTML (HTTP ${res.status}) em vez de JSON. Alojamentos estáticos (como GitHub Pages) não executam o servidor Node/Express de IA — abra a versão full-stack do Atelier Reverie ou configure VITE_API_BASE_URL.`,
      );
    }
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error(
        isEn
          ? `The AI server returned a temporary HTML gateway error (HTTP ${res.status}) while processing ${endpoint}. Please try again in a few seconds.`
          : `O servidor de IA devolveu um erro temporário de gateway HTML (HTTP ${res.status}) ao processar ${endpoint}. Tente novamente dentro de alguns segundos.`,
      );
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        isEn
          ? `Authentication or proxy access error (HTTP ${res.status}) returned HTML from ${endpoint}. Please sign in again and retry.`
          : `Erro de autenticação ou acesso (HTTP ${res.status}) devolveu HTML em ${endpoint}. Volte a iniciar sessão e tente novamente.`,
      );
    }
    throw new Error(
      isEn
        ? `Unexpected HTML response (HTTP ${res.status}) received from ${endpoint} instead of JSON. Verify that the Express backend server is running and handling /api/* routes.`
        : `Resposta HTML inesperada (HTTP ${res.status}) recebida de ${endpoint} em vez de JSON. Verifique se o servidor backend Express está ativo a responder às rotas /api/*.`,
    );
  }

  if (!rawText.trim()) {
    throw new Error(
      isEn
        ? `The server returned an empty response (HTTP ${res.status}) from ${endpoint}.`
        : `O servidor devolveu uma resposta vazia (HTTP ${res.status}) em ${endpoint}.`,
    );
  }

  let data: T;
  try {
    data = JSON.parse(rawText) as T;
  } catch {
    throw new Error(
      isEn
        ? `The server returned non-JSON content (HTTP ${res.status}, ${contentType || 'unknown content-type'}) from ${endpoint}.`
        : `O servidor devolveu conteúdo que não é JSON válido (HTTP ${res.status}, ${contentType || 'tipo desconhecido'}) em ${endpoint}.`,
    );
  }

  if (!isJsonContentType && typeof data !== 'object') {
    throw new Error(
      isEn
        ? `Invalid API payload received from ${endpoint} (HTTP ${res.status}).`
        : `Payload de API inválido recebido de ${endpoint} (HTTP ${res.status}).`,
    );
  }

  if (!res.ok) {
    const serverMessage =
      typeof data?.error === 'string' && data.error.trim().length > 0
        ? data.error.trim()
        : isEn
          ? `AI request failed with HTTP ${res.status}.`
          : `O pedido de IA falhou com estado HTTP ${res.status}.`;
    throw new Error(serverMessage);
  }

  return data;
}

function normalizeStyle(raw: unknown, fallback: FashionStyle): FashionStyle {
  if (typeof raw === 'string') {
    const key = raw.trim().toLowerCase().replace(/[\s-]+/g, '_') as FashionStyle;
    if (VALID_STYLES.has(key)) return key;
  }
  return fallback;
}

function normalizeFabricType(raw: unknown, fallback: FabricType): FabricType {
  if (typeof raw === 'string') {
    const key = raw.trim().toLowerCase() as FabricType;
    if (VALID_FABRICS.has(key)) return key;
  }
  return fallback;
}

function normalizeComplexity(
  raw: unknown,
  fallback: FashionConcept['complexity'],
): FashionConcept['complexity'] {
  if (typeof raw === 'string') {
    const key = raw.trim().toLowerCase() as FashionConcept['complexity'];
    if (VALID_COMPLEXITIES.has(key)) return key;
  }
  return fallback;
}

function normalizeStretch(raw: unknown): StretchLevel {
  if (typeof raw === 'string') {
    const key = raw.trim().toLowerCase() as StretchLevel;
    if (VALID_STRETCHES.has(key)) return key;
  }
  return 'none';
}

function parsePositiveNumberOrNull(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Number(n.toFixed(2)) : null;
}

function parseQuantity(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : 1;
}

/**
 * Normalizes Gemini's raw concept payload into valid FashionConcept objects.
 * HONESTY RULE: Never injects fabricated fallback numbers (such as 1200 cm², 25 cm, 35 cm, 1.5 cm, or 4 hours)
 * when the AI omits a measurement—missing numeric dimensions remain `null` so the feasibility engine
 * and cost estimator report missing data transparently.
 */
export function normalizeAiConcepts(
  rawConcepts: unknown,
  brief: DesignBrief,
  garments: SessionSourceGarment[],
  language: Language,
): FashionConcept[] {
  if (!Array.isArray(rawConcepts)) return [];
  const fallbackStyle: FashionStyle = brief.styles[0] ?? 'minimalist';
  const fallbackGarment = garments[0];

  return rawConcepts.slice(0, 3).map((c: any, idx: number) => {
    const normalizedAllocations = Array.isArray(c?.fabricAllocations)
      ? c.fabricAllocations.map((alloc: any) => {
          const matchedGarment =
            garments.find((g) => g.id === alloc?.garmentId) ?? fallbackGarment;
          return {
            garmentId: String(alloc?.garmentId || matchedGarment?.id || `src-${idx + 1}`),
            garmentName: String(
              alloc?.garmentName || matchedGarment?.name || (language === 'en' ? 'Source garment' : 'Peça de origem'),
            ),
            fabricType: normalizeFabricType(
              alloc?.fabricType,
              matchedGarment?.fabricType ?? 'unknown',
            ),
            colorHex:
              typeof alloc?.colorHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(alloc.colorHex.trim())
                ? alloc.colorHex.trim()
                : matchedGarment?.mainColorHex ?? '#141413',
            sectionsUsed: Array.isArray(alloc?.sectionsUsed)
              ? alloc.sectionsUsed.map((s: unknown) => String(s)).filter(Boolean)
              : [],
            roleInDesign: String(alloc?.roleInDesign || ''),
            estimatedAreaCm2: parsePositiveNumberOrNull(alloc?.estimatedAreaCm2),
          };
        })
      : [];

    const normalizedPieces = Array.isArray(c?.patternPieces)
      ? c.patternPieces.map((pp: any, pIdx: number) => {
          const matchedGarment =
            garments.find((g) => g.id === pp?.sourceGarmentId) ?? fallbackGarment;
          return {
            id: String(pp?.id || `piece-${idx + 1}-${pIdx + 1}`),
            name: String(pp?.name || (language === 'en' ? `Panel ${pIdx + 1}` : `Molde ${pIdx + 1}`)),
            quantity: parseQuantity(pp?.quantity),
            widthCm: parsePositiveNumberOrNull(pp?.widthCm),
            heightCm: parsePositiveNumberOrNull(pp?.heightCm),
            seamAllowanceCm: parsePositiveNumberOrNull(pp?.seamAllowanceCm),
            requiredMaterial: normalizeFabricType(
              pp?.requiredMaterial,
              matchedGarment?.fabricType ?? 'unknown',
            ),
            sourceGarmentId: String(
              pp?.sourceGarmentId || matchedGarment?.id || `src-${idx + 1}`,
            ),
            sourceGarmentName: String(
              pp?.sourceGarmentName || matchedGarment?.name || (language === 'en' ? 'Source garment' : 'Peça de origem'),
            ),
            grainLocked: typeof pp?.grainLocked === 'boolean' ? pp.grainLocked : true,
            stretchRequired: normalizeStretch(pp?.stretchRequired),
            notes: typeof pp?.notes === 'string' && pp.notes.trim() ? pp.notes.trim() : undefined,
          };
        })
      : [];

    const paletteHexes = Array.isArray(c?.paletteHexes)
      ? c.paletteHexes
          .map((hex: unknown) => (typeof hex === 'string' ? hex.trim() : ''))
          .filter((hex: string) => /^#[0-9A-Fa-f]{6}$/.test(hex))
      : [];

    const missingInfo = Array.isArray(c?.missingInformation)
      ? c.missingInformation.map((m: unknown) => String(m)).filter(Boolean)
      : [];
    const hasMissingPieceDims = normalizedPieces.some(
      (p: { widthCm: number | null; heightCm: number | null }) =>
        p.widthCm === null || p.heightCm === null,
    );
    if (hasMissingPieceDims) {
      missingInfo.push(
        language === 'en'
          ? 'One or more pattern pieces lack exact cm dimensions and require manual or atelier drafting.'
          : 'Uma ou mais peças de molde não têm dimensões exatas em cm e requerem medição manual ou modelagem de ateliê.',
      );
    }

    return {
      id: String(c?.id || `ai-proposal-${Date.now()}-${idx + 1}`),
      name: String(
        c?.name ||
          (language === 'en' ? `AI Concept ${idx + 1}` : `Proposta IA ${idx + 1}`),
      ),
      description: String(c?.description || ''),
      targetCategory: brief.targetCategory,
      cutId: brief.targetCutId,
      cutLabel: String(c?.cutLabel || brief.targetCutLabel),
      style: normalizeStyle(c?.style, fallbackStyle),
      silhouette: String(c?.silhouette || ''),
      materialsUsed: Array.isArray(c?.materialsUsed)
        ? c.materialsUsed.map((m: unknown) => String(m)).filter(Boolean)
        : [],
      fabricAllocations: normalizedAllocations,
      patternPieces: normalizedPieces,
      additionalMaterials: Array.isArray(c?.additionalMaterials)
        ? c.additionalMaterials.map((m: unknown) => String(m)).filter(Boolean)
        : [],
      cuttingInstructions: Array.isArray(c?.cuttingInstructions)
        ? c.cuttingInstructions.map((s: unknown) => String(s)).filter(Boolean)
        : [],
      sewingSequence: Array.isArray(c?.sewingSequence)
        ? c.sewingSequence.map((s: unknown) => String(s)).filter(Boolean)
        : [],
      assemblyNotes: String(c?.assemblyNotes || ''),
      estimatedLaborHours: parsePositiveNumberOrNull(c?.estimatedLaborHours),
      complexity: normalizeComplexity(c?.complexity, brief.complexity),
      technicalLimitations: Array.isArray(c?.technicalLimitations)
        ? c.technicalLimitations.map((s: unknown) => String(s)).filter(Boolean)
        : [],
      missingInformation: missingInfo,
      paletteHexes:
        paletteHexes.length > 0
          ? paletteHexes
          : garments.slice(0, 3).map((g) => g.mainColorHex || '#141413'),
      validationStage: hasMissingPieceDims ? 'measurements_required' : 'preliminary_technical',
      originalGarmentIds: garments.map((g) => g.id),
      visualKind: 'schematic_flat',
      visualSourceNote:
        language === 'en'
          ? 'AI design concept with schematic technical flat preview'
          : 'Proposta de design IA com desenho técnico esquemático',
      refinementHistory: [],
      isDemoConcept: false,
    };
  });
}
