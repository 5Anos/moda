import type {
  FabricType,
  FashionConcept,
  Language,
  PhotoAngle,
  ProposalVisualManifest,
  SessionSourceGarment,
  TargetGarmentCategory,
} from '../types/studio';
import {
  classifyGarmentZone,
  isOnPanelSeam,
  resolveStudioBaseKey,
  type FabricRoleSlot,
  type StudioBaseKey,
} from './garmentCompositeZones';

// Build-time bundled neutral couture studio ghost-mannequin photographs (100% offline!)
import baseDressUrl from '../assets/images/base_studio_dress_1796768217099.jpg';
import baseJacketUrl from '../assets/images/base_studio_jacket_1796768217544.jpg';
import baseSkirtUrl from '../assets/images/base_studio_skirt_1796768217686.jpg';
import baseTrousersUrl from '../assets/images/base_studio_trousers_1796768218571.jpg';
import baseTopUrl from '../assets/images/base_studio_top_1796768219501.jpg';
import baseShirtUrl from '../assets/images/base_studio_shirt_1796768219445.jpg';

const STUDIO_BASE_URLS: Record<StudioBaseKey, string> = {
  dress: baseDressUrl,
  jacket: baseJacketUrl,
  skirt: baseSkirtUrl,
  trousers: baseTrousersUrl,
  top: baseTopUrl,
  shirt: baseShirtUrl,
};

const RENDER_WIDTH = 540;
const RENDER_HEIGHT = 720;
const TILE_SIZE = 192;

interface BasePreparedData {
  width: number;
  height: number;
  /** Luminance 0..1 per pixel */
  luma: Float32Array;
  /** Soft garment alpha mask 0..1 per pixel (background strictly 0) */
  alpha: Float32Array;
  /** Bounding box of the garment inside the normalized frame */
  minY: number;
  maxY: number;
}

const baseCache = new Map<StudioBaseKey, Promise<BasePreparedData>>();
const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  const isEphemeral = url.startsWith('blob:') || url.startsWith('data:');
  if (!isEphemeral) {
    const existing = imageCache.get(url);
    if (existing) return existing;
  }
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (!isEphemeral) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
  if (!isEphemeral) {
    imageCache.set(url, p);
  }
  return p;
}

/**
 * Flood-fills the pure-white studio backdrop from the image borders so internal highlights,
 * white buttons, or bright creases inside the garment are NEVER punched out.
 */
