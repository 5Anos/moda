import type {
  AtelierApprovalRecord,
  CuttingPlacement,
  FabricType,
  FeasibilityReport,
  FeasibilityStatus,
  Language,
  PanelCuttingLayout,
  PanelGeometry,
  PatternPiece,
  RecoveredPanel,
  StretchLevel,
  UnplacedPiece,
  ValidationStage,
} from '../types/studio';
import { STANDARD_SEAM_ALLOWANCE_CM, summarizeGarmentRecovery } from './textileRecovery';
import {
  classifyPatternPieceRole,
  ensurePanelGeometry,
  isRectContainedInPanelGeometry,
  normalizePanelUsability,
  pointInPolygon,
  rectIntersectsDamageRegion,
} from './panelGeometry';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  subregionId: string;
}

interface ExpandedPieceItem {
  piece: PatternPiece;
  role: 'structural_panel' | 'small_detail';
  instanceIndex: number;
  effectiveW: number;
  effectiveH: number;
}

const STRETCH_RANK: Record<StretchLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

function isMaterialCompatible(panelMaterial: FabricType, requiredMaterial: FabricType): boolean {
  if (panelMaterial === requiredMaterial) return true;
  if (requiredMaterial === 'mixed' || requiredMaterial === 'unknown') return true;
  return false;
}

function rectsOverlap(
  a: { xCm: number; yCm: number; widthCm: number; heightCm: number },
  b: { xCm: number; yCm: number; widthCm: number; heightCm: number },
  eps = 0.05,
): boolean {
  const ox = a.xCm + eps < b.xCm + b.widthCm && b.xCm + eps < a.xCm + a.widthCm;
  const oy = a.yCm + eps < b.yCm + b.heightCm && b.yCm + eps < a.yCm + a.heightCm;
  return ox && oy;
}

/**
 * Independent geometric invariant validator:
 * Verifies:
 * 1. ZERO pairwise placement overlap (no double allocation of the same fabric region).
 * 2. Strict containment within panel outer bounds AND usable polygon contour (when present).
 * 3. ZERO overlap with any excluded localized damage region (holes, stains, tears).
 * 4. ZERO allocations on unusable panels and ZERO structural panels on details-only components.
 */
export function verifyPanelLayoutGeometry(layout: PanelCuttingLayout): {
  valid: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  const eps = 0.05;

  if (layout.usabilityClassification === 'unusable' && layout.placements.length > 0) {
    violations.push(`Unusable panel ${layout.panelName} must not contain any placements.`);
  }

  for (let i = 0; i < layout.placements.length; i++) {
    const a = layout.placements[i];
    if (a.widthCm <= 0 || a.heightCm <= 0) {
      violations.push(`Placement ${a.pieceName} has non-positive dimensions.`);
    }
    if (a.xCm < -eps || a.yCm < -eps) {
      violations.push(`Placement ${a.pieceName} starts outside panel origin.`);
    }
    if (
      a.xCm + a.widthCm > layout.panelWidthCm + eps ||
      a.yCm + a.heightCm > layout.panelHeightCm + eps
    ) {
      violations.push(
        `Placement ${a.pieceName} overflows panel bounds (${layout.panelWidthCm}×${layout.panelHeightCm} cm).`,
      );
    }

    if (
      layout.usabilityClassification === 'details_only' &&
      a.componentRole === 'structural_panel'
    ) {
      violations.push(
        `Structural pattern piece ${a.pieceName} cannot be allocated onto details-only component ${layout.panelName}.`,
      );
    }

    // Verify containment inside usable polygon contour across full perimeter + interior grid (2.5 cm step)
    if (layout.usableContour && layout.usableContour.length >= 3) {
      const margin = 0.1;
      const x0 = a.xCm + margin;
      const y0 = a.yCm + margin;
      const x1 = Math.max(x0, a.xCm + a.widthCm - margin);
      const y1 = Math.max(y0, a.yCm + a.heightCm - margin);
      const stepX = Math.max(1.5, Math.min(2.5, (x1 - x0) / 4 || 2.5));
      const stepY = Math.max(1.5, Math.min(2.5, (y1 - y0) / 4 || 2.5));

      let outsideFound = false;
      const xs: number[] = [];
      for (let x = x0; x < x1; x += stepX) xs.push(x);
      xs.push(x1);
      const ys: number[] = [];
      for (let y = y0; y < y1; y += stepY) ys.push(y);
      ys.push(y1);

      for (let yi = 0; yi < ys.length && !outsideFound; yi++) {
        for (let xi = 0; xi < xs.length; xi++) {
          if (!pointInPolygon({ x: xs[xi], y: ys[yi] }, layout.usableContour)) {
            violations.push(
              `Placement ${a.pieceName} extends outside usable contour of panel ${layout.panelName} at (${xs[xi].toFixed(1)}, ${ys[yi].toFixed(1)}) cm.`,
            );
            outsideFound = true;
            break;
          }
        }
      }
    }

    // Verify ZERO intersection with excluded damage regions
    if (layout.damageExclusions && layout.damageExclusions.length > 0) {
      for (const dmg of layout.damageExclusions) {
        if (
          rectIntersectsDamageRegion(
            { xCm: a.xCm, yCm: a.yCm, widthCm: a.widthCm, heightCm: a.heightCm },
            dmg,
            0.25,
          )
        ) {
          violations.push(
            `Placement ${a.pieceName} overlaps excluded damage region (${dmg.locationLabel}) on panel ${layout.panelName}.`,
          );
        }
      }
    }

    // Verify ZERO pairwise overlap with any other placement on the same panel
    for (let j = i + 1; j < layout.placements.length; j++) {
      const b = layout.placements[j];
      if (rectsOverlap(a, b, eps)) {
        violations.push(
          `Overlap detected between ${a.pieceName} and ${b.pieceName} on panel ${layout.panelName}.`,
        );
      }
    }
  }

  return { valid: violations.length === 0, violations };
}

