import type {
  DamageRegion,
  FabricType,
  Language,
  PanelGeometry,
  PanelUsabilityClassification,
  PatternPiece,
  Point2D,
  RecoveredPanel,
  StretchLevel,
  UsableSubregion,
} from '../types/studio';

/**
 * Intrinsic component types that structurally belong to small details, trims,
 * bindings, facings, pockets, collars, cuffs, or waistbands — NEVER full structural panels.
 */
const INTRINSIC_DETAILS_ONLY_SECTIONS = new Set<string>([
  'neckband',
  'hem_band',
  'waistband',
  'pockets',
  'front_pockets',
  'back_pockets',
  'pockets_flaps',
  'back_yoke',
  'fly_trim',
  'collar',
  'collar_lapel',
  'cuffs_plackets',
  'chest_pocket',
  'rib_trims',
  'lining_facings',
  'waist_section',
  'sleeves_straps',
]);

/** Minimum continuous inscribed rectangle thresholds for a structural (full-size) pattern piece */
const FULL_PATTERN_MIN_SHORT_SIDE_CM = 14;
const FULL_PATTERN_MIN_LONG_SIDE_CM = 24;
const FULL_PATTERN_MIN_AREA_CM2 = 520;

/** Minimum usable fragment for even small details (bindings, neckbands, patch pockets, tabs) */
const DETAIL_MIN_SHORT_SIDE_CM = 2;
const DETAIL_MIN_LONG_SIDE_CM = 6;
const DETAIL_MIN_AREA_CM2 = 24;

/** Conservative cutting / shaping allowance applied ONCE (never double-deducted) */
export const PANEL_CUTTING_SHAPING_ALLOWANCE_RATIO = 0.06;

export interface DismantlingMarginsCm {
  top: number;
  bottom: number;
  left: number;
  right: number;
  reasonPt: string;
  reasonEn: string;
}

export function mapUsabilityClassificationToLegacy(
  classification: PanelUsabilityClassification,
): RecoveredPanel['usability'] {
  switch (classification) {
    case 'full_panel':
      return 'high';
    case 'partial_use':
      return 'medium';
    case 'details_only':
      return 'trim_only';
    case 'unusable':
      return 'unusable';
  }
}

export function normalizePanelUsability(
  panel: Pick<RecoveredPanel, 'usabilityClassification' | 'usability' | 'usableAreaCm2'>,
): PanelUsabilityClassification {
  if (panel.usabilityClassification) return panel.usabilityClassification;
  if (panel.usability === 'unusable' || panel.usableAreaCm2 <= 0) return 'unusable';
  if (panel.usability === 'trim_only') return 'details_only';
  if (panel.usability === 'medium') return 'partial_use';
  return 'full_panel';
}

/**
 * Classifies whether a target pattern piece is a full structural panel
 * (bodice, skirt, leg, front/back, main sleeve) or a small detail
 * (pocket, trim, binding, collar, cuff, strap, waistband, facing, placket).
 */
export function classifyPatternPieceRole(
  piece: Pick<PatternPiece, 'id' | 'name' | 'widthCm' | 'heightCm' | 'componentRole'>,
): 'structural_panel' | 'small_detail' {
  if (piece.componentRole) return piece.componentRole;
  const hay = `${piece.id} ${piece.name}`.toLowerCase();
  const detailRegex =
    /\b(bolso|pocket|gola|colarinho|collar|punho|cuff|carcela|placket|al[cç]a|strap|vista|facing|vi[eé]s|binding|trim|acabamento|c[oó]s|waistband|cinto|belt|lapela|lapel|canga|yoke|braguilha|fly|detalhe|detail|patch|aplique|ribbing|canelado|aba|flap)\b/i;
  if (detailRegex.test(hay)) return 'small_detail';
  if (
    piece.widthCm !== null &&
    piece.heightCm !== null &&
    Number.isFinite(piece.widthCm) &&
    Number.isFinite(piece.heightCm)
  ) {
    const shortSide = Math.min(piece.widthCm, piece.heightCm);
    const longSide = Math.max(piece.widthCm, piece.heightCm);
    if (shortSide <= 12 && longSide <= 28) return 'small_detail';
  }
  return 'structural_panel';
}

/**
 * Computes realistic component-specific dismantling margins (seam unpicking, overlock,
 * flat-felled seams, hems, closures) in cm per edge — replacing arbitrary flat % deductions.
 */
