import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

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

const app = express();
app.use(express.json({ limit: '12mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(ai) });
});

/**
 * 1. AI GARMENT RECOGNITION (Multimodal Vision + Structured Output)
 * Analyzes uploaded garment photo(s) together and separates visually detected facts
 * from AI estimates while explicitly listing missing physical measurements.
 */
app.post('/api/ai/analyze-garment', async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const { photos = [], notes = '', language = 'pt-PT' } = req.body ?? {};
    const isPt = language !== 'en';

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    for (const photo of Array.isArray(photos) ? photos.slice(0, 4) : []) {
      if (typeof photo?.dataUrl === 'string' && photo.dataUrl.startsWith('data:image/')) {
        const match = photo.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2],
            },
          });
        }
      }
    }

    parts.push({
      text: isPt
        ? `És um engenheiro têxtil e especialista em modelagem de moda circular. Analisa as fotografias fornecidas desta peça de vestuário (e notas do utilizador: "${notes}").
Responde exclusivamente em Português de Portugal (pt-PT, nunca Português do Brasil).
IMPORTANTE: Não afirmes conhecer com exatidão a composição percentual, gramagem (GSM) ou dimensões exatas em centímetros apenas a partir de uma fotografia. Indica claramente o que foi detetado visualmente e lista as medições físicas em falta a solicitar ao utilizador.`
        : `You are a textile engineer and circular fashion pattern specialist. Analyze the supplied photographs of this garment (and user notes: "${notes}").
IMPORTANT: Never claim to know exact fiber composition percentages, GSM weight, or exact centimeter dimensions from an ordinary photograph. Clearly separate visually detected details from estimates and request missing physical measurements.`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    console.error('AI garment analysis error:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Erro ao analisar a peça com IA.',
    });
  }
});

/**
 * 2. AI FASHION DESIGNER — MULTI-GARMENT CONCEPT GENERATION
 * Analyzes all selected garments + recovered panels + brief and returns >= 3 original
 * structurally grounded fashion concepts with pattern piece dimensions.
 */
app.post('/api/ai/generate-designs', async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const { garments = [], brief = {}, language = 'pt-PT' } = req.body ?? {};
    const isPt = language !== 'en';

    const garmentContext = (Array.isArray(garments) ? garments : []).map((g: any) => ({
      id: g.id,
      name: g.name,
      category: g.category,
      fabricType: g.fabricType,
      color: g.mainColor,
      colorHex: g.mainColorHex,
      stretch: g.stretch,
      usableAreaCm2: g.usableCuttingAreaCm2,
      panels: (g.recoveredPanels ?? []).map((p: any) => ({
        name: p.name,
        widthCm: p.widthCm,
        lengthCm: p.lengthCm,
        usableAreaCm2: p.usableAreaCm2,
      })),
    }));

    const prompt = isPt
      ? `És um diretor criativo de alta-costura circular e engenheiro de modelagem.
Cria EXATAMENTE 3 conceitos distintos, originais e fisicamente manufaturáveis usando APENAS os tecidos, cores e painéis reais destas peças do guarda-roupa do cliente:
${JSON.stringify(garmentContext, null, 2)}

Briefing do cliente:
${JSON.stringify(brief, null, 2)}

REGRAS ESTRITAS:
1. Responde em Português de Portugal (pt-PT, nunca Português do Brasil).
2. Não inventes tecidos inexistentes. Usa os IDs reais das peças fornecidas em sourceGarmentId e garmentId.
3. Fornece peças de molde realistas (patternPieces) com largura (widthCm) e altura (heightCm) em centímetros compatíveis com os painéis recuperáveis listados.
4. Inclui instruções de corte, sequência de costura, horas estimadas de confeção e materiais adicionais realistas (fecho, linha, entretela, forro).`
      : `You are a circular haute-couture creative director and technical pattern engineer.
Create EXACTLY 3 distinct, original, physically manufacturable concepts using ONLY the real fabrics, colors, and panels from the customer's selected garments:
${JSON.stringify(garmentContext, null, 2)}

Customer brief:
${JSON.stringify(brief, null, 2)}

STRICT RULES:
1. Respond in natural English.
2. Never invent unavailable fabrics. Reference the exact garment IDs provided in sourceGarmentId and garmentId.
3. Provide realistic patternPieces with widthCm and heightCm in centimeters sized to fit the recoverable panels listed.
4. Include cutting instructions, sewing sequence, estimated labor hours, and realistic additional haberdashery materials.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
                      required: ['garmentId', 'garmentName', 'fabricType', 'colorHex', 'sectionsUsed', 'roleInDesign', 'estimatedAreaCm2'],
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
                      required: ['id', 'name', 'quantity', 'widthCm', 'heightCm', 'seamAllowanceCm', 'requiredMaterial', 'sourceGarmentId', 'sourceGarmentName', 'grainLocked', 'stretchRequired'],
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
    return res.json({ concepts: parsed.concepts ?? [] });
  } catch (error) {
    console.error('AI design generation error:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Erro ao gerar conceitos de moda com IA.',
    });
  }
});

/**
 * 3. AI NATURAL-LANGUAGE DESIGN REFINEMENT
 */
app.post('/api/ai/refine-design', async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const { concept, instruction, garments = [], language = 'pt-PT' } = req.body ?? {};
    const isPt = language !== 'en';

    const prompt = isPt
      ? `Refina este conceito de moda circular seguindo rigorosamente a instrução do utilizador: "${instruction}".
Responde em Português de Portugal (pt-PT). Não inventes tecidos fora destas peças disponíveis:
${JSON.stringify(garments.map((g: any) => ({ id: g.id, name: g.name, fabricType: g.fabricType, colorHex: g.mainColorHex })))}

Conceito atual:
${JSON.stringify(concept)}

Atualiza a descrição, silhueta, alocações de tecido, dimensões das peças de molde (em cm) e sequência de costura de forma coerente com o pedido.`
      : `Refine this circular fashion concept strictly following the customer instruction: "${instruction}".
Respond in English. Do not invent fabrics outside these available garments:
${JSON.stringify(garments.map((g: any) => ({ id: g.id, name: g.name, fabricType: g.fabricType, colorHex: g.mainColorHex })))}

Current concept:
${JSON.stringify(concept)}

Update the description, silhouette, fabric allocations, pattern piece cm dimensions, and sewing sequence coherently.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
                required: ['garmentId', 'garmentName', 'fabricType', 'colorHex', 'sectionsUsed', 'roleInDesign', 'estimatedAreaCm2'],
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
                required: ['id', 'name', 'quantity', 'widthCm', 'heightCm', 'seamAllowanceCm', 'requiredMaterial', 'sourceGarmentId', 'sourceGarmentName', 'grainLocked', 'stretchRequired'],
              },
            },
            additionalMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
            cuttingInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
            sewingSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
            assemblyNotes: { type: Type.STRING },
            estimatedLaborHours: { type: Type.NUMBER },
          },
          required: ['name', 'description', 'silhouette', 'fabricAllocations', 'patternPieces', 'additionalMaterials', 'cuttingInstructions', 'sewingSequence', 'assemblyNotes', 'estimatedLaborHours'],
        },
      },
    });

    const refined = JSON.parse((response.text ?? '{}').trim());
    return res.json({ refined });
  } catch (error) {
    console.error('AI refinement error:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Erro ao refinar o conceito com IA.',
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
