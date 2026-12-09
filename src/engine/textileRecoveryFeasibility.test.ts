import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AtelierApprovalRecord,
  DamageRegion,
  DesignBrief,
  PatternPiece,
  RecoveredPanel,
  SessionSourceGarment,
} from '../types/studio';
import {
  decomposeGarmentPanels,
  decomposeGarmentWithRange,
  summarizeGarmentRecovery,
} from './textileRecovery';
import {
  buildPanelGeometry,
  isRectContainedInPanelGeometry,
  recalculateRecoveredPanel,
} from './panelGeometry';
import { runSmartFabricOptimization, verifyPanelLayoutGeometry } from './fabricOptimizer';
import { evaluateFeasibilityForDesignBrief } from './creative/feasibilityDrivenDesigner';
import { AtelierReverieCreativeEngine } from './creative/atelierCreativeEngine';
import { analyzeGarmentInternally } from './creative/visualGarmentAnalyzer';

function makeSessionTshirt(
  id: string,
  name: string,
  opts?: {
    size?: 'S' | 'M' | 'L';
    visibleDamage?: string;
    physicallyMeasured?: boolean;
    panelUsabilityOverrides?: Record<string, 'full_panel' | 'partial_use' | 'details_only' | 'unusable'>;
  },
): SessionSourceGarment {
  const rec = decomposeGarmentWithRange({
    garmentId: id,
    garmentName: name,
    category: 'tshirt',
    commercialSize: opts?.size ?? 'M',
    sizingProfile: 'womenswear',
    fabricType: 'cotton',
    mainColor: 'Branco Cru',
    mainColorHex: '#F3EFEA',
    stretch: 'medium',
    condition: 'good',
    visibleDamage: opts?.visibleDamage,
    panelUsabilityOverrides: opts?.panelUsabilityOverrides,
    language: 'pt-PT',
  });

  const panels = opts?.physicallyMeasured
    ? rec.panels.map((p) =>
        recalculateRecoveredPanel(p, {
          provenance: 'physically_measured',
          confirmedDisassembled: true,
        }),
      )
    : rec.panels;

  const summary = summarizeGarmentRecovery(panels);

  return {
    id,
    name,
    category: 'tshirt',
    commercialSize: opts?.size ?? 'M',
    sizingProfile: 'womenswear',
    fabricType: 'cotton',
    composition: '100% Algodão',
    compositionConfirmed: true,
    thickness: 'light',
    stretch: 'medium',
    condition: 'good',
    mainColor: 'Branco Cru',
    mainColorHex: '#F3EFEA',
    secondaryColors: [],
    texture: 'Malha jersey de algodão',
    visibleDamage: opts?.visibleDamage ?? '',
    stains: '',
    existingModifications: '',
    comments: '',
    tempPhotos: [],
    measurements: {
      provenance: opts?.physicallyMeasured ? 'physically_measured' : rec.provenance,
    },
    weightGsm: 165,
    recoveredPanels: panels,
    recoveryRange: rec.range,
    originalAreaCm2: summary.originalAreaCm2,
    estimatedRecoverableAreaCm2: summary.estimatedRecoverableAreaCm2,
    confirmedRecoveredAreaCm2: summary.confirmedRecoveredAreaCm2,
    usableCuttingAreaCm2: summary.usableCuttingAreaCm2,
    fullPanelUsableAreaCm2: summary.fullPanelUsableAreaCm2,
    detailsOnlyUsableAreaCm2: summary.detailsOnlyUsableAreaCm2,
    dismantlingLossAreaCm2: summary.dismantlingLossAreaCm2,
    excludedDamageAreaCm2: summary.excludedDamageAreaCm2,
    disassemblyConfirmed: Boolean(opts?.physicallyMeasured),
    provenance: opts?.physicallyMeasured ? 'physically_measured' : rec.provenance,
  };
}

function makeBrief(
  targetCategory: DesignBrief['targetCategory'],
  selectedGarmentIds: string[] = ['ts_g1', 'ts_g2'],
): DesignBrief {
  return {
    selectedGarmentIds,
    targetCategory,
    targetSize: 'M',
    targetSizingProfile: 'womenswear',
    targetFit: 'regular',
    targetCutId: 'ai_recommend',
    targetCutLabel: 'Recomendação Atelier',
    styles: ['minimalist', 'elegant'],
    preferredColors: '',
    silhouette: 'structured',
    length: 'midi',
    neckline: '',
    collar: '',
    sleeveType: '',
    waistline: '',
    fit: 'fitted',
    decorativeDetails: '',
    textureCombinations: '',
    complexity: 'intermediate',
    dreamDescription: '',
    additionalInstructions: '',
  };
}

