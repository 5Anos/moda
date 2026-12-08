import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL?.trim() || 'gemini-4-hydrogen';
const GEMINI_IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL?.trim() || '';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTOS_PER_REQUEST = 6;
const MAX_SINGLE_PHOTO_BYTES = 1_250_000; // ~1.25 MB per compressed image
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 25;

// Initialize Firebase Admin Auth strictly with projectId (zero-IAM ID token verification works on all projects)
let firebaseProjectId = process.env.GOOGLE_CLOUD_PROJECT || '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (parsedCfg.projectId) firebaseProjectId = parsedCfg.projectId;
  }
} catch {
  // Config file absent in minimal environments
}

if (firebaseProjectId && getApps().length === 0) {
  initializeApp({ projectId: firebaseProjectId });
}

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface AuthenticatedRequest extends Request {
  verifiedUid?: string;
}

// Per-user sliding window rate limiter (in-memory per server instance)
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(uid: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (rateBuckets.get(uid) ?? []).filter((t) => t > cutoff);
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    rateBuckets.set(uid, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  rateBuckets.set(uid, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Verifies the Firebase ID token from Authorization: Bearer <token> using Firebase Admin SDK.
 * Also applies per-user sliding-window rate limiting.
 */
async function requireVerifiedFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error:
        'Autenticação obrigatória: inicie sessão com Firebase para utilizar os serviços de IA em direto.',
    });
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    return res.status(401).json({ error: 'Token de autenticação inválido.' });
  }

  if (getApps().length === 0) {
    return res.status(503).json({
      error: 'Configuração de projeto Firebase em falta no servidor para validar sessões.',
    });
  }

  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    req.verifiedUid = decoded.uid;

    const rate = checkRateLimit(decoded.uid);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      return res.status(429).json({
        error: `Limite temporário de pedidos IA atingido. Tente novamente em ${rate.retryAfterSec} segundos.`,
      });
    }
    return next();
  } catch {
    return res.status(401).json({
      error: 'Sessão expirada ou inválida. Volte a iniciar sessão para usar a IA.',
    });
  }
}

const app = express();
app.use(express.json({ limit: '8mb' }));

// Health check (never exposes secrets or user payloads)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(ai),
    imageModelConfigured: Boolean(ai && GEMINI_IMAGE_MODEL),
    authVerificationReady: getApps().length > 0,
  });
});

/**
 * 1. AI GARMENT RECOGNITION (Temporary Vision Analysis — zero photo retention or logging)
 */
