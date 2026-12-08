import type { TargetGarmentCategory } from '../types/studio';

export type StudioBaseKey = 'dress' | 'jacket' | 'skirt' | 'trousers' | 'top' | 'shirt';

export type FabricRoleSlot = 'primary' | 'secondary' | 'accent' | 'trim';

export interface CompositeRenderConfig {
  baseKey: StudioBaseKey;
  /** Which architectural upcycling panel layout to use (0, 1, or 2 — rotated by variation) */
  layoutVariant: number;
  /** Normalized hem cut line (0.65..1.0), used when user shortens hem or chooses cropped/mini */
  hemRatio: number;
  /** Whether to draw realistic fabric-matched patch pockets */
  showPatchPockets: boolean;
  /** Whether this is a coordinated two-piece split on the dress base */
  twoPieceSplit: boolean;
}

/**
 * Maps all 11 Atelier Reverie target categories to their closest photorealistic studio base template.
 */
export function resolveStudioBaseKey(category: TargetGarmentCategory): StudioBaseKey {
  switch (category) {
    case 'dress':
    case 'two_piece':
    case 'custom':
      return 'dress';
    case 'jacket':
    case 'coat':
      return 'jacket';
    case 'skirt':
      return 'skirt';
    case 'trousers':
      return 'trousers';
    case 'top':
    case 'corset':
      return 'top';
    case 'shirt':
    case 'blouse':
      return 'shirt';
    default:
      return 'dress';
  }
}

/**
 * Pure deterministic pixel-zone classifier (normalized coordinates nx, ny in [0, 1]).
 * Returns which source garment fabric slot ('primary' | 'secondary' | 'accent' | 'trim')
 * occupies the given garment point, creating authentic luxury upcycling patchwork layouts
 * that visibly differ across Proposals 01, 02, and 03.
 */