// ============================================================================
// TEST A: Realistic T-Shirt Component Decomposition & 4-Tier Usability
// ============================================================================
test('Test A: T-shirt decomposes into realistic components and classifies intact short sleeves as details_only (never full_panel)', () => {
  const panels = decomposeGarmentPanels({
    garmentId: 'ts_a',
    garmentName: 'T-shirt Algodão M',
    category: 'tshirt',
    commercialSize: 'M',
    sizingProfile: 'womenswear',
    fabricType: 'cotton',
    mainColor: 'Branco',
    mainColorHex: '#F3EFEA',
    stretch: 'medium',
    condition: 'excellent',
    language: 'pt-PT',
  });

  const sections = panels.map((p) => p.sectionType);
  assert.ok(sections.includes('front_body'), 'T-shirt must have front_body');
  assert.ok(sections.includes('back_body'), 'T-shirt must have back_body');
  assert.ok(sections.includes('sleeve_left'), 'T-shirt must have sleeve_left');
  assert.ok(sections.includes('sleeve_right'), 'T-shirt must have sleeve_right');
  assert.ok(sections.includes('neckband'), 'T-shirt must have neckband');
  assert.ok(sections.includes('hem_band'), 'T-shirt must have hem_band');
  // Never invent non-existent outerwear components on a T-shirt
  assert.ok(!sections.includes('collar_lapel'), 'T-shirt must not invent jacket lapels');
  assert.ok(!sections.includes('front_leg_left'), 'T-shirt must not invent trouser legs');

  const front = panels.find((p) => p.sectionType === 'front_body')!;
  const back = panels.find((p) => p.sectionType === 'back_body')!;
  const leftSleeve = panels.find((p) => p.sectionType === 'sleeve_left')!;
  const rightSleeve = panels.find((p) => p.sectionType === 'sleeve_right')!;
  const neckband = panels.find((p) => p.sectionType === 'neckband')!;
  const hemBand = panels.find((p) => p.sectionType === 'hem_band')!;

  assert.equal(front.usabilityClassification, 'full_panel');
  assert.equal(back.usabilityClassification, 'full_panel');
  assert.equal(leftSleeve.usabilityClassification, 'details_only');
  assert.equal(rightSleeve.usabilityClassification, 'details_only');
  assert.equal(neckband.usabilityClassification, 'details_only');
  assert.equal(hemBand.usabilityClassification, 'details_only');

  const summary = summarizeGarmentRecovery(panels);
  assert.equal(summary.fullPanelUsableAreaCm2, front.usableAreaCm2 + back.usableAreaCm2);
  assert.equal(
    summary.detailsOnlyUsableAreaCm2,
    leftSleeve.usableAreaCm2 + rightSleeve.usableAreaCm2 + neckband.usableAreaCm2 + hemBand.usableAreaCm2,
  );
  assert.equal(summary.usableCuttingAreaCm2, summary.fullPanelUsableAreaCm2);
  assert.ok(summary.detailsOnlyUsableAreaCm2 > 0);
});

