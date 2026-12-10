import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  DesignBrief,
  FabricType,
  GarmentCategory,
  PatternPiece,
  PhotoAngle,
  RecoveredPanel,
  SessionSourceGarment,
  TargetGarmentCategory,
} from '../../types/studio';
import {
  decomposeGarmentWithRange,
  summarizeGarmentRecovery,
} from '../textileRecovery';
import {
  runSmartFabricOptimization,
  verifyPanelLayoutGeometry,
} from '../fabricOptimizer';
import { AtelierReverieCreativeEngine } from './atelierCreativeEngine';
import { analyzeGarmentInternally } from './visualGarmentAnalyzer';
import { buildProposalVisualManifest } from './visualGenerationPipeline';
import { AI_RECOMMEND_CUT_ID } from '../../data/cutCatalog';

function makeSourceGarment(opts: {
  id: string;
  name: string;
  category: GarmentCategory;
  size?: SessionSourceGarment['commercialSize'];
  fabricType?: FabricType;
  colorHex?: string;
  colorName?: string;
  measured?: boolean;
  photosCount?: number;
  allUnusable?: boolean;
}): SessionSourceGarment {
  const fabricType = opts.fabricType ?? 'cotton';
  const colorHex = opts.colorHex ?? '#3B4D6B';
  const colorName = opts.colorName ?? 'Azul';
  const condition = opts.allUnusable ? 'worn' : 'good';

  const decomp = decomposeGarmentWithRange({
    garmentId: opts.id,
    garmentName: opts.name,
    category: opts.category,
    commercialSize: opts.size ?? 'M',
    sizingProfile: 'womenswear',
    fabricType,
    mainColor: colorName,
    mainColorHex: colorHex,
    condition,
    stretch: 'none',
    language: 'pt-PT',
  });

  const panels: RecoveredPanel[] = decomp.panels.map((p) => {
    if (opts.allUnusable) {
      return {
        ...p,
        usability: 'unusable',
        usabilityClassification: 'unusable',
        usableAreaCm2: 0,
        damagePercent: 100,
      };
    }
    return opts.measured
      ? {
          ...p,
          provenance: 'physically_measured',
          confirmedDisassembled: true,
        }
      : p;
  });

  const summary = summarizeGarmentRecovery(panels);
  const angles: PhotoAngle[] = ['front', 'back', 'fabric_closeup', 'damage_detail'];
  const tempPhotos = Array.from({ length: opts.photosCount ?? 1 }, (_, i) => ({
    id: `${opts.id}-ph-${i}`,
    angle: angles[i % angles.length],
    objectUrl: `blob:atelier/${opts.id}/${angles[i % angles.length]}`,
    transientDataUrl: `data:image/jpeg;base64,MOCK_${opts.id}_${i}`,
    mimeType: 'image/jpeg',
    sizeBytes: 4096,
    addedAt: new Date().toISOString(),
  }));

  return {
    id: opts.id,
    name: opts.name,
    category: opts.category,
    commercialSize: opts.size ?? 'M',
    sizingProfile: 'womenswear',
    mainColor: colorName,
    mainColorHex: colorHex,
    secondaryColors: [],
    condition,
    visibleDamage: opts.allUnusable ? 'Totalmente rasgado' : '',
    stains: '',
    existingModifications: '',
    fabricType,
    composition: fabricType,
    compositionConfirmed: true,
    thickness: 'medium',
    stretch: 'none',
    texture: 'woven',
    comments: '',
    measurements: {
      provenance: opts.measured ? 'physically_measured' : 'standard_size_estimate',
    },
    tempPhotos,
    recoveredPanels: panels,
    recoveryRange: decomp.range,
    ...summary,
    disassemblyConfirmed: Boolean(opts.measured),
    provenance: opts.measured ? 'physically_measured' : 'standard_size_estimate',
  };
}

