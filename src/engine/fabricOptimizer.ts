import type {
  AtelierApprovalRecord,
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
  ValidationStage,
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

function isMaterialCompatible(panelMaterial: FabricType, requiredMaterial: FabricType): boolean {
  if (panelMaterial === requiredMaterial) return true;
  if (requiredMaterial === 'mixed' || requiredMaterial === 'unknown') return true;
  return false;
}

/**
 * Independent geometric invariant validator:
 * Verifies ZERO pairwise rectangle overlap and strict boundary containment within panel edges.
 */
export function verifyPanelLayoutGeometry(layout: PanelCuttingLayout): {
  valid: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  const eps = 0.05;

  for (let i = 0; i < layout.placements.length; i++) {
    const a = layout.placements[i];
    if (a.widthCm <= 0 || a.heightCm <= 0) {
      violations.push(`Placement ${a.pieceName} has non-positive dimensions.`);
    }
    if (a.xCm < -eps || a.yCm < -eps) {
      violations.push(`Placement ${a.pieceName} starts outside panel origin.`);
    }
    if (a.xCm + a.widthCm > layout.panelWidthCm + eps || a.yCm + a.heightCm > layout.panelHeightCm + eps) {
      violations.push(`Placement ${a.pieceName} overflows panel bounds (${layout.panelWidthCm}×${layout.panelHeightCm} cm).`);
    }

    for (let j = i + 1; j < layout.placements.length; j++) {
      const b = layout.placements[j];
      const overlapsX = a.xCm + eps < b.xCm + b.widthCm && b.xCm + eps < a.xCm + a.widthCm;
      const overlapsY = a.yCm + eps < b.yCm + b.heightCm && b.yCm + eps < a.yCm + a.heightCm;
      if (overlapsX && overlapsY) {
        violations.push(`Overlap detected between ${a.pieceName} and ${b.pieceName} on panel ${layout.panelName}.`);
      }
    }
  }

  return { valid: violations.length === 0, violations };
}

/**
 * Real 2D guillotine bin packing on a single recovered fabric panel.
 * Respects panel usable dimensions (deducting seam edge margin & damage zone),
 * pattern seam allowances, grain-line orientation locks, and stretch requirements.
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
  const shapeAllowanceCm =
    panel.shape === 'irregular' ? 2.5 : panel.shape === 'curved' ? 2.0 : panel.shape === 'trapezoid' ? 1.0 : 0;
  const edgeMargin = STANDARD_SEAM_ALLOWANCE_CM + shapeAllowanceCm;
  const damageFactor = Math.sqrt(Math.max(0.1, 1 - panel.damagePercent / 100));
  const effectivePanelWidth = Math.max(0, Math.floor((panel.widthCm - edgeMargin * 2) * damageFactor));
  const effectivePanelHeight = Math.max(0, Math.floor((panel.lengthCm - edgeMargin * 2) * damageFactor));

  let freeRects: Rect[] =
    effectivePanelWidth > 0 && effectivePanelHeight > 0
      ? [{ x: 0, y: 0, w: effectivePanelWidth, h: effectivePanelHeight }]
      : [];

  const placements: CuttingPlacement[] = [];
  const remainingPieces: typeof piecesToPlace = [];
  let usedAreaCm2 = 0;

  const sorted = [...piecesToPlace].sort(
    (a, b) => b.effectiveW * b.effectiveH - a.effectiveW * a.effectiveH,
  );

  for (const item of sorted) {
    // Reject placement if piece requires higher stretch than this panel provides
    if (
      item.piece.stretchRequired !== 'none' &&
      STRETCH_RANK[panel.stretch] < STRETCH_RANK[item.piece.stretchRequired]
    ) {
      remainingPieces.push(item);
      continue;
    }

    // Do not allow 90-degree rotation if grainLocked OR panel is knit_course with directional stretch
    const allowRotation = !item.piece.grainLocked && panel.grainDirection !== 'knit_course';

    let bestRectIdx = -1;
    let bestRotated = false;
    let bestWaste = Infinity;

    for (let i = 0; i < freeRects.length; i++) {
      const r = freeRects[i];
      if (item.effectiveW <= r.w && item.effectiveH <= r.h) {
        const waste = r.w * r.h - item.effectiveW * item.effectiveH;
        if (waste < bestWaste) {
          bestWaste = waste;
          bestRectIdx = i;
          bestRotated = false;
        }
      }
      if (allowRotation && item.effectiveH <= r.w && item.effectiveW <= r.h) {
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
 * Smart Fabric Optimizer + Honest Technical Feasibility Engine.
 * - Uses 2D bounding-box rectangular approximation and explicitly labels it as 'rectangular_preliminary'.
 * - Validates zero overlap, panel boundary containment, grain locks, stretch, and material compatibility.
 * - NEVER fabricates dimensions for pattern pieces with `null` widthCm/heightCm — flags MEASUREMENTS_REQUIRED.
 * - NEVER declares 'production_ready' without physically measured panels + zero unplaced pieces +
 *   zero compatibility issues + a verified professional AtelierApprovalRecord (partner or admin).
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
  const usablePanels = params.availablePanels.filter(
    (p) => p.usability !== 'unusable' && p.usableAreaCm2 > 0,
  );

  const missingPatternDimensionWarnings: string[] = [];
  const expandedPieces: Array<{
    piece: PatternPiece;
    instanceIndex: number;
    effectiveW: number;
    effectiveH: number;
  }> = [];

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
      piece.seamAllowanceCm !== null && Number.isFinite(piece.seamAllowanceCm) && piece.seamAllowanceCm >= 0
        ? piece.seamAllowanceCm
        : STANDARD_SEAM_ALLOWANCE_CM;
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

  const materialCompatibilityIssues: string[] = [];
  for (const piece of params.patternPieces) {
    const matchingPanels = usablePanels.filter(
      (p) =>
        p.garmentId === piece.sourceGarmentId ||
        isMaterialCompatible(p.material, piece.requiredMaterial),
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

  let unallocated = [...expandedPieces];
  const panelLayouts: PanelCuttingLayout[] = [];
  let totalAllocatedAreaCm2 = 0;

  const orderedPanels = [...usablePanels].sort((a, b) => b.usableAreaCm2 - a.usableAreaCm2);

  for (const panel of orderedPanels) {
    const candidates = unallocated.filter(
      (item) =>
        item.piece.sourceGarmentId === panel.garmentId ||
        isMaterialCompatible(panel.material, item.piece.requiredMaterial),
    );

    if (candidates.length === 0) {
      const shapeAllowanceCm =
        panel.shape === 'irregular' ? 2.5 : panel.shape === 'curved' ? 2.0 : panel.shape === 'trapezoid' ? 1.0 : 0;
      const edgeMargin = STANDARD_SEAM_ALLOWANCE_CM + shapeAllowanceCm;
      const damageFactor = Math.sqrt(Math.max(0.1, 1 - panel.damagePercent / 100));
      panelLayouts.push({
        panelId: panel.id,
        panelName: panel.name,
        garmentName: panel.garmentName,
        material: panel.material,
        colorHex: panel.colorHex,
        panelWidthCm: panel.widthCm,
        panelHeightCm: panel.lengthCm,
        effectiveWidthCm: Math.max(0, Math.floor((panel.widthCm - edgeMargin * 2) * damageFactor)),
        effectiveHeightCm: Math.max(0, Math.floor((panel.lengthCm - edgeMargin * 2) * damageFactor)),
        grainDirection: panel.grainDirection,
        panelShape: panel.shape,
        curvedBoundaryAllowanceCm: shapeAllowanceCm,
        rotationRestricted: panel.grainDirection === 'knit_course',
        damagedZoneExcluded: panel.damagePercent > 0,
        geometryEngineNote: isEn
          ? 'Rectangular preliminary bounding-box envelope with curved/irregular shape edge deduction.'
          : 'Envolvente retangular preliminar com dedução adicional para contornos curvos/irregulares.',
        placements: [],
        usedAreaCm2: 0,
        panelAreaCm2: panel.grossAreaCm2,
        utilizationPercent: 0,
      });
      continue;
    }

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

    const shapeAllowanceCm =
      panel.shape === 'irregular' ? 2.5 : panel.shape === 'curved' ? 2.0 : panel.shape === 'trapezoid' ? 1.0 : 0;
    panelLayouts.push({
      panelId: panel.id,
      panelName: panel.name,
      garmentName: panel.garmentName,
      material: panel.material,
      colorHex: panel.colorHex,
      panelWidthCm: panel.widthCm,
      panelHeightCm: panel.lengthCm,
      effectiveWidthCm: packed.effectivePanelWidth,
      effectiveHeightCm: packed.effectivePanelHeight,
      grainDirection: panel.grainDirection,
      panelShape: panel.shape,
      curvedBoundaryAllowanceCm: shapeAllowanceCm,
      rotationRestricted:
        panel.grainDirection === 'knit_course' ||
        candidates.some((c) => c.piece.grainLocked),
      damagedZoneExcluded: panel.damagePercent > 0,
      geometryEngineNote: isEn
        ? 'Rectangular preliminary bounding-box nesting with curved/irregular shape margin, seam allowance, grain lock, and damage exclusion.'
        : 'Aninhamento retangular preliminar com dedução para curvas/irregularidades, margem de costura, bloqueio de fio e exclusão de zonas danificadas.',
      placements: packed.placements,
      usedAreaCm2: packed.usedAreaCm2,
      panelAreaCm2: panel.grossAreaCm2,
      utilizationPercent,
    });
  }

  // Independent geometric assertion across every active panel layout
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
    reason: isEn
      ? `Exceeds remaining usable dimensions (${u.effectiveW} × ${u.effectiveH} cm with seam allowance) or stretch/grain constraints in available ${u.piece.requiredMaterial} panels.`
      : `Excede as dimensões úteis disponíveis (${u.effectiveW} × ${u.effectiveH} cm com margem de costura) ou restrições de fio/elasticidade nos painéis de ${u.piece.requiredMaterial}.`,
  }));

  const unplacedRatio =
    expandedPieces.length > 0 ? unplacedPieces.length / expandedPieces.length : 1;

  // Check physical measurement status specifically on panels used (or all usable panels if none placed)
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
    (materialCompatibilityIssues.length > 0 && unplacedPieces.length > 0)
  ) {
    status = 'NOT_FEASIBLE';
    validationStage = 'not_feasible';
  } else if (!allPanelsPhysicallyMeasured) {
    status = 'MEASUREMENTS_REQUIRED';
    validationStage = allStandardSizeEstimates ? 'standard_size_estimate' : 'measurements_required';
  } else if (unplacedPieces.length > 0) {
    status = 'FEASIBLE_WITH_ADDITIONAL_MATERIALS';
    validationStage = 'feasible_with_additional_materials';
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
  const remainingUsableAreaCm2 = Math.max(0, totalAvailableAreaCm2 - totalAllocatedAreaCm2);
  const utilizationPercent =
    activePanelsGrossArea > 0
      ? Math.min(100, Math.round((totalAllocatedAreaCm2 / activePanelsGrossArea) * 100))
      : 0;

  const technicalLimitations: string[] = [
    isEn
      ? 'Preliminary 2D rectangular bounding-box nesting: curved armholes, darts, and irregular panel edges require physical pattern drafting before final cutting.'
      : 'Aninhamento 2D preliminar por caixas retangulares: cavas curvas, pinças e bordas irregulares exigem modelagem física antes do corte definitivo.',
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
        ? `${unplacedPieces.length} of ${expandedPieces.length} pattern piece(s) could not fit inside existing panel bounds without additional piecing or extra fabric.`
        : `${unplacedPieces.length} de ${expandedPieces.length} peça(s) de molde não cabem nos painéis atuais sem emendas adicionais ou tecido complementar.`,
    );
  }

  const recommendedModifications: string[] = [];
  if (missingPatternDimensionWarnings.length > 0 || !allPanelsPhysicallyMeasured) {
    recommendedModifications.push(
      isEn
        ? 'Measure the actual length and width of each usable panel after unpicking seams and update the panel table.'
        : 'Meça o comprimento e a largura reais de cada painel útil após desmanchar as costuras e atualize a tabela de painéis.',
    );
  }
  if (unplacedPieces.length > 0) {
    recommendedModifications.push(
      isEn
        ? 'Split wide skirt or bodice panels into vertical princess-seam sub-panels so they fit narrower trouser/jeans legs.'
        : 'Divida painéis largos em recortes princesa verticais para encaixarem em painéis mais estreitos.',
    );
    recommendedModifications.push(
      isEn
        ? 'Shorten garment hem by 8–12 cm or add a contrasting panel from an additional source piece.'
        : 'Encurte a bainha em 8–12 cm ou introduza um painel contrastante de outra peça de origem.',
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
            'Cropped tailored multi-texture jacket with contrasting trims',
            'Two-piece sleeveless tailored top and paneled A-line skirt',
          ]
        : [
            'Corpete estruturado em recortes combinado com saia midi transpassada',
            'Casaco curto multi-textura com acabamentos contrastantes',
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
      ? atelierValidated
        ? isEn
          ? `All ${expandedPieces.length} pattern pieces fit physically measured panels (${utilizationPercent}% efficiency) and have verified atelier approval.`
          : `Todas as ${expandedPieces.length} peças do molde encaixam nos painéis medidos fisicamente (${utilizationPercent}% de aproveitamento) e possuem validação verificada de ateliê.`
        : isEn
          ? `Preliminary 2D check passed: all ${expandedPieces.length} pieces fit physically measured panels (${utilizationPercent}% efficiency). Awaiting verified partner atelier sign-off.`
          : `Avaliação técnica 2D concluída: as ${expandedPieces.length} peças encaixam nos painéis medidos fisicamente (${utilizationPercent}% de aproveitamento). Aguarda validação verificada de ateliê parceiro.`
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
              ? `Current recovered panels cannot cover ${unplacedPieces.length} critical pattern pieces. Review modifications or alternative designs below.`
              : `Os painéis recuperados atuais não cobrem ${unplacedPieces.length} peças críticas do molde. Consulte as modificações ou alternativas sugeridas.`;

  return {
    status,
    validationStage,
    geometryApproximation: 'rectangular_preliminary',
    allPanelsPhysicallyMeasured,
    geometryChecksPassed,
    atelierValidated,
    summary,
    missingMeasurements,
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