/**
 * Seeds candidate free rectangles from each connected usable subregion of a panel,
 * splitting cleanly around any localized damage regions so placements NEVER bridge holes.
 */
function buildInitialFreeRects(geometry: PanelGeometry): Rect[] {
  const rects: Rect[] = [];

  for (const sub of geometry.usableSubregions) {
    // Seed with the subregion's largest guaranteed valid inscribed rectangle
    if (sub.maxInscribedRect.widthCm >= 4 && sub.maxInscribedRect.heightCm >= 4) {
      rects.push({
        x: sub.maxInscribedRect.xCm,
        y: sub.maxInscribedRect.yCm,
        w: sub.maxInscribedRect.widthCm,
        h: sub.maxInscribedRect.heightCm,
        subregionId: sub.id,
      });
    }

    // Also include the subregion's full bounding box split around damage exclusions so
    // L-shaped or non-convex valid regions around a corner stain can still place a second piece!
    const b = sub.bounds;
    if (b.widthCm >= 4 && b.heightCm >= 4) {
      let pieces: Rect[] = [{ x: b.xCm, y: b.yCm, w: b.widthCm, h: b.heightCm, subregionId: sub.id }];
      for (const dmg of geometry.damageExclusions) {
        const pad = 0.5;
        const dx0 = dmg.xCm - pad;
        const dy0 = dmg.yCm - pad;
        const dx1 = dmg.xCm + dmg.widthCm + pad;
        const dy1 = dmg.yCm + dmg.heightCm + pad;
        const next: Rect[] = [];
        for (const r of pieces) {
          const rx1 = r.x + r.w;
          const ry1 = r.y + r.h;
          const intersects = r.x < dx1 && rx1 > dx0 && r.y < dy1 && ry1 > dy0;
          if (!intersects) {
            next.push(r);
            continue;
          }
          if (dx0 > r.x + 3) next.push({ x: r.x, y: r.y, w: dx0 - r.x, h: r.h, subregionId: sub.id });
          if (dx1 < rx1 - 3) next.push({ x: dx1, y: r.y, w: rx1 - dx1, h: r.h, subregionId: sub.id });
          if (dy0 > r.y + 3) next.push({ x: r.x, y: r.y, w: r.w, h: dy0 - r.y, subregionId: sub.id });
          if (dy1 < ry1 - 3) next.push({ x: r.x, y: dy1, w: r.w, h: ry1 - dy1, subregionId: sub.id });
        }
        pieces = next;
      }
      for (const p of pieces) {
        if (p.w >= 4 && p.h >= 4) rects.push(p);
      }
    }
  }

  return pruneContainedRects(rects);
}

/**
 * Removes redundant free rectangles that are completely contained inside another free rectangle
 * within the same subregion.
 */
function pruneContainedRects(rects: Rect[]): Rect[] {
  const filtered = rects.filter((r) => r.w >= 4 && r.h >= 4);
  const kept: Rect[] = [];
  for (let i = 0; i < filtered.length; i++) {
    const a = filtered[i];
    let contained = false;
    for (let j = 0; j < filtered.length; j++) {
      if (i === j) continue;
      const b = filtered[j];
      if (
        a.subregionId === b.subregionId &&
        a.x >= b.x - 0.05 &&
        a.y >= b.y - 0.05 &&
        a.x + a.w <= b.x + b.w + 0.05 &&
        a.y + a.h <= b.y + b.h + 0.05
      ) {
        if (
          Math.abs(a.x - b.x) < 0.05 &&
          Math.abs(a.y - b.y) < 0.05 &&
          Math.abs(a.w - b.w) < 0.05 &&
          Math.abs(a.h - b.h) < 0.05 &&
          i < j
        ) {
          continue;
        }
        contained = true;
        break;
      }
    }
    if (!contained) kept.push(a);
  }
  return kept;
}

/**
 * MaxRects subtraction: splits every free rectangle intersecting a placed rectangle
 * so NO region of a panel can ever be allocated twice.
 */
function subtractPlacedRectFromFreeList(
  freeRects: Rect[],
  placed: { xCm: number; yCm: number; widthCm: number; heightCm: number },
): Rect[] {
  const px0 = placed.xCm;
  const py0 = placed.yCm;
  const px1 = placed.xCm + placed.widthCm;
  const py1 = placed.yCm + placed.heightCm;

  const next: Rect[] = [];
  for (const r of freeRects) {
    const rx1 = r.x + r.w;
    const ry1 = r.y + r.h;
    const overlaps = r.x < px1 - 0.05 && rx1 > px0 + 0.05 && r.y < py1 - 0.05 && ry1 > py0 + 0.05;
    if (!overlaps) {
      next.push(r);
      continue;
    }
    if (px0 > r.x + 0.5) {
      next.push({ x: r.x, y: r.y, w: px0 - r.x, h: r.h, subregionId: r.subregionId });
    }
    if (px1 < rx1 - 0.5) {
      next.push({ x: px1, y: r.y, w: rx1 - px1, h: r.h, subregionId: r.subregionId });
    }
    if (py0 > r.y + 0.5) {
      next.push({ x: r.x, y: r.y, w: r.w, h: py0 - r.y, subregionId: r.subregionId });
    }
    if (py1 < ry1 - 0.5) {
      next.push({ x: r.x, y: py1, w: r.w, h: ry1 - py1, subregionId: r.subregionId });
    }
  }
  return pruneContainedRects(next);
}

/**
 * Finds a valid interior placement for `(w, h)` inside candidate free rect `r`
 * that passes BOTH polygon contour + damage exclusion (`isRectContainedInPanelGeometry`)
 * AND zero overlap with existing placements on the same panel.
 */