function makeManualPanel(overrides: Partial<RecoveredPanel> & {
  id: string;
  garmentId: string;
  garmentName: string;
  name: string;
  widthCm: number;
  lengthCm: number;
}): RecoveredPanel {
  const gross = Math.round(overrides.widthCm * overrides.lengthCm);
  const usable = overrides.usableAreaCm2 ?? Math.round(gross * 0.85);
  return {
    sectionType: overrides.sectionType ?? 'front_panel',
    material: overrides.material ?? 'cotton',
    color: overrides.color ?? 'Azul',
    colorHex: overrides.colorHex ?? '#334455',
    stretch: overrides.stretch ?? 'none',
    grainDirection: overrides.grainDirection ?? 'vertical',
    shape: overrides.shape ?? 'rectangle',
    damagePercent: overrides.damagePercent ?? 0,
    usability: overrides.usability ?? 'high',
    usabilityClassification: overrides.usabilityClassification ?? 'full_panel',
    provenance: overrides.provenance ?? 'physically_measured',
    confirmedDisassembled: overrides.confirmedDisassembled ?? true,
    grossAreaCm2: overrides.grossAreaCm2 ?? gross,
    usableAreaCm2: usable,
    ...overrides,
  };
}

function makeBrief(
  garmentIds: string[],
  targetCategory: TargetGarmentCategory,
  length: DesignBrief['length'] = 'standard',
): DesignBrief {
  return {
    selectedGarmentIds: garmentIds,
    targetCategory,
    targetCutId: AI_RECOMMEND_CUT_ID,
    targetCutLabel: 'Recomendado pelo Atelier',
    targetSize: 'M',
    targetSizingProfile: 'womenswear',
    targetFit: 'regular',
    styles: ['minimalist', 'elegant', 'avant_garde'],
    preferredColors: '',
    silhouette: '',
    length,
    neckline: '',
    collar: '',
    sleeveType: '',
    waistline: '',
    fit: 'tailored',
    decorativeDetails: '',
    textureCombinations: '',
    complexity: 'intermediate',
    dreamDescription: 'Criação de alfaiataria circular fiel à categoria pedida.',
    additionalInstructions: '',
  };
}

// =========================================================================
// TEST A: Request jacket (casaco) -> 3 jacket proposals, zero other categories
// =========================================================================
test('Test A: Requesting jacket (casaco) always returns exactly 3 jacket proposals and never top/skirt/dress', async () => {
  const garments = [
    makeSourceGarment({ id: 'd1', name: 'Vestido Algodão Azul', category: 'dress', size: 'L', fabricType: 'cotton', colorHex: '#2C425B' }),
    makeSourceGarment({ id: 'd2', name: 'Vestido Linho Areia', category: 'dress', size: 'M', fabricType: 'linen', colorHex: '#C7B89E' }),
    makeSourceGarment({ id: 'd3', name: 'Vestido Sarja Verde', category: 'dress', size: 'L', fabricType: 'cotton', colorHex: '#3A4A36' }),
  ];

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments,
    brief: makeBrief(['d1', 'd2', 'd3'], 'jacket'),
    language: 'pt-PT',
    renderVisuals: false,
  });

  assert.equal(result.externalAiCalls, 0);
  assert.equal(result.proposals.length, 3);
  for (const p of result.proposals) {
    assert.equal(p.targetCategory, 'jacket', `Expected jacket, received ${p.targetCategory}`);
    assert.equal(p.creativeEngine?.adaptedFromCategory, undefined);
  }
  const uniqueNames = new Set(result.proposals.map((p) => p.name));
  assert.equal(uniqueNames.size, 3, 'All 3 jacket proposals must have distinct names');
});

