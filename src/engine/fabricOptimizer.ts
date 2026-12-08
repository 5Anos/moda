import type {
  CuttingPlacement,
  FabricType,
  FeasibilityReport,
  FeasibilityStatus,
  Language,
  PanelCuttingLayout,
  PatternPiece,
  RecoveredPanel,
  StretchLevel,
  UnplacedPiece,
} from '../types/studio';
import { STANDARD_SEAM_ALLOWANCE_CM } from './textileRecovery';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const STRETCH_RANK: Record<StretchLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

/**
 * Compatible fabric pairings when exact source garment panel is full
 */
function isMaterialCompatible(panelMaterial: FabricType, requiredMaterial: FabricType): boolean {
  if (panelMaterial === requiredMaterial) return true;
  if (requiredMaterial === 'mixed') return true;
  return false;
}

/**
 * Real 2D shelf-based guillotine bin packing on a single recovered fabric panel.
 * Respects panel usable dimensions (deducting seam edge margin & damage zone),
 * pattern seam allowances, and grain-line orientation locks.
 */
function packPiecesIntoPanel(
  panel: RecoveredPanel,
  piecesToPlace: Array<{
    piece: PatternPiece;
    instanceIndex: number;
    effectiveW: number;
    effectiveH: number;
  }>,
): {
  placements: CuttingPlacement[];
  remainingPieces: typeof piecesToPlace;
  usedAreaCm2: number;
  effectivePanelWidth: number;
  effectivePanelHeight: number;
} {
  // Usable rectangular cutting zone after outer edge allowance and damage deduction
  const edgeMargin = STANDARD_SEAM_ALLOWANCE_CM;
  const damageFactor = Math.sqrt(Math.max(0.1, 1 - panel.damagePercent / 100));
  const effectivePanelWidth = Math.max(0, Math.floor((panel.widthCm - edgeMargin * 2) * damageFactor));
  const effectivePanelHeight = Math.max(0, Math.floor((panel.lengthCm - edgeMargin * 2) * damageFactor));

  // Free rectangles (guillotine free list)
  let freeRects: Rect[] =
    effectivePanelWidth > 0 && effectivePanelHeight > 0
      ? [{ x: 0, y: 0, w: effectivePanelWidth, h: effectivePanelHeight }]
      : [];

  const placements: CuttingPlacement[] = [];
  const remainingPieces: typeof piecesToPlace = [];
  let usedAreaCm2 = 0;

  // Sort largest area first for tighter nesting
  const sorted = [...piecesToPlace].sort(
    (a, b) => b.effectiveW * b.effectiveH - a.effectiveW * a.effectiveH,
  );

  for (const item of sorted) {
    let bestRectIdx = -1;
    let bestRotated = false;
    let bestWaste = Infinity;

    for (let i = 0; i < freeRects.length; i++) {
      const r = freeRects[i];
      // Try unrotated (respecting grain)
      if (item.effectiveW <= r.w && item.effectiveH <= r.h) {
        const waste = r.w * r.h - item.effectiveW * item.effectiveH;
        if (waste < bestWaste) {
          bestWaste = waste;
          bestRectIdx = i;
          bestRotated = false;
        }
      }
      // Try rotated 90 deg ONLY when piece is NOT grain-locked
      if (!item.piece.grainLocked && item.effectiveH <= r.w && item.effectiveW <= r.h) {
        const waste = r.w * r.h - item.effectiveW * item.effectiveH;
        if (waste < bestWaste) {
          bestWaste = waste;
          bestRectIdx = i;
          bestRotated = true;
        }
      }
    }

    if (bestRectIdx === -1) {
      remainingPieces.push(item);
      continue;
    }

    const chosen = freeRects[bestRectIdx];
    const placedW = bestRotated ? item.effectiveH : item.effectiveW;
    const placedH = bestRotated ? item.effectiveW : item.effectiveH;

    placements.push({
      pieceId: item.piece.id,
      pieceName: item.piece.name,
      instanceIndex: item.instanceIndex,
      panelId: panel.id,
      panelName: panel.name,
      garmentName: panel.garmentName,
      xCm: Number((chosen.x + edgeMargin).toFixed(1)),
      yCm: Number((chosen.y + edgeMargin).toFixed(1)),
      widthCm: Number(placedW.toFixed(1)),
      heightCm: Number(placedH.toFixed(1)),
      rotated: bestRotated,
      colorHex: panel.colorHex,
    });

    usedAreaCm2 += Math.round(placedW * placedH);

    // Split remaining space (guillotine split along longer remaining axis)
    freeRects.splice(bestRectIdx, 1);
    const rightW = chosen.w - placedW;
    const bottomH = chosen.h - placedH;

    if (rightW > 0 && bottomH > 0) {
      if (rightW >= bottomH) {
        freeRects.push({ x: chosen.x + placedW, y: chosen.y, w: rightW, h: chosen.h });
        freeRects.push({ x: chosen.x, y: chosen.y + placedH, w: placedW, h: bottomH });
      } else {
        freeRects.push({ x: chosen.x, y: chosen.y + placedH, w: chosen.w, h: bottomH });
        freeRects.push({ x: chosen.x + placedW, y: chosen.y, w: rightW, h: placedH });
      }
    } else if (rightW > 0) {
      freeRects.push({ x: chosen.x + placedW, y: chosen.y, w: rightW, h: placedH });
    } else if (bottomH > 0) {
      freeRects.push({ x: chosen.x, y: chosen.y + placedH, w: placedW, h: bottomH });
    }

    // Filter tiny slivers (< 4cm)
    freeRects = freeRects.filter((fr) => fr.w >= 4 && fr.h >= 4);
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
 * Smart Fabric Optimizer + Garment Feasibility Report Engine.
 * Performs actual geometric 2D packing across all available recovered panels,
 * checks stretch/material compatibility, and produces an honest feasibility assessment.
 */
export function runSmartFabricOptimization(params: {
  patternPieces: PatternPiece[];
  availablePanels: RecoveredPanel[];
  additionalMaterials?: string[];
  language?: Language;
}): FeasibilityReport {
  const isEn = params.language === 'en';
  const usablePanels = params.availablePanels.filter((p) => p.usability !== 'unusable' && p.usableAreaCm2 > 0);

  // Expand pattern pieces by quantity (including seam allowances on all 4 sides)
  const expandedPieces: Array<{
    piece: PatternPiece;
    instanceIndex: number;
    effectiveW: number;
    effectiveH: number;
  }> = [];

  for (const piece of params.patternPieces) {
    const sa = piece.seamAllowanceCm ?? STANDARD_SEAM_ALLOWANCE_CM;
    const effectiveW = Number((piece.widthCm + sa * 2).toFixed(1));
    const effectiveH = Number((piece.heightCm + sa * 2).toFixed(1));
    const qty = Math.max(1, Math.round(piece.quantity));
    for (let i = 1; i <= qty; i++) {
      expandedPieces.push({ piece, instanceIndex: i, effectiveW, effectiveH });
    }
  }

  const totalRequiredAreaCm2 = expandedPieces.reduce(
    (sum, item) => sum + Math.round(item.effectiveW * item.effectiveH),
    0,
  );
  const totalAvailableAreaCm2 = usablePanels.reduce((sum, p) => sum + p.usableAreaCm2, 0);

  // Check stretch/material compatibility
  const materialCompatibilityIssues: string[] = [];
  for (const piece of params.patternPieces) {
    const matchingPanels = usablePanels.filter(
      (p) =>
        (p.garmentId === piece.sourceGarmentId || isMaterialCompatible(p.material, piece.requiredMaterial)),
    );
    if (matchingPanels.length === 0) {
      materialCompatibilityIssues.push(
        isEn
          ? `No available ${piece.requiredMaterial} panel matches pattern piece "${piece.name}".`
          : `Nenhum painel disponível de ${piece.requiredMaterial} corresponde à peça de molde "${piece.name}".`,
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

  // Group and pack pieces into panels, preferring their assigned sourceGarmentId first, then compatible material
  let unallocated = [...expandedPieces];
  const panelLayouts: PanelCuttingLayout[] = [];
  let totalAllocatedAreaCm2 = 0;

  // Sort largest usable panels first
  const orderedPanels = [...usablePanels].sort((a, b) => b.usableAreaCm2 - a.usableAreaCm2);

  for (const panel of orderedPanels) {
    // Select pieces matching this panel's source garment or compatible material
    const candidates = unallocated.filter(
      (item) =>
        item.piece.sourceGarmentId === panel.garmentId ||
        isMaterialCompatible(panel.material, item.piece.requiredMaterial),
    );

    if (candidates.length === 0) {
      panelLayouts.push({
        panelId: panel.id,
        panelName: panel.name,
        garmentName: panel.garmentName,
        material: panel.material,
        colorHex: panel.colorHex,
        panelWidthCm: panel.widthCm,
        panelHeightCm: panel.lengthCm,
        grainDirection: panel.grainDirection,
        placements: [],
        usedAreaCm2: 0,
        panelAreaCm2: panel.grossAreaCm2,
        utilizationPercent: 0,
      });
      continue;
    }

    // Prioritize pieces explicitly assigned to this garment
    candidates.sort((a, b) => {
      const aMatch = a.piece.sourceGarmentId === panel.garmentId ? 1 : 0;
      const bMatch = b.piece.sourceGarmentId === panel.garmentId ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      return b.effectiveW * b.effectiveH - a.effectiveW * a.effectiveH;
    });

    const packed = packPiecesIntoPanel(panel, candidates);
    totalAllocatedAreaCm2 += packed.usedAreaCm2;

    const placedKeys = new Set(
      packed.placements.map((pl) => `${pl.pieceId}::${pl.instanceIndex}`),
    );
    unallocated = unallocated.filter(
      (u) => !placedKeys.has(`${u.piece.id}::${u.instanceIndex}`),
    );

    const utilizationPercent =
      panel.grossAreaCm2 > 0
        ? Math.min(100, Math.round((packed.usedAreaCm2 / panel.grossAreaCm2) * 100))
        : 0;

    panelLayouts.push({
      panelId: panel.id,
      panelName: panel.name,
      garmentName: panel.garmentName,
      material: panel.material,
      colorHex: panel.colorHex,
      panelWidthCm: panel.widthCm,
      panelHeightCm: panel.lengthCm,
      grainDirection: panel.grainDirection,
      placements: packed.placements,
      usedAreaCm2: packed.usedAreaCm2,
      panelAreaCm2: panel.grossAreaCm2,
      utilizationPercent,
    });
  }

  const unplacedPieces: UnplacedPiece[] = unallocated.map((u) => ({
    pieceId: u.piece.id,
    pieceName: `${u.piece.name} (#${u.instanceIndex})`,
    requiredWidthCm: u.effectiveW,
    requiredHeightCm: u.effectiveH,
    requiredMaterial: u.piece.requiredMaterial,
    reason: isEn
      ? `Exceeds remaining usable dimensions (${u.effectiveW} × ${u.effectiveH} cm with seam allowance) in available ${u.piece.requiredMaterial} panels.`
      : `Excede as dimensões úteis disponíveis (${u.effectiveW} × ${u.effectiveH} cm com margem de costura) nos painéis de ${u.piece.requiredMaterial}.`,
  }));

  const unplacedRatio =
    expandedPieces.length > 0 ? unplacedPieces.length / expandedPieces.length : 1;

  const hasUnconfirmedPanels = usablePanels.some(
    (p) => p.provenance === 'ai_estimated' || p.provenance === 'visually_detected',
  );

  // Determine strict feasibility status
  let status: FeasibilityStatus;
  if (expandedPieces.length === 0 || usablePanels.length === 0) {
    status = 'NOT_FEASIBLE';
  } else if (unplacedPieces.length === 0 && (params.additionalMaterials?.length ?? 0) <= 3) {
    status = 'FEASIBLE';
  } else if (unplacedRatio <= 0.35) {
    status = 'FEASIBLE_WITH_ADDITIONAL_MATERIALS';
  } else {
    status = 'NOT_FEASIBLE';
  }

  // Used panels total gross area for realistic cutting loss reporting
  const activePanels = panelLayouts.filter((l) => l.placements.length > 0);
  const activePanelsGrossArea = activePanels.reduce((s, l) => s + l.panelAreaCm2, 0);
  const cuttingLossAreaCm2 = Math.max(0, activePanelsGrossArea - totalAllocatedAreaCm2);
  const remainingUsableAreaCm2 = Math.max(0, totalAvailableAreaCm2 - totalAllocatedAreaCm2);
  const utilizationPercent =
    activePanelsGrossArea > 0
      ? Math.min(100, Math.round((totalAllocatedAreaCm2 / activePanelsGrossArea) * 100))
      : 0;

  const technicalLimitations: string[] = [...materialCompatibilityIssues];
  if (hasUnconfirmedPanels) {
    technicalLimitations.push(
      isEn
        ? 'Some panel dimensions are still AI-estimated. Physically measure disassembled panels before final cutting.'
        : 'Algumas dimensões de painéis são ainda estimativas de IA. Meça fisicamente os painéis desmontados antes do corte final.',
    );
  }
  if (unplacedPieces.length > 0) {
    technicalLimitations.push(
      isEn
        ? `${unplacedPieces.length} of ${expandedPieces.length} pattern piece(s) could not fit inside existing panel bounds without additional piecing or extra fabric.`
        : `${unplacedPieces.length} de ${expandedPieces.length} peça(s) de molde não cabem nos painéis atuais sem emendas adicionais ou tecido complementar.`,
    );
  }

  const recommendedModifications: string[] = [];
  if (unplacedPieces.length > 0) {
    recommendedModifications.push(
      isEn
        ? 'Split wide skirt or bodice panels into vertical princess-seam sub-panels so they fit narrower trouser/jeans legs.'
        : 'Divida os painéis largos da saia ou corpete em recortes princesa verticais para encaixarem nas pernas das calças.',
    );
    recommendedModifications.push(
      isEn
        ? 'Shorten garment hem by 8–12 cm or add a contrasting panel from a secondary garment.'
        : 'Encurte a bainha em 8–12 cm ou introduza um painel contrastante de outra peça do guarda-roupa.',
    );
  } else {
    recommendedModifications.push(
      isEn
        ? 'Pre-press all recovered panels and mark grain lines with tailor chalk before cutting.'
        : 'Passe a ferro todos os painéis recuperados e marque o fio direito com giz de alfaiate antes de cortar.',
    );
  }

  const alternativeDesigns: string[] =
    status === 'NOT_FEASIBLE'
      ? isEn
        ? [
            'Structured patchwork corset bodice paired with an asymmetrical midi wrap skirt',
            'Cropped tailored multi-texture rock jacket with contrasting knit cuffs',
            'Two-piece sleeveless tailored top and paneled A-line mini skirt',
          ]
        : [
            'Corpete estruturado em patchwork combinado com saia midi assimétrica transpassada',
            'Casaco curto de alfaiataria rock multi-textura com punhos em malha contrastante',
            'Conjunto de duas peças: top estruturado sem mangas e saia evasê em painéis',
          ]
      : [];

  const additionalMaterialsNeeded = [...(params.additionalMaterials ?? [])];
  if (status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS' && unplacedPieces.length > 0) {
    additionalMaterialsNeeded.push(
      isEn
        ? `Supplementary fabric (~${Math.max(0.4, Number(((totalRequiredAreaCm2 - totalAllocatedAreaCm2) / 10000).toFixed(2)))} m²) for unplaced panels`
        : `Tecido complementar (~${Math.max(0.4, Number(((totalRequiredAreaCm2 - totalAllocatedAreaCm2) / 10000).toFixed(2)))} m²) para os painéis em falta`,
    );
  }

  const summary =
    status === 'FEASIBLE'
      ? isEn
        ? `All ${expandedPieces.length} pattern pieces fit within your recovered textile panels at ${utilizationPercent}% cutting efficiency.`
        : `Todas as ${expandedPieces.length} peças do molde encaixam nos painéis têxteis recuperados com ${utilizationPercent}% de aproveitamento de corte.`
      : status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS'
        ? isEn
          ? `${expandedPieces.length - unplacedPieces.length} of ${expandedPieces.length} pieces fit directly; minor supplementary fabric or panel piecing is needed.`
          : `${expandedPieces.length - unplacedPieces.length} de ${expandedPieces.length} peças encaixam diretamente; é necessário tecido complementar ou recorte adicional.`
        : isEn
          ? `Current recovered panels cannot cover ${unplacedPieces.length} critical pattern pieces. Review modifications or alternative designs below.`
          : `Os painéis recuperados atuais não cobrem ${unplacedPieces.length} peças críticas do molde. Consulte as modificações ou alternativas sugeridas.`;

  return {
    status,
    summary,
    totalRequiredAreaCm2,
    totalAvailableAreaCm2,
    totalAllocatedAreaCm2,
    remainingUsableAreaCm2,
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