app.post('/api/ai/analyze-garment', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const { photos = [], notes = '', language = 'pt-PT', aiProcessingConsent = false } = req.body ?? {};
    if (!aiProcessingConsent) {
      return res.status(400).json({
        error:
          'É necessário consentimento explícito para enviar fotografias temporárias para análise por IA.',
      });
    }

    const isPt = language !== 'en';
    const safeNotes = typeof notes === 'string' ? notes.slice(0, 800) : '';

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (Array.isArray(photos)) {
      if (photos.length > MAX_PHOTOS_PER_REQUEST) {
        return res.status(400).json({
          error: `Máximo de ${MAX_PHOTOS_PER_REQUEST} fotografias por pedido.`,
        });
      }

      for (const photo of photos) {
        if (typeof photo?.dataUrl !== 'string') continue;
        const match = photo.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return res.status(400).json({ error: 'Formato de imagem inválido.' });
        }
        const mimeType = match[1].toLowerCase();
        const base64Data = match[2];
        if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
          return res.status(400).json({
            error: 'Apenas imagens JPEG, PNG ou WEBP são permitidas.',
          });
        }
        const approxBytes = Math.floor((base64Data.length * 3) / 4);
        if (approxBytes > MAX_SINGLE_PHOTO_BYTES) {
          return res.status(413).json({
            error: 'Uma das fotografias excede o tamanho máximo permitido após compressão.',
          });
        }
        parts.push({ inlineData: { mimeType, data: base64Data } });
      }
    }

    parts.push({
      text: isPt
        ? `És um engenheiro têxtil e especialista em modelagem de moda circular. Analisa as fotografias temporárias fornecidas desta peça de vestuário (notas do utilizador: "${safeNotes}").
Responde exclusivamente em Português de Portugal (pt-PT, nunca Português do Brasil).
REGRAS DE RIGOR:
1. Nunca inventes percentagens exatas de composição têxtil, gramagem (GSM) ou dimensões exatas em centímetros a partir de uma fotografia.
2. Se a composição não estiver visível numa etiqueta, devolve "Desconhecida" em suggestedComposition.
3. Distingue claramente o que foi detetado visualmente do que é apenas estimativa e lista as medições físicas em falta.`
        : `You are a textile engineer and circular fashion pattern specialist. Analyze the temporary photographs of this garment (user notes: "${safeNotes}").
RIGOR RULES:
1. Never invent exact fiber composition percentages, GSM weight, or exact centimeter dimensions from an ordinary photograph.
2. If fiber composition is not visibly readable on a care label, return "Unknown" for suggestedComposition.
3. Clearly separate visually detected features from estimates and list missing physical measurements.`,
    });

    const response = await ai.models.generateContent({
      model: GEMINI_TEXT_MODEL,
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedName: { type: Type.STRING },
            category: { type: Type.STRING },
            silhouette: { type: Type.STRING },
            mainColor: { type: Type.STRING },
            mainColorHex: { type: Type.STRING },
            estimatedFabricType: { type: Type.STRING },
            suggestedComposition: { type: Type.STRING },
            estimatedThickness: { type: Type.STRING },
            estimatedStretch: { type: Type.STRING },
            textureDescription: { type: Type.STRING },
            visibleConstruction: { type: Type.ARRAY, items: { type: Type.STRING } },
            detectedFastenings: { type: Type.ARRAY, items: { type: Type.STRING } },
            reusableSections: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingMeasurements: { type: Type.ARRAY, items: { type: Type.STRING } },
            confidenceNote: { type: Type.STRING },
          },
          required: [
            'suggestedName',
            'category',
            'silhouette',
            'mainColor',
            'mainColorHex',
            'estimatedFabricType',
            'suggestedComposition',
            'estimatedThickness',
            'estimatedStretch',
            'textureDescription',
            'visibleConstruction',
            'detectedFastenings',
            'reusableSections',
            'missingMeasurements',
            'confidenceNote',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ analysis: parsed });
  } catch (error) {
    // Privacy: NEVER log request body or image payloads
    console.error(
      'AI garment analysis error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return res.status(500).json({
      error: 'Não foi possível concluir a análise de IA neste momento.',
    });
  }
});

/**
 * 2. AI FASHION DESIGNER — EXACTLY 3 DISTINCT PROPOSALS
 */