// =========================================================================
// TEST B: Request dress (vestido) -> 3 dress proposals
// =========================================================================
test('Test B: Requesting dress (vestido) always returns exactly 3 dress proposals', async () => {
  const garments = [
    makeSourceGarment({ id: 'g1', name: 'Vestido Linho', category: 'dress', size: 'L', fabricType: 'linen', colorHex: '#D5C7B2' }),
    makeSourceGarment({ id: 'g2', name: 'Saia Midi Algodão', category: 'skirt', size: 'M', fabricType: 'cotton', colorHex: '#2E3A48' }),
    makeSourceGarment({ id: 'g3', name: 'Camisa Popeline', category: 'shirt', size: 'L', fabricType: 'cotton', colorHex: '#F3EFE8' }),
  ];

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments,
    brief: makeBrief(['g1', 'g2', 'g3'], 'dress', 'midi'),
    language: 'pt-PT',
    renderVisuals: false,
  });

  assert.equal(result.proposals.length, 3);
  for (const p of result.proposals) {
    assert.equal(p.targetCategory, 'dress');
    assert.equal(p.creativeEngine?.adaptedFromCategory, undefined);
  }
});

// =========================================================================
// TEST C: Insufficient materials -> NEVER automatic category switch; honest deficit
// =========================================================================
test('Test C: Insufficient materials never switch category automatically and disclose missing pieces & m²', async () => {
  const tinyGarments = [
    makeSourceGarment({ id: 't1', name: 'T-shirt S Branca', category: 'tshirt', size: 'S', fabricType: 'cotton', colorHex: '#F2EFE9', measured: true }),
    makeSourceGarment({ id: 't2', name: 'T-shirt S Preta', category: 'tshirt', size: 'S', fabricType: 'cotton', colorHex: '#1D1D1F', measured: true }),
  ];

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: tinyGarments,
    brief: makeBrief(['t1', 't2'], 'coat', 'maxi'),
    language: 'pt-PT',
    renderVisuals: false,
  });

  assert.equal(result.proposals.length, 3);
  for (const p of result.proposals) {
    assert.equal(p.targetCategory, 'coat', 'Must NEVER silently switch coat to top/skirt');
    assert.equal(p.creativeEngine?.adaptedFromCategory, undefined);
    assert.notEqual(
      p.creativeEngine?.feasibilityTier,
      'feasible_from_supplied',
      'Insufficient cloth coat must NEVER be marked feasible_from_supplied',
    );
    assert.ok(
      (p.creativeEngine?.missingStructuralPieces?.length ?? 0) > 0,
      'Must list missing structural pieces',
    );
    assert.ok(
      (p.creativeEngine?.complementaryFabricM2 ?? 0) > 0,
      'Must quantify complementary fabric in m²',
    );
  }
  assert.ok(
    result.feasibilityAssessment.recommendedAdaptedCategory !== undefined,
    'Optional advisory alternative category should be available without mutating proposals',
  );
});

// =========================================================================
// TEST D: Multiple photos of ONE garment NEVER multiply fabric area
// =========================================================================
test('Test D: Multiple photos of the same garment fuse into one garment without multiplying area', async () => {
  const onePhotoGarment = makeSourceGarment({
    id: 'dress-1p',
    name: 'Vestido Linho Verde',
    category: 'dress',
    size: 'M',
    fabricType: 'linen',
    photosCount: 1,
  });
  const fourPhotoGarment = makeSourceGarment({
    id: 'dress-4p',
    name: 'Vestido Linho Verde',
    category: 'dress',
    size: 'M',
    fabricType: 'linen',
    photosCount: 4,
  });

  assert.equal(
    fourPhotoGarment.fullPanelUsableAreaCm2,
    onePhotoGarment.fullPanelUsableAreaCm2,
    '4 photos of the same garment must produce identical structural usable area as 1 photo',
  );
  assert.equal(
    fourPhotoGarment.estimatedRecoverableAreaCm2,
    onePhotoGarment.estimatedRecoverableAreaCm2,
    '4 photos must NEVER multiply estimated recoverable area',
  );

  const analysis = await analyzeGarmentInternally({
    garmentId: 'dress-4p',
    photos: [
      { dataUrl: 'data:image/jpeg;base64,FRONT_PHOTO', angle: 'front' },
      { dataUrl: 'data:image/jpeg;base64,BACK_PHOTO', angle: 'back' },
      { dataUrl: 'data:image/jpeg;base64,CLOSEUP_PHOTO', angle: 'fabric_closeup' },
      { dataUrl: 'data:image/jpeg;base64,DAMAGE_PHOTO', angle: 'damage_detail' },
    ],
    notes: 'Vestido midi em linho verde com pequeno furo perto da bainha',
    language: 'pt-PT',
  });

  assert.equal(analysis.representsSingleGarment, true);
  assert.equal(analysis.garmentId, 'dress-4p');
  assert.equal(analysis.analyzedPhotoCount, 4);
  assert.equal(analysis.perPhotoAnalyses.length, 4);
  assert.ok(analysis.analyzedAngles.includes('damage_detail'));
  assert.ok(
    analysis.damageClues.length > 0 && analysis.componentFindings.length > 0,
    'damage_detail photo + hem defect note must register localized damage cues and component findings',
  );
  assert.ok(analysis.userConfirmationQuestions.length > 0);
});