// ============================================================================
// TEST B: Localized Damage Isolation (Damaged Left Sleeve Does NOT Penalize Intact Panels)
// ============================================================================
test('Test B: Damaged/unusable left sleeve contributes 0 cm² while intact front, back, and right sleeve remain unaffected', () => {
  const cleanPanels = decomposeGarmentPanels({
    garmentId: 'ts_clean',
    garmentName: 'T-shirt Limpa',
    category: 'tshirt',
    commercialSize: 'M',
    fabricType: 'cotton',
    mainColor: 'Branco',
    mainColorHex: '#F3EFEA',
    stretch: 'medium',
    condition: 'excellent',
  });

  const damagedPanels = decomposeGarmentPanels({
    garmentId: 'ts_dmg',
    garmentName: 'T-shirt Manga Rasgada',
    category: 'tshirt',
    commercialSize: 'M',
    fabricType: 'cotton',
    mainColor: 'Branco',
    mainColorHex: '#F3EFEA',
    stretch: 'medium',
    condition: 'excellent',
    visibleDamage: 'furo grande na manga esquerda inutilizável',
  });

  const cleanFront = cleanPanels.find((p) => p.sectionType === 'front_body')!;
  const cleanBack = cleanPanels.find((p) => p.sectionType === 'back_body')!;
  const cleanRightSleeve = cleanPanels.find((p) => p.sectionType === 'sleeve_right')!;

  const dmgFront = damagedPanels.find((p) => p.sectionType === 'front_body')!;
  const dmgBack = damagedPanels.find((p) => p.sectionType === 'back_body')!;
  const dmgLeftSleeve = damagedPanels.find((p) => p.sectionType === 'sleeve_left')!;
  const dmgRightSleeve = damagedPanels.find((p) => p.sectionType === 'sleeve_right')!;

  assert.equal(dmgLeftSleeve.usabilityClassification, 'unusable');
  assert.equal(dmgLeftSleeve.usableAreaCm2, 0);
  assert.equal(dmgLeftSleeve.geometry?.usableSubregions.length ?? 0, 0);

  // Intact panels MUST NOT suffer any uniform deduction
  assert.equal(dmgFront.usabilityClassification, 'full_panel');
  assert.equal(dmgFront.usableAreaCm2, cleanFront.usableAreaCm2);
  assert.equal(dmgBack.usabilityClassification, 'full_panel');
  assert.equal(dmgBack.usableAreaCm2, cleanBack.usableAreaCm2);
  assert.equal(dmgRightSleeve.usabilityClassification, 'details_only');
  assert.equal(dmgRightSleeve.usableAreaCm2, cleanRightSleeve.usableAreaCm2);
});