export function computeDismantlingMarginsCm(params: {
  sectionType: string;
  shape: RecoveredPanel['shape'];
  fabricType: FabricType;
  stretch?: StretchLevel;
  widthCm: number;
  lengthCm: number;
}): DismantlingMarginsCm {
  const sec = params.sectionType.toLowerCase();
  const isDenimHeavy = params.fabricType === 'denim' || params.fabricType === 'leather';
  const isKnit = params.stretch === 'medium' || params.stretch === 'high' || sec.includes('knit');

  let top = 1.5;
  let bottom = 2.0;
  let left = 1.5;
  let right = 1.5;
  let reasonPt = 'Margem de desmanche para costuras laterais (1,5 cm) e bainha inferior (2,0 cm).';
  let reasonEn = 'Dismantling margin for side seams (1.5 cm) and bottom hem (2.0 cm).';

  if (sec === 'remnant_sheet') {
    top = 0.5;
    bottom = 0.5;
    left = 0.5;
    right = 0.5;
    reasonPt = 'Retalho plano: margem mínima de 0,5 cm para ourelas e regularização de corte.';
    reasonEn = 'Flat fabric remnant: minimal 0.5 cm margin for selvedges and squaring.';
  } else if (sec.includes('leg')) {
    top = 2.0;
    bottom = 2.5;
    left = isDenimHeavy ? 1.8 : 1.5;
    right = isDenimHeavy ? 1.8 : 1.5;
    reasonPt = isDenimHeavy
      ? 'Perna em ganga/tecido grosso: costura rebatida lateral (1,8 cm), cós/gancho (2,0 cm) e bainha (2,5 cm).'
      : 'Perna de calça: costuras laterais (1,5 cm), cintura/gancho (2,0 cm) e bainha (2,5 cm).';
    reasonEn = isDenimHeavy
      ? 'Heavy denim leg: flat-felled seams (1.8 cm), top rise/waist (2.0 cm), and hem (2.5 cm).'
      : 'Trouser leg: side seams (1.5 cm), waist/rise (2.0 cm), and hem (2.5 cm).';
  } else if (sec.includes('sleeve')) {
    top = 1.6;
    bottom = 2.2;
    left = isKnit ? 1.2 : 1.5;
    right = isKnit ? 1.2 : 1.5;
    reasonPt = 'Manga: cava/cabeça de manga (1,6 cm), costura inferior e bainha/punho (2,2 cm).';
    reasonEn = 'Sleeve: armscye cap seam (1.6 cm), underarm seam, and cuff/hem allowance (2.2 cm).';
  } else if (
    sec === 'front_body' ||
    sec === 'back_body' ||
    sec === 'front_knit' ||
    sec === 'back_knit'
  ) {
    top = 1.6;
    bottom = 2.4;
    left = isKnit ? 1.2 : 1.5;
    right = isKnit ? 1.2 : 1.5;
    reasonPt = 'Corpo principal: costura de ombro/decote (1,6 cm), overlock lateral (1,2–1,5 cm) e bainha dupla (2,4 cm).';
    reasonEn = 'Main body panel: shoulder/neck seam (1.6 cm), side overlock (1.2–1.5 cm), and twin-needle hem (2.4 cm).';
  } else if (sec === 'front_left' || sec === 'front_right') {
    top = 1.6;
    bottom = 2.4;
    left = 1.8;
    right = 1.8;
    reasonPt = 'Frente com carcela/fecho: margem acrescida para remoção de botões/fecho (1,8 cm) e bainha (2,4 cm).';
    reasonEn = 'Front panel with placket/closure: extra closure removal margin (1.8 cm) and hem (2.4 cm).';
  } else if (INTRINSIC_DETAILS_ONLY_SECTIONS.has(sec)) {
    top = 0.8;
    bottom = 0.8;
    left = 0.8;
    right = 0.8;
    reasonPt = 'Componente de detalhe/acabamento: margem de desmanche de 0,8 cm por aresta.';
    reasonEn = 'Trim/detail component: 0.8 cm unpicking margin per stitched edge.';
  }

  // Clamp margins safely on very narrow/short pieces so they never invert geometry
  const maxX = Math.max(0.25, params.widthCm * 0.28);
  const maxY = Math.max(0.25, params.lengthCm * 0.28);

  return {
    top: Number(Math.min(top, maxY).toFixed(2)),
    bottom: Number(Math.min(bottom, maxY).toFixed(2)),
    left: Number(Math.min(left, maxX).toFixed(2)),
    right: Number(Math.min(right, maxX).toFixed(2)),
    reasonPt,
    reasonEn,
  };
}

/**
 * Shoelace polygon area in cm².
 */
export function computePolygonAreaCm2(polygon: Point2D[]): number {
  if (polygon.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/**
 * Ray-casting point-in-polygon check with boundary tolerance.
 */
export function pointInPolygon(pt: Point2D, polygon: Point2D[]): boolean {
  if (polygon.length < 3) return false;
  const eps = 1e-4;

  // Check boundary segment proximity first so points lying on edges count as inside
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j];
    const b = polygon[i];
    const minX = Math.min(a.x, b.x) - eps;
    const maxX = Math.max(a.x, b.x) + eps;
    const minY = Math.min(a.y, b.y) - eps;
    const maxY = Math.max(a.y, b.y) + eps;
    if (pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-8) {
        if (Math.hypot(pt.x - a.x, pt.y - a.y) <= eps) return true;
      } else {
        const cross = Math.abs((pt.x - a.x) * dy - (pt.y - a.y) * dx);
        if (cross / Math.sqrt(lenSq) <= eps) return true;
      }
    }
  }

  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Builds realistic 2D polygon outer contour for a garment component in cm
 * (origin top-left (0,0), x in [0, widthCm], y in [0, lengthCm]).
 */
export function buildComponentOuterContour(
  widthCm: number,
  lengthCm: number,
  shape: RecoveredPanel['shape'],
  sectionType: string,
): Point2D[] {
  const w = Math.max(1, widthCm);
  const h = Math.max(1, lengthCm);
  const sec = sectionType.toLowerCase();
  const r = (n: number) => Number(n.toFixed(2));

  // T-shirt / sweater / top body panel with realistic neckline dip & armscye cutouts
  if (
    sec === 'front_body' ||
    sec === 'back_body' ||
    sec === 'front_knit' ||
    sec === 'back_knit' ||
    sec === 'front_bodice' ||
    sec === 'back_bodice'
  ) {
    const neckDepth = sec.includes('front') ? h * 0.08 : h * 0.03;
    const armscyeDepth = Math.min(h * 0.28, 18);
    const shoulderInset = w * 0.06;
    const neckLeft = w * 0.34;
    const neckRight = w * 0.66;
    return [
      { x: r(shoulderInset), y: r(h * 0.025) },
      { x: r(neckLeft), y: 0 },
      { x: r(w * 0.5), y: r(neckDepth) },
      { x: r(neckRight), y: 0 },
      { x: r(w - shoulderInset), y: r(h * 0.025) },
      { x: r(w * 0.94), y: r(armscyeDepth * 0.6) },
      { x: r(w), y: r(armscyeDepth) },
      { x: r(w), y: r(h) },
      { x: 0, y: r(h) },
      { x: 0, y: r(armscyeDepth) },
      { x: r(w * 0.06), y: r(armscyeDepth * 0.6) },
    ];
  }

  // Sleeve contour: curved bell-shaped sleeve cap + gentle taper toward cuff/hem
  if (sec.includes('sleeve') && shape !== 'rectangle') {
    const capH = Math.min(h * 0.38, 14);
    const hemInset = w * 0.14;
    return [
      { x: r(w * 0.32), y: 0 },
      { x: r(w * 0.68), y: 0 },
      { x: r(w * 0.88), y: r(capH * 0.55) },
      { x: r(w), y: r(capH) },
      { x: r(w - hemInset), y: r(h) },
      { x: r(hemInset), y: r(h) },
      { x: 0, y: r(capH) },
      { x: r(w * 0.12), y: r(capH * 0.55) },
    ];
  }

  // Tapered trouser/jeans leg or A-line skirt panel
  if (shape === 'trapezoid') {
    const isSkirt = sec.includes('skirt');
    if (isSkirt) {
      const topInset = w * 0.16;
      return [
        { x: r(topInset), y: 0 },
        { x: r(w - topInset), y: 0 },
        { x: r(w), y: r(h) },
        { x: 0, y: r(h) },
      ];
    }
    // Trouser/jeans leg: wider at hip/thigh top, tapered toward ankle
    const hemInset = w * 0.14;
    return [
      { x: 0, y: 0 },
      { x: r(w), y: 0 },
      { x: r(w - hemInset * 0.4), y: r(h * 0.45) },
      { x: r(w - hemInset), y: r(h) },
      { x: r(hemInset), y: r(h) },
      { x: r(hemInset * 0.4), y: r(h * 0.45) },
    ];
  }

  // Generic curved panel (jacket front/back, collar, corset panel)
  if (shape === 'curved') {
    const inset = w * 0.1;
    return [
      { x: r(inset), y: 0 },
      { x: r(w - inset), y: 0 },
      { x: r(w), y: r(h * 0.25) },
      { x: r(w * 0.96), y: r(h * 0.78) },
      { x: r(w - inset * 0.6), y: r(h) },
      { x: r(inset * 0.6), y: r(h) },
      { x: r(w * 0.04), y: r(h * 0.78) },
      { x: 0, y: r(h * 0.25) },
    ];
  }

  // Irregular piece (pockets, facings, odd remnants)
  if (shape === 'irregular') {
    return [
      { x: r(w * 0.08), y: 0 },
      { x: r(w * 0.92), y: 0 },
      { x: r(w), y: r(h * 0.22) },
      { x: r(w * 0.88), y: r(h * 0.85) },
      { x: r(w * 0.5), y: r(h) },
      { x: r(w * 0.12), y: r(h * 0.85) },
      { x: 0, y: r(h * 0.22) },
    ];
  }

  // Pure rectangle (remnant sheets, waistbands, neckbands, explicitly rectangular panels)
  return [
    { x: 0, y: 0 },
    { x: r(w), y: 0 },
    { x: r(w), y: r(h) },
    { x: 0, y: r(h) },
  ];
}