app.post('/api/ai/generate-designs', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const {
      garments = [],
      brief = {},
      bodyMeasurements = null,
      finalGarmentMeasurements = null,
      language = 'pt-PT',
    } = req.body ?? {};
    const isPt = language !== 'en';

    if (!Array.isArray(garments) || garments.length === 0) {
      return res.status(400).json({
        error: isPt
          ? 'Adicione pelo menos uma peça de origem antes de gerar propostas.'
          : 'Add at least one source garment before generating proposals.',
      });
    }

    // Strip any accidental photo fields before building prompt
    const garmentContext = garments.slice(0, 12).map((g: any) => ({
      id: String(g.id ?? '').slice(0, 80),
      name: String(g.name ?? '').slice(0, 140),
      category: String(g.category ?? 'other').slice(0, 40),
      fabricType: String(g.fabricType ?? 'unknown').slice(0, 40),
      composition: String(g.composition ?? '').slice(0, 160),
      color: String(g.mainColor ?? '').slice(0, 60),
      colorHex: String(g.mainColorHex ?? '#141413').slice(0, 16),
      stretch: String(g.stretch ?? 'none').slice(0, 20),
      condition: String(g.condition ?? 'good').slice(0, 20),
      visibleDamage: String(g.visibleDamage ?? '').slice(0, 180),
      usableAreaCm2: Number(g.usableCuttingAreaCm2) || 0,
      panels: Array.isArray(g.recoveredPanels)
        ? g.recoveredPanels.slice(0, 12).map((p: any) => ({
            name: String(p.name ?? '').slice(0, 100),
            widthCm: Number(p.widthCm) || 0,
            lengthCm: Number(p.lengthCm) || 0,
            usableAreaCm2: Number(p.usableAreaCm2) || 0,
            provenance: String(p.provenance ?? 'ai_estimated'),
          }))
        : [],
    }));

    const prompt = isPt
      ? `És um diretor criativo de alta-costura circular e engenheiro de modelagem.
Cria EXATAMENTE 3 propostas de design distintas, originais e fisicamente exequíveis usando APENAS os tecidos, cores e painéis reais destas peças de origem desta sessão:
${JSON.stringify(garmentContext, null, 2)}

Briefing e corte escolhido pelo cliente:
${JSON.stringify(brief, null, 2)}

Medidas corporais da sessão (se fornecidas): ${JSON.stringify(bodyMeasurements)}
Medidas desejadas da peça final (se fornecidas): ${JSON.stringify(finalGarmentMeasurements)}

REGRAS OBRIGATÓRIAS:
1. Responde exclusivamente em Português de Portugal (pt-PT, nunca Português do Brasil).
2. Devolve EXATAMENTE 3 propostas genuinamente distintas entre si em arquitetura de painéis, construção e nível de complexidade.
3. Respeita rigorosamente a categoria alvo (targetCategory) e o corte selecionado (targetCutLabel). Se targetCutId for "ai_recommend", propõe 3 cortes diferentes adequados à categoria alvo e aos painéis disponíveis.
4. Nunca inventes tecidos inexistentes. Usa os IDs reais das peças fornecidas em sourceGarmentId e garmentId.
5. Fornece peças de molde (patternPieces) com largura (widthCm) e altura (heightCm) realistas em centímetros compatíveis com os painéis disponíveis.`
      : `You are a circular haute-couture creative director and technical pattern engineer.
Create EXACTLY 3 distinct, original, physically manufacturable design proposals using ONLY the real fabrics, colors, and panels from these session source garments:
${JSON.stringify(garmentContext, null, 2)}

Customer brief and selected cut:
${JSON.stringify(brief, null, 2)}

Session body measurements (if supplied): ${JSON.stringify(bodyMeasurements)}
Desired finished garment measurements (if supplied): ${JSON.stringify(finalGarmentMeasurements)}

MANDATORY RULES:
1. Respond in natural English.
2. Return EXACTLY 3 genuinely distinct proposals differing in panel architecture, construction, and complexity.
3. Strictly respect targetCategory and targetCutLabel. If targetCutId is "ai_recommend", recommend 3 distinct suitable cuts for the chosen category and available panels.
4. Never invent unavailable fabrics. Reference the exact source garment IDs provided in sourceGarmentId and garmentId.
5. Provide realistic patternPieces with widthCm and heightCm in centimeters sized to fit the recoverable panels listed.`;

    const response = await ai.models.generateContent({
      model: GEMINI_TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            concepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  cutLabel: { type: Type.STRING },
                  style: { type: Type.STRING },
                  silhouette: { type: Type.STRING },
                  materialsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
                  fabricAllocations: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        garmentId: { type: Type.STRING },
                        garmentName: { type: Type.STRING },
                        fabricType: { type: Type.STRING },
                        colorHex: { type: Type.STRING },
                        sectionsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
                        roleInDesign: { type: Type.STRING },
                        estimatedAreaCm2: { type: Type.NUMBER },
                      },
                      required: [
                        'garmentId',
                        'garmentName',
                        'fabricType',
                        'colorHex',
                        'sectionsUsed',
                        'roleInDesign',
                        'estimatedAreaCm2',
                      ],
                    },
                  },
                  patternPieces: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        name: { type: Type.STRING },
                        quantity: { type: Type.NUMBER },
                        widthCm: { type: Type.NUMBER },
                        heightCm: { type: Type.NUMBER },
                        seamAllowanceCm: { type: Type.NUMBER },
                        requiredMaterial: { type: Type.STRING },
                        sourceGarmentId: { type: Type.STRING },
                        sourceGarmentName: { type: Type.STRING },
                        grainLocked: { type: Type.BOOLEAN },
                        stretchRequired: { type: Type.STRING },
                      },
                      required: [
                        'id',
                        'name',
                        'quantity',
                        'widthCm',
                        'heightCm',
                        'seamAllowanceCm',
                        'requiredMaterial',
                        'sourceGarmentId',
                        'sourceGarmentName',
                        'grainLocked',
                        'stretchRequired',
                      ],
                    },
                  },
                  additionalMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
                  cuttingInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  sewingSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
                  assemblyNotes: { type: Type.STRING },
                  estimatedLaborHours: { type: Type.NUMBER },
                  complexity: { type: Type.STRING },
                  paletteHexes: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'id',
                  'name',
                  'description',
                  'cutLabel',
                  'style',
                  'silhouette',
                  'materialsUsed',
                  'fabricAllocations',
                  'patternPieces',
                  'additionalMaterials',
                  'cuttingInstructions',
                  'sewingSequence',
                  'assemblyNotes',
                  'estimatedLaborHours',
                  'complexity',
                  'paletteHexes',
                ],
              },
            },
          },
          required: ['concepts'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{"concepts":[]}').trim());
    const concepts = Array.isArray(parsed.concepts) ? parsed.concepts.slice(0, 3) : [];
    return res.json({ concepts, model: GEMINI_TEXT_MODEL });
  } catch (error) {
    console.error(
      'AI design generation error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return res.status(500).json({
      error: 'Erro ao gerar propostas de moda com IA.',
    });
  }
});