async function prepareStudioBase(baseKey: StudioBaseKey): Promise<BasePreparedData> {
  const cached = baseCache.get(baseKey);
  if (cached) return cached;

  const task = (async (): Promise<BasePreparedData> => {
    const img = await loadImage(STUDIO_BASE_URLS[baseKey]);
    const canvas = document.createElement('canvas');
    canvas.width = RENDER_WIDTH;
    canvas.height = RENDER_HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, RENDER_WIDTH, RENDER_HEIGHT);

    // Fit centered with clean editorial margin
    const scale = Math.min((RENDER_WIDTH * 0.92) / img.naturalWidth, (RENDER_HEIGHT * 0.92) / img.naturalHeight);
    const drawW = Math.round(img.naturalWidth * scale);
    const drawH = Math.round(img.naturalHeight * scale);
    const drawX = Math.round((RENDER_WIDTH - drawW) / 2);
    const drawY = Math.round((RENDER_HEIGHT - drawH) / 2);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    const imgData = ctx.getImageData(0, 0, RENDER_WIDTH, RENDER_HEIGHT);
    const d = imgData.data;
    const total = RENDER_WIDTH * RENDER_HEIGHT;
    const luma = new Float32Array(total);
    const bgVisited = new Uint8Array(total);
    const alpha = new Float32Array(total);

    for (let i = 0; i < total; i++) {
      const o = i * 4;
      luma[i] = (0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2]) / 255;
    }

    // BFS flood-fill from image border pixels that are near-white studio backdrop
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const tryEnqueue = (idx: number) => {
      if (bgVisited[idx]) return;
      const o = idx * 4;
      const r = d[o];
      const g = d[o + 1];
      const b = d[o + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      // Pure/near-white studio backdrop has high brightness and almost zero chroma
      if (luma[idx] >= 0.925 && maxC - minC <= 18) {
        bgVisited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < RENDER_WIDTH; x++) {
      tryEnqueue(x);
      tryEnqueue((RENDER_HEIGHT - 1) * RENDER_WIDTH + x);
    }
    for (let y = 0; y < RENDER_HEIGHT; y++) {
      tryEnqueue(y * RENDER_WIDTH);
      tryEnqueue(y * RENDER_WIDTH + (RENDER_WIDTH - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % RENDER_WIDTH;
      const y = (idx - x) / RENDER_WIDTH;
      if (x > 0) tryEnqueue(idx - 1);
      if (x < RENDER_WIDTH - 1) tryEnqueue(idx + 1);
      if (y > 0) tryEnqueue(idx - RENDER_WIDTH);
      if (y < RENDER_HEIGHT - 1) tryEnqueue(idx + RENDER_WIDTH);
    }

    // Build smooth feathered alpha mask around garment edge
    let minY = RENDER_HEIGHT;
    let maxY = 0;
    for (let i = 0; i < total; i++) {
      if (bgVisited[i]) {
        alpha[i] = 0;
      } else {
        // Gentle edge feather for bright anti-aliased fringe pixels bordering the backdrop
        const x = i % RENDER_WIDTH;
        const y = (i - x) / RENDER_WIDTH;
        const touchesBg =
          (x > 0 && bgVisited[i - 1]) ||
          (x < RENDER_WIDTH - 1 && bgVisited[i + 1]) ||
          (y > 0 && bgVisited[i - RENDER_WIDTH]) ||
          (y < RENDER_HEIGHT - 1 && bgVisited[i + RENDER_WIDTH]);
        if (touchesBg && luma[i] > 0.82) {
          alpha[i] = Math.max(0.15, Math.min(1, (0.95 - luma[i]) / 0.14));
        } else {
          alpha[i] = 1;
        }
        if (alpha[i] > 0.4) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    return {
      width: RENDER_WIDTH,
      height: RENDER_HEIGHT,
      luma,
      alpha,
      minY,
      maxY: Math.max(minY + 1, maxY),
    };
  })();

  baseCache.set(baseKey, task);
  return task;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#3B4D6B').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '4').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [72, 86, 108];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Samples the average textile color from the center of a user-uploaded garment photograph
 * (100% offline in browser) so color swatches automatically match the uploaded cloth.
 */
export async function sampleDominantColorFromPhotoUrl(photoUrl: string): Promise<string | null> {
  try {
    const img = await loadImage(photoUrl);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (w < 8 || h < 8) return null;
    const crop = Math.max(8, Math.round(Math.min(w, h) * 0.4));
    const sx = Math.round((w - crop) / 2);
    const sy = Math.round((h - crop) / 2);
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, sx, sy, crop, crop, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let r = 0;
    let g = 0;
    let b = 0;
    const count = 24 * 24;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
    }
    const toHex = (n: number) => clampByte(Math.round(n / count)).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
  } catch {
    return null;
  }
}

/**
 * Extracts a real, clean, seamless textile swatch tile directly from the user's uploaded
 * garment photograph. Uses a sliding-window background-rejecting patch detector so photos of
 * jeans/trousers/hanging clothes sample ONLY pure uninterrupted fabric (never the empty gap
 * between trouser legs or studio/wall background!), and blends tile wrap edges smoothly.
 */
async function buildTileFromUploadedPhoto(photoUrl: string): Promise<Uint8ClampedArray | null> {
  try {
    const img = await loadImage(photoUrl);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (w < 24 || h < 24) return null;

    // 1. Downsample to 96x96 for ultra-fast patch analysis (<5ms)
    const S = 96;
    const scanCanvas = document.createElement('canvas');
    scanCanvas.width = S;
    scanCanvas.height = S;
    const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });
    if (!scanCtx) return null;
    scanCtx.drawImage(img, 0, 0, S, S);
    const sd = scanCtx.getImageData(0, 0, S, S).data;

    // Estimate background color from outer border pixels (top/bottom/left/right 2px rim)
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    let bgCount = 0;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (x < 2 || x >= S - 2 || y < 2 || y >= S - 2) {
          const o = (y * S + x) * 4;
          bgR += sd[o];
          bgG += sd[o + 1];
          bgB += sd[o + 2];
          bgCount++;
        }
      }
    }
    bgR /= Math.max(1, bgCount);
    bgG /= Math.max(1, bgCount);
    bgB /= Math.max(1, bgCount);

    // 2. Slide a candidate window across the garment interior to find the purest cloth region
    const win = 16; // ~16.6% of image dimension -> fits cleanly inside a jeans leg or sleeve!
    let bestX = Math.round((S - win) / 2);
    let bestY = Math.round((S - win) / 2);
    let bestScore = -1e9;

    for (let cy = 8; cy <= S - win - 8; cy += 4) {
      for (let cx = 8; cx <= S - win - 8; cx += 4) {
        let fgPixels = 0;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let sumL = 0;
        let sumL2 = 0;
        const n = win * win;

        for (let dy = 0; dy < win; dy++) {
          for (let dx = 0; dx < win; dx++) {
            const o = ((cy + dy) * S + (cx + dx)) * 4;
            const r = sd[o];
            const g = sd[o + 1];
            const b = sd[o + 2];
            const distBg = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
            if (distBg > 42) fgPixels++;
            sumR += r;
            sumG += g;
            sumB += b;
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            sumL += lum;
            sumL2 += lum * lum;
          }
        }

        const fgRatio = fgPixels / n;
        const meanL = sumL / n;
        const lumaStd = Math.sqrt(Math.max(0, sumL2 / n - meanL * meanL));
        const meanR = sumR / n;
        const meanG = sumG / n;
        const meanB = sumB / n;
        const patchDistBg = Math.abs(meanR - bgR) + Math.abs(meanG - bgG) + Math.abs(meanB - bgB);

        // Prefer patches that are 100% foreground cloth (zero background leak!), have real
        // cloth texture (moderate std ~8..28) without hard edges/gaps (high std > 45).
        const edgePenalty = lumaStd > 38 ? (lumaStd - 38) * 3.5 : 0;
        const textureBonus = Math.min(18, lumaStd * 0.7);
        const centerDist = Math.hypot((cx + win / 2) / S - 0.5, (cy + win / 2) / S - 0.5);

        const score =
          fgRatio * 220 +
          Math.min(80, patchDistBg * 0.35) +
          textureBonus -
          edgePenalty -
          centerDist * 20;

        if (score > bestScore) {
          bestScore = score;
          bestX = cx;
          bestY = cy;
        }
      }
    }

    // 3. Extract the winning pure-fabric patch at full source resolution
    const sx = Math.round((bestX / S) * w);
    const sy = Math.round((bestY / S) * h);
    const sw = Math.max(16, Math.round((win / S) * w));
    const sh = Math.max(16, Math.round((win / S) * h));

    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = TILE_SIZE;
    rawCanvas.height = TILE_SIZE;
    const rawCtx = rawCanvas.getContext('2d', { willReadFrequently: true });
    if (!rawCtx) return null;
    rawCtx.drawImage(img, sx, sy, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);
    const rawData = rawCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;

    // 4. Gently equalize uneven photo lighting across the patch so tiling is completely seamless
    // (preserve local fabric weave/print while removing large left-to-right shadow gradients!)
    let avgR = 0;
    let avgG = 0;
    let avgB = 0;
    const total = TILE_SIZE * TILE_SIZE;
    for (let i = 0; i < rawData.length; i += 4) {
      avgR += rawData[i];
      avgG += rawData[i + 1];
      avgB += rawData[i + 2];
    }
    avgR /= total;
    avgG /= total;
    avgB /= total;

    // Build smoothly offset-blended seamless tile (half-shift diamond alpha blend — zero visible mirror seams!)
    const out = new Uint8ClampedArray(TILE_SIZE * TILE_SIZE * 4);
    const half = TILE_SIZE >> 1;

    for (let y = 0; y < TILE_SIZE; y++) {
      // Smooth cosine feather weight: 1 at center, 0 at tile border
      const wy = 0.5 - 0.5 * Math.cos((2 * Math.PI * y) / TILE_SIZE);
      for (let x = 0; x < TILE_SIZE; x++) {
        const wx = 0.5 - 0.5 * Math.cos((2 * Math.PI * x) / TILE_SIZE);
        const wCenter = wx * wy;
        const ox = (x + half) % TILE_SIZE;
        const oy = (y + half) % TILE_SIZE;
        const wOff =
          (0.5 - 0.5 * Math.cos((2 * Math.PI * ox) / TILE_SIZE)) *
          (0.5 - 0.5 * Math.cos((2 * Math.PI * oy) / TILE_SIZE));
        const norm = Math.max(0.0001, wCenter + wOff);
        const a = wCenter / norm;
        const b = wOff / norm;

        const i1 = (y * TILE_SIZE + x) * 4;
        const i2 = (oy * TILE_SIZE + ox) * 4;

        // Subtle blend with patch mean (12%) prevents harsh shadows while keeping real print/weave crisp
        const r = (rawData[i1] * a + rawData[i2] * b) * 0.88 + avgR * 0.12;
        const g = (rawData[i1 + 1] * a + rawData[i2 + 1] * b) * 0.88 + avgG * 0.12;
        const bl = (rawData[i1 + 2] * a + rawData[i2 + 2] * b) * 0.88 + avgB * 0.12;

        out[i1] = clampByte(r);
        out[i1 + 1] = clampByte(g);
        out[i1 + 2] = clampByte(bl);
        out[i1 + 3] = 255;
      }
    }

    return out;
  } catch {
    return null;
  }
}