/**
 * Shrinks an outer polygon contour inward by component-specific dismantling margins
 * around its bounding center so every edge stays strictly inside the outer contour.
 */
export function buildUsableContour(
  outerContour: Point2D[],
  margins: DismantlingMarginsCm,
  widthCm: number,
  lengthCm: number,
): Point2D[] {
  const usableW = Math.max(0.5, widthCm - margins.left - margins.right);
  const usableH = Math.max(0.5, lengthCm - margins.top - margins.bottom);
  const scaleX = usableW / Math.max(1, widthCm);
  const scaleY = usableH / Math.max(1, lengthCm);
  return outerContour.map((pt) => ({
    x: Number((margins.left + pt.x * scaleX).toFixed(2)),
    y: Number((margins.top + pt.y * scaleY).toFixed(2)),
  }));
}

/**
 * Tests whether a 2D point falls inside a localized damage region (with optional safety padding).
 */
export function pointIntersectsDamageRegion(
  pt: Point2D,
  region: DamageRegion,
  padCm = 0.5,
): boolean {
  const x0 = region.xCm - padCm;
  const y0 = region.yCm - padCm;
  const w = Math.max(0.5, region.widthCm + padCm * 2);
  const h = Math.max(0.5, region.heightCm + padCm * 2);

  if (region.shape === 'ellipse') {
    const cx = x0 + w / 2;
    const cy = y0 + h / 2;
    const rx = Math.max(0.25, w / 2);
    const ry = Math.max(0.25, h / 2);
    const norm = ((pt.x - cx) * (pt.x - cx)) / (rx * rx) + ((pt.y - cy) * (pt.y - cy)) / (ry * ry);
    return norm <= 1.0;
  }

  return pt.x >= x0 && pt.x <= x0 + w && pt.y >= y0 && pt.y <= y0 + h;
}

/**
 * Exact rectangle-vs-damage-region intersection check (catches holes even if strictly inside rect).
 */
export function rectIntersectsDamageRegion(
  rect: { xCm: number; yCm: number; widthCm: number; heightCm: number },
  region: DamageRegion,
  padCm = 0.5,
): boolean {
  const rx0 = region.xCm - padCm;
  const ry0 = region.yCm - padCm;
  const rw = Math.max(0.5, region.widthCm + padCm * 2);
  const rh = Math.max(0.5, region.heightCm + padCm * 2);

  // Fast AABB rejection
  const aabbOverlap =
    rect.xCm < rx0 + rw - 1e-4 &&
    rect.xCm + rect.widthCm > rx0 + 1e-4 &&
    rect.yCm < ry0 + rh - 1e-4 &&
    rect.yCm + rect.heightCm > ry0 + 1e-4;
  if (!aabbOverlap) return false;

  if (region.shape !== 'ellipse') return true;

  // Exact AABB-vs-ellipse intersection via closest point to ellipse center scaled to unit circle
  const cx = rx0 + rw / 2;
  const cy = ry0 + rh / 2;
  const rx = Math.max(0.25, rw / 2);
  const ry = Math.max(0.25, rh / 2);
  const closestX = Math.max(rect.xCm, Math.min(cx, rect.xCm + rect.widthCm));
  const closestY = Math.max(rect.yCm, Math.min(cy, rect.yCm + rect.heightCm));
  const norm =
    ((closestX - cx) * (closestX - cx)) / (rx * rx) +
    ((closestY - cy) * (closestY - cy)) / (ry * ry);
  return norm <= 1.0 + 1e-4;
}

/**
 * Finds the largest axis-aligned rectangle strictly inside a binary grid component
 * using the O(rows * cols) histogram maximal-rectangle algorithm.
 */