/**
 * 3. AI CONVERSATIONAL REFINEMENT
 */
app.post('/api/ai/refine-design', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const { concept, instruction, garments = [], language = 'pt-PT' } = req.body ?? {};
    const isPt = language !== 'en';
    const safeInstruction = typeof instruction === 'string' ? instruction.trim().slice(0, 600) : '';
    if (!safeInstruction) {
      return res.status(400).json({ error: 'Indique uma instrução de refinamento.' });
    }

    const safeGarments = (Array.isArray(garments) ? garments : []).slice(0, 12).map((g: any) => ({
      id: String(g.id ?? ''),
      name: String(g.name ?? ''),
      fabricType: String(g.fabricType ?? ''),
      colorHex: String(g.mainColorHex ?? '#141413'),
    }));

    const prompt = isPt
      ? `Refina esta proposta de moda circular seguindo rigorosamente a instrução do utilizador: "${safeInstruction}".
Responde em Português de Portugal (pt-PT). Não inventes tecidos fora destas peças disponíveis:
${JSON.stringify(safeGarments)}

Proposta atual:
${JSON.stringify(concept)}

Atualiza a descrição, silhueta, alocações de tecido, dimensões das peças de molde (em cm) e sequência de costura de forma coerente.`
      : `Refine this circular fashion proposal strictly following the customer instruction: "${safeInstruction}".
Respond in English. Do not invent fabrics outside these available source garments:
${JSON.stringify(safeGarments)}

Current proposal:
${JSON.stringify(concept)}

Update the description, silhouette, fabric allocations, pattern piece cm dimensions, and sewing sequence coherently.`;

    const response = await ai.models.generateContent({
      model: GEMINI_TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            silhouette: { type: Type.STRING },
            fabricAllocations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  garmentId: { type: Type.STRING },
                  garmentName: { type: Type.STRING },
                  fabricType: { type: Type.STRING },
                  colorHex: { type: Type.STRING },
                  sectionsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
                  roleInDesign: { type: Type.STRING },
                  estimatedAreaCm2: { type: Type.NUMBER },
                },
                required: [
                  'garmentId',
                  'garmentName',
                  'fabricType',
                  'colorHex',
                  'sectionsUsed',
                  'roleInDesign',
                  'estimatedAreaCm2',
                ],
              },
            },
            patternPieces: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  widthCm: { type: Type.NUMBER },
                  heightCm: { type: Type.NUMBER },
                  seamAllowanceCm: { type: Type.NUMBER },
                  requiredMaterial: { type: Type.STRING },
                  sourceGarmentId: { type: Type.STRING },
                  sourceGarmentName: { type: Type.STRING },
                  grainLocked: { type: Type.BOOLEAN },
                  stretchRequired: { type: Type.STRING },
                },
                required: [
                  'id',
                  'name',
                  'quantity',
                  'widthCm',
                  'heightCm',
                  'seamAllowanceCm',
                  'requiredMaterial',
                  'sourceGarmentId',
                  'sourceGarmentName',
                  'grainLocked',
                  'stretchRequired',
                ],
              },
            },
            additionalMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
            cuttingInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
            sewingSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
            assemblyNotes: { type: Type.STRING },
            estimatedLaborHours: { type: Type.NUMBER },
          },
          required: [
            'name',
            'description',
            'silhouette',
            'fabricAllocations',
            'patternPieces',
            'additionalMaterials',
            'cuttingInstructions',
            'sewingSequence',
            'assemblyNotes',
            'estimatedLaborHours',
          ],
        },
      },
    });

    const refined = JSON.parse((response.text ?? '{}').trim());
    return res.json({ refined });
  } catch (error) {
    console.error(
      'AI refinement error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return res.status(500).json({
      error: 'Erro ao refinar a proposta com IA.',
    });
  }
});