/**
 * Generates a photorealistic micro-woven textile tile (denim twill, knit wool, slubbed linen,
 * crisp cotton poplin, satin sheen, pebbled leather) when a source garment has no uploaded photo yet.
 */
function buildProceduralTextileTile(
  colorHex: string,
  fabricType: FabricType,
  seedOffset = 0,
): Uint8ClampedArray {
  const [baseR, baseG, baseB] = hexToRgb(colorHex);
  const data = new Uint8ClampedArray(TILE_SIZE * TILE_SIZE * 4);

  const hash = (x: number, y: number): number => {
    let n = (x * 374761393 + y * 668265263 + seedOffset * 1442695041) | 0;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  };

  // Prevent pure black (#000) from crushing weave visibility
  const r0 = Math.max(28, baseR);
  const g0 = Math.max(28, baseG);
  const b0 = Math.max(28, baseB);

  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const idx = (y * TILE_SIZE + x) * 4;
      const noise = (hash(x, y) - 0.5) * 14;
      let delta = noise;
      let weftLight = 0;

      switch (fabricType) {
        case 'denim': {
          // Authentic 45-degree diagonal denim twill + pale weft flecks + soft vertical slubs
          const diag = (x + y) % 4;
          const twill = diag === 0 ? 18 : diag === 1 ? 6 : -10;
          const slub = (hash(x, Math.floor(y / 6)) - 0.5) * 16;
          const subtleFade = Math.sin((x / TILE_SIZE) * Math.PI * 2) * 7;
          delta = twill + slub + subtleFade + noise * 0.6;
          if (diag === 0 && hash(x >> 1, y >> 1) > 0.68) weftLight = 26;
          break;
        }
        case 'wool': {
          // Soft ribbed knit / brushed herringbone wool
          const rib = Math.sin((x / 3.5) * Math.PI) * 14;
          const knitV = Math.cos(((y + (x % 4)) / 4.2) * Math.PI) * 9;
          const fuzz = (hash(x, y) - 0.5) * 20;
          delta = rib + knitV + fuzz;
          break;
        }
        case 'linen': {
          // Natural organic linen slubs (cross-hatch horizontal & vertical threads)
          const hThread = (hash(Math.floor(x / 8), y) - 0.5) * 20;
          const vThread = (hash(x, Math.floor(y / 8)) - 0.5) * 18;
          delta = hThread + vThread + noise * 0.5;
          break;
        }
        case 'silk': {
          // Luminous smooth satin sheen
          const sheen = Math.sin(((x * 0.5 + y * 0.9) / TILE_SIZE) * Math.PI * 4) * 12;
          delta = sheen + noise * 0.25;
          weftLight = Math.max(0, sheen * 0.7);
          break;
        }
        case 'leather': {
          // Fine pebbled grain leather
          const cell = hash(x >> 1, y >> 1) - 0.5;
          const ridge = Math.sin(x * 1.1) * Math.cos(y * 1.1) * 7;
          delta = cell * 18 + ridge;
          break;
        }
        default: {
          // Crisp woven cotton / polyester / mixed twill
          const warp = x % 2 === 0 ? 5 : -5;
          const weft = y % 2 === 0 ? 4 : -4;
          delta = warp + weft + noise * 0.65;
          break;
        }
      }

      data[idx] = clampByte(r0 + delta + weftLight);
      data[idx + 1] = clampByte(g0 + delta + weftLight);
      data[idx + 2] = clampByte(b0 + delta + weftLight);
      data[idx + 3] = 255;
    }
  }
  return data;
}