function findMaxInscribedRectInComponent(
  grid: Uint8Array,
  cols: number,
  rows: number,
  step: number,
  componentId: number,
): { xCm: number; yCm: number; widthCm: number; heightCm: number } {
  const heights = new Int32Array(cols);
  let bestArea = 0;
  let best = { xCm: 0, yCm: 0, widthCm: 0, heightCm: 0 };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      heights[c] = grid[r * cols + c] === componentId ? heights[c] + 1 : 0;
    }

    const stack: number[] = [];
    for (let c = 0; c <= cols; c++) {
      const h = c === cols ? 0 : heights[c];
      while (stack.length > 0 && heights[stack[stack.length - 1]] > h) {
        const height = heights[stack.pop()!];
        const leftCol = stack.length === 0 ? 0 : stack[stack.length - 1] + 1;
        const width = c - leftCol;
        const area = width * height;
        if (area > bestArea) {
          bestArea = area;
          best = {
            xCm: Number((leftCol * step).toFixed(2)),
            yCm: Number(((r - height + 1) * step).toFixed(2)),
            widthCm: Number((width * step).toFixed(2)),
            heightCm: Number((height * step).toFixed(2)),
          };
        }
      }
      stack.push(c);
    }
  }

  return best;
}

/**
 * Computes a simplified convex hull polygon (Andrew's monotone chain) for a subregion's valid cells.
 */