// =========================================================================
// TEST E: details_only material NEVER counts as structural fabric
// =========================================================================
test('Test E: details_only components never inflate structural area and never accept structural pieces', () => {
  const detailsOnlyPanel = makeManualPanel({
    id: 'p-sleeve-detail',
    garmentId: 'g-1',
    garmentName: 'Camisa Linho',
    name: 'Manga Estreita / Colarinho',
    sectionType: 'sleeve_left',
    widthCm: 40,
    lengthCm: 50,
    grossAreaCm2: 2000,
    usableAreaCm2: 1600,
    material: 'linen',
    colorHex: '#C5B8A5',
    shape: 'curved',
    usability: 'trim_only',
    usabilityClassification: 'details_only',
  });

  const summary = summarizeGarmentRecovery([detailsOnlyPanel]);
  assert.equal(summary.fullPanelUsableAreaCm2, 0);
  assert.equal(summary.detailsOnlyUsableAreaCm2, 1600);

  const structuralPiece: PatternPiece = {
    id: 'front-bodice',
    name: 'Frente Corpo Casaco',
    quantity: 1,
    widthCm: 28,
    heightCm: 40,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'linen',
    sourceGarmentId: 'g-1',
    sourceGarmentName: 'Camisa Linho',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const report = runSmartFabricOptimization({
    patternPieces: [structuralPiece],
    availablePanels: [detailsOnlyPanel],
    language: 'pt-PT',
  });

  assert.equal(report.status, 'NOT_FEASIBLE');
  assert.equal(report.unplacedPieces.length, 1);
  assert.equal(report.totalAllocatedAreaCm2, 0);
});

// =========================================================================
// TEST F: unusable material ALWAYS contributes 0
// =========================================================================
test('Test F: unusable panels contribute 0 cm² and receive 0 placements', () => {
  const unusableGarment = makeSourceGarment({
    id: 'g-ruined',
    name: 'Casaco Rasgado',
    category: 'jacket',
    fabricType: 'wool',
    allUnusable: true,
  });

  assert.equal(unusableGarment.fullPanelUsableAreaCm2, 0);
  assert.equal(unusableGarment.detailsOnlyUsableAreaCm2, 0);
  assert.equal(unusableGarment.estimatedRecoverableAreaCm2, 0);

  const smallPocket: PatternPiece = {
    id: 'pocket',
    name: 'Bolso',
    quantity: 1,
    widthCm: 10,
    heightCm: 12,
    seamAllowanceCm: 1,
    requiredMaterial: 'wool',
    sourceGarmentId: 'g-ruined',
    sourceGarmentName: 'Casaco Rasgado',
    grainLocked: false,
    stretchRequired: 'none',
    componentRole: 'small_detail',
  };

  const report = runSmartFabricOptimization({
    patternPieces: [smallPocket],
    availablePanels: unusableGarment.recoveredPanels,
    language: 'pt-PT',
  });

  assert.equal(report.status, 'NOT_FEASIBLE');
  assert.equal(report.totalAvailableAreaCm2, 0);
  assert.equal(report.totalAllocatedAreaCm2, 0);
  assert.equal(report.unplacedPieces.length, 1);
});

// =========================================================================
// TEST G: High summed total area from narrow strips NEVER overrides geometry
// =========================================================================
test('Test G: High summed area from many narrow strips cannot satisfy a wide continuous pattern piece', () => {
  const narrowStrips: RecoveredPanel[] = Array.from({ length: 12 }, (_, i) =>
    makeManualPanel({
      id: `strip-${i}`,
      garmentId: 'g-strips',
      garmentName: 'Tiras Estreitas',
      name: `Tira ${i + 1}`,
      sectionType: 'leg_front_left',
      widthCm: 18,
      lengthCm: 75,
      grossAreaCm2: 1350,
      usableAreaCm2: 1100,
    }),
  );

  // Total area = 13,200 cm² (1.32 m²), far larger than piece area (2,400 cm²),
  // yet NO single strip is wide enough for a 40 × 60 cm continuous back panel!
  const wideBack: PatternPiece = {
    id: 'wide-back',
    name: 'Costas Inteiras',
    quantity: 1,
    widthCm: 40,
    heightCm: 60,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'g-strips',
    sourceGarmentName: 'Tiras Estreitas',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const report = runSmartFabricOptimization({
    patternPieces: [wideBack],
    availablePanels: narrowStrips,
    language: 'pt-PT',
  });

  assert.ok(report.totalAvailableAreaCm2 > report.totalRequiredAreaCm2 * 4);
  assert.equal(report.status, 'NOT_FEASIBLE');
  assert.equal(report.unplacedPieces.length, 1);
});

// =========================================================================
// TEST H: Single panel region NEVER allocated twice (zero overlap)
// =========================================================================
test('Test H: Same region of a panel is never allocated twice and passes verifyPanelLayoutGeometry', () => {
  const singlePanel = makeManualPanel({
    id: 'p-single',
    garmentId: 'g-single',
    garmentName: 'Painel Único',
    name: 'Painel Costas',
    sectionType: 'back_panel',
    widthCm: 45,
    lengthCm: 55,
    grossAreaCm2: 2475,
    usableAreaCm2: 2050,
    colorHex: '#4A5D4E',
  });

  // Two pieces each 36 × 45 cm (+3 cm seam = 39 × 48 cm): ONLY ONE can fit inside 45 × 55 cm!
  const twoLargePieces: PatternPiece = {
    id: 'twin-body',
    name: 'Corpo Principal',
    quantity: 2,
    widthCm: 36,
    heightCm: 45,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'cotton',
    sourceGarmentId: 'g-single',
    sourceGarmentName: 'Painel Único',
    grainLocked: true,
    stretchRequired: 'none',
    componentRole: 'structural_panel',
  };

  const report = runSmartFabricOptimization({
    patternPieces: [twoLargePieces],
    availablePanels: [singlePanel],
    language: 'pt-PT',
  });

  assert.equal(report.geometryChecksPassed, true);
  assert.equal(report.panelLayouts[0].placements.length, 1, 'Only 1 instance can fit; 2nd must not overlap');
  assert.equal(report.unplacedPieces.length, 1, '2nd overlapping instance must be rejected as unplaced');
  const geoCheck = verifyPanelLayoutGeometry(report.panelLayouts[0]);
  assert.equal(geoCheck.valid, true);
});

// =========================================================================
// TEST I: Unmeasured estimates NEVER reach feasible_from_supplied or production_ready
// =========================================================================
test('Test I: Unmeasured commercial-size estimates never reach feasible_from_supplied or production_ready', async () => {
  const unmeasuredGarments = [
    makeSourceGarment({ id: 'u1', name: 'Vestido L Linho', category: 'dress', size: 'L', fabricType: 'linen', measured: false }),
    makeSourceGarment({ id: 'u2', name: 'Vestido XL Algodão', category: 'dress', size: 'XL', fabricType: 'cotton', measured: false }),
    makeSourceGarment({ id: 'u3', name: 'Casaco L Sarja', category: 'jacket', size: 'L', fabricType: 'cotton', measured: false }),
  ];

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: unmeasuredGarments,
    brief: makeBrief(['u1', 'u2', 'u3'], 'top'),
    language: 'pt-PT',
    renderVisuals: false,
  });

  for (const p of result.proposals) {
    assert.notEqual(
      p.creativeEngine?.feasibilityTier,
      'feasible_from_supplied',
      'Unmeasured panels must NEVER yield feasible_from_supplied',
    );
    assert.notEqual(p.validationStage, 'production_ready');
    assert.notEqual(p.feasibilityReport?.status, 'FEASIBLE');
    assert.equal(p.feasibilityReport?.allPanelsPhysicallyMeasured, false);
  }
});