export function classifyGarmentZone(
  baseKey: StudioBaseKey,
  layoutVariant: number,
  nx: number,
  ny: number,
  twoPieceSplit = false,
): FabricRoleSlot {
  const variant = ((layoutVariant % 3) + 3) % 3;

  if (twoPieceSplit && baseKey === 'dress') {
    if (ny >= 0.295 && ny <= 0.345) return 'trim';
    if (ny < 0.295) {
      if (variant === 1 && (nx < 0.34 || nx > 0.66)) return 'accent';
      if (variant === 2 && nx > 0.5) return 'accent';
      return 'primary';
    }
    // Lower skirt half of two-piece
    if (variant === 2 && Math.abs(nx - 0.5) < 0.14) return 'primary';
    if (variant === 0 && ny > 0.84) return 'accent';
    return 'secondary';
  }

  switch (baseKey) {
    case 'dress': {
      // Sculpted waist inset band: y in [0.255, 0.335]
      const isWaistBand = ny >= 0.255 && ny <= 0.335;
      const isSleeves = ny < 0.27 && (nx < 0.345 || nx > 0.655);
      const isHemTrim = ny > 0.875;

      if (variant === 0) {
        // Sculptural Asymmetric Upcycling: primary bodice & right skirt, diagonal spliced left skirt, accent waistband & sleeves
        if (isWaistBand) return 'accent';
        if (isSleeves) return 'trim';
        if (ny < 0.255) return 'primary';
        if (isHemTrim) return 'trim';
        const diagSplit = 0.44 + (ny - 0.335) * 0.28;
        return nx < diagSplit ? 'secondary' : 'primary';
      }

      if (variant === 1) {
        // Architectural Bicolor Couture: primary structured bodice, secondary full flared skirt, accent waistband & sleeve cuffs
        if (isWaistBand) return 'accent';
        if (ny < 0.255) {
          return isSleeves ? 'accent' : 'primary';
        }
        return 'secondary';
      }

      // Variant 2: Atelier Multi-Panel Graphic Patchwork (showcases all fabrics vividly)
      if (isWaistBand) return 'trim';
      if (ny < 0.255) {
        if (isSleeves) return 'secondary';
        return nx < 0.5 ? 'primary' : 'secondary';
      }
      if (Math.abs(nx - 0.5) < 0.13) return 'accent';
      return nx < 0.5 ? 'secondary' : 'primary';
    }

    case 'jacket': {
      const isLeftSleeve = nx < 0.225 && ny > 0.17;
      const isRightSleeve = nx > 0.775 && ny > 0.17;
      const isSleeves = isLeftSleeve || isRightSleeve;
      const lapelInner = Math.max(0.015, 0.105 - (ny - 0.08) * 0.24);
      const lapelOuter = Math.max(0.04, 0.185 - (ny - 0.08) * 0.34);
      const distCenter = Math.abs(nx - 0.5);
      const isLapelZone =
        ny >= 0.075 &&
        ny <= 0.44 &&
        distCenter >= lapelInner &&
        distCenter <= lapelOuter;
      const isPocketFlap =
        ny >= 0.635 &&
        ny <= 0.705 &&
        ((nx >= 0.235 && nx <= 0.36) || (nx >= 0.64 && nx <= 0.765));
      const isCuff = isSleeves && ny > 0.82;

      if (variant === 0) {
        // Contrasting sleeves & lapels (classic luxury upcycled varsity/tailored hybrid)
        if (isCuff) return 'trim';
        if (isPocketFlap || isLapelZone) return 'accent';
        if (isSleeves) return 'secondary';
        return 'primary';
      }

      if (variant === 1) {
        // Deconstructed Split-Front Blazer (Left vs Right contrasting halves)
        if (isPocketFlap) return 'accent';
        if (isLapelZone) return 'trim';
        if (isLeftSleeve) return 'secondary';
        if (isRightSleeve) return 'primary';
        return nx < 0.5 ? 'primary' : 'secondary';
      }

      // Variant 2: Horizontal Yoke & Lower Color-Block Atelier Jacket
      if (isLapelZone) return 'accent';
      if (isPocketFlap) return 'trim';
      if (ny < 0.43) return 'primary';
      return 'secondary';
    }

    case 'skirt': {
      const isWaistband = ny < 0.135;
      const isHem = ny > 0.86;

      if (variant === 0) {
        // Asymmetric diagonal wrap splice
        if (isWaistband) return 'accent';
        if (isHem) return 'trim';
        const diag = 0.38 + (ny - 0.135) * 0.35;
        return nx < diag ? 'secondary' : 'primary';
      }

      if (variant === 1) {
        // Architectural 3-panel vertical box-pleat skirt
        if (isWaistband) return 'trim';
        if (Math.abs(nx - 0.5) < 0.165) return 'secondary';
        return 'primary';
      }

      // Variant 2: 3-tier circular patchwork midi skirt
      if (isWaistband) return 'trim';
      if (ny < 0.42) return 'primary';
      if (ny < 0.69) return 'secondary';
      return 'accent';
    }

    case 'trousers': {
      const isWaistband = ny < 0.105;
      const isOuterStripe = nx < 0.315 || nx > 0.685;

      if (variant === 0) {
        // Lower-leg contrast splice trousers (iconic denim/cotton upcycling)
        if (isWaistband) return 'accent';
        if (ny > 0.62) return 'secondary';
        return 'primary';
      }

      if (variant === 1) {
        // Asymmetric dual-fabric split-leg trousers
        if (isWaistband) return 'trim';
        if (ny > 0.86) return 'accent';
        return nx < 0.5 ? 'primary' : 'secondary';
      }

      // Variant 2: Tailored side-band paneled trousers
      if (isWaistband) return 'accent';
      if (isOuterStripe) return 'secondary';
      return 'primary';
    }

    case 'top': {
      const isStraps = ny < 0.275;
      const isCenterPrincess = nx >= 0.335 && nx <= 0.665;
      const isHemBand = ny > 0.835;

      if (variant === 0) {
        // Classic Princess-Seam Contrast Corset/Top
        if (isStraps) return 'accent';
        if (isHemBand) return 'trim';
        return isCenterPrincess ? 'primary' : 'secondary';
      }

      if (variant === 1) {
        // Horizontal Bust-to-Waist Color-Block Top
        if (isStraps) return 'trim';
        return ny < 0.52 ? 'primary' : 'secondary';
      }

      // Variant 2: Diagonal Sculpted Asymmetric Top
      if (isStraps) return 'accent';
      const diag = 0.28 + ny * 0.44;
      return nx < diag ? 'primary' : 'secondary';
    }

    case 'shirt': {
      const isCollar = ny < 0.205 && nx >= 0.35 && nx <= 0.65;
      const isPlacket = ny >= 0.18 && nx >= 0.468 && nx <= 0.532;
      const isLeftSleeve = nx < 0.225 && ny > 0.17;
      const isRightSleeve = nx > 0.775 && ny > 0.17;
      const isSleeves = isLeftSleeve || isRightSleeve;
      const isCuffs = isSleeves && ny > 0.835;

      if (variant === 0) {
        // Contrasting sleeves, collar & placket
        if (isCollar || isPlacket || isCuffs) return 'accent';
        if (isSleeves) return 'secondary';
        return 'primary';
      }

      if (variant === 1) {
        // Half-and-Half Deconstructed Atelier Shirt
        if (isCollar || isCuffs) return 'trim';
        if (isPlacket) return 'accent';
        if (isLeftSleeve) return 'secondary';
        if (isRightSleeve) return 'primary';
        return nx < 0.5 ? 'primary' : 'secondary';
      }

      // Variant 2: Shoulder Yoke & Panel-Blocked Overshirt
      if (isCollar || isCuffs) return 'accent';
      if (ny < 0.305) return 'secondary';
      if (isPlacket) return 'trim';
      return 'primary';
    }
  }
}

/**
 * Checks whether a point sits directly on a panel transition seam (for crisp atelier topstitching).
 */
export function isOnPanelSeam(
  baseKey: StudioBaseKey,
  layoutVariant: number,
  nx: number,
  ny: number,
  stepX: number,
  stepY: number,
  twoPieceSplit = false,
): boolean {
  const here = classifyGarmentZone(baseKey, layoutVariant, nx, ny, twoPieceSplit);
  const right = classifyGarmentZone(baseKey, layoutVariant, Math.min(1, nx + stepX), ny, twoPieceSplit);
  const down = classifyGarmentZone(baseKey, layoutVariant, nx, Math.min(1, ny + stepY), twoPieceSplit);
  return here !== right || here !== down;
}