/**
 * Generates a clearly recognizable neutral complementary fabric tile (warm unbleached canvas
 * with delicate diagonal atelier chalk marks) so missing/complementary zones are visually
 * differentiated from supplied source garment textiles.
 */
function buildComplementaryFabricTile(): Uint8ClampedArray {
  const data = new Uint8ClampedArray(TILE_SIZE * TILE_SIZE * 4);
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const idx = (y * TILE_SIZE + x) * 4;
      const diag = (x + y) % 14 === 0;
      const weave = ((x % 2 === 0 ? 3 : -3) + (y % 2 === 0 ? 2 : -2));
      const baseR = diag ? 196 : 218 + weave;
      const baseG = diag ? 186 : 210 + weave;
      const baseB = diag ? 170 : 196 + weave;
      data[idx] = clampByte(baseR);
      data[idx + 1] = clampByte(baseG);
      data[idx + 2] = clampByte(baseB);
      data[idx + 3] = 255;
    }
  }
  return data;
}

export interface RenderProposalPhotoParams {
  concept: FashionConcept;
  proposalIndex: number;
  garments: SessionSourceGarment[];
  variationSeed?: number;
  manifest?: ProposalVisualManifest;
  language?: Language;
}

export interface RenderedProposalVisual {
  dataUrl: string;
  usedRealPhotosCount: number;
  sourceLabels: Array<{ name: string; colorHex: string; hasRealPhoto: boolean }>;
}