function findValidPositionInFreeRect(
  r: Rect,
  w: number,
  h: number,
  geometry: PanelGeometry,
  existingPlacements: CuttingPlacement[],
): { xCm: number; yCm: number; subregionId: string } | null {
  if (w > r.w + 0.05 || h > r.h + 0.05) return null;

  const maxX = r.x + Math.max(0, r.w - w);
  const maxY = r.y + Math.max(0, r.h - h);
  const midX = r.x + Math.max(0, (r.w - w) / 2);
  const midY = r.y + Math.max(0, (r.h - h) / 2);

  // Try deterministic anchor points first (fast path): top-left, centered-x, bottom-left, top-right, center
  const candidatePositions: Array<{ x: number; y: number }> = [
    { x: r.x, y: r.y },
    { x: midX, y: r.y },
    { x: r.x, y: maxY },
    { x: midX, y: maxY },
    { x: maxX, y: r.y },
    { x: midX, y: midY },
  ];

  // If the panel contour is non-rectangular (tapered/curved bodice or leg), also scan interior offsets
  const extraXStep = Math.max(2, (maxX - r.x) / 4);
  const extraYStep = Math.max(2, (maxY - r.y) / 4);
  if (maxX - r.x >= 2 || maxY - r.y >= 2) {
    for (let y = r.y; y <= maxY + 0.01; y += extraYStep) {
      for (let x = r.x; x <= maxX + 0.01; x += extraXStep) {
        candidatePositions.push({ x: Math.min(maxX, x), y: Math.min(maxY, y) });
      }
    }
  }

  for (const pos of candidatePositions) {
    const candidate = {
      xCm: Number(pos.x.toFixed(1)),
      yCm: Number(pos.y.toFixed(1)),
      widthCm: Number(w.toFixed(1)),
      heightCm: Number(h.toFixed(1)),
    };

    if (existingPlacements.some((pl) => rectsOverlap(candidate, pl, 0.05))) {
      continue;
    }

    const check = isRectContainedInPanelGeometry(candidate, geometry);
    if (check.valid) {
      return {
        xCm: candidate.xCm,
        yCm: candidate.yCm,
        subregionId: check.subregionId ?? r.subregionId,
      };
    }
  }

  return null;
}

/**
 * Packs compatible pattern pieces into a single recovered fabric panel's real usable subregions.
 * Enforces:
 * - Zero allocation on `unusable` panels.
 * - `details_only` panels accept ONLY `small_detail` pattern pieces (never structural pieces).
 * - Exact polygon contour & damage-region exclusion via `isRectContainedInPanelGeometry`.
 * - Strict grain-line & stretch direction rotation locks.
 * - Zero double allocation via MaxRects subtraction + explicit overlap checks.
 */
function packPiecesIntoPanel(
  panel: RecoveredPanel,
  geometry: PanelGeometry,
  piecesToPlace: ExpandedPieceItem[],
): {
  placements: CuttingPlacement[];
  remainingPieces: ExpandedPieceItem[];
  usedAreaCm2: number;
  effectivePanelWidth: number;
  effectivePanelHeight: number;
} {
  const tier = normalizePanelUsability(panel);
  const largestSub = geometry.usableSubregions[0];
  const effectivePanelWidth = largestSub ? Math.round(largestSub.maxInscribedRect.widthCm) : 0;
  const effectivePanelHeight = largestSub ? Math.round(largestSub.maxInscribedRect.heightCm) : 0;

  if (tier === 'unusable' || geometry.usableSubregions.length === 0) {
    return {
      placements: [],
      remainingPieces: [...piecesToPlace],
      usedAreaCm2: 0,
      effectivePanelWidth: 0,
      effectivePanelHeight: 0,
    };
  }

  let freeRects = buildInitialFreeRects(geometry);
  const placements: CuttingPlacement[] = [];
  const remainingPieces: ExpandedPieceItem[] = [];
  let usedAreaCm2 = 0;

  const sorted = [...piecesToPlace].sort(
    (a, b) => b.effectiveW * b.effectiveH - a.effectiveW * a.effectiveH,
  );

  for (const item of sorted) {
    // STRICT ROLE GATING: details_only components can NEVER supply structural pattern pieces!
    if (tier === 'details_only' && item.role === 'structural_panel') {
      remainingPieces.push(item);
      continue;
    }

    // Reject placement if piece requires higher stretch than this panel provides
    if (
      item.piece.stretchRequired !== 'none' &&
      STRETCH_RANK[panel.stretch] < STRETCH_RANK[item.piece.stretchRequired]
    ) {
      remainingPieces.push(item);
      continue;
    }

    // Strict grain & stretch direction rotation enforcement
    const allowRotation =
      !item.piece.grainLocked &&
      !panel.rotationRestricted &&
      panel.grainDirection !== 'knit_course' &&
      panel.stretchDirection !== 'crosswise' &&
      panel.stretchDirection !== 'lengthwise';

    let bestPlacement: {
      xCm: number;
      yCm: number;
      widthCm: number;
      heightCm: number;
      rotated: boolean;
      subregionId: string;
      waste: number;
    } | null = null;

    for (const r of freeRects) {
      // Orientation 1: unrotated
      if (item.effectiveW <= r.w + 0.05 && item.effectiveH <= r.h + 0.05) {
        const pos = findValidPositionInFreeRect(
          r,
          item.effectiveW,
          item.effectiveH,
          geometry,
          placements,
        );
        if (pos) {
          const waste = r.w * r.h - item.effectiveW * item.effectiveH;
          if (!bestPlacement || waste < bestPlacement.waste) {
            bestPlacement = {
              xCm: pos.xCm,
              yCm: pos.yCm,
              widthCm: item.effectiveW,
              heightCm: item.effectiveH,
              rotated: false,
              subregionId: pos.subregionId,
              waste,
            };
          }
        }
      }

      // Orientation 2: 90-degree rotated (ONLY if grain & stretch permit)
      if (allowRotation && item.effectiveH <= r.w + 0.05 && item.effectiveW <= r.h + 0.05) {
        const pos = findValidPositionInFreeRect(
          r,
          item.effectiveH,
          item.effectiveW,
          geometry,
          placements,
        );
        if (pos) {
          const waste = r.w * r.h - item.effectiveW * item.effectiveH;
          if (!bestPlacement || waste < bestPlacement.waste) {
            bestPlacement = {
              xCm: pos.xCm,
              yCm: pos.yCm,
              widthCm: item.effectiveH,
              heightCm: item.effectiveW,
              rotated: true,
              subregionId: pos.subregionId,
              waste,
            };
          }
        }
      }
    }

    if (!bestPlacement) {
      remainingPieces.push(item);
      continue;
    }

    const placedRecord: CuttingPlacement = {
      pieceId: item.piece.id,
      pieceName: item.piece.name,
      instanceIndex: item.instanceIndex,
      panelId: panel.id,
      panelName: panel.name,
      garmentName: panel.garmentName,
      subregionId: bestPlacement.subregionId,
      componentRole: item.role,
      xCm: bestPlacement.xCm,
      yCm: bestPlacement.yCm,
      widthCm: Number(bestPlacement.widthCm.toFixed(1)),
      heightCm: Number(bestPlacement.heightCm.toFixed(1)),
      rotated: bestPlacement.rotated,
      colorHex: panel.colorHex,
    };

    placements.push(placedRecord);
    usedAreaCm2 += Math.round(placedRecord.widthCm * placedRecord.heightCm);

    // Subtract placed piece from all free rects so this fabric area can NEVER be allocated again
    freeRects = subtractPlacedRectFromFreeList(freeRects, placedRecord);
  }

  return {
    placements,
    remainingPieces,
    usedAreaCm2,
    effectivePanelWidth,
    effectivePanelHeight,
  };
}

