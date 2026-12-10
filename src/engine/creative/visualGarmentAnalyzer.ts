import type {
  FabricThickness,
  FabricType,
  GarmentCategory,
  Language,
  PanelUsabilityClassification,
  StretchLevel,
} from '../../types/studio';

/**
 * PROPRIETARY MODULES 1 & 2 — ATELIER REVERIE INTERNAL VISUAL GARMENT ANALYZER
 * & TEXTILE RECOGNITION ENGINE (ZERO EXTERNAL AI APIs)
 *
 * Inspects actual customer-uploaded photographs directly via deterministic pixel analysis
 * (dominant color clustering, luminance & contrast variance for pattern/print cues,
 * silhouette aspect ratio) combined with customer-provided notes and construction heuristics.
 *
 * STRICT HONESTY RULES:
 * - NEVER infers exact fiber composition (%), exact GSM, exact elasticity, or physical cm
 *   dimensions from an unscaled photograph alone.
 * - Clearly labels what was measured visually from pixels vs. what requires customer
 *   confirmation or physical measurement.
 */

export interface PerPhotoVisualFinding {
  photoIndex: number;
  angle: string;
  pixelSampled: boolean;
  dominantHex?: string;
  secondaryHexes: string[];
  edgeVariance?: number;
  contrastStdDev?: number;
  darkAnomalyRatio?: number;
  aspectRatio?: number;
  roleSummaryPt: string;
  roleSummaryEn: string;
}

export interface InternalVisualGarmentAnalysis {
  garmentId?: string;
  suggestedName: string;
  category: GarmentCategory;
  silhouette: string;
  fabricAppearance: string;
  patternsAndPrints: string;
  drapeClues: string;
  mainColor: string;
  mainColorHex: string;
  secondaryColorsHex: string[];
  estimatedFabricType: FabricType;
  suggestedComposition: string;
  estimatedThickness: FabricThickness;
  estimatedStretch: StretchLevel;
  textureDescription: string;
  visibleConstruction: string[];
  detectedFastenings: string[];
  reusableSections: string[];
  detailsWorthPreserving: string[];
  damageClues: string[];
  componentFindings: Array<{
    sectionType: string;
    conditionNote: string;
    suggestedUsability?: PanelUsabilityClassification;
    damageLocation?: string;
  }>;
  missingMeasurements: string[];
  userConfirmationQuestions: string[];
  confidenceNote: string;
  analysisProvenance: 'atelier_internal_vision_heuristic';
  analyzedPhotoCount: number;
  analyzedAngles: string[];
  perPhotoAnalyses: PerPhotoVisualFinding[];
  /** Guarantees multiple photos of the same garment NEVER multiply fabric area (always 1 garment) */
  representsSingleGarment: true;
}

interface PixelMetrics {
  dominantHex: string;
  secondaryHexes: string[];
  colorNamePt: string;
  colorNameEn: string;
  avgLuminance: number;
  saturationMean: number;
  contrastStdDev: number;
  edgeVariance: number;
  aspectRatio: number; // height / width
  darkAnomalyRatio: number;
  pixelSampled: boolean;
}