interface ResolvedSlotSource {
  garment?: SessionSourceGarment;
  colorHex: string;
  fabricType: FabricType;
  name: string;
  preferredPhotoUrl?: string;
  isComplementary?: boolean;
}

const ANGLE_ORDER: PhotoAngle[] = [
  'fabric_closeup',
  'front',
  'back',
  'side',
  'disassembled',
  'seams',
  'pockets',
  'fastenings',
];

function pickGarmentPhotoUrl(g?: SessionSourceGarment): string | undefined {
  if (!g || !Array.isArray(g.tempPhotos)) return undefined;
  for (const angle of ANGLE_ORDER) {
    const match = g.tempPhotos.find(
      (p) => p.angle === angle && Boolean(p.objectUrl || p.transientDataUrl),
    );
    if (match) return match.objectUrl || match.transientDataUrl;
  }
  const first = g.tempPhotos.find((p) => Boolean(p.objectUrl || p.transientDataUrl));
  return first?.objectUrl || first?.transientDataUrl;
}

/**
 * Resolves the 4 textile slots STRICTLY from the validated `ProposalVisualManifest`
 * (or concept.fabricAllocations if no manifest). NEVER leaks textures from unassigned
 * or unusable session garments, and explicitly routes unplaced/complementary zones to a
 * distinct neutral complementary slot.
 */
function resolveSlotGarments(
  concept: FashionConcept,
  garments: SessionSourceGarment[],
  proposalIndex: number,
  variationSeed: number,
  manifest?: ProposalVisualManifest,
  language: Language = 'pt-PT',
): Record<FabricRoleSlot, ResolvedSlotSource> {
  const byId = new Map(garments.map((g) => [g.id, g]));
  const ordered: ResolvedSlotSource[] = [];

  if (manifest) {
    // Rank assigned garments by total placed area in this proposal's real cutting layout
    const areaByGarment = new Map<string, number>();
    const photoByGarment = new Map<string, string>();
    for (const comp of manifest.components) {
      if (comp.allocationStatus === 'placed_from_source' && comp.sourceGarmentId) {
        areaByGarment.set(
          comp.sourceGarmentId,
          (areaByGarment.get(comp.sourceGarmentId) ?? 0) + comp.allocatedAreaCm2,
        );
        if (comp.sourcePhotoUrl && !photoByGarment.has(comp.sourceGarmentId)) {
          photoByGarment.set(comp.sourceGarmentId, comp.sourcePhotoUrl);
        }
      }
    }

    const rankedIds = [...manifest.assignedGarmentIds].sort(
      (a, b) => (areaByGarment.get(b) ?? 0) - (areaByGarment.get(a) ?? 0),
    );

    for (const gid of rankedIds) {
      const g = byId.get(gid);
      if (g) {
        ordered.push({
          garment: g,
          colorHex: g.mainColorHex,
          fabricType: g.fabricType,
          name: g.name,
          preferredPhotoUrl: photoByGarment.get(gid) ?? pickGarmentPhotoUrl(g),
        });
      }
    }
  } else {
    // Fallback when manifest not passed: strictly respect concept.fabricAllocations ONLY
    for (const alloc of concept.fabricAllocations) {
      const g = byId.get(alloc.garmentId);
      ordered.push({
        garment: g,
        colorHex: g?.mainColorHex ?? alloc.colorHex,
        fabricType: g?.fabricType ?? alloc.fabricType,
        name: g?.name ?? alloc.garmentName,
        preferredPhotoUrl: pickGarmentPhotoUrl(g),
      });
    }
  }

  const complementarySlot: ResolvedSlotSource = {
    colorHex: '#D8D0C2',
    fabricType: 'cotton',
    name: language === 'en' ? 'Complementary fabric' : 'Tecido complementar',
    isComplementary: true,
  };

  if (ordered.length === 0) {
    if (manifest?.hasComplementaryFabricZones) {
      return {
        primary: complementarySlot,
        secondary: complementarySlot,
        accent: complementarySlot,
        trim: complementarySlot,
      };
    }
    const fallbackColors =
      concept.paletteHexes.length > 0
        ? concept.paletteHexes
        : ['#2B3A4E', '#C8BEB0', '#8C3B34', '#1F1E1C'];
    fallbackColors.forEach((hex, idx) => {
      ordered.push({
        colorHex: hex,
        fabricType: idx === 0 ? 'denim' : 'cotton',
        name: `Tecido ${idx + 1}`,
      });
    });
  }

  const at = (i: number) => ordered[((i % ordered.length) + ordered.length) % ordered.length];

  if (manifest?.hasComplementaryFabricZones) {
    const unplacedCount = manifest.components.filter(
      (c) => c.allocationStatus !== 'placed_from_source',
    ).length;
    const totalCount = Math.max(1, manifest.components.length);
    const heavyShortfall = unplacedCount / totalCount >= 0.45;

    return {
      primary: at(0),
      secondary: heavyShortfall ? complementarySlot : ordered.length > 1 ? at(1) : complementarySlot,
      accent: complementarySlot,
      trim: ordered.length > 2 ? at(2) : complementarySlot,
    };
  }

  return {
    primary: at(0),
    secondary: at(ordered.length > 1 ? 1 : 0),
    accent: at(ordered.length > 2 ? 2 : ordered.length > 1 ? 1 : 0),
    trim: at(ordered.length > 3 ? 3 : (proposalIndex + variationSeed) % ordered.length),
  };
}