/**
 * Smart Fabric Optimizer + Real Panel-Geometry Feasibility Engine.
 * - Deduplicates panels by ID (zero double counting).
 * - Excludes `unusable` panels completely (zero allocation, zero usable area).
 * - Enforces strict separation between `full_panel`/`partial_use` structural cloth and `details_only` trims.
 * - Validates placements against actual polygon contours, localized damage exclusions, and connected subregions.
 * - Enforces grain-line locks, stretch direction locks, and zero double allocation.
 * - NEVER declares `production_ready` without physically measured panels + zero unplaced pieces +
 *   zero compatibility issues + verified professional `AtelierApprovalRecord`.
 */
export function runSmartFabricOptimization(params: {
  patternPieces: PatternPiece[];
  availablePanels: RecoveredPanel[];
  additionalMaterials?: string[];
  /** Verified server-issued professional atelier approval record (partner or admin ONLY) */
  atelierApproval?: AtelierApprovalRecord;
  /** @deprecated Ignored for production_ready unless backed by a verified AtelierApprovalRecord */
  atelierValidated?: boolean;
  language?: Language;
}): FeasibilityReport {
  const isEn = params.language === 'en';

  // Deduplicate panels by ID so no panel can ever be counted or allocated twice
  const seenPanelIds = new Set<string>();
  const uniquePanels: RecoveredPanel[] = [];
  for (const p of params.availablePanels) {
    if (seenPanelIds.has(p.id)) continue;
    seenPanelIds.add(p.id);
    uniquePanels.push(p);
  }

  const recoverySummary = summarizeGarmentRecovery(uniquePanels);

  const usablePanels = uniquePanels.filter(
    (p) => normalizePanelUsability(p) !== 'unusable' && p.usableAreaCm2 > 0,
  );
  const structuralPanels = usablePanels.filter((p) => {
    const t = normalizePanelUsability(p);
    return t === 'full_panel' || t === 'partial_use';
  });
  const detailPanels = usablePanels.filter(
    (p) => normalizePanelUsability(p) === 'details_only',
  );

  const missingPatternDimensionWarnings: string[] = [];
  const expandedPieces: ExpandedPieceItem[] = [];

  for (const piece of params.patternPieces) {
    if (
      piece.widthCm === null ||
      piece.heightCm === null ||
      !Number.isFinite(piece.widthCm) ||
      !Number.isFinite(piece.heightCm) ||
      piece.widthCm <= 0 ||
      piece.heightCm <= 0
    ) {
      missingPatternDimensionWarnings.push(
        isEn
          ? `Pattern piece "${piece.name}" has missing width/height dimensions (cm) and cannot be nested automatically.`
          : `A peça de molde "${piece.name}" não tem dimensões (largura/altura em cm) e não pode ser aninhada automaticamente.`,
      );
      continue;
    }

    const sa =
      piece.seamAllowanceCm !== null &&
      Number.isFinite(piece.seamAllowanceCm) &&
      piece.seamAllowanceCm >= 0
        ? piece.seamAllowanceCm
        : STANDARD_SEAM_ALLOWANCE_CM;
    const effectiveW = Number((piece.widthCm + sa * 2).toFixed(1));
    const effectiveH = Number((piece.heightCm + sa * 2).toFixed(1));
    const qty = Math.max(1, Math.round(piece.quantity));
    const role = classifyPatternPieceRole(piece);

    for (let i = 1; i <= qty; i++) {
      expandedPieces.push({ piece, role, instanceIndex: i, effectiveW, effectiveH });
    }
  }

  const totalRequiredAreaCm2 = expandedPieces.reduce(
    (sum, item) => sum + Math.round(item.effectiveW * item.effectiveH),
    0,
  );

  const fullPanelAvailableAreaCm2 = recoverySummary.fullPanelUsableAreaCm2;
  const detailsOnlyAvailableAreaCm2 = recoverySummary.detailsOnlyUsableAreaCm2;
  const totalAvailableAreaCm2 = fullPanelAvailableAreaCm2;

  const materialCompatibilityIssues: string[] = [];
  for (const piece of params.patternPieces) {
    const role = classifyPatternPieceRole(piece);
    const eligiblePool = role === 'structural_panel' ? structuralPanels : usablePanels;
    const matchingPanels = eligiblePool.filter(
      (p) =>
        p.garmentId === piece.sourceGarmentId ||
        isMaterialCompatible(p.material, piece.requiredMaterial),
    );
    if (matchingPanels.length === 0) {
      materialCompatibilityIssues.push(
        role === 'structural_panel'
          ? isEn
            ? `No structural ${piece.requiredMaterial} panel (full/partial) is available for "${piece.name}" (details-only and unusable components are excluded).`
            : `Nenhum painel estrutural disponível de ${piece.requiredMaterial} (aproveitável/parcial) para "${piece.name}" (componentes apenas para detalhes ou inutilizáveis foram excluídos).`
          : isEn
            ? `No available ${piece.requiredMaterial} panel matches detail piece "${piece.name}".`
            : `Nenhum painel disponível de ${piece.requiredMaterial} corresponde ao detalhe "${piece.name}".`,
      );
    } else if (
      piece.stretchRequired !== 'none' &&
      !matchingPanels.some((p) => STRETCH_RANK[p.stretch] >= STRETCH_RANK[piece.stretchRequired])
    ) {
      materialCompatibilityIssues.push(
        isEn
          ? `Piece "${piece.name}" requires ${piece.stretchRequired} stretch, but matched panels have lower elasticity.`
          : `A peça "${piece.name}" requer elasticidade (${piece.stretchRequired}), mas os painéis disponíveis têm menor elasticidade.`,
      );
    }
  }

  // Two-pass role-aware allocation:
  // Pass 1: Allocate small_detail pieces onto details_only panels FIRST (preserving structural cloth!)
  // Pass 2: Allocate remaining pieces (all structural_panel + any remaining small_detail) onto full_panel & partial_use panels
  let unallocated = [...expandedPieces];
  const panelLayouts: PanelCuttingLayout[] = [];
  let totalAllocatedAreaCm2 = 0;
  let allocatedFullPanelAreaCm2 = 0;
  let allocatedDetailsAreaCm2 = 0;

  const orderedStructural = [...structuralPanels].sort((a, b) => b.usableAreaCm2 - a.usableAreaCm2);
  const orderedDetails = [...detailPanels].sort((a, b) => b.usableAreaCm2 - a.usableAreaCm2);

  const allocateOnPanel = (panel: RecoveredPanel, roleFilter: 'details_only' | 'all') => {
    const tier = normalizePanelUsability(panel);
    const geometry = ensurePanelGeometry(panel);
    const candidates = unallocated.filter((item) => {
      if (roleFilter === 'details_only' && item.role !== 'small_detail') return false;
      if (tier === 'details_only' && item.role === 'structural_panel') return false;
      return (
        item.piece.sourceGarmentId === panel.garmentId ||
        isMaterialCompatible(panel.material, item.piece.requiredMaterial)
      );
    });

    candidates.sort((a, b) => {
      const aRolePref = a.role === 'structural_panel' ? 1 : 0;
      const bRolePref = b.role === 'structural_panel' ? 1 : 0;
      if (aRolePref !== bRolePref) return bRolePref - aRolePref;
      const aMatch = a.piece.sourceGarmentId === panel.garmentId ? 1 : 0;
      const bMatch = b.piece.sourceGarmentId === panel.garmentId ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      return b.effectiveW * b.effectiveH - a.effectiveW * a.effectiveH;
    });

    const packed =
      candidates.length > 0
        ? packPiecesIntoPanel(panel, geometry, candidates)
        : {
            placements: [] as CuttingPlacement[],
            remainingPieces: [] as ExpandedPieceItem[],
            usedAreaCm2: 0,
            effectivePanelWidth: geometry.usableSubregions[0]
              ? Math.round(geometry.usableSubregions[0].maxInscribedRect.widthCm)
              : 0,
            effectivePanelHeight: geometry.usableSubregions[0]
              ? Math.round(geometry.usableSubregions[0].maxInscribedRect.heightCm)
              : 0,
          };

    totalAllocatedAreaCm2 += packed.usedAreaCm2;
    if (tier === 'details_only') {
      allocatedDetailsAreaCm2 += packed.usedAreaCm2;
    } else {
      allocatedFullPanelAreaCm2 += packed.usedAreaCm2;
    }

    const placedKeys = new Set(
      packed.placements.map((pl) => `${pl.pieceId}::${pl.instanceIndex}`),
    );
    unallocated = unallocated.filter(
      (u) => !placedKeys.has(`${u.piece.id}::${u.instanceIndex}`),
    );

    const utilizationPercent =
      panel.usableAreaCm2 > 0
        ? Math.min(100, Math.round((packed.usedAreaCm2 / panel.usableAreaCm2) * 100))
        : 0;

    const shapeAllowanceCm =
      panel.shape === 'irregular'
        ? 2.5
        : panel.shape === 'curved'
          ? 2.0
          : panel.shape === 'trapezoid'
            ? 1.0
            : 0;

    panelLayouts.push({
      panelId: panel.id,
      panelName: panel.name,
      garmentName: panel.garmentName,
      material: panel.material,
      colorHex: panel.colorHex,
      usabilityClassification: tier,
      panelWidthCm: panel.widthCm,
      panelHeightCm: panel.lengthCm,
      effectiveWidthCm: packed.effectivePanelWidth,
      effectiveHeightCm: packed.effectivePanelHeight,
      grainDirection: panel.grainDirection,
      panelShape: panel.shape,
      curvedBoundaryAllowanceCm: shapeAllowanceCm,
      rotationRestricted:
        Boolean(panel.rotationRestricted) ||
        panel.grainDirection === 'knit_course' ||
        candidates.some((c) => c.piece.grainLocked),
      damagedZoneExcluded: geometry.damageExclusions.length > 0 || panel.damagePercent > 0,
      outerContour: geometry.outerContour,
      usableContour: geometry.usableContour,
      damageExclusions: geometry.damageExclusions,
      usableSubregionsCount: geometry.usableSubregions.length,
      geometryProvenance: geometry.geometryProvenance,
      geometryEngineNote: isEn
        ? '2D polygon contour & connected-subregion nesting with dismantling margins, localized damage exclusion, grain lock, and zero overlap.'
        : 'Aninhamento 2D em contorno poligonal e sub-regiões úteis conectadas, com margens de desmanche, exclusão de danos localizados, bloqueio de fio e sobreposição zero.',
      placements: packed.placements,
      usedAreaCm2: packed.usedAreaCm2,
      panelAreaCm2: panel.grossAreaCm2,
      utilizationPercent,
    });
  };

  for (const panel of orderedDetails) {
    allocateOnPanel(panel, 'details_only');
  }
  for (const panel of orderedStructural) {
    allocateOnPanel(panel, 'all');
  }

  // Sort panel layouts so active structural panels appear first for clean visual inspection
  panelLayouts.sort((a, b) => {
    const aActive = a.placements.length > 0 ? 1 : 0;
    const bActive = b.placements.length > 0 ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    return b.usedAreaCm2 - a.usedAreaCm2;
  });

  // Independent geometric assertion across every panel layout
  const geometryViolations: string[] = [];
  for (const layout of panelLayouts) {
    if (layout.placements.length > 0) {
      const check = verifyPanelLayoutGeometry(layout);
      if (!check.valid) {
        geometryViolations.push(...check.violations);
      }
    }
  }
  const geometryChecksPassed = geometryViolations.length === 0;

  const unplacedPieces: UnplacedPiece[] = unallocated.map((u) => ({
    pieceId: u.piece.id,
    pieceName: `${u.piece.name} (#${u.instanceIndex})`,
    requiredWidthCm: u.effectiveW,
    requiredHeightCm: u.effectiveH,
    requiredMaterial: u.piece.requiredMaterial,
    componentRole: u.role,
    reason:
      u.role === 'structural_panel'
        ? isEn
          ? `Requires a continuous intact subregion of ${u.effectiveW} × ${u.effectiveH} cm (with seam allowance) in a full/partial ${u.piece.requiredMaterial} panel; details-only and damaged zones cannot be used.`
          : `Requer uma sub-região contínua intacta de ${u.effectiveW} × ${u.effectiveH} cm (com margem de costura) num painel aproveitável/parcial de ${u.piece.requiredMaterial}; componentes apenas para detalhes e zonas danificadas não podem ser usados.`
        : isEn
          ? `Exceeds remaining usable subregions (${u.effectiveW} × ${u.effectiveH} cm with seam allowance) or grain/stretch constraints in available ${u.piece.requiredMaterial} panels.`
          : `Excede as sub-regiões úteis restantes (${u.effectiveW} × ${u.effectiveH} cm com margem de costura) ou restrições de fio/elasticidade nos painéis de ${u.piece.requiredMaterial}.`,
  }));

  const unplacedRatio =
    expandedPieces.length > 0 ? unplacedPieces.length / expandedPieces.length : 1;

  const unplacedRequiredAreaCm2 = unallocated.reduce(
    (sum, item) => sum + Math.round(item.effectiveW * item.effectiveH),
    0,
  );
  const unplacedAreaRatio =
    totalRequiredAreaCm2 > 0 ? unplacedRequiredAreaCm2 / totalRequiredAreaCm2 : 1;

  const structuralTotalCount = expandedPieces.filter(
    (item) => item.role === 'structural_panel',
  ).length;
  const unplacedStructuralCount = unallocated.filter(
    (item) => item.role === 'structural_panel',
  ).length;
  const unplacedStructuralRatio =
    structuralTotalCount > 0 ? unplacedStructuralCount / structuralTotalCount : 0;

  // Check physical measurement status on panels actually used (or usable panels if none placed)
  const usedPanelIds = new Set(
    panelLayouts.filter((l) => l.placements.length > 0).map((l) => l.panelId),
  );
  const relevantPanels =
    usedPanelIds.size > 0
      ? usablePanels.filter((p) => usedPanelIds.has(p.id))
      : usablePanels;

  const unmeasuredPanels = relevantPanels.filter((p) => p.provenance !== 'physically_measured');
  const allPanelsPhysicallyMeasured =
    relevantPanels.length > 0 && unmeasuredPanels.length === 0;
  const allStandardSizeEstimates =
    relevantPanels.length > 0 &&
    relevantPanels.every((p) => p.provenance === 'standard_size_estimate');

  const missingMeasurements = [
    ...missingPatternDimensionWarnings,
    ...unmeasuredPanels.map((p) =>
      isEn
        ? `Physical panel dimensions (L × W cm) for "${p.name}" (${p.garmentName})`
        : `Dimensões físicas (C × L cm) do painel "${p.name}" (${p.garmentName})`,
    ),
  ];

  // SECURITY & HONESTY RULE: production_ready requires an auditable professional AtelierApprovalRecord
  // issued by an authorized partner or admin — NEVER a plain customer-toggled boolean.
  const hasVerifiedAtelierApproval = Boolean(
    params.atelierApproval &&
      params.atelierApproval.approvedByUid &&
      params.atelierApproval.approvedAt &&
      (params.atelierApproval.approvedByRole === 'partner' ||
        params.atelierApproval.approvedByRole === 'admin'),
  );
  const atelierValidated = hasVerifiedAtelierApproval;

  // Strict, honest feasibility & validation stage classification
  let status: FeasibilityStatus;
  let validationStage: ValidationStage;

  if (
    params.patternPieces.length === 0 ||
    usablePanels.length === 0 ||
    !geometryChecksPassed
  ) {
    status = 'NOT_FEASIBLE';
    validationStage = 'not_feasible';
  } else if (missingPatternDimensionWarnings.length > 0) {
    status = 'MEASUREMENTS_REQUIRED';
    validationStage = 'measurements_required';
  } else if (
    unplacedRatio > 0.35 ||
    unplacedAreaRatio > 0.35 ||
    unplacedStructuralRatio > 0.35 ||
    (materialCompatibilityIssues.length > 0 && unplacedPieces.length > 0)
  ) {
    status = 'NOT_FEASIBLE';
    validationStage = 'not_feasible';
  } else if (unplacedPieces.length > 0) {
    status = 'FEASIBLE_WITH_ADDITIONAL_MATERIALS';
    validationStage = 'feasible_with_additional_materials';
  } else if (!allPanelsPhysicallyMeasured) {
    status = 'MEASUREMENTS_REQUIRED';
    validationStage = allStandardSizeEstimates ? 'standard_size_estimate' : 'measurements_required';
  } else if (materialCompatibilityIssues.length > 0) {
    status = 'REQUIRES_ATELIER_VALIDATION';
    validationStage = 'requires_atelier_validation';
  } else if (atelierValidated) {
    status = 'FEASIBLE';
    validationStage = 'production_ready';
  } else {
    status = 'FEASIBLE';
    validationStage = 'technically_evaluated';
  }

  const activePanels = panelLayouts.filter((l) => l.placements.length > 0);
  const activePanelsGrossArea = activePanels.reduce((s, l) => s + l.panelAreaCm2, 0);
  const cuttingLossAreaCm2 = Math.max(0, activePanelsGrossArea - totalAllocatedAreaCm2);
  const unallocatedFullPanelAreaCm2 = Math.max(0, fullPanelAvailableAreaCm2 - allocatedFullPanelAreaCm2);
  const unallocatedDetailsAreaCm2 = Math.max(0, detailsOnlyAvailableAreaCm2 - allocatedDetailsAreaCm2);
  const remainingUsableAreaCm2 = unallocatedFullPanelAreaCm2 + unallocatedDetailsAreaCm2;

  const utilizationPercent =
    activePanelsGrossArea > 0
      ? Math.min(100, Math.round((totalAllocatedAreaCm2 / activePanelsGrossArea) * 100))
      : 0;

  const technicalLimitations: string[] = [
    isEn
      ? 'Preliminary 2D polygon-contour & connected-subregion pattern check: curved armholes, darts, and physical seam distortions still require real pattern drafting before cutting.'
      : 'Avaliação 2D preliminar por contorno poligonal e sub-regiões úteis: cavas curvas, pinças e distorções reais do tecido continuam a exigir modelagem física antes do corte.',
    ...materialCompatibilityIssues,
    ...geometryViolations,
  ];

  if (missingPatternDimensionWarnings.length > 0) {
    technicalLimitations.push(
      isEn
        ? `${missingPatternDimensionWarnings.length} pattern piece(s) have omitted dimensions and were not fabricated.`
        : `${missingPatternDimensionWarnings.length} peça(s) de molde não têm dimensões definidas e não foram inventadas.`,
    );
  }
  if (!allPanelsPhysicallyMeasured) {
    technicalLimitations.push(
      isEn
        ? `${unmeasuredPanels.length} panel(s) rely on commercial size or garment estimates. Physically measure each recovered panel in centimeters before declaring technical feasibility.`
        : `${unmeasuredPanels.length} painel(éis) dependem de estimativa por tamanho comercial ou peça fechada. Meça fisicamente cada painel recuperado em centímetros antes de validar a confeção.`,
    );
  }
  if (unplacedPieces.length > 0) {
    technicalLimitations.push(
      isEn
        ? `${unplacedPieces.length} of ${expandedPieces.length} pattern piece(s) could not fit inside intact usable panel subregions without additional piecing or extra fabric.`
        : `${unplacedPieces.length} de ${expandedPieces.length} peça(s) de molde não cabem nas sub-regiões úteis intactas sem emendas adicionais ou tecido complementar.`,
    );
  }

  const recommendedModifications: string[] = [];
  if (missingPatternDimensionWarnings.length > 0 || !allPanelsPhysicallyMeasured) {
    recommendedModifications.push(
      isEn
        ? 'Measure the actual length and width of each usable panel after unpicking seams and mark any localized holes or stains.'
        : 'Meça o comprimento e a largura reais de cada painel útil após desmanchar as costuras e assinale eventuais furos ou manchas localizadas.',
    );
  }
  if (unplacedPieces.length > 0) {
    recommendedModifications.push(
      isEn
        ? 'Split wide skirt or bodice panels into vertical princess-seam sub-panels so they fit narrower recovered subregions.'
        : 'Divida painéis largos em recortes princesa verticais para encaixarem nas sub-regiões recuperadas mais estreitas.',
    );
    recommendedModifications.push(
      isEn
        ? 'Shorten garment hem by 8–12 cm or add a contrasting structural panel from an additional source piece.'
        : 'Encurte a bainha em 8–12 cm ou introduza um painel estrutural contrastante de outra peça de origem.',
    );
  } else {
    recommendedModifications.push(
      isEn
        ? 'Pre-press all recovered panels, verify grain lines with tailor chalk, and check curved pattern templates before cutting.'
        : 'Passe a ferro os painéis recuperados, marque o fio direito com giz de alfaiate e confirme os contornos curvos do molde antes de cortar.',
    );
  }

  const alternativeDesigns: string[] =
    status === 'NOT_FEASIBLE'
      ? isEn
        ? [
            'Structured patchwork bodice paired with a paneled midi wrap skirt',
            'Cropped tailored multi-texture top with contrasting detail trims',
            'Paneled corset or cropped blouse using only intact structural subregions',
          ]
        : [
            'Corpete estruturado em recortes combinado com saia midi transpassada',
            'Top estruturado multi-textura utilizando painéis principais e detalhes contrastantes',
            'Corset ou blusa curta em painéis aproveitando apenas as sub-regiões estruturais intactas',
          ]
      : [];

  const additionalMaterialsNeeded = [...(params.additionalMaterials ?? [])];
  if (
    (status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS' || status === 'NOT_FEASIBLE') &&
    unplacedPieces.length > 0
  ) {
    const missingAreaCm2 = unplacedPieces.reduce(
      (s, u) => s + Math.round(u.requiredWidthCm * u.requiredHeightCm),
      0,
    );
    additionalMaterialsNeeded.push(
      isEn
        ? `Supplementary fabric (~${Math.max(0.35, Number((missingAreaCm2 / 10000).toFixed(2)))} m²) for ${unplacedPieces.length} unplaced pattern piece(s)`
        : `Tecido complementar (~${Math.max(0.35, Number((missingAreaCm2 / 10000).toFixed(2)))} m²) para ${unplacedPieces.length} peça(s) de molde em falta`,
    );
  }

  const summary =
    status === 'FEASIBLE'
      ? atelierValidated
        ? isEn
          ? `All ${expandedPieces.length} pattern pieces fit physically measured panel subregions (${utilizationPercent}% efficiency) and have verified atelier approval.`
          : `Todas as ${expandedPieces.length} peças do molde encaixam nas sub-regiões dos painéis medidos fisicamente (${utilizationPercent}% de aproveitamento) e possuem validação verificada de ateliê.`
        : isEn
          ? `2D panel-contour check passed: all ${expandedPieces.length} pieces fit physically measured subregions (${utilizationPercent}% efficiency). Awaiting verified partner atelier sign-off.`
          : `Avaliação técnica 2D concluída: as ${expandedPieces.length} peças encaixam nas sub-regiões dos painéis medidos fisicamente (${utilizationPercent}% de aproveitamento). Aguarda validação verificada de ateliê parceiro.`
      : status === 'MEASUREMENTS_REQUIRED'
        ? missingPatternDimensionWarnings.length > 0
          ? isEn
            ? `Measurements required: ${missingPatternDimensionWarnings.length} pattern piece(s) have unspecified cm dimensions and require manual or atelier drafting.`
            : `Medições em falta: ${missingPatternDimensionWarnings.length} peça(s) de molde não têm dimensões em cm definidas e requerem validação manual ou de ateliê.`
          : isEn
            ? `Preliminary estimate only: ${unmeasuredPanels.length} source panel(s) rely on standard size or garment estimates. Measure recovered panels before final cutting.`
            : `Apenas estimativa preliminar: ${unmeasuredPanels.length} painel(éis) dependem de estimativa por tamanho comercial ou peça fechada. Meça os painéis recuperados antes do corte.`
        : status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS'
          ? isEn
            ? `${expandedPieces.length - unplacedPieces.length} of ${expandedPieces.length} pieces fit directly; supplementary fabric or panel piecing is needed.`
            : `${expandedPieces.length - unplacedPieces.length} de ${expandedPieces.length} peças encaixam diretamente; é necessário tecido complementar ou emenda.`
          : status === 'REQUIRES_ATELIER_VALIDATION'
            ? isEn
              ? 'Geometric fit succeeded, but material or elasticity compatibility issues require review by a tailor.'
              : 'O encaixe geométrico resultou, mas existem alertas de compatibilidade de tecido ou elasticidade que requerem validação de ateliê.'
            : isEn
              ? `Current usable panel subregions cannot cover ${unplacedPieces.length} critical pattern piece(s). Review modifications or alternative designs below.`
              : `As sub-regiões úteis atuais não cobrem ${unplacedPieces.length} peça(s) críticas do molde. Consulte as modificações ou alternativas sugeridas.`;

  return {
    status,
    validationStage,
    geometryApproximation: 'rectangular_preliminary',
    geometryMode: allPanelsPhysicallyMeasured
      ? 'polygon_subregions_measured'
      : 'polygon_subregions_preliminary',
    allPanelsPhysicallyMeasured,
    geometryChecksPassed,
    atelierValidated,
    summary,
    missingMeasurements,
    totalRequiredAreaCm2,
    totalAvailableAreaCm2,
    fullPanelAvailableAreaCm2,
    detailsOnlyAvailableAreaCm2,
    excludedDamageAreaCm2: recoverySummary.excludedDamageAreaCm2,
    dismantlingLossAreaCm2: recoverySummary.dismantlingLossAreaCm2,
    totalAllocatedAreaCm2,
    allocatedFullPanelAreaCm2,
    allocatedDetailsAreaCm2,
    remainingUsableAreaCm2,
    unallocatedFullPanelAreaCm2,
    unallocatedDetailsAreaCm2,
    cuttingLossAreaCm2,
    utilizationPercent,
    materialCompatibilityIssues,
    technicalLimitations,
    recommendedModifications,
    alternativeDesigns,
    additionalMaterialsNeeded,
    panelLayouts,
    unplacedPieces,
    calculatedAt: new Date().toISOString(),
  };
}