// =========================================================================
// TEST J: Individual per-proposal validation (never cloning Proposal 1's verdict)
// =========================================================================
test('Test J: All 3 proposals are validated individually with distinct pattern geometries and independent feasibility tiers', async () => {
  const baseGarment = makeSourceGarment({
    id: 'm-1',
    name: 'Vestido Sarja Medido',
    category: 'dress',
    size: 'M',
    fabricType: 'cotton',
    colorHex: '#2F4858',
    measured: true,
  });

  const exactPanels: RecoveredPanel[] = [
    makeManualPanel({
      id: 'mp-1',
      garmentId: 'm-1',
      garmentName: 'Vestido Sarja Medido',
      name: 'Painel Frente Saia',
      sectionType: 'skirt_front',
      widthCm: 54,
      lengthCm: 62,
      colorHex: '#2F4858',
    }),
    makeManualPanel({
      id: 'mp-2',
      garmentId: 'm-1',
      garmentName: 'Vestido Sarja Medido',
      name: 'Painel Costas Saia',
      sectionType: 'skirt_back',
      widthCm: 54,
      lengthCm: 62,
      colorHex: '#2F4858',
    }),
    makeManualPanel({
      id: 'mp-3',
      garmentId: 'm-1',
      garmentName: 'Vestido Sarja Medido',
      name: 'Painel Corpo Superior',
      sectionType: 'front_bodice',
      widthCm: 48,
      lengthCm: 52,
      colorHex: '#2F4858',
    }),
    makeManualPanel({
      id: 'mp-4',
      garmentId: 'm-1',
      garmentName: 'Vestido Sarja Medido',
      name: 'Painel Lateral',
      sectionType: 'back_bodice',
      widthCm: 46,
      lengthCm: 48,
      colorHex: '#2F4858',
    }),
  ];
  const sum = summarizeGarmentRecovery(exactPanels);
  const controlledGarment: SessionSourceGarment = {
    ...baseGarment,
    recoveredPanels: exactPanels,
    ...sum,
  };

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: [controlledGarment],
    brief: makeBrief(['m-1'], 'jacket'),
    language: 'pt-PT',
    renderVisuals: false,
  });

  assert.equal(result.proposals.length, 3);
  const [p1, p2, p3] = result.proposals;
  assert.equal(p1.targetCategory, 'jacket');
  assert.equal(p2.targetCategory, 'jacket');
  assert.equal(p3.targetCategory, 'jacket');

  // Verify each proposal has its OWN distinct pattern requirement (not identical copies!)
  assert.notEqual(
    p1.feasibilityReport?.totalRequiredAreaCm2,
    p3.feasibilityReport?.totalRequiredAreaCm2,
    'Proposal 1 (structured full tailored) and Proposal 3 (compact cropped modular) must have distinct required areas',
  );

  // Verify each proposal's feasibilityTier reflects its OWN FeasibilityReport
  for (const p of [p1, p2, p3]) {
    const rep = p.feasibilityReport!;
    if (rep.unplacedPieces.length === 0 && rep.allPanelsPhysicallyMeasured && rep.status === 'FEASIBLE') {
      assert.equal(p.creativeEngine?.complementaryFabricM2, 0);
    } else if (rep.unplacedPieces.length > 0) {
      assert.ok((p.creativeEngine?.complementaryFabricM2 ?? 0) > 0);
      assert.notEqual(p.creativeEngine?.feasibilityTier, 'feasible_from_supplied');
    }
  }
});