/**
 * Renders a studio garment preview 100% offline in the browser by draping ONLY the
 * validated source garment fabrics assigned in `ProposalVisualManifest` (plus clearly
 * marked complementary fabric zones when required).
 */
export async function renderRealisticProposalPhoto(
  params: RenderProposalPhotoParams,
): Promise<RenderedProposalVisual> {
  const { concept, proposalIndex, garments, variationSeed = 0, manifest, language = 'pt-PT' } = params;
  const targetCategory: TargetGarmentCategory = concept.targetCategory ?? 'dress';
  const baseKey = resolveStudioBaseKey(targetCategory);
  const base = await prepareStudioBase(baseKey);
  const slotSources = resolveSlotGarments(
    concept,
    garments,
    proposalIndex,
    variationSeed,
    manifest,
    language,
  );

  // Build fabric texture tiles for all 4 slots (strictly from assigned garments or complementary canvas)
  const tiles: Record<FabricRoleSlot, Uint8ClampedArray> = {
    primary: new Uint8ClampedArray(0),
    secondary: new Uint8ClampedArray(0),
    accent: new Uint8ClampedArray(0),
    trim: new Uint8ClampedArray(0),
  };

  let usedRealPhotosCount = 0;
  const seenPhotoGarments = new Set<string>();
  const slots: FabricRoleSlot[] = ['primary', 'secondary', 'accent', 'trim'];

  for (let s = 0; s < slots.length; s++) {
    const slot = slots[s];
    const src = slotSources[slot];
    let tile: Uint8ClampedArray | null = null;
    if (src.isComplementary) {
      tile = buildComplementaryFabricTile();
    } else {
      const photoUrl = src.preferredPhotoUrl ?? pickGarmentPhotoUrl(src.garment);
      if (photoUrl) {
        tile = await buildTileFromUploadedPhoto(photoUrl);
        if (tile && src.garment && !seenPhotoGarments.has(src.garment.id)) {
          seenPhotoGarments.add(src.garment.id);
          usedRealPhotosCount++;
        }
      }
    }
    if (!tile) {
      tile = buildProceduralTextileTile(
        src.colorHex,
        src.fabricType,
        s * 17 + proposalIndex * 5 + variationSeed,
      );
    }
    tiles[slot] = tile;
  }

  // Detect live refinements (shortened hem or explicitly added pockets) from concept's pattern pieces
  const hasAddedPockets =
    baseKey !== 'jacket' &&
    concept.patternPieces.some((p) => p.id.includes('added-pockets'));
  const measuredHeights = concept.patternPieces
    .map((p) => p.heightCm)
    .filter((h): h is number => typeof h === 'number' && h > 0);
  const avgMainH =
    measuredHeights.length > 0
      ? measuredHeights.reduce((sum, h) => sum + h, 0) / measuredHeights.length
      : 45;
  const isCropped = targetCategory === 'corset' || (avgMainH < 34 && baseKey === 'top');
  const hemCutoffY = isCropped
    ? base.minY + (base.maxY - base.minY) * 0.84
    : base.maxY;

  const layoutVariant = (proposalIndex + variationSeed) % 3;
  const twoPieceSplit = targetCategory === 'two_piece';

  // Compose final studio photograph onto warm editorial studio cyclorama backdrop
  const outCanvas = document.createElement('canvas');
  outCanvas.width = RENDER_WIDTH;
  outCanvas.height = RENDER_HEIGHT;
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!outCtx) throw new Error('Canvas 2D unavailable');

  // 1. Minimalist warm studio cyclorama gradient backdrop
  const grad = outCtx.createRadialGradient(
    RENDER_WIDTH * 0.5,
    RENDER_HEIGHT * 0.42,
    40,
    RENDER_WIDTH * 0.5,
    RENDER_HEIGHT * 0.5,
    RENDER_HEIGHT * 0.72,
  );
  grad.addColorStop(0, '#F7F4EE');
  grad.addColorStop(0.65, '#EFEAE1');
  grad.addColorStop(1, '#E2DBD0');
  outCtx.fillStyle = grad;
  outCtx.fillRect(0, 0, RENDER_WIDTH, RENDER_HEIGHT);

  // Subtle floor shadow for grounded gallery realism
  const floorShadow = outCtx.createRadialGradient(
    RENDER_WIDTH * 0.5,
    Math.min(RENDER_HEIGHT - 28, hemCutoffY + 14),
    10,
    RENDER_WIDTH * 0.5,
    Math.min(RENDER_HEIGHT - 28, hemCutoffY + 14),
    RENDER_WIDTH * 0.34,
  );
  floorShadow.addColorStop(0, 'rgba(30, 26, 22, 0.16)');
  floorShadow.addColorStop(0.6, 'rgba(30, 26, 22, 0.05)');
  floorShadow.addColorStop(1, 'rgba(30, 26, 22, 0)');
  outCtx.fillStyle = floorShadow;
  outCtx.fillRect(0, Math.max(0, hemCutoffY - 24), RENDER_WIDTH, 76);

  // 2. Pixel-accurate PBR textile draping + real studio folds & seams
  const outImg = outCtx.getImageData(0, 0, RENDER_WIDTH, RENDER_HEIGHT);
  const outData = outImg.data;
  const garmentHeight = Math.max(1, base.maxY - base.minY);
  const stepX = 1.5 / RENDER_WIDTH;
  const stepY = 1.5 / RENDER_HEIGHT;

  // Neutral cloth luminance of our studio toile photographs (~0.68)
  const NEUTRAL_LUMA = 0.67;

  for (let y = 0; y < RENDER_HEIGHT; y++) {
    if (y > hemCutoffY) continue;
    const ny = (y - base.minY) / garmentHeight;
    const isNearCroppedHem = isCropped && y >= hemCutoffY - 4;

    for (let x = 0; x < RENDER_WIDTH; x++) {
      const idx = y * RENDER_WIDTH + x;
      const a = base.alpha[idx];
      if (a <= 0.01) continue;

      const nx = x / RENDER_WIDTH;
      const slot = classifyGarmentZone(baseKey, layoutVariant, nx, ny, twoPieceSplit);
      const tile = tiles[slot];

      // Subtle cloth-displacement warp driven by real studio fold luminance so fabric bends around pleats!
      const L = base.luma[idx];
      const foldWarp = Math.round((L - NEUTRAL_LUMA) * 14);
      const tx = ((x + foldWarp + (slot === 'secondary' ? 47 : 0)) % TILE_SIZE + TILE_SIZE) % TILE_SIZE;
      const ty = ((y + Math.round(foldWarp * 0.5) + (slot === 'accent' ? 31 : 0)) % TILE_SIZE + TILE_SIZE) % TILE_SIZE;
      const tIdx = (ty * TILE_SIZE + tx) * 4;

      const fR = tile[tIdx];
      const fG = tile[tIdx + 1];
      const fB = tile[tIdx + 2];

      // Optical drapery shading: preserve real shadow folds & highlights without crushing dark fabrics
      const shade = Math.max(0.28, Math.min(1.26, L / NEUTRAL_LUMA));
      const spec = L > 0.72 ? (L - 0.72) * 0.42 * 255 : 0;

      let r = fR * shade + spec;
      let g = fG * shade + spec;
      let b = fB * shade + spec;

      // Crisp atelier seam groove & subtle topstitching along panel transitions
      if (isOnPanelSeam(baseKey, layoutVariant, nx, ny, stepX, stepY, twoPieceSplit) || isNearCroppedHem) {
        const dash = ((x + y) % 8) < 4;
        if (dash) {
          // Delicate stitched seam shadow
          r *= 0.74;
          g *= 0.74;
          b *= 0.74;
        } else {
          // Subtle couture thread glint
          r = Math.min(255, r * 0.92 + 18);
          g = Math.min(255, g * 0.92 + 16);
          b = Math.min(255, b * 0.92 + 13);
        }
      }

      // Soft studio drop shadow blend at garment edges
      const o = idx * 4;
      const bgR = outData[o];
      const bgG = outData[o + 1];
      const bgB = outData[o + 2];

      outData[o] = clampByte(r * a + bgR * (1 - a));
      outData[o + 1] = clampByte(g * a + bgG * (1 - a));
      outData[o + 2] = clampByte(b * a + bgB * (1 - a));
      outData[o + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);

  // 3. Optional stitched patch pockets when refinement explicitly adds pockets
  if (hasAddedPockets && (baseKey === 'dress' || baseKey === 'skirt' || baseKey === 'shirt')) {
    const pocketY = Math.round(base.minY + garmentHeight * (baseKey === 'shirt' ? 0.34 : 0.56));
    const pocketW = Math.round(RENDER_WIDTH * 0.11);
    const pocketH = Math.round(pocketW * 1.15);
    const positions =
      baseKey === 'shirt'
        ? [Math.round(RENDER_WIDTH * 0.56)]
        : [Math.round(RENDER_WIDTH * 0.31), Math.round(RENDER_WIDTH * 0.58)];

    outCtx.save();
    for (const px of positions) {
      outCtx.fillStyle = 'rgba(20, 18, 16, 0.14)';
      outCtx.fillRect(px + 2, pocketY + 3, pocketW, pocketH);
      outCtx.fillStyle = slotSources.accent.colorHex;
      outCtx.globalAlpha = 0.78;
      outCtx.fillRect(px, pocketY, pocketW, pocketH);
      outCtx.globalAlpha = 1;
      outCtx.strokeStyle = 'rgba(255, 250, 244, 0.65)';
      outCtx.lineWidth = 1;
      outCtx.setLineDash([3, 3]);
      outCtx.strokeRect(px + 3, pocketY + 3, pocketW - 6, pocketH - 6);
    }
    outCtx.restore();
  }

  // 4. Honest visual disclosure banner on canvas when complementary fabric is required or proposal is conceptual
  if (
    manifest &&
    (manifest.representationMode === 'conceptual_infeasible' || manifest.hasComplementaryFabricZones)
  ) {
    const bannerH = 34;
    const bannerY = RENDER_HEIGHT - bannerH - 12;
    outCtx.save();
    outCtx.fillStyle =
      manifest.representationMode === 'conceptual_infeasible'
        ? 'rgba(138, 42, 43, 0.88)'
        : 'rgba(122, 83, 24, 0.88)';
    outCtx.fillRect(16, bannerY, RENDER_WIDTH - 32, bannerH);
    outCtx.fillStyle = '#FAF7F2';
    outCtx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    outCtx.textAlign = 'center';
    outCtx.textBaseline = 'middle';
    const compStr = manifest.complementaryFabricM2.toFixed(2);
    const label =
      manifest.representationMode === 'conceptual_infeasible'
        ? language === 'en'
          ? `CONCEPTUAL PREVIEW · REQUIRES +${compStr} m² COMPLEMENTARY FABRIC`
          : `CONCEITO ILUSTRATIVO · REQUER +${compStr.replace('.', ',')} m² TECIDO COMPLEMENTAR`
        : language === 'en'
          ? `INCLUDES +${compStr} m² COMPLEMENTARY FABRIC ZONES`
          : `INCLUI +${compStr.replace('.', ',')} m² DE TECIDO COMPLEMENTAR`;
    outCtx.fillText(label, RENDER_WIDTH / 2, bannerY + bannerH / 2);
    outCtx.restore();
  }

  // Build deduplicated source fabric summary for UI caption
  const seenNames = new Set<string>();
  const sourceLabels: Array<{ name: string; colorHex: string; hasRealPhoto: boolean }> = [];
  for (const slot of slots) {
    const src = slotSources[slot];
    if (!seenNames.has(src.name)) {
      seenNames.add(src.name);
      sourceLabels.push({
        name: src.name,
        colorHex: src.colorHex,
        hasRealPhoto: Boolean(!src.isComplementary && (src.preferredPhotoUrl || pickGarmentPhotoUrl(src.garment))),
      });
    }
  }

  return {
    dataUrl: outCanvas.toDataURL('image/jpeg', 0.9),
    usedRealPhotosCount,
    sourceLabels,
  };
}