// ============================================================================
// TEST C: Partial Use with Localized Center Hole — Disconnected Subregions & Zero Bridging
// ============================================================================
test('Test C: Localized hole creates partial_use panel with excluded damage region; pieces cannot bridge hole while smaller pieces fit intact subregions', () => {
  const basePanels = decomposeGarmentPanels({
    garmentId: 'g_partial',
    garmentName: 'Retalho Plano',
    category: 'fabric_remnant',
    commercialSize: 'M',
    fabricType: 'cotton',
    mainColor: 'Linho Cru',
    mainColorHex: '#E5DEC9',
    stretch: 'none',
    condition: 'excellent',
    lengthCm: 76,
    widthCm: 50,
  });

  const basePanel = recalculateRecoveredPanel(basePanels[0], {
    lengthCm: 76,
    widthCm: 50,
    provenance: 'physically_measured',
    confirmedDisassembled: true,
  });

  // Add a horizontal tear/hole band splitting the panel cleanly into upper & lower subregions
  const holeBand: DamageRegion = {
    id: 'tear_mid',
    kind: 'hole',
    locationLabel: 'Rasgão central horizontal',
    xCm: 0,
    yCm: 32,
    widthCm: 50,
    heightCm: 12,
    shape: 'rect',
  };

  const partialPanel = recalculateRecoveredPanel(basePanel, {
    damageRegions: [holeBand],
    provenance: 'physically_measured',
  });

  assert.equal(partialPanel.usabilityClassification, 'partial_use');
  assert.ok((partialPanel.excludedDamageAreaCm2 ?? 0) > 0, 'Must record excluded damage area');
  assert.ok(partialPanel.geometry, 'Must build panel geometry');
  assert.ok(
    partialPanel.geometry!.usableSubregions.length >= 2,
    'Horizontal split must produce >=2 disconnected subregions',
  );
  assert.equal(partialPanel.geometry!.isDisconnected, true);

  // 1) A tall piece (56 cm high) that would have to bridge across the hole MUST be rejected!
  const bridgingCheck = isRectContainedInPanelGeometry(
    { xCm: 6, yCm: 4, widthCm: 24, heightCm: 56 },
    partialPanel.geometry!,
  );
  assert.equal(bridgingCheck.valid, false);

  const bridgingPiece: PatternPiece = {
    id: 'p_bridge',
    name: 'Painel Longo',
    quantity: 1,
    widthCm: 22,
    heightCm: 54,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'g_partial',
    sourceGarmentName: 'Retalho Plano',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const bridgingReport = runSmartFabricOptimization({
    patternPieces: [bridgingPiece],
    availablePanels: [partialPanel],
    language: 'pt-PT',
  });
  assert.equal(bridgingReport.unplacedPieces.length, 1);
  assert.equal(bridgingReport.status, 'NOT_FEASIBLE');

  // 2) Two wider-than-half pieces (30×22 cm + 3cm SA = 33×25 cm) MUST place one in upper subregion and one in lower subregion!
  const subRegionPieces: PatternPiece = {
    id: 'p_sub_ok',
    name: 'Painel Superior/Inferior',
    quantity: 2,
    widthCm: 30,
    heightCm: 22,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'g_partial',
    sourceGarmentName: 'Retalho Plano',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const intactReport = runSmartFabricOptimization({
    patternPieces: [subRegionPieces],
    availablePanels: [partialPanel],
    language: 'pt-PT',
  });
  assert.equal(intactReport.unplacedPieces.length, 0);
  assert.equal(intactReport.geometryChecksPassed, true);
  assert.equal(intactReport.status, 'FEASIBLE');
  const layout = intactReport.panelLayouts[0];
  assert.equal(layout.placements.length, 2);
  assert.equal(verifyPanelLayoutGeometry(layout).valid, true);
  // Placed in two distinct disconnected subregions on opposite sides of the hole!
  assert.notEqual(layout.placements[0].subregionId, layout.placements[1].subregionId);
});

// ============================================================================
// TEST D: Details-Only Pool Strictly Blocked from Full Structural Pieces
// ============================================================================
test('Test D: details_only components can NEVER supply structural pattern pieces, but CAN supply small details', () => {
  const panels = decomposeGarmentPanels({
    garmentId: 'ts_d',
    garmentName: 'T-shirt Só Mangas',
    category: 'tshirt',
    commercialSize: 'L',
    fabricType: 'cotton',
    mainColor: 'Azul',
    mainColorHex: '#1E3A5F',
    stretch: 'medium',
    condition: 'excellent',
  }).map((p) => recalculateRecoveredPanel(p, { provenance: 'physically_measured' }));

  // Keep ONLY details_only panels (sleeves, neckband, hem_band)
  const detailsOnlyPanels = panels.filter((p) => p.usabilityClassification === 'details_only');
  assert.ok(detailsOnlyPanels.length >= 2);

  // Attempt to place a structural bodice piece (even if its numeric area were small enough to fit inside a sleeve)
  const structuralPiece: PatternPiece = {
    id: 'p_struct',
    name: 'Frente Corpete',
    quantity: 1,
    widthCm: 10,
    heightCm: 10,
    seamAllowanceCm: 1.0,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'ts_d',
    sourceGarmentName: 'T-shirt Só Mangas',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const blockedReport = runSmartFabricOptimization({
    patternPieces: [structuralPiece],
    availablePanels: detailsOnlyPanels,
    language: 'pt-PT',
  });
  assert.equal(blockedReport.unplacedPieces.length, 1);
  assert.equal(blockedReport.status, 'NOT_FEASIBLE');
  assert.equal(blockedReport.fullPanelAvailableAreaCm2, 0);
  assert.ok((blockedReport.detailsOnlyAvailableAreaCm2 ?? 0) > 0);

  // Attempt to place a small detail piece (patch pocket) onto those same details_only panels -> MUST succeed!
  const pocketPiece: PatternPiece = {
    id: 'p_pocket',
    name: 'Bolso Chapado',
    quantity: 1,
    widthCm: 9,
    heightCm: 10,
    seamAllowanceCm: 1.0,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'ts_d',
    sourceGarmentName: 'T-shirt Só Mangas',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'small_detail',
  };

  const detailReport = runSmartFabricOptimization({
    patternPieces: [pocketPiece],
    availablePanels: detailsOnlyPanels,
    language: 'pt-PT',
  });
  assert.equal(detailReport.unplacedPieces.length, 0);
  assert.equal(detailReport.status, 'FEASIBLE');
  assert.ok((detailReport.allocatedDetailsAreaCm2 ?? 0) > 0);
  assert.equal(detailReport.allocatedFullPanelAreaCm2, 0);
});

// ============================================================================
// TEST E: No Double Allocation of the Same Panel / Fabric Region
// ============================================================================
test('Test E: Single panel cannot be double-allocated; second overlapping piece is rejected while two smaller non-overlapping pieces fit', () => {
  const singlePanel = recalculateRecoveredPanel(
    decomposeGarmentPanels({
      garmentId: 'g_e',
      garmentName: 'Painel Único',
      category: 'fabric_remnant',
      commercialSize: 'M',
      fabricType: 'cotton',
      mainColor: 'Cru',
      mainColorHex: '#F3EFEA',
      stretch: 'none',
      condition: 'excellent',
      lengthCm: 60,
      widthCm: 44,
    })[0],
    {
      lengthCm: 60,
      widthCm: 44,
      provenance: 'physically_measured',
      confirmedDisassembled: true,
    },
  );

  // Request 2 large pieces (34×46 + 3 = 37×49) — only ONE can physically fit on a 44×60 panel
  const largeDuplicatePiece: PatternPiece = {
    id: 'p_big',
    name: 'Corpo Grande',
    quantity: 2,
    widthCm: 34,
    heightCm: 46,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'g_e',
    sourceGarmentName: 'Painel Único',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const singleFitReport = runSmartFabricOptimization({
    patternPieces: [largeDuplicatePiece],
    availablePanels: [singlePanel],
    language: 'pt-PT',
  });
  assert.equal(singleFitReport.panelLayouts[0].placements.length, 1);
  assert.equal(singleFitReport.unplacedPieces.length, 1);
  assert.equal(singleFitReport.geometryChecksPassed, true);

  // Request 2 smaller pieces (16×22 + 3 = 19×25) — BOTH genuinely fit side-by-side without overlap
  const twoSmallerPieces: PatternPiece = {
    id: 'p_pair',
    name: 'Painel Lateral',
    quantity: 2,
    widthCm: 16,
    heightCm: 22,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'g_e',
    sourceGarmentName: 'Painel Único',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const dualFitReport = runSmartFabricOptimization({
    patternPieces: [twoSmallerPieces],
    availablePanels: [singlePanel],
    language: 'pt-PT',
  });
  assert.equal(dualFitReport.panelLayouts[0].placements.length, 2);
  assert.equal(dualFitReport.unplacedPieces.length, 0);
  assert.equal(verifyPanelLayoutGeometry(dualFitReport.panelLayouts[0]).valid, true);
});

// ============================================================================
// TEST F: Grain Direction & Stretch Rotation Restrictions Strictly Enforced
// ============================================================================
test('Test F: 90° rotation is rejected when grain direction, knit course, or stretch direction restricts rotation', () => {
  const knitPanel: RecoveredPanel = recalculateRecoveredPanel(
    {
      id: 'p_knit_f',
      garmentId: 'g_f',
      garmentName: 'T-shirt Malha',
      name: 'Corpo Malha',
      sectionType: 'remnant_sheet',
      location: 'front',
      shape: 'rectangle',
      lengthCm: 72,
      widthCm: 36,
      grossAreaCm2: 2592,
      usableAreaCm2: 2200,
      material: 'cotton',
      color: 'Preto',
      colorHex: '#111111',
      stretch: 'medium',
      stretchDirection: 'crosswise',
      rotationRestricted: true,
      grainDirection: 'knit_course',
      damagePercent: 0,
      usability: 'high',
      confirmedDisassembled: true,
      provenance: 'physically_measured',
    },
    { provenance: 'physically_measured' },
  );

  // Wide short piece (48×20 cm): would ONLY fit if rotated 90°, even with piece.grainLocked = false
  const widePiece: PatternPiece = {
    id: 'p_wide',
    name: 'Frente Larga',
    quantity: 1,
    widthCm: 48,
    heightCm: 20,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'g_f',
    sourceGarmentName: 'T-shirt Malha',
    grainLocked: false,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const knitReport = runSmartFabricOptimization({
    patternPieces: [widePiece],
    availablePanels: [knitPanel],
    language: 'pt-PT',
  });
  assert.equal(knitReport.unplacedPieces.length, 1, 'Crosswise knit stretch must forbid 90° rotation');
  assert.equal(knitReport.status, 'NOT_FEASIBLE');

  // Woven panel with no stretch & no rotationRestriction: grainLocked=true rejects rotation, grainLocked=false allows it
  const wovenPanel: RecoveredPanel = recalculateRecoveredPanel(
    {
      id: 'p_woven_f',
      garmentId: 'g_fw',
      garmentName: 'Retalho Algodão',
      name: 'Folha Algodão',
      sectionType: 'remnant_sheet',
      location: 'other',
      shape: 'rectangle',
      lengthCm: 72,
      widthCm: 36,
      grossAreaCm2: 2592,
      usableAreaCm2: 2300,
      material: 'cotton',
      color: 'Branco',
      colorHex: '#EEEEEE',
      stretch: 'none',
      stretchDirection: 'none',
      rotationRestricted: false,
      grainDirection: 'vertical',
      damagePercent: 0,
      usability: 'high',
      confirmedDisassembled: true,
      provenance: 'physically_measured',
    },
    { provenance: 'physically_measured' },
  );

  const lockedWovenReport = runSmartFabricOptimization({
    patternPieces: [{ ...widePiece, sourceGarmentId: 'g_fw', grainLocked: true }],
    availablePanels: [wovenPanel],
    language: 'pt-PT',
  });
  assert.equal(lockedWovenReport.unplacedPieces.length, 1, 'grainLocked=true must forbid 90° rotation');

  const unlockedWovenReport = runSmartFabricOptimization({
    patternPieces: [{ ...widePiece, sourceGarmentId: 'g_fw', grainLocked: false }],
    availablePanels: [wovenPanel],
    language: 'pt-PT',
  });
  assert.equal(unlockedWovenReport.unplacedPieces.length, 0, 'Unlocked woven panel without stretch may rotate 90°');
  assert.equal(unlockedWovenReport.panelLayouts[0].placements[0].rotated, true);
});

// ============================================================================
// TEST G: 2 T-Shirts -> Dress vs. 2 T-Shirts -> Top Independent Geometric Evaluation
// ============================================================================
test('Test G: 2 T-shirts for a Dress is honestly flagged insufficient/adapted, whereas the exact same 2 T-shirts for a Top fit geometrically', async () => {
  const tshirt1 = makeSessionTshirt('ts_g1', 'T-shirt Branca #1', { size: 'M' });
  const tshirt2 = makeSessionTshirt('ts_g2', 'T-shirt Cinza #2', { size: 'M' });
  const twoTshirts = [tshirt1, tshirt2];

  // Case 1: Dress requested from 2 M T-shirts
  const dressAssessment = evaluateFeasibilityForDesignBrief({
    garments: twoTshirts,
    brief: makeBrief('dress', ['ts_g1', 'ts_g2']),
    language: 'pt-PT',
  });
  assert.equal(
    dressAssessment.tier,
    'not_feasible_as_requested',
    '2 M T-shirts must not be declared feasible for a full midi dress from supplied cloth alone',
  );
  assert.ok(dressAssessment.shortfallCm2 > 0);
  assert.equal(
    dressAssessment.recommendedAdaptedCategory,
    'top',
    'Geometric trial fitting should recommend top for 2 M jersey T-shirts',
  );

  // Full creative engine generates 3 independently evaluated proposals for the dress request
  const dressGen = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: twoTshirts,
    brief: makeBrief('dress', ['ts_g1', 'ts_g2']),
    language: 'pt-PT',
    renderVisuals: false,
  });
  assert.equal(dressGen.proposals.length, 3);
  assert.equal(dressGen.externalAiCalls, 0);
  assert.equal(dressGen.feasibilityAssessment.tier, 'not_feasible_as_requested');

  // Case 2: Exact same 2 M T-shirts requested for a Top (independent geometric trial!)
  const topAssessment = evaluateFeasibilityForDesignBrief({
    garments: twoTshirts,
    brief: makeBrief('top', ['ts_g1', 'ts_g2']),
    language: 'pt-PT',
  });
  assert.equal(topAssessment.structuralPiecesPlacedRatio, 1);
  assert.equal(
    topAssessment.tier,
    'pending_physical_verification',
    'Estimated 2 T-shirts fitting a top must be pending_physical_verification (never claiming physically verified)',
  );

  // When physically measured, the exact same 2 T-shirts for a Top reach feasible_from_supplied
  const measuredTshirts = [
    makeSessionTshirt('ts_gm1', 'T-shirt Medida #1', { size: 'M', physicallyMeasured: true }),
    makeSessionTshirt('ts_gm2', 'T-shirt Medida #2', { size: 'M', physicallyMeasured: true }),
  ];
  const measuredTopAssessment = evaluateFeasibilityForDesignBrief({
    garments: measuredTshirts,
    brief: makeBrief('top', ['ts_gm1', 'ts_gm2']),
    language: 'pt-PT',
  });
  assert.equal(measuredTopAssessment.tier, 'feasible_from_supplied');
});

// ============================================================================
// TEST H: 100% Unusable Garment Handling (Zero Material, Never Selected)
// ============================================================================
test('Test H: 100% unusable garment contributes 0 cm², blocks generation honestly, and is never selected when a usable garment exists', async () => {
  const unusableTshirt = makeSessionTshirt('ts_unusable', 'T-shirt Destruída', {
    panelUsabilityOverrides: {
      front_body: 'unusable',
      back_body: 'unusable',
      sleeve_left: 'unusable',
      sleeve_right: 'unusable',
      neckband: 'unusable',
      hem_band: 'unusable',
    },
  });

  const summary = summarizeGarmentRecovery(unusableTshirt.recoveredPanels);
  assert.equal(summary.fullPanelUsableAreaCm2, 0);
  assert.equal(summary.detailsOnlyUsableAreaCm2, 0);
  assert.equal(summary.estimatedRecoverableAreaCm2, 0);
  assert.equal(summary.usableCuttingAreaCm2, 0);
  assert.equal(summary.componentCounts.unusable, unusableTshirt.recoveredPanels.length);

  const assessment = evaluateFeasibilityForDesignBrief({
    garments: [unusableTshirt],
    brief: makeBrief('top', ['ts_unusable']),
    language: 'pt-PT',
  });
  assert.equal(assessment.tier, 'not_feasible_as_requested');
  assert.equal(assessment.totalUsableSourceCm2, 0);
  assert.equal(assessment.recommendedAdaptedCategory, undefined);

  // When paired with a usable garment, creative engine & optimizer must NEVER allocate panels from the 100% unusable garment
  const usableTshirt = makeSessionTshirt('ts_good', 'T-shirt Intacta', {
    size: 'L',
    physicallyMeasured: true,
  });
  const mixedGen = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: [unusableTshirt, usableTshirt],
    brief: makeBrief('top', ['ts_unusable', 'ts_good']),
    language: 'pt-PT',
    renderVisuals: false,
  });
  assert.equal(mixedGen.proposals.length, 3);
  const allMixedPanels = [...unusableTshirt.recoveredPanels, ...usableTshirt.recoveredPanels];
  for (const prop of mixedGen.proposals) {
    const opt = runSmartFabricOptimization({
      patternPieces: prop.patternPieces,
      availablePanels: allMixedPanels,
      language: 'pt-PT',
    });
    const usedUnusableGarmentLayout = opt.panelLayouts.some(
      (l) => l.garmentName === 'T-shirt Destruída' && l.placements.length > 0,
    );
    assert.equal(
      usedUnusableGarmentLayout,
      false,
      'Unusable garment must NEVER receive cutting placements',
    );
  }
});

// ============================================================================
// TEST I: Estimated vs. Physically Measured Provenance Honesty
// ============================================================================
test('Test I: Estimates & confirmedDisassembled alone NEVER grant physically_measured or production_ready', () => {
  const estimatedPanels = decomposeGarmentPanels({
    garmentId: 'g_i',
    garmentName: 'Camisa M Estimada',
    category: 'shirt',
    commercialSize: 'M',
    fabricType: 'cotton',
    mainColor: 'Branco',
    mainColorHex: '#FFFFFF',
    stretch: 'none',
    condition: 'excellent',
  }).map((p) => ({ ...p, confirmedDisassembled: true })); // Clicked disassembled WITHOUT measuring

  const summary = summarizeGarmentRecovery(estimatedPanels);
  assert.equal(
    summary.confirmedRecoveredAreaCm2,
    0,
    'confirmedDisassembled alone must NOT inflate confirmedRecoveredAreaCm2',
  );

  const partnerApproval: AtelierApprovalRecord = {
    id: 'apr_test_1',
    projectId: 'proj_test_1',
    projectVersion: 1,
    approvedByUid: 'partner_1',
    approvedByRole: 'partner',
    approvedByEmail: 'mestre@atelier.pt',
    approvedAt: new Date().toISOString(),
    checksCompleted: ['grain_verified', 'measurements_confirmed'],
    conditions: '',
  };

  const smallPiece: PatternPiece = {
    id: 'p_i',
    name: 'Corpete Frontal',
    quantity: 1,
    widthCm: 20,
    heightCm: 26,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'g_i',
    sourceGarmentName: 'Camisa M Estimada',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  // Even WITH atelier approval, unmeasured panels MUST NOT reach production_ready!
  const unmeasuredReport = runSmartFabricOptimization({
    patternPieces: [smallPiece],
    availablePanels: estimatedPanels,
    atelierApproval: partnerApproval,
    language: 'pt-PT',
  });
  assert.notEqual(unmeasuredReport.validationStage, 'production_ready');
  assert.equal(unmeasuredReport.status, 'MEASUREMENTS_REQUIRED');

  // Once physically measured + verified atelier approval -> production_ready IS granted!
  const measuredPanels = estimatedPanels.map((p) =>
    recalculateRecoveredPanel(p, { provenance: 'physically_measured' }),
  );
  const measuredSummary = summarizeGarmentRecovery(measuredPanels);
  assert.ok(measuredSummary.confirmedRecoveredAreaCm2 > 0);

  const measuredReport = runSmartFabricOptimization({
    patternPieces: [smallPiece],
    availablePanels: measuredPanels,
    atelierApproval: partnerApproval,
    language: 'pt-PT',
  });
  assert.equal(measuredReport.status, 'FEASIBLE');
  assert.equal(measuredReport.validationStage, 'production_ready');
});

// ============================================================================
// TEST J: Panel Deduplication & Monotonic Non-Double-Deducted Material Accounting
// ============================================================================
test('Test J: Duplicate panel IDs are deduplicated and accounting obeys original >= afterDismantling >= full + details', () => {
  const panels = decomposeGarmentPanels({
    garmentId: 'g_j',
    garmentName: 'Jeans M',
    category: 'jeans',
    commercialSize: 'M',
    fabricType: 'denim',
    mainColor: 'Índigo',
    mainColorHex: '#1E3A5F',
    stretch: 'none',
    condition: 'good',
  });

  const singleSummary = summarizeGarmentRecovery(panels);
  const dupSummary = summarizeGarmentRecovery([...panels, ...panels]);

  assert.equal(dupSummary.originalAreaCm2, singleSummary.originalAreaCm2);
  assert.equal(dupSummary.fullPanelUsableAreaCm2, singleSummary.fullPanelUsableAreaCm2);
  assert.equal(dupSummary.detailsOnlyUsableAreaCm2, singleSummary.detailsOnlyUsableAreaCm2);
  assert.equal(dupSummary.dismantlingLossAreaCm2, singleSummary.dismantlingLossAreaCm2);

  assert.ok(singleSummary.originalAreaCm2 >= singleSummary.remainingAfterDismantlingAreaCm2);
  assert.ok(
    singleSummary.remainingAfterDismantlingAreaCm2 >=
      singleSummary.fullPanelUsableAreaCm2 + singleSummary.detailsOnlyUsableAreaCm2,
  );

  // Verify buildPanelGeometry keeps dismantling loss strictly positive and smaller than outer contour
  const { geometry } = buildPanelGeometry({
    widthCm: 48,
    lengthCm: 64,
    shape: 'rectangle',
    sectionType: 'front_body',
    fabricType: 'cotton',
    stretch: 'medium',
  });
  assert.ok(geometry.dismantlingLossAreaCm2 > 0);
  assert.ok(geometry.netContourAreaCm2 < geometry.outerContourAreaCm2);
  assert.ok(geometry.usableSubregionTotalAreaCm2 <= geometry.netContourAreaCm2);
});

// ============================================================================
// TEST K: Visual Analyzer Component Findings Without Fabricating Measurements
// ============================================================================
test('Test K: Internal visual analyzer flags localized sleeve damage and short-sleeve detail tier without inventing physical cm', async () => {
  const analysis = await analyzeGarmentInternally({
    photos: [],
    notes: 'T-shirt branca com furo na manga esquerda',
    language: 'pt-PT',
  });

  assert.equal(analysis.category, 'tshirt');
  assert.equal(analysis.analysisProvenance, 'atelier_internal_vision_heuristic');
  assert.ok(
    analysis.componentFindings.some((f) => f.sectionType === 'sleeve_left'),
    'Should flag left sleeve finding',
  );
  assert.ok(
    analysis.componentFindings.some((f) => f.suggestedUsability === 'details_only'),
    'Should note short T-shirt sleeve details_only classification',
  );
  assert.ok(analysis.missingMeasurements.length > 0, 'Must honestly report missing physical measurements');
  assert.ok(
    /n[ãa]o confirmada|etiqueta/i.test(analysis.suggestedComposition),
    'Must not fabricate exact fiber % when not provided',
  );
});