// =========================================================================
// TEST K: Visual manifest binds strictly to assigned panels & never leaks unassigned garments
// =========================================================================
test('Test K: ProposalVisualManifest binds strictly to placed panels and excludes unassigned/unusable garments', async () => {
  const usableDress = makeSourceGarment({
    id: 'g-usable',
    name: 'Vestido Algodão Azul',
    category: 'dress',
    size: 'L',
    fabricType: 'cotton',
    colorHex: '#253D5B',
    measured: true,
    photosCount: 3,
  });
  const ruinedGarment = makeSourceGarment({
    id: 'g-unusable-extra',
    name: 'Camisa Vermelha Rasgada',
    category: 'shirt',
    size: 'M',
    fabricType: 'cotton',
    colorHex: '#B83227',
    allUnusable: true,
    photosCount: 2,
  });

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: [usableDress, ruinedGarment],
    brief: makeBrief(['g-usable', 'g-unusable-extra'], 'top'),
    language: 'pt-PT',
    renderVisuals: false,
  });

  for (const p of result.proposals) {
    const manifest = p.creativeEngine?.visualManifest;
    assert.ok(manifest, 'Every proposal must have a ProposalVisualManifest');
    assert.equal(manifest.targetCategory, 'top');
    assert.ok(
      !manifest.assignedGarmentIds.includes('g-unusable-extra'),
      'Unusable / unassigned garment must NEVER appear in visualManifest.assignedGarmentIds',
    );
    for (const comp of manifest.components) {
      if (comp.allocationStatus === 'placed_from_source') {
        assert.equal(comp.sourceGarmentId, 'g-usable');
        assert.ok(comp.sourcePanelId, 'Placed component must reference exact sourcePanelId');
        assert.ok(comp.cutPositionCm, 'Placed component must reference exact cutPositionCm');
      } else {
        assert.equal(comp.sourceGarmentId, undefined);
        assert.equal(comp.sourcePhotoUrl, undefined);
      }
    }
  }
});