/**
 * 4. OPTIONAL AI PROPOSAL VISUAL GENERATION
 * Runs ONLY when GEMINI_IMAGE_MODEL is configured (paid-tier Gemini image model).
 * Otherwise returns an honest { available: false } response so the UI shows a clearly labelled schematic flat.
 */
app.post('/api/ai/generate-visual', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const { conceptName = '', description = '', silhouette = '', paletteHexes = [], language = 'pt-PT' } =
    req.body ?? {};
  const isPt = language !== 'en';

  if (!ai || !GEMINI_IMAGE_MODEL) {
    return res.json({
      available: false,
      reason: isPt
        ? 'Modelo de geração de imagem IA não configurado (GEMINI_IMAGE_MODEL). A apresentar desenho técnico esquemático.'
        : 'AI image generation model is not configured (GEMINI_IMAGE_MODEL). Showing schematic technical flat preview.',
    });
  }

  try {
    const prompt = `High-fashion circular upcycling studio garment photography on a clean warm alabaster studio background (#FAF8F5), ghost mannequin or dress form presentation, soft editorial natural daylight, crisp fabric weave detail. Garment: ${String(conceptName).slice(0, 120)}. Silhouette: ${String(silhouette).slice(0, 160)}. Details: ${String(description).slice(0, 400)}. Color palette: ${Array.isArray(paletteHexes) ? paletteHexes.slice(0, 5).join(', ') : ''}. No text, no watermarks.`;

    const response = await ai.models.generateContent({
      model: GEMINI_IMAGE_MODEL,
      contents: { parts: [{ text: prompt }] },
      config: {
        imageConfig: {
          aspectRatio: '3:4',
        },
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if ((part as any).thought) continue;
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        return res.json({
          available: true,
          dataUrl: `data:${mime};base64,${part.inlineData.data}`,
          model: GEMINI_IMAGE_MODEL,
        });
      }
    }

    return res.json({
      available: false,
      reason: isPt
        ? 'O modelo não devolveu uma imagem; a apresentar desenho técnico esquemático.'
        : 'The model did not return an image; showing schematic technical flat.',
    });
  } catch (error) {
    console.error(
      'AI visual generation fallback:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return res.json({
      available: false,
      reason: isPt
        ? 'Geração de imagem IA indisponível com a chave/quota atual. A apresentar desenho técnico esquemático.'
        : 'AI image generation unavailable with current key/quota. Showing schematic technical flat.',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Reverie server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