function computeConvexHull(points: Point2D[]): Point2D[] {
  if (points.length <= 3) return points;
  const sorted = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const cross = (o: Point2D, a: Point2D, b: Point2D) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: Point2D[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Point2D[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/**
 * Builds complete 2D panel geometry:
 * - Realistic outer contour polygon
 * - Dismantling-adjusted usable contour polygon
 * - Localized damage exclusion regions
 * - Disconnected connected-component usable subregions (never bridging holes!)
 * - Exact largest inscribed rectangle per subregion & structural pattern eligibility
 */
export function buildPanelGeometry(params: {
  widthCm: number;
  lengthCm: number;
  shape: RecoveredPanel['shape'];
  sectionType: string;
  fabricType: FabricType;
  stretch?: StretchLevel;
  damageRegions?: DamageRegion[];
  /** Legacy scalar wear/damage % when no explicit damageRegions are supplied */
  damagePercent?: number;
  geometryProvenance?: PanelGeometry['geometryProvenance'];
}): { geometry: PanelGeometry; margins: DismantlingMarginsCm } {
  const widthCm = Math.max(1, params.widthCm);
  const lengthCm = Math.max(1, params.lengthCm);
  const margins = computeDismantlingMarginsCm({
    sectionType: params.sectionType,
    shape: params.shape,
    fabricType: params.fabricType,
    stretch: params.stretch,
    widthCm,
    lengthCm,
  });

  const outerContour = buildComponentOuterContour(widthCm, lengthCm, params.shape, params.sectionType);
  const usableContour = buildUsableContour(outerContour, margins, widthCm, lengthCm);
  const outerContourAreaCm2 = Math.round(computePolygonAreaCm2(outerContour));
  const netContourAreaCm2 = Math.round(computePolygonAreaCm2(usableContour));
  const dismantlingLossAreaCm2 = Math.max(0, outerContourAreaCm2 - netContourAreaCm2);

  // Use explicit damage regions if supplied; if only scalar damagePercent >= 15 is supplied
  // on a specific panel without explicit regions, represent it transparently as a bottom/edge wear zone
  // rather than blindly scaling the entire panel rectangle.
  const damageExclusions: DamageRegion[] = [...(params.damageRegions ?? [])];
  if (damageExclusions.length === 0 && (params.damagePercent ?? 0) >= 15) {
    const pct = Math.min(95, Math.max(0, params.damagePercent ?? 0));
    const wearHeight = Math.max(2, Number(((lengthCm - margins.top - margins.bottom) * (pct / 100)).toFixed(1)));
    damageExclusions.push({
      id: 'legacy_wear_zone',
      kind: 'worn',
      locationLabel: 'Zona de desgaste / dano estimado',
      xCm: margins.left,
      yCm: Math.max(margins.top, Number((lengthCm - margins.bottom - wearHeight).toFixed(1))),
      widthCm: Math.max(1, Number((widthCm - margins.left - margins.right).toFixed(1))),
      heightCm: wearHeight,
      shape: 'rect',
    });
  }

  // Adaptive grid resolution (fast & accurate)
  const maxDim = Math.max(widthCm, lengthCm);
  const step = maxDim <= 35 ? 1 : maxDim <= 125 ? 2 : 2.5;
  const cols = Math.max(1, Math.floor(widthCm / step));
  const rows = Math.max(1, Math.floor(lengthCm / step));
  const cellArea = step * step;

  // 0 = outside usable contour, 1 = inside usable contour & intact, 2 = inside usable contour & damaged
  const cellState = new Uint8Array(rows * cols);
  let insideContourCount = 0;
  let damagedCellCount = 0;

  for (let r = 0; r < rows; r++) {
    const y0 = r * step;
    const y1 = y0 + step;
    const ym = y0 + step * 0.5;
    for (let c = 0; c < cols; c++) {
      const x0 = c * step;
      const x1 = x0 + step;
      const xm = x0 + step * 0.5;
      const insideContour =
        pointInPolygon({ x: xm, y: ym }, usableContour) &&
        pointInPolygon({ x: x0 + 0.05, y: y0 + 0.05 }, usableContour) &&
        pointInPolygon({ x: x1 - 0.05, y: y0 + 0.05 }, usableContour) &&
        pointInPolygon({ x: x0 + 0.05, y: y1 - 0.05 }, usableContour) &&
        pointInPolygon({ x: x1 - 0.05, y: y1 - 0.05 }, usableContour);
      if (!insideContour) continue;
      insideContourCount++;

      const hitDamage = damageExclusions.some((reg) =>
        rectIntersectsDamageRegion({ xCm: x0, yCm: y0, widthCm: step, heightCm: step }, reg, 0.4),
      );
      if (hitDamage) {
        cellState[r * cols + c] = 2;
        damagedCellCount++;
      } else {
        cellState[r * cols + c] = 1;
      }
    }
  }

  // 4-neighbor BFS connected components on valid cells (state === 1)
  const compGrid = new Uint8Array(rows * cols);
  const subregions: UsableSubregion[] = [];
  let nextCompId = 1;
  const queue = new Int32Array(rows * cols);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const startIdx = r * cols + c;
      if (cellState[startIdx] !== 1 || compGrid[startIdx] !== 0) continue;

      const compId = Math.min(254, nextCompId++);
      let head = 0;
      let tail = 0;
      queue[tail++] = startIdx;
      compGrid[startIdx] = compId;

      let minC = c;
      let maxC = c;
      let minR = r;
      let maxR = r;
      let cellCount = 0;
      const cornerPoints: Point2D[] = [];

      while (head < tail) {
        const idx = queue[head++];
        const cr = Math.floor(idx / cols);
        const cc = idx % cols;
        cellCount++;
        if (cc < minC) minC = cc;
        if (cc > maxC) maxC = cc;
        if (cr < minR) minR = cr;
        if (cr > maxR) maxR = cr;

        // Collect boundary cells only to keep hull fast
        const isBoundary =
          cr === 0 ||
          cr === rows - 1 ||
          cc === 0 ||
          cc === cols - 1 ||
          cellState[(cr - 1) * cols + cc] !== 1 ||
          cellState[(cr + 1) * cols + cc] !== 1 ||
          cellState[cr * cols + (cc - 1)] !== 1 ||
          cellState[cr * cols + (cc + 1)] !== 1;
        if (isBoundary) {
          cornerPoints.push(
            { x: Number((cc * step).toFixed(2)), y: Number((cr * step).toFixed(2)) },
            { x: Number(((cc + 1) * step).toFixed(2)), y: Number(((cr + 1) * step).toFixed(2)) },
          );
        }

        const neighbors = [
          cr > 0 ? (cr - 1) * cols + cc : -1,
          cr + 1 < rows ? (cr + 1) * cols + cc : -1,
          cc > 0 ? cr * cols + (cc - 1) : -1,
          cc + 1 < cols ? cr * cols + (cc + 1) : -1,
        ];
        for (const nIdx of neighbors) {
          if (nIdx >= 0 && cellState[nIdx] === 1 && compGrid[nIdx] === 0) {
            compGrid[nIdx] = compId;
            queue[tail++] = nIdx;
          }
        }
      }

      const rawArea = Math.round(cellCount * cellArea);
      const maxInscribedRect = findMaxInscribedRectInComponent(compGrid, cols, rows, step, compId);
      const rectShort = Math.min(maxInscribedRect.widthCm, maxInscribedRect.heightCm);
      const rectLong = Math.max(maxInscribedRect.widthCm, maxInscribedRect.heightCm);

      // Discard tiny slivers smaller than minimum detail threshold
      if (
        rawArea < DETAIL_MIN_AREA_CM2 ||
        rectShort < DETAIL_MIN_SHORT_SIDE_CM ||
        rectLong < DETAIL_MIN_LONG_SIDE_CM
      ) {
        continue;
      }

      const eligibleForFullPattern =
        rawArea >= FULL_PATTERN_MIN_AREA_CM2 &&
        rectShort >= FULL_PATTERN_MIN_SHORT_SIDE_CM &&
        rectLong >= FULL_PATTERN_MIN_LONG_SIDE_CM;

      subregions.push({
        id: `sub_${subregions.length + 1}`,
        label: `Sub-região ${subregions.length + 1}`,
        polygon: computeConvexHull(cornerPoints),
        bounds: {
          xCm: Number((minC * step).toFixed(2)),
          yCm: Number((minR * step).toFixed(2)),
          widthCm: Number(((maxC - minC + 1) * step).toFixed(2)),
          heightCm: Number(((maxR - minR + 1) * step).toFixed(2)),
        },
        areaCm2: rawArea,
        maxInscribedRect,
        eligibleForFullPattern,
      });
    }
  }

  // Sort subregions largest-first
  subregions.sort((a, b) => b.areaCm2 - a.areaCm2);
  subregions.forEach((s, i) => {
    s.id = `sub_${i + 1}`;
    s.label = `Sub-região ${i + 1}`;
  });

  // Scale grid-derived usable area softly against exact contour area when there is no damage
  // so small grid discretization error doesn't undercount clean rectangular panels.
  const gridValidArea = subregions.reduce((s, r) => s + r.areaCm2, 0);
  const excludedDamageAreaCm2 =
    insideContourCount > 0
      ? Math.round((damagedCellCount / insideContourCount) * netContourAreaCm2)
      : 0;
  const usableSubregionTotalAreaCm2 = Math.min(
    Math.max(0, netContourAreaCm2 - excludedDamageAreaCm2),
    damageExclusions.length === 0 && subregions.length === 1
      ? Math.max(gridValidArea, Math.round(netContourAreaCm2 * 0.96))
      : gridValidArea,
  );

  return {
    margins,
    geometry: {
      outerContour,
      usableContour,
      damageExclusions,
      usableSubregions: subregions,
      geometryProvenance: params.geometryProvenance ?? 'estimated_template',
      isDisconnected: subregions.length > 1,
      outerContourAreaCm2,
      netContourAreaCm2,
      usableSubregionTotalAreaCm2,
      excludedDamageAreaCm2,
      dismantlingLossAreaCm2,
    },
  };
}

/**
 * Strictly verifies that a candidate cutting rectangle lies completely inside the panel's
 * usable polygon contour, has ZERO intersection with any damage exclusion region,
 * and fits within a single connected usable subregion (never bridging across holes).
 */
export function isRectContainedInPanelGeometry(
  rect: { xCm: number; yCm: number; widthCm: number; heightCm: number },
  geometry: PanelGeometry,
): { valid: boolean; subregionId?: string; reason?: string } {
  if (rect.widthCm <= 0 || rect.heightCm <= 0) {
    return { valid: false, reason: 'Non-positive piece dimensions.' };
  }
  if (geometry.usableSubregions.length === 0) {
    return { valid: false, reason: 'Panel has no usable subregions.' };
  }

  // 1. Zero overlap with ANY localized damage exclusion region
  for (const dmg of geometry.damageExclusions) {
    if (rectIntersectsDamageRegion(rect, dmg, 0.35)) {
      return {
        valid: false,
        reason: `Intersects excluded damage region (${dmg.locationLabel}).`,
      };
    }
  }

  // 2. All 4 corners + perimeter & interior sample points must lie strictly inside usableContour
  const x0 = rect.xCm;
  const y0 = rect.yCm;
  const x1 = rect.xCm + rect.widthCm;
  const y1 = rect.yCm + rect.heightCm;

  const sampleStep = 2.5;
  const nx = Math.max(2, Math.ceil(rect.widthCm / sampleStep));
  const ny = Math.max(2, Math.ceil(rect.heightCm / sampleStep));

  for (let ix = 0; ix <= nx; ix++) {
    const px = x0 + (rect.widthCm * ix) / nx;
    for (let iy = 0; iy <= ny; iy++) {
      // Sample full perimeter + interior grid
      const py = y0 + (rect.heightCm * iy) / ny;
      if (!pointInPolygon({ x: px, y: py }, geometry.usableContour)) {
        return {
          valid: false,
          reason: `Point (${px.toFixed(1)}, ${py.toFixed(1)}) falls outside usable panel contour.`,
        };
      }
    }
  }

  // 3. Must belong to a single connected usable subregion (prevents bridging across holes)
  const matchingSub = geometry.usableSubregions.find(
    (sub) =>
      x0 >= sub.bounds.xCm - 0.8 &&
      y0 >= sub.bounds.yCm - 0.8 &&
      x1 <= sub.bounds.xCm + sub.bounds.widthCm + 0.8 &&
      y1 <= sub.bounds.yCm + sub.bounds.heightCm + 0.8,
  );

  if (!matchingSub) {
    return {
      valid: false,
      reason: 'Placement bridges disconnected subregions or exceeds subregion bounds.',
    };
  }

  return { valid: true, subregionId: matchingSub.id };
}

/**
 * Classifies an individual panel into one of the 4 mandatory usability tiers:
 * - 'full_panel'
 * - 'partial_use'
 * - 'details_only'
 * - 'unusable'
 */
export function classifyPanelUsability(params: {
  sectionType: string;
  geometry: PanelGeometry;
  damagePercent: number;
  explicitOverride?: PanelUsabilityClassification;
  language?: Language;
}): {
  classification: PanelUsabilityClassification;
  reasonPt: string;
  reasonEn: string;
} {
  const { sectionType, geometry, damagePercent, explicitOverride } = params;
  const sec = sectionType.toLowerCase();

  // Explicit user override takes precedence (with physical safety check if unusable)
  if (explicitOverride === 'unusable') {
    return {
      classification: 'unusable',
      reasonPt: 'Marcado como inutilizável: excluído completamente da área útil e da geração de moldes.',
      reasonEn: 'Marked unusable: completely excluded from usable fabric totals and pattern generation.',
    };
  }

  const hasSubregions = geometry.usableSubregions.length > 0;
  const hasFullPatternSubregion = geometry.usableSubregions.some((s) => s.eligibleForFullPattern);
  const effectiveDamageRatio =
    geometry.netContourAreaCm2 > 0
      ? geometry.excludedDamageAreaCm2 / geometry.netContourAreaCm2
      : 1;

  if (!hasSubregions || effectiveDamageRatio >= 0.72 || damagePercent >= 70) {
    return {
      classification: 'unusable',
      reasonPt: 'Sem área contínua aproveitável após exclusão de danos e margens de desmanche.',
      reasonEn: 'No continuous usable area remains after excluding damage zones and dismantling margins.',
    };
  }

  if (explicitOverride === 'details_only') {
    return {
      classification: 'details_only',
      reasonPt: 'Classificado para detalhes: reservado apenas para bolsos, vistas, viés, tiras ou acabamentos.',
      reasonEn: 'Classified for details only: restricted strictly to pockets, facings, bindings, straps, or trims.',
    };
  }

  if (INTRINSIC_DETAILS_ONLY_SECTIONS.has(sec)) {
    return {
      classification: 'details_only',
      reasonPt: 'Componente estrutural estreito/de acabamento: utilizável apenas para pequenos detalhes, nunca para moldes principais.',
      reasonEn: 'Narrow trim/detail component: usable only for small details, never for full structural pattern pieces.',
    };
  }

  if (!hasFullPatternSubregion) {
    return {
      classification: 'details_only',
      reasonPt: 'Dimensões contínuas úteis insuficientes para moldes principais (ex.: manga curta ou fragmento); reservado para detalhes.',
      reasonEn: 'Continuous usable dimensions are too small for main structural pieces (e.g., short sleeve or remnant); restricted to details.',
    };
  }

  if (explicitOverride === 'partial_use') {
    return {
      classification: 'partial_use',
      reasonPt: 'Parcialmente aproveitável: apenas as sub-regiões intactas são contabilizadas para corte.',
      reasonEn: 'Partially usable: only intact valid subregions are counted for pattern cutting.',
    };
  }

  if (explicitOverride === 'full_panel') {
    return {
      classification: 'full_panel',
      reasonPt: 'Painel totalmente aproveitável para moldes principais.',
      reasonEn: 'Full panel usable for primary structural pattern pieces.',
    };
  }

  if (geometry.damageExclusions.length > 0 || geometry.isDisconnected || damagePercent >= 12) {
    return {
      classification: 'partial_use',
      reasonPt: geometry.isDisconnected
        ? `Parcialmente aproveitável: dano localizado dividiu o painel em ${geometry.usableSubregions.length} sub-regiões úteis independentes.`
        : 'Parcialmente aproveitável: zona danificada/desgastada excluída, mantendo sub-região intacta para corte.',
      reasonEn: geometry.isDisconnected
        ? `Partially usable: localized damage split the panel into ${geometry.usableSubregions.length} separate usable subregions.`
        : 'Partially usable: damaged/worn area excluded while retaining intact subregion for cutting.',
    };
  }

  return {
    classification: 'full_panel',
    reasonPt: 'Componente intacto com área contínua suficiente para moldes principais.',
    reasonEn: 'Intact component with continuous usable area suitable for main structural pattern pieces.',
  };
}

/**
 * Parses localized damage clues from user notes (PT-PT and EN) and maps them ONLY to
 * the specific garment component(s) mentioned — NEVER penalizing unrelated intact panels.
 */
export function parseLocalizedDamageFromNotes(params: {
  visibleDamage?: string;
  stains?: string;
  availableSections: Array<{ sectionType: string; widthCm: number; lengthCm: number }>;
}): Record<string, DamageRegion[]> {
  const combined = `${params.visibleDamage ?? ''} ${params.stains ?? ''}`.trim().toLowerCase();
  const result: Record<string, DamageRegion[]> = {};
  if (!combined) return result;

  const isHole = /\b(furo|buraco|rasg[aã]o|rasgado|hole|rip|tear|torn|cut)\b/i.test(combined);
  const isStain = /\b(mancha|n[oó]doa|stain|bleach|descolor|ink|tinta|amarel)\b/i.test(combined);
  const isWorn = /\b(desgast|pu[ií]d|co[cç]ad|worn|fray|thin|faded|threadbare)\b/i.test(combined);
  const kind: DamageRegion['kind'] = isHole ? 'hole' : isStain ? 'stain' : isWorn ? 'worn' : 'hole';

  const makeRegion = (
    sec: { sectionType: string; widthCm: number; lengthCm: number },
    zone: 'center' | 'top' | 'bottom' | 'left' | 'right' | 'full',
    label: string,
  ): DamageRegion => {
    const w = sec.widthCm;
    const h = sec.lengthCm;
    if (zone === 'full') {
      return {
        id: `note_dmg_${sec.sectionType}`,
        kind,
        locationLabel: label,
        xCm: 0,
        yCm: 0,
        widthCm: w,
        heightCm: h,
        shape: 'rect',
      };
    }
    const dw = Math.max(6, Math.round(w * (zone === 'center' ? 0.34 : 0.42)));
    const dh = Math.max(6, Math.round(h * (zone === 'bottom' || zone === 'top' ? 0.28 : 0.32)));
    const xCm =
      zone === 'left'
        ? 2
        : zone === 'right'
          ? Math.max(2, w - dw - 2)
          : Math.max(2, Math.round((w - dw) / 2));
    const yCm =
      zone === 'top'
        ? 2
        : zone === 'bottom'
          ? Math.max(2, h - dh - 2)
          : Math.max(2, Math.round((h - dh) / 2));
    return {
      id: `note_dmg_${sec.sectionType}_${zone}`,
      kind,
      locationLabel: label,
      xCm,
      yCm,
      widthCm: Math.min(w - 2, dw),
      heightCm: Math.min(h - 2, dh),
      shape: kind === 'hole' || kind === 'stain' ? 'ellipse' : 'rect',
    };
  };

  const zone: 'center' | 'top' | 'bottom' | 'left' | 'right' =
    /\b(bainha|fundo|baixo|inferior|hem|bottom|lower|joelho|knee)\b/i.test(combined)
      ? 'bottom'
      : /\b(ombro|cima|superior|decote|axila|collar|shoulder|top|upper|armpit|underarm)\b/i.test(combined)
        ? 'top'
        : /\b(esquerd|left)\b/i.test(combined)
          ? 'left'
          : /\b(direit|right)\b/i.test(combined)
            ? 'right'
            : 'center';

  const targets: string[] = [];
  const mentionsLeftSleeve = /(manga\s+esquerd|left\s+sleeve)/i.test(combined);
  const mentionsRightSleeve = /(manga\s+direit|right\s+sleeve)/i.test(combined);
  const mentionsBothSleeves = /\b(mangas|sleeves|manga|sleeve)\b/i.test(combined) && !mentionsLeftSleeve && !mentionsRightSleeve;
  const mentionsFront = /\b(frente|frontal|peito|barriga|front|chest)\b/i.test(combined);
  const mentionsBack = /\b(costas|traseir|back)\b/i.test(combined);
  const mentionsCollar = /\b(gola|colarinho|decote|neckband|collar)\b/i.test(combined);
  const mentionsPocket = /\b(bolso|pocket)\b/i.test(combined);
  const mentionsLeg = /\b(perna|joelho|cal[cç]a|leg|knee|thigh|crotch|entreperna)\b/i.test(combined);

  for (const sec of params.availableSections) {
    const s = sec.sectionType.toLowerCase();
    if (mentionsLeftSleeve && s === 'sleeve_left') targets.push(sec.sectionType);
    if (mentionsRightSleeve && s === 'sleeve_right') targets.push(sec.sectionType);
    if (mentionsBothSleeves && s.includes('sleeve')) targets.push(sec.sectionType);
    if (mentionsFront && (s.includes('front') || s === 'main_front')) targets.push(sec.sectionType);
    if (mentionsBack && (s.includes('back') || s === 'main_back')) targets.push(sec.sectionType);
    if (mentionsCollar && (s.includes('collar') || s.includes('neck'))) targets.push(sec.sectionType);
    if (mentionsPocket && s.includes('pocket')) targets.push(sec.sectionType);
    if (mentionsLeg && s.includes('leg')) {
      if (/\b(esquerd|left)\b/i.test(combined) && s.includes('left')) targets.push(sec.sectionType);
      else if (/\b(direit|right)\b/i.test(combined) && s.includes('right')) targets.push(sec.sectionType);
      else if (!/\b(esquerd|left|direit|right)\b/i.test(combined) && s.includes('front_leg')) targets.push(sec.sectionType);
    }
  }

  for (const secType of new Set(targets)) {
    const sec = params.availableSections.find((a) => a.sectionType === secType);
    if (!sec) continue;
    const isSevere = /\b(inutiliz|destru|rasgada|grande|enorme|unusable|ruined|destroyed)\b/i.test(combined);
    result[secType] = [
      makeRegion(
        sec,
        isSevere ? 'full' : zone,
        params.visibleDamage?.trim() || params.stains?.trim() || 'Dano localizado',
      ),
    ];
  }

  return result;
}

/**
 * Recalculates a single RecoveredPanel's full geometric contours, dismantling loss,
 * damage exclusion, connected usable subregions, final usable cutting area, and
 * 4-tier usability classification (synchronized with legacy `usability` field).
 */
export function recalculateRecoveredPanel(
  panel: RecoveredPanel,
  overrides?: {
    lengthCm?: number;
    widthCm?: number;
    damagePercent?: number;
    damageRegions?: DamageRegion[];
    usabilityClassification?: PanelUsabilityClassification;
    userOverriddenUsability?: boolean;
    provenance?: RecoveredPanel['provenance'];
    confirmedDisassembled?: boolean;
    language?: Language;
  },
): RecoveredPanel {
  const lengthCm = Math.max(1, overrides?.lengthCm ?? panel.lengthCm);
  const widthCm = Math.max(1, overrides?.widthCm ?? panel.widthCm);
  const damageRegions = overrides?.damageRegions ?? panel.damageRegions ?? [];
  const provenance = overrides?.provenance ?? panel.provenance;
  const userOverridden = overrides?.userOverriddenUsability ?? panel.userOverriddenUsability;
  const explicitOverride =
    overrides?.usabilityClassification ??
    (userOverridden ? panel.usabilityClassification : undefined);

  const geometryProvenance: PanelGeometry['geometryProvenance'] =
    provenance === 'physically_measured'
      ? 'physically_measured_contour'
      : damageRegions.length > 0 || userOverridden
        ? 'user_marked'
        : 'estimated_template';

  const { geometry } = buildPanelGeometry({
    widthCm,
    lengthCm,
    shape: panel.shape,
    sectionType: panel.sectionType,
    fabricType: panel.material,
    stretch: panel.stretch,
    damageRegions,
    damagePercent: damageRegions.length > 0 ? 0 : overrides?.damagePercent ?? panel.damagePercent,
    geometryProvenance,
  });

  // Compute honest localized damage percent from geometry when damage regions exist
  const effectiveDamagePercent =
    damageRegions.length > 0 && geometry.netContourAreaCm2 > 0
      ? Math.min(100, Math.round((geometry.excludedDamageAreaCm2 / geometry.netContourAreaCm2) * 100))
      : Math.min(100, Math.max(0, overrides?.damagePercent ?? panel.damagePercent));

  const { classification, reasonPt, reasonEn } = classifyPanelUsability({
    sectionType: panel.sectionType,
    geometry,
    damagePercent: effectiveDamagePercent,
    explicitOverride,
    language: overrides?.language,
  });

  const grossAreaCm2 = geometry.outerContourAreaCm2;
  const remainingAfterDismantlingCm2 = geometry.netContourAreaCm2;
  const dismantlingLossCm2 = geometry.dismantlingLossAreaCm2;
  const excludedDamageAreaCm2 = geometry.excludedDamageAreaCm2;

  let usableAreaCm2 = 0;
  let cuttingLossCm2 = 0;

  if (classification !== 'unusable') {
    const rawSubregionArea = geometry.usableSubregionTotalAreaCm2;
    cuttingLossCm2 = Math.round(rawSubregionArea * PANEL_CUTTING_SHAPING_ALLOWANCE_RATIO);
    usableAreaCm2 = Math.max(0, rawSubregionArea - cuttingLossCm2);
  } else {
    usableAreaCm2 = 0;
    cuttingLossCm2 = 0;
  }

  return {
    ...panel,
    lengthCm,
    widthCm,
    grossAreaCm2,
    remainingAfterDismantlingCm2,
    dismantlingLossCm2,
    excludedDamageAreaCm2,
    cuttingLossCm2,
    usableAreaCm2,
    damagePercent: effectiveDamagePercent,
    damageRegions,
    geometry:
      classification === 'unusable'
        ? { ...geometry, usableSubregions: [], usableSubregionTotalAreaCm2: 0 }
        : geometry,
    usabilityClassification: classification,
    usability: mapUsabilityClassificationToLegacy(classification),
    usabilityReasonPt: reasonPt,
    usabilityReasonEn: reasonEn,
    userOverriddenUsability: Boolean(userOverridden || overrides?.usabilityClassification),
    physicallyMeasured: provenance === 'physically_measured',
    provenance,
    confirmedDisassembled: overrides?.confirmedDisassembled ?? panel.confirmedDisassembled,
  };
}

/**
 * Ensures any RecoveredPanel (including legacy/test objects constructed without `geometry`)
 * has an up-to-date PanelGeometry ready for geometric cutting optimization.
 */
export function ensurePanelGeometry(panel: RecoveredPanel): PanelGeometry {
  if (panel.geometry && panel.geometry.outerContour.length >= 3) {
    return panel.geometry;
  }
  const { geometry } = buildPanelGeometry({
    widthCm: panel.widthCm,
    lengthCm: panel.lengthCm,
    shape: panel.shape,
    sectionType: panel.sectionType,
    fabricType: panel.material,
    stretch: panel.stretch,
    damageRegions: panel.damageRegions,
    damagePercent: panel.damageRegions && panel.damageRegions.length > 0 ? 0 : panel.damagePercent,
    geometryProvenance:
      panel.provenance === 'physically_measured' ? 'physically_measured_contour' : 'estimated_template',
  });
  return geometry;
}

/**
 * Creates a convenient quick localized damage region on a panel by human-friendly zone.
 */
export function createQuickDamageRegion(params: {
  panelWidthCm: number;
  panelLengthCm: number;
  zone: 'center' | 'top' | 'bottom' | 'left' | 'right';
  kind: DamageRegion['kind'];
  label?: string;
}): DamageRegion {
  const w = Math.max(4, params.panelWidthCm);
  const h = Math.max(4, params.panelLengthCm);
  const dw = Math.max(4, Math.min(w * 0.45, Math.round(w * 0.28)));
  const dh = Math.max(4, Math.min(h * 0.45, Math.round(h * 0.24)));

  const xCm =
    params.zone === 'left'
      ? Math.min(2, w * 0.1)
      : params.zone === 'right'
        ? Math.max(0, w - dw - 2)
        : Math.max(0, Math.round((w - dw) / 2));
  const yCm =
    params.zone === 'top'
      ? Math.min(2, h * 0.1)
      : params.zone === 'bottom'
        ? Math.max(0, h - dh - 2)
        : Math.max(0, Math.round((h - dh) / 2));

  const zoneLabels: Record<typeof params.zone, string> = {
    center: 'Centro',
    top: 'Zona superior',
    bottom: 'Zona inferior',
    left: 'Lado esquerdo',
    right: 'Lado direito',
  };

  return {
    id: `dmg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: params.kind,
    locationLabel: params.label ?? zoneLabels[params.zone],
    xCm: Number(xCm.toFixed(1)),
    yCm: Number(yCm.toFixed(1)),
    widthCm: Number(dw.toFixed(1)),
    heightCm: Number(dh.toFixed(1)),
    shape: params.kind === 'hole' || params.kind === 'stain' ? 'ellipse' : 'rect',
  };
}