// =========================================================================
// TEST L: Non-contradiction invariant between feasibility, manifest & disclosure
// =========================================================================
test('Test L: Zero contradiction between feasibilityTier, FeasibilityReport, missing pieces, and visualManifest', async () => {
  const garments = [
    makeSourceGarment({ id: 'c1', name: 'T-shirt S', category: 'tshirt', size: 'S', fabricType: 'cotton', measured: true }),
  ];

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments,
    brief: makeBrief(['c1'], 'dress', 'maxi'),
    language: 'pt-PT',
    renderVisuals: false,
  });

  for (const p of result.proposals) {
    const rep = p.feasibilityReport!;
    const ce = p.creativeEngine!;
    const manifest = buildProposalVisualManifest({
      concept: p,
      feasibilityReport: rep,
      garments,
      feasibilityTier: ce.feasibilityTier,
      complementaryFabricM2: ce.complementaryFabricM2,
      missingStructuralPieces: ce.missingStructuralPieces,
      language: 'pt-PT',
    });

    if (rep.unplacedPieces.length > 0) {
      assert.notEqual(ce.feasibilityTier, 'feasible_from_supplied');
      assert.notEqual(rep.status, 'FEASIBLE');
      assert.equal(manifest.hasComplementaryFabricZones, true);
      assert.ok(manifest.complementaryFabricM2 > 0);
    }

    if (manifest.representationMode === 'conceptual_infeasible') {
      assert.equal(ce.feasibilityTier, 'not_feasible_as_requested');
      assert.notEqual(rep.status, 'FEASIBLE');
    }

    if (ce.feasibilityTier === 'feasible_from_supplied') {
      assert.equal(rep.unplacedPieces.length, 0);
      assert.equal(rep.allPanelsPhysicallyMeasured, true);
      assert.equal(rep.geometryChecksPassed, true);
      assert.equal(manifest.hasComplementaryFabricZones, false);
      assert.equal(manifest.complementaryFabricM2, 0);
    }
  }
});