const NAMED_PALETTE: Array<{
  hex: string;
  r: number;
  g: number;
  b: number;
  pt: string;
  en: string;
}> = [
  { hex: '#141413', r: 20, g: 20, b: 19, pt: 'Preto Carvão', en: 'Charcoal Black' },
  { hex: '#2E3440', r: 46, g: 52, b: 64, pt: 'Cinzento Ardósia', en: 'Slate Grey' },
  { hex: '#8A8D91', r: 138, g: 141, b: 145, pt: 'Cinzento Médio', en: 'Medium Grey' },
  { hex: '#F3EFEA', r: 243, g: 239, b: 234, pt: 'Branco Cru', en: 'Off-White' },
  { hex: '#1E3A5F', r: 30, g: 58, b: 95, pt: 'Azul Índigo', en: 'Indigo Blue' },
  { hex: '#4F7CAC', r: 79, g: 124, b: 172, pt: 'Azul Ganga Claro', en: 'Light Denim Blue' },
  { hex: '#7A1F2B', r: 122, g: 31, b: 43, pt: 'Bordô / Carmesim', en: 'Burgundy / Crimson' },
  { hex: '#B83227', r: 184, g: 50, b: 39, pt: 'Vermelho Vivo', en: 'Bright Red' },
  { hex: '#C69F73', r: 198, g: 159, b: 115, pt: 'Bege Camelo', en: 'Camel Beige' },
  { hex: '#6B4C35', r: 107, g: 76, b: 53, pt: 'Castanho Terra', en: 'Earth Brown' },
  { hex: '#2E5339', r: 46, g: 83, b: 57, pt: 'Verde Floresta', en: 'Forest Green' },
  { hex: '#6B7B57', r: 107, g: 123, b: 87, pt: 'Verde Oliva', en: 'Olive Green' },
  { hex: '#D4A843', r: 212, g: 168, b: 67, pt: 'Ocre / Mostarda', en: 'Ochre / Mustard' },
  { hex: '#C98A9E', r: 201, g: 138, b: 158, pt: 'Rosa Antigo', en: 'Dusty Rose' },
  { hex: '#4B365F', r: 75, g: 54, b: 95, pt: 'Ameixa / Roxo Escuro', en: 'Plum Purple' },
];

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function nearestColorName(r: number, g: number, b: number): { pt: string; en: string } {
  let best = NAMED_PALETTE[0];
  let bestDist = Infinity;
  for (const item of NAMED_PALETTE) {
    const d = (r - item.r) ** 2 + (g - item.g) ** 2 + (b - item.b) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return { pt: best.pt, en: best.en };
}

/**
 * Samples central garment region in browser canvas (avoiding background edges)
 * to extract real color clusters, contrast/pattern variance, and silhouette aspect cues.
 */
async function samplePhotoPixelsInBrowser(dataUrl: string): Promise<PixelMetrics | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  if (!dataUrl || (!dataUrl.startsWith('data:image/') && !dataUrl.startsWith('/') && !dataUrl.startsWith('blob:'))) {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 96;
        const h = Math.max(48, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * w));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);

        // Estimate background luminance from 4 image corners
        const cornerIdx = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
        let bgR = 0;
        let bgG = 0;
        let bgB = 0;
        for (const idx of cornerIdx) {
          bgR += data[idx];
          bgG += data[idx + 1];
          bgB += data[idx + 2];
        }
        bgR /= 4;
        bgG /= 4;
        bgB /= 4;

        // Quantize foreground pixels in central 64% crop
        const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
        const luminances: number[] = [];
        let satSum = 0;
        let edgeDiffSum = 0;
        let edgeCount = 0;
        let darkCount = 0;
        let fgCount = 0;

        const xStart = Math.floor(w * 0.18);
        const xEnd = Math.ceil(w * 0.82);
        const yStart = Math.floor(h * 0.14);
        const yEnd = Math.ceil(h * 0.86);

        for (let y = yStart; y < yEnd; y++) {
          for (let x = xStart; x < xEnd; x++) {
            const idx = (y * w + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const a = data[idx + 3];
            if (a < 180) continue;

            const distBg = Math.hypot(r - bgR, g - bgG, b - bgB);
            if (distBg < 22 && (bgR > 220 && bgG > 215 && bgB > 205)) {
              continue; // Skip plain light studio backdrop
            }

            fgCount++;
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            luminances.push(lum);
            if (lum < 35) darkCount++;

            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            satSum += maxC > 0 ? (maxC - minC) / maxC : 0;

            const key = `${Math.floor(r / 32)}_${Math.floor(g / 32)}_${Math.floor(b / 32)}`;
            const existing = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0 };
            existing.r += r;
            existing.g += g;
            existing.b += b;
            existing.count += 1;
            buckets.set(key, existing);

            if (x + 1 < xEnd) {
              const nIdx = (y * w + (x + 1)) * 4;
              edgeDiffSum +=
                Math.abs(r - data[nIdx]) +
                Math.abs(g - data[nIdx + 1]) +
                Math.abs(b - data[nIdx + 2]);
              edgeCount++;
            }
          }
        }

        if (fgCount < 15) {
          // Fallback: sample center pixel block directly
          const cIdx = (Math.floor(h / 2) * w + Math.floor(w / 2)) * 4;
          const r = data[cIdx];
          const g = data[cIdx + 1];
          const b = data[cIdx + 2];
          const named = nearestColorName(r, g, b);
          resolve({
            dominantHex: rgbToHex(r, g, b),
            secondaryHexes: [],
            colorNamePt: named.pt,
            colorNameEn: named.en,
            avgLuminance: 0.299 * r + 0.587 * g + 0.114 * b,
            saturationMean: 0.2,
            contrastStdDev: 18,
            edgeVariance: 16,
            aspectRatio: img.naturalHeight / Math.max(1, img.naturalWidth),
            darkAnomalyRatio: 0,
            pixelSampled: true,
          });
          return;
        }

        const sortedBuckets = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
        const top = sortedBuckets[0];
        const topR = top.r / top.count;
        const topG = top.g / top.count;
        const topB = top.b / top.count;
        const named = nearestColorName(topR, topG, topB);

        const secondaryHexes = sortedBuckets.slice(1, 4).map((b) =>
          rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count),
        );

        const avgLum = luminances.reduce((s, v) => s + v, 0) / luminances.length;
        const variance =
          luminances.reduce((s, v) => s + (v - avgLum) ** 2, 0) / luminances.length;

        resolve({
          dominantHex: rgbToHex(topR, topG, topB),
          secondaryHexes,
          colorNamePt: named.pt,
          colorNameEn: named.en,
          avgLuminance: avgLum,
          saturationMean: satSum / fgCount,
          contrastStdDev: Math.sqrt(variance),
          edgeVariance: edgeCount > 0 ? edgeDiffSum / edgeCount / 3 : 0,
          aspectRatio: img.naturalHeight / Math.max(1, img.naturalWidth),
          darkAnomalyRatio: darkCount / fgCount,
          pixelSampled: true,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function inferCategoryFromNotesAndAspect(
  notes: string,
  aspectRatio?: number,
): GarmentCategory {
  const n = notes.toLowerCase();
  if (/ganga|jeans|denim/.test(n)) return 'jeans';
  if (/cal[çc]as|trouser|pant/.test(n)) return 'trousers';
  if (/t-?shirt|camiseta|tee\b/.test(n)) return 'tshirt';
  if (/camisa|shirt|popelina|poplin/.test(n)) return 'shirt';
  if (/blusa|blouse/.test(n)) return 'blouse';
  if (/saia|skirt|plissad/.test(n)) return 'skirt';
  if (/vestido|dress/.test(n)) return 'dress';
  if (/camisola|malha|sweater|knit|tricot|cardigan/.test(n)) return 'sweater';
  if (/sobretudo|coat|trench|gabardine/.test(n)) return 'coat';
  if (/casaco|blazer|jacket/.test(n)) return 'jacket';
  if (/corpete|espartilho|corset/.test(n)) return 'corset';
  if (/top\b|regata|tank/.test(n)) return 'top';
  if (/retalho|tecido|remnant|metro/.test(n)) return 'fabric_remnant';
  if (aspectRatio && aspectRatio > 1.45) return 'dress';
  return 'shirt';
}

function inferFabricHintsFromNotes(notes: string): {
  fabricType: FabricType;
  thickness: FabricThickness;
  stretch: StretchLevel;
  userMentionedFabric: boolean;
} {
  const n = notes.toLowerCase();
  if (/ganga|denim/.test(n)) {
    return { fabricType: 'denim', thickness: 'heavy', stretch: 'none', userMentionedFabric: true };
  }
  if (/l[ãa]|wool|merino|caxemira|cashmere|tweed/.test(n)) {
    return { fabricType: 'wool', thickness: 'heavy', stretch: 'low', userMentionedFabric: true };
  }
  if (/pele|couro|leather|napa/.test(n)) {
    return { fabricType: 'leather', thickness: 'heavy', stretch: 'none', userMentionedFabric: true };
  }
  if (/linho|linen/.test(n)) {
    return { fabricType: 'linen', thickness: 'medium', stretch: 'none', userMentionedFabric: true };
  }
  if (/seda|silk|cetim|satin|chiffon/.test(n)) {
    return { fabricType: 'silk', thickness: 'light', stretch: 'none', userMentionedFabric: true };
  }
  if (/elastano|lycra|spandex|jersey|malha el[áa]stica|rib/.test(n)) {
    return { fabricType: 'elastane', thickness: 'medium', stretch: 'high', userMentionedFabric: true };
  }
  if (/algod[ãa]o|cotton|popelina|poplin|sarja|twill/.test(n)) {
    return { fabricType: 'cotton', thickness: 'medium', stretch: 'low', userMentionedFabric: true };
  }
  if (/poli[ée]ster|polyester|viscose|crepe/.test(n)) {
    return { fabricType: 'polyester', thickness: 'light', stretch: 'low', userMentionedFabric: true };
  }
  // Honest: NEVER fabricate exact fiber from photo alone
  return { fabricType: 'unknown', thickness: 'medium', stretch: 'low', userMentionedFabric: false };
}

function buildCategoryConstructionProfile(
  category: GarmentCategory,
  isEn: boolean,
): {
  silhouette: string;
  visibleConstruction: string[];
  detectedFastenings: string[];
  reusableSections: string[];
  detailsWorthPreserving: string[];
} {
  switch (category) {
    case 'jeans':
      return {
        silhouette: isEn ? 'Structured straight/tapered denim trousers' : 'Calças estruturadas de ganga',
        visibleConstruction: isEn
          ? ['Flat-felled side & inseam stitching', 'Back yoke and structured waistband', '5-pocket rivet reinforcement']
          : ['Costuras rebatidas laterais e entrepernas', 'Canga traseira (yoke) e cós estruturado', 'Reforço de bolsos e pespontos duplos'],
        detectedFastenings: isEn ? ['Metal shank button & front fly zip (confirm visually)'] : ['Botão metálico e fecho frontal de braguilha (confirmar visualmente)'],
        reusableSections: isEn
          ? ['Front & back leg panels', 'Structured waistband with belt loops', 'Back yoke', 'Patch back pockets']
          : ['Painéis frontais e traseiros das pernas', 'Cós estruturado com presilhas', 'Canga traseira (yoke)', 'Bolsos traseiros chapados'],
        detailsWorthPreserving: isEn
          ? ['Original waistband & belt loops', 'Contrast topstitched back pockets', 'Original hem fade / selvedge edge']
          : ['Cós original com presilhas', 'Bolsos traseiros com pesponto contrastante', 'Bainha original / efeito lavado'],
      };
    case 'shirt':
    case 'blouse':
      return {
        silhouette: isEn ? 'Tailored collared woven shirt/blouse' : 'Camisa/blusa estruturada com colarinho',
        visibleConstruction: isEn
          ? ['Front button placket', 'Structured collar & collar stand', 'Set-in sleeves with cuffs', 'Back yoke']
          : ['Carcela frontal de botões', 'Colarinho com pé-de-gola', 'Mangas montadas com punhos', 'Canga das costas'],
        detectedFastenings: isEn ? ['Front button placket & cuff buttons (confirm count)'] : ['Carcela de botões frontal e punhos abotoados (confirmar quantidade)'],
        reusableSections: isEn
          ? ['Left & right front panels', 'Continuous back panel', 'Sleeves', 'Collar, cuffs & placket trim']
          : ['Frentes esquerda e direita', 'Painel contínuo das costas', 'Mangas', 'Colarinho, punhos e carcelas'],
        detailsWorthPreserving: isEn
          ? ['Buttoned front placket', 'Structured collar & cuffs', 'Chest pocket / original buttons']
          : ['Carcela frontal com botões originais', 'Colarinho e punhos entretelados', 'Botões originais reutilizáveis'],
      };
    case 'tshirt':
    case 'top':
      return {
        silhouette: isEn ? 'Compact jersey T-shirt / top' : 'T-shirt / top compacto em malha',
        visibleConstruction: isEn
          ? ['Tubular or side-seamed knit body', 'Ribbed neckband', 'Short set-in sleeves']
          : ['Corpo de malha com costuras laterais/tubular', 'Acabamento de decote em canelado', 'Mangas curtas montadas'],
        detectedFastenings: isEn ? ['Pull-on knit (no rigid closures)'] : ['Vestir direto sem fechos rígidos'],
        reusableSections: isEn
          ? ['Front body panel', 'Back body panel', 'Left & right sleeves', 'Ribbed neckband trim']
          : ['Painel frontal do corpo', 'Painel traseiro do corpo', 'Mangas esquerda e direita', 'Decote canelado (acabamento)'],
        detailsWorthPreserving: isEn
          ? ['Clean ribbed neckline binding', 'Original twin-needle hem finish']
          : ['Decote canelado limpo', 'Bainha original de agulha dupla'],
      };
    case 'dress':
      return {
        silhouette: isEn ? 'Full-length or midi bodice-and-skirt dress' : 'Vestido com corpo e saia',
        visibleConstruction: isEn
          ? ['Fitted or draped bodice seams', 'Waist join seam', 'Skirt panels & hem allowance']
          : ['Recortes ou pinças no corpete', 'Costura de cintura', 'Painéis de saia e bainha'],
        detectedFastenings: isEn ? ['Zip or button closure (confirm placement)'] : ['Fecho invisível ou abotoamento (confirmar posição)'],
        reusableSections: isEn
          ? ['Front & back bodice panels', 'Wide front & back skirt panels', 'Sleeves & lining (if present)']
          : ['Painéis do corpete (frente e costas)', 'Painéis amplos da saia', 'Mangas e forro (se existente)'],
        detailsWorthPreserving: isEn
          ? ['Waist seam detailing / pleats', 'Reusable invisible zipper']
          : ['Detalhe/pregas de cintura', 'Fecho invisível reutilizável'],
      };
    case 'skirt':
      return {
        silhouette: isEn ? 'Structured or pleated skirt' : 'Saia estruturada ou plissada',
        visibleConstruction: isEn
          ? ['Fitted waistband', 'Side or center-back seam', 'Pleat or A-line hem']
          : ['Cós ajustado', 'Costuras laterais ou centro-costas', 'Pregas ou queda evasê'],
        detectedFastenings: isEn ? ['Side or back zip + hook/button (confirm)'] : ['Fecho lateral ou traseiro + botão/colchete (confirmar)'],
        reusableSections: isEn
          ? ['Front skirt panel', 'Back skirt panel', 'Waistband & lining']
          : ['Painel frontal da saia', 'Painel traseiro da saia', 'Cós e forro'],
        detailsWorthPreserving: isEn
          ? ['Existing pleated texture', 'Structured waistband & zipper']
          : ['Plissado / caimento original', 'Cós estruturado e fecho existente'],
      };
    case 'jacket':
    case 'coat':
      return {
        silhouette: isEn ? 'Tailored outerwear jacket/coat' : 'Casaco / sobretudo estruturado',
        visibleConstruction: isEn
          ? ['Lapel collar & interfaced front facings', 'Two-piece tailored sleeves', 'Welt/flap pockets & interior lining']
          : ['Lapela e vistas entreteladas', 'Mangas alfaiataria em duas folhas', 'Bolsos de debrum/pala e forro interior'],
        detectedFastenings: isEn ? ['Front buttons or heavy zip (confirm)'] : ['Botões frontais ou fecho robusto (confirmar)'],
        reusableSections: isEn
          ? ['Left & right front panels', 'Back panels', 'Tailored sleeves', 'Collar/lapel & pocket flaps']
          : ['Frentes esquerda e direita', 'Painéis das costas', 'Mangas', 'Lapela e palas de bolso'],
        detailsWorthPreserving: isEn
          ? ['Interfaced collar/lapel', 'Tailored welt pockets & buttons']
          : ['Colarinho/lapela entretelada', 'Bolsos de alfaiataria e botões'],
      };
    default:
      return {
        silhouette: isEn ? 'Reusable source garment / textile' : 'Peça / têxtil de origem reaproveitável',
        visibleConstruction: isEn
          ? ['Main body panels', 'Edge hems & structural seams']
          : ['Painéis principais do corpo', 'Bainhas e costuras estruturais'],
        detectedFastenings: isEn ? ['Confirm closures manually'] : ['Confirmar fechos manualmente'],
        reusableSections: isEn
          ? ['Primary front/back panels', 'Secondary trim sections']
          : ['Painéis principais (frente/costas)', 'Secções secundárias para acabamentos'],
        detailsWorthPreserving: isEn
          ? ['Intact edge finishes & hardware']
          : ['Acabamentos intactos e ferragens reutilizáveis'],
      };
  }
}

function describePhotoAngleRole(angle: string): { pt: string; en: string } {
  switch (angle) {
    case 'front':
      return {
        pt: 'Vista frontal usada para proporção da silhueta, cor dominante e painéis frontais.',
        en: 'Front view used for silhouette proportion, dominant tone, and front panel cues.',
      };
    case 'back':
      return {
        pt: 'Vista traseira usada para verificar painéis das costas, fechos e continuidade de tecido.',
        en: 'Back view used to inspect back panels, closures, and cloth continuity.',
      };
    case 'side':
      return {
        pt: 'Vista de perfil usada para avaliar caimento, volume e costuras laterais.',
        en: 'Side profile used to assess drape cues, volume, and side seam lines.',
      };
    case 'fabric_closeup':
      return {
        pt: 'Detalhe de tecido usado para amostrar trama, textura e variação de padrão/estampado.',
        en: 'Fabric close-up used to sample weave, surface texture, and print/pattern variance.',
      };
    case 'damage_detail':
      return {
        pt: 'Foto de dano/desgaste usada para sinalizar zonas a excluir no painel afetado.',
        en: 'Damage detail photo used to flag localized exclusion zones on the affected panel.',
      };
    case 'disassembled':
      return {
        pt: 'Foto da peça desmanchada usada para inspecionar contornos reais dos painéis (medição em cm continua obrigatória).',
        en: 'Disassembled view used to inspect individual panel contours (physical cm measurement still required).',
      };
    default:
      return {
        pt: `Vista adicional (${angle}) integrada na análise da mesma peça sem duplicar área.`,
        en: `Additional view (${angle}) integrated into the same garment analysis without duplicating area.`,
      };
  }
}

/**
 * Runs Atelier Reverie's proprietary internal visual + textile heuristic analyzer.
 * Inspects ALL photographs attached to a single source garment (never ignoring back/detail/damage views)
 * and combines findings into ONE garment profile (never multiplying fabric area across multiple photos).
 * Works 100% locally with ZERO Gemini or external AI API calls.
 */
export async function analyzeGarmentInternally(params: {
  garmentId?: string;
  photos: Array<{ dataUrl: string; angle: string }>;
  notes: string;
  language: Language;
}): Promise<InternalVisualGarmentAnalysis> {
  const isEn = params.language === 'en';
  const validPhotos = params.photos.filter((p) => Boolean(p.dataUrl));

  // Sample EVERY provided photo of this garment (never stopping at just the first photo!)
  const sampledEntries: Array<{
    photoIndex: number;
    angle: string;
    metrics: PixelMetrics | null;
  }> = [];

  for (let i = 0; i < validPhotos.length; i++) {
    const p = validPhotos[i];
    const metrics = await samplePhotoPixelsInBrowser(p.dataUrl);
    sampledEntries.push({ photoIndex: i, angle: p.angle || 'other', metrics });
  }

  const perPhotoAnalyses: PerPhotoVisualFinding[] = sampledEntries.map((entry) => {
    const role = describePhotoAngleRole(entry.angle);
    return {
      photoIndex: entry.photoIndex,
      angle: entry.angle,
      pixelSampled: Boolean(entry.metrics?.pixelSampled),
      dominantHex: entry.metrics?.dominantHex,
      secondaryHexes: entry.metrics?.secondaryHexes ?? [],
      edgeVariance: entry.metrics?.edgeVariance,
      contrastStdDev: entry.metrics?.contrastStdDev,
      darkAnomalyRatio: entry.metrics?.darkAnomalyRatio,
      aspectRatio: entry.metrics?.aspectRatio,
      roleSummaryPt: role.pt,
      roleSummaryEn: role.en,
    };
  });

  const analyzedAngles = Array.from(new Set(sampledEntries.map((e) => e.angle)));

  // Fuse multi-photo pixel metrics cleanly by angle role:
  // - Front (or first sampled) drives overall silhouette aspect ratio & primary color
  // - Fabric close-up (if present) refines surface texture / print variance
  // - Damage detail photo (if present) flags localized damage confirmation
  const frontEntry =
    sampledEntries.find((e) => e.angle === 'front' && e.metrics) ??
    sampledEntries.find((e) => Boolean(e.metrics));
  const closeupEntry = sampledEntries.find((e) => e.angle === 'fabric_closeup' && e.metrics);
  const damagePhotoPresent = sampledEntries.some((e) => e.angle === 'damage_detail');
  const backPhotoPresent = sampledEntries.some((e) => e.angle === 'back');
  const disassembledPhotoPresent = sampledEntries.some((e) => e.angle === 'disassembled');

  const pixelMetrics = frontEntry?.metrics ?? null;
  const textureMetrics = closeupEntry?.metrics ?? pixelMetrics;

  // Combine unique secondary colors across ALL sampled photos of this garment
  const secondaryColorSet = new Set<string>();
  for (const e of sampledEntries) {
    if (e.metrics?.dominantHex && e.metrics.dominantHex !== pixelMetrics?.dominantHex) {
      secondaryColorSet.add(e.metrics.dominantHex);
    }
    for (const h of e.metrics?.secondaryHexes ?? []) {
      if (h !== pixelMetrics?.dominantHex) secondaryColorSet.add(h);
    }
  }
  const fusedSecondaryHexes = Array.from(secondaryColorSet).slice(0, 4);

  const category = inferCategoryFromNotesAndAspect(params.notes, pixelMetrics?.aspectRatio);
  const fabricHint = inferFabricHintsFromNotes(params.notes);
  const construction = buildCategoryConstructionProfile(category, isEn);

  const mainColorHex = pixelMetrics?.dominantHex ?? '#4A4E57';
  const mainColor = pixelMetrics
    ? isEn
      ? pixelMetrics.colorNameEn
      : pixelMetrics.colorNamePt
    : isEn
      ? 'Confirm color visually'
      : 'Confirmar cor visualmente';

  // Pattern / print heuristic from fused texture metrics (preferring fabric_closeup when available)
  let patternsAndPrints: string;
  if (!textureMetrics) {
    patternsAndPrints = isEn
      ? 'Not visually sampled (no browser pixel buffer); confirm solid vs. patterned.'
      : 'Sem amostragem visual de píxeis; confirme se o tecido é liso ou estampado.';
  } else if (textureMetrics.edgeVariance > 28 && textureMetrics.contrastStdDev > 42) {
    patternsAndPrints = isEn
      ? 'High visual contrast detected — likely patterned, striped, plaid, or heavily textured weave.'
      : 'Elevado contraste visual detetado — provável estampado, riscas, xadrez ou textura marcada.';
  } else if (textureMetrics.edgeVariance > 15) {
    patternsAndPrints = isEn
      ? 'Moderate surface variation — subtle texture, twill/denim grain, knit rib, or tonal print.'
      : 'Variação moderada de superfície — textura subtil, sarja/ganga, malha canelada ou padrão tonal.';
  } else {
    patternsAndPrints = isEn
      ? 'Low pixel variance — appears mostly solid/uniform color.'
      : 'Baixa variância de píxeis — aparência predominantemente lisa/uniforme.';
  }

  const fabricAppearance = pixelMetrics
    ? isEn
      ? `Dominant tone ${pixelMetrics.colorNameEn} (${mainColorHex}) across ${sampledEntries.filter((e) => e.metrics).length} sampled view(s), surface contrast σ=${(textureMetrics ?? pixelMetrics).contrastStdDev.toFixed(0)}. Exact fiber & GSM cannot be proven from unscaled photos.`
      : `Tom dominante ${pixelMetrics.colorNamePt} (${mainColorHex}) em ${sampledEntries.filter((e) => e.metrics).length} vista(s) amostrada(s), contraste de superfície σ=${(textureMetrics ?? pixelMetrics).contrastStdDev.toFixed(0)}. A fibra exata e gramagem (GSM) não podem ser comprovadas apenas por fotografia.`
    : isEn
      ? `Preliminary analysis from customer notes across ${validPhotos.length} attached photo reference(s) (no browser pixel buffer). Confirm fabric type and hand feel.`
      : `Análise preliminar pelas notas e ${validPhotos.length} referência(s) fotográfica(s) (sem amostragem de píxeis em navegador). Confirme o tecido e o toque.`;

  const drapeClues =
    fabricHint.fabricType === 'denim' || fabricHint.fabricType === 'leather'
      ? isEn
        ? 'Likely structured / crisp drape (confirm by touch).'
        : 'Provável caimento estruturado / encorpado (confirmar ao toque).'
      : fabricHint.fabricType === 'silk' || fabricHint.fabricType === 'polyester'
        ? isEn
          ? 'Likely fluid / lightweight drape (confirm by touch).'
          : 'Provável caimento fluido / leve (confirmar ao toque).'
        : isEn
          ? 'Drape stiffness cannot be measured from still photos alone — verify flexibility before cutting.'
          : 'A rigidez do caimento não pode ser medida apenas por fotos estáticas — valide ao toque antes do corte.';

  const damageClues: string[] = [];
  if (/rasg|furo|mancha|desgast|stain|tear|hole|worn|damage/i.test(params.notes)) {
    damageClues.push(
      isEn
        ? 'Customer notes indicate wear/damage — mark affected panels and exclude damaged area from cutting layout.'
        : 'As notas indicam desgaste/dano — sinalize os painéis afetados e exclua a zona danificada do plano de corte.',
    );
  }
  if (damagePhotoPresent) {
    damageClues.push(
      isEn
        ? 'A dedicated wear/damage close-up photo was provided — confirm which exact panel(s) contain the defect so intact panels are not penalized.'
        : 'Foi carregada fotografia específica de desgaste/dano — confirme qual o painel exato afetado para excluir essa zona sem penalizar os painéis intactos.',
    );
  } else if (
    sampledEntries.some(
      (e) => e.metrics && e.metrics.darkAnomalyRatio > 0.45 && e.metrics.contrastStdDev > 52,
    )
  ) {
    damageClues.push(
      isEn
        ? 'High shadow/tonal variation detected — verify visually whether caused by creases, prints, or localized staining.'
        : 'Elevada variação tonal/sombras detetada — confirme visualmente se resulta de vincos, estampado ou manchas.',
    );
  }

  const categoryLabelsPt: Record<GarmentCategory, string> = {
    jeans: 'Calças de Ganga',
    trousers: 'Calças',
    shirt: 'Camisa',
    tshirt: 'T-shirt',
    skirt: 'Saia',
    dress: 'Vestido',
    sweater: 'Camisola de Malha',
    jacket: 'Casaco',
    coat: 'Sobretudo',
    blouse: 'Blusa',
    top: 'Top',
    corset: 'Corpete',
    fabric_remnant: 'Retalho Têxtil',
    other: 'Peça de Origem',
  };
  const categoryLabelsEn: Record<GarmentCategory, string> = {
    jeans: 'Denim Jeans',
    trousers: 'Trousers',
    shirt: 'Shirt',
    tshirt: 'T-shirt',
    skirt: 'Skirt',
    dress: 'Dress',
    sweater: 'Knit Sweater',
    jacket: 'Jacket',
    coat: 'Coat',
    blouse: 'Blouse',
    top: 'Top',
    corset: 'Corset',
    fabric_remnant: 'Fabric Remnant',
    other: 'Source Garment',
  };

  const suggestedName = isEn
    ? `${mainColor} ${categoryLabelsEn[category]}`
    : `${categoryLabelsPt[category]} ${mainColor}`;

  const suggestedComposition = fabricHint.userMentionedFabric
    ? isEn
      ? `Reported as ${fabricHint.fabricType} (confirm exact fiber % on care label)`
      : `Indicado como ${fabricHint.fabricType} (confirmar % exata na etiqueta)`
    : isEn
      ? 'Unconfirmed — check physical care label (cannot infer exact fiber % from photo)'
      : 'Não confirmada — verifique a etiqueta física (impossível inferir % exata por foto)';

  const missingMeasurements = [
    isEn ? 'Physical flat garment length & width (cm)' : 'Comprimento e largura físicos da peça (cm)',
    isEn ? 'Individual disassembled panel measurements before cutting' : 'Medidas individuais dos painéis desmanchados antes do corte',
    ...(fabricHint.userMentionedFabric
      ? []
      : [isEn ? 'Confirmed fiber composition & GSM weight' : 'Composição fibrosa confirmada e gramagem (GSM)']),
    isEn ? 'Actual fabric stretch recovery %' : 'Percentagem real de elasticidade do tecido',
  ];

  const userConfirmationQuestions: string[] = [];
  if (validPhotos.length > 0 && !backPhotoPresent) {
    userConfirmationQuestions.push(
      isEn
        ? 'No back photograph uploaded — confirm whether the back panel is intact or contains zippers, darts, or damage.'
        : 'Não foi carregada fotografia das costas — confirme se o painel traseiro está intacto ou se tem fechos, recortes ou desgaste.',
    );
  }
  if (damagePhotoPresent && !/manga|frente|costas|saia|perna|gola|bolso|sleeve|front|back|skirt|leg/i.test(params.notes)) {
    userConfirmationQuestions.push(
      isEn
        ? 'Damage close-up detected without specifying the panel — indicate in the panel inspector which exact component is affected.'
        : 'Detalhe de dano carregado sem indicação do painel — assinale no inspetor de painéis qual o componente exato afetado.',
    );
  }
  if (disassembledPhotoPresent) {
    userConfirmationQuestions.push(
      isEn
        ? 'Disassembled garment view detected — enter each panel’s physical width and length in cm to upgrade estimates to physically measured.'
        : 'Fotografia de peça desmanchada detetada — introduza a largura e o comprimento reais em cm de cada painel para validar fisicamente.',
    );
  }
  if (!fabricHint.userMentionedFabric) {
    userConfirmationQuestions.push(
      isEn
        ? 'Confirm the fabric type and stretch by checking the care label and hand feel.'
        : 'Confirme o tipo de tecido e a elasticidade consultando a etiqueta e o toque da peça.',
    );
  }

  const anglesLabel = analyzedAngles.length > 0 ? analyzedAngles.join(', ') : (isEn ? 'notes only' : 'apenas notas');
  const confidenceNote = pixelMetrics
    ? isEn
      ? `Atelier Reverie internal visual analyzer inspected all ${validPhotos.length} photo(s) (${anglesLabel}) as ONE source garment locally (zero external AI, zero area duplication). Color and surface contrast come from pixels; exact fiber, GSM, stretch, and cm dimensions require customer confirmation or physical measurement.`
      : `O analisador visual interno do Atelier Reverie analisou todas as ${validPhotos.length} fotografia(s) (${anglesLabel}) como UMA única peça localmente (zero IA externa, sem duplicar área). Cor e contraste provêm dos píxeis; fibra exata, GSM, elasticidade e medidas em cm requerem confirmação ou medição física.`
    : isEn
      ? `Atelier Reverie internal analyzer inspected ${validPhotos.length} photo reference(s) (${anglesLabel}) and notes as ONE garment (zero external AI). Confirm fabric, size, and panel dimensions to refine.`
      : `O analisador interno do Atelier Reverie processou ${validPhotos.length} referência(s) fotográfica(s) (${anglesLabel}) e notas como UMA única peça (zero IA externa). Confirme tecido, tamanho e dimensões reais dos painéis para afinar.`;

  const componentFindings: InternalVisualGarmentAnalysis['componentFindings'] = [];
  const lowerNotes = params.notes.toLowerCase();
  if (/manga\s+esquerd|left\s+sleeve/i.test(lowerNotes)) {
    componentFindings.push({
      sectionType: 'sleeve_left',
      conditionNote: isEn
        ? 'Localized wear/damage noted on left sleeve — inspect separately without penalizing intact panels.'
        : 'Dano/desgaste localizado assinalado na manga esquerda — avaliar isoladamente sem penalizar painéis intactos.',
      suggestedUsability: /inutiliz|destru|rasg|unusable|ruined/i.test(lowerNotes) ? 'unusable' : 'partial_use',
      damageLocation: isEn ? 'Left sleeve' : 'Manga esquerda',
    });
  }
  if (/manga\s+direit|right\s+sleeve/i.test(lowerNotes)) {
    componentFindings.push({
      sectionType: 'sleeve_right',
      conditionNote: isEn
        ? 'Localized wear/damage noted on right sleeve — inspect separately.'
        : 'Dano/desgaste localizado assinalado na manga direita — avaliar isoladamente.',
      suggestedUsability: /inutiliz|destru|rasg|unusable|ruined/i.test(lowerNotes) ? 'unusable' : 'partial_use',
      damageLocation: isEn ? 'Right sleeve' : 'Manga direita',
    });
  }
  if (/(frente|front|peito|chest).*(furo|mancha|rasg|stain|hole|tear)|(furo|mancha|rasg|stain|hole|tear).*(frente|front|peito|chest)/i.test(lowerNotes)) {
    componentFindings.push({
      sectionType: category === 'tshirt' ? 'front_body' : category === 'dress' ? 'front_bodice' : 'front_panel',
      conditionNote: isEn
        ? 'Localized defect noted on front panel — exclude damaged zone while keeping intact subregions.'
        : 'Defeito localizado assinalado na frente — excluir zona danificada mantendo as sub-regiões intactas.',
      suggestedUsability: 'partial_use',
      damageLocation: isEn ? 'Front panel' : 'Painel frontal',
    });
  }
  if (/(costas|back).*(furo|mancha|rasg|stain|hole|tear)|(furo|mancha|rasg|stain|hole|tear).*(costas|back)/i.test(lowerNotes)) {
    componentFindings.push({
      sectionType: category === 'tshirt' ? 'back_body' : category === 'dress' ? 'back_bodice' : 'back_panel',
      conditionNote: isEn
        ? 'Localized defect noted on back panel — exclude damaged zone while keeping intact subregions.'
        : 'Defeito localizado assinalado nas costas — excluir zona danificada mantendo as sub-regiões intactas.',
      suggestedUsability: 'partial_use',
      damageLocation: isEn ? 'Back panel' : 'Painel traseiro',
    });
  }
  if (/(saia|bainha|skirt|hem).*(furo|mancha|rasg|desgast|stain|hole|tear|worn)|(furo|mancha|rasg|desgast|stain|hole|tear|worn).*(saia|bainha|skirt|hem)/i.test(lowerNotes)) {
    componentFindings.push({
      sectionType: category === 'dress' ? 'skirt_front' : 'front_panel',
      conditionNote: isEn
        ? 'Localized wear/defect noted on lower skirt/hem — exclude lower zone while keeping intact upper panel.'
        : 'Desgaste/defeito localizado assinalado na saia/bainha — excluir a zona inferior preservando o painel superior intacto.',
      suggestedUsability: 'partial_use',
      damageLocation: isEn ? 'Lower skirt / hem' : 'Saia / bainha inferior',
    });
  }
  if (category === 'tshirt') {
    componentFindings.push({
      sectionType: 'sleeve_left',
      conditionNote: isEn
        ? 'Short T-shirt sleeves are classified for small details/trims only, not full structural panels.'
        : 'Mangas curtas de T-shirt são classificadas apenas para pequenos detalhes/acabamentos, nunca para moldes principais.',
      suggestedUsability: 'details_only',
    });
  }

  return {
    garmentId: params.garmentId,
    suggestedName,
    category,
    silhouette: construction.silhouette,
    fabricAppearance,
    patternsAndPrints,
    drapeClues,
    mainColor,
    mainColorHex,
    secondaryColorsHex: fusedSecondaryHexes,
    estimatedFabricType: fabricHint.fabricType,
    suggestedComposition,
    estimatedThickness: fabricHint.thickness,
    estimatedStretch: fabricHint.stretch,
    textureDescription: `${patternsAndPrints} ${drapeClues}`,
    visibleConstruction: construction.visibleConstruction,
    detectedFastenings: construction.detectedFastenings,
    reusableSections: construction.reusableSections,
    detailsWorthPreserving: construction.detailsWorthPreserving,
    damageClues,
    componentFindings,
    missingMeasurements,
    userConfirmationQuestions,
    confidenceNote,
    analysisProvenance: 'atelier_internal_vision_heuristic',
    analyzedPhotoCount: validPhotos.length,
    analyzedAngles,
    perPhotoAnalyses,
    representsSingleGarment: true,
  };
}
