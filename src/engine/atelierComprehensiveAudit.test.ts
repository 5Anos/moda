import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { resolveReferenceBody } from '../data/sizeStandards';
import {
  estimateSourceGarmentRecovery,
  estimateTargetGarmentRequirements,
} from './garmentSizeEstimator';
import { decomposeGarmentWithRange, summarizeGarmentRecovery } from './textileRecovery';
import { runSmartFabricOptimization } from './fabricOptimizer';
import { calculateGarmentCost } from './costEstimator';
import { AtelierReverieCreativeEngine } from './creative/atelierCreativeEngine';
import {
  sanitizeSourceGarmentForPersistence,
  stripSourcePhotosForPersistence,
} from '../lib/imagePrivacy';
import { classifyFirestoreError } from '../lib/firebase';
import type {
  DesignBrief,
  DesignProject,
  GarmentCategory,
  SessionSourceGarment,
} from '../types/studio';

const ROOT = process.cwd();

function buildSourceGarment(opts: {
  id: string;
  name: string;
  category: GarmentCategory;
  size?: SessionSourceGarment['commercialSize'];
  fabricType?: SessionSourceGarment['fabricType'];
  colorHex?: string;
  condition?: SessionSourceGarment['condition'];
}): SessionSourceGarment {
  const size = opts.size ?? 'M';
  const fabricType = opts.fabricType ?? 'cotton';
  const colorHex = opts.colorHex ?? '#3A4A5A';
  const condition = opts.condition ?? 'good';
  const { panels, range } = decomposeGarmentWithRange({
    garmentId: opts.id,
    garmentName: opts.name,
    category: opts.category,
    commercialSize: size,
    sizingProfile: 'womenswear',
    fabricType,
    mainColor: opts.name,
    mainColorHex: colorHex,
    stretch: opts.category === 'tshirt' ? 'medium' : 'none',
    condition,
    language: 'pt-PT',
  });
  const summary = summarizeGarmentRecovery(panels);
  return {
    id: opts.id,
    name: opts.name,
    category: opts.category,
    commercialSize: size,
    sizingProfile: 'womenswear',
    mainColor: opts.name,
    mainColorHex: colorHex,
    secondaryColors: [],
    condition,
    visibleDamage: '',
    stains: '',
    existingModifications: '',
    comments: '',
    fabricType,
    composition: 'Desconhecida',
    compositionConfirmed: false,
    thickness: opts.category === 'tshirt' ? 'light' : 'medium',
    texture: '',
    stretch: opts.category === 'tshirt' ? 'medium' : 'none',
    tempPhotos: [],
    measurements: { provenance: 'standard_size_estimate' },
    recoveredPanels: panels,
    recoveryRange: range,
    ...summary,
    disassemblyConfirmed: false,
    provenance: 'standard_size_estimate',
  };
}

function buildBrief(overrides: Partial<DesignBrief> = {}): DesignBrief {
  return {
    selectedGarmentIds: overrides.selectedGarmentIds ?? ['g1', 'g2'],
    targetCategory: overrides.targetCategory ?? 'dress',
    targetSize: overrides.targetSize ?? 'M',
    targetSizingProfile: overrides.targetSizingProfile ?? 'womenswear',
    targetFit: overrides.targetFit ?? 'regular',
    targetCutId: overrides.targetCutId ?? 'ai_recommend',
    targetCutLabel: overrides.targetCutLabel ?? 'Recomendação Atelier',
    styles: overrides.styles ?? ['minimalist', 'elegant'],
    preferredColors: '',
    silhouette: '',
    length: overrides.length ?? 'midi',
    neckline: '',
    collar: '',
    sleeveType: '',
    waistline: '',
    fit: 'tailored',
    decorativeDetails: '',
    textureCombinations: '',
    complexity: 'intermediate',
    dreamDescription: 'Criação contemporânea com aproveitamento responsável dos tecidos.',
    additionalInstructions: '',
  };
}

// TEST 1: Zero Gemini and zero external AI dependencies across runtime code, packages, metadata, and env
test('Audit 1: Zero Gemini / external AI runtime dependencies in package.json, metadata.json, server.ts, and .env.example', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['@google/genai'], undefined, '@google/genai must be removed from dependencies');
  assert.equal(pkg.devDependencies?.['@google/genai'], undefined);

  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'metadata.json'), 'utf8'));
  assert.ok(
    !(meta.majorCapabilities ?? []).includes('MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API'),
    'metadata.json must not declare Gemini server capability',
  );

  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
  assert.doesNotMatch(serverSrc, /@google\/genai|GoogleGenAI|GEMINI_API_KEY|GEMINI_TEXT_MODEL|GEMINI_IMAGE_MODEL/);

  const aiClientSrc = fs.readFileSync(path.join(ROOT, 'src/lib/aiClient.ts'), 'utf8');
  assert.doesNotMatch(aiClientSrc, /@google\/genai|GoogleGenAI|GEMINI_API_KEY|\/api\/ai\//);

  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  assert.doesNotMatch(envExample, /^GEMINI_/m);
});

// TEST 2: Proprietary 12-module architecture & honest generative weights runtime disclosure
test('Audit 2: Proprietary Atelier Reverie model architecture spec & honest runtime status', () => {
  const spec = AtelierReverieCreativeEngine.getProprietaryModelSpec();
  const statusNode = AtelierReverieCreativeEngine.getProprietaryModelRuntimeStatus({ hasBrowserCanvas: false });
  const statusBrowser = AtelierReverieCreativeEngine.getProprietaryModelRuntimeStatus({ hasBrowserCanvas: true });

  assert.ok(spec.codename.length > 0);
  assert.ok(spec.conditioningModules.length >= 4);
  assert.ok(spec.imageToImageWorkflow.length >= 4);
  assert.equal(statusNode.weightsTrained, false);
  assert.equal(statusNode.weightsDeployed, false);
  assert.equal(statusNode.generativeInferenceAvailable, false);
  assert.equal(statusNode.externalAiDependencies, 'none');
  assert.equal(statusNode.activeVisualRenderer, 'atelier_technical_flat');
  assert.equal(statusBrowser.activeVisualRenderer, 'atelier_procedural_compositor');
});

// TEST 3: Internal visual garment analysis never fabricates unmeasurable textile specs
test('Audit 3: Internal visual garment analyzer runs with zero external AI and never fabricates fiber %, GSM, or cm', async () => {
  const res = await AtelierReverieCreativeEngine.analyzeSourceGarment({
    photos: [{ dataUrl: 'data:image/jpeg;base64,/9j/4AAQ', angle: 'front' }],
    notes: 'Calças de ganga azul com desgaste nos joelhos',
    language: 'pt-PT',
  });

  assert.equal(res.category, 'jeans');
  assert.equal(res.estimatedFabricType, 'denim');
  assert.ok(res.missingMeasurements.length >= 2, 'Must disclose unmeasured physical metrics');
  assert.doesNotMatch(res.confidenceNote, /100% algodão|320 gsm|exato em cm/i);
  assert.match(res.confidenceNote, /Atelier Reverie|sem IA externa|internamente/i);
});

// TEST 4: Strict separation between source garment sizes and target garment dimensions
test('Audit 4: Source commercial sizes never dictate target garment dimensions', () => {
  const reqTargetL = estimateTargetGarmentRequirements({
    targetCategory: 'dress',
    targetSize: 'L',
    profileId: 'womenswear',
    fit: 'regular',
    length: 'midi',
  });
  const reqTargetXS = estimateTargetGarmentRequirements({
    targetCategory: 'dress',
    targetSize: 'XS',
    profileId: 'womenswear',
    fit: 'regular',
    length: 'midi',
  });
  assert.ok(reqTargetL.finishedBustOrChestCm > reqTargetXS.finishedBustOrChestCm + 8);
  assert.ok(reqTargetL.requiredAreaMinCm2 > reqTargetXS.requiredAreaMinCm2);
});

// TEST 5: Unknown / Other source size emits wide S–XL uncertainty interval & low confidence (NOT exact size M)
test('Audit 5: Unknown/Other source size does not silently pretend to be exact size M', () => {
  const refUnknown = resolveReferenceBody('Unknown', 'womenswear');
  assert.equal(refUnknown.isUnknownSize, true);
  assert.equal(refUnknown.isExactSizeMatch, false);
  assert.ok(refUnknown.uncertaintyBand, 'Unknown size must include an explicit S–XL uncertainty band');
  assert.ok(
    refUnknown.uncertaintyBand!.minBody.bustOrChestCm <
      refUnknown.uncertaintyBand!.maxBody.bustOrChestCm,
  );

  const recoveryUnknown = estimateSourceGarmentRecovery({
    garmentId: 'g-unk',
    garmentName: 'Vestido Sem Etiqueta',
    category: 'dress',
    commercialSize: 'Unknown',
    sizingProfile: 'womenswear',
    fabricType: 'cotton',
    mainColor: 'Cru',
    mainColorHex: '#EAE3D5',
    stretch: 'none',
    condition: 'good',
    language: 'pt-PT',
  });
  const recoveryKnownM = estimateSourceGarmentRecovery({
    garmentId: 'g-m',
    garmentName: 'Vestido M',
    category: 'dress',
    commercialSize: 'M',
    sizingProfile: 'womenswear',
    fabricType: 'cotton',
    mainColor: 'Cru',
    mainColorHex: '#EAE3D5',
    stretch: 'none',
    condition: 'good',
    language: 'pt-PT',
  });

  assert.equal(recoveryUnknown.range.confidence, 'low');
  const unknownSpread = recoveryUnknown.range.usableMaxCm2 - recoveryUnknown.range.usableMinCm2;
  const knownSpread = recoveryKnownM.range.usableMaxCm2 - recoveryKnownM.range.usableMinCm2;
  assert.ok(
    unknownSpread > knownSpread * 1.4,
    'Unknown commercial size must produce a significantly wider uncertainty interval than known size M',
  );
});

// TEST 6: Category-specific panel models (jeans yoke, shirt collar & cuffs/plackets, dress sleeves & lining)
test('Audit 6: Category-specific source panel models include distinct realistic garment parts', () => {
  const jeans = buildSourceGarment({ id: 'j1', name: 'Jeans', category: 'jeans', fabricType: 'denim' });
  assert.ok(
    jeans.recoveredPanels.some((p) => p.sectionType === 'back_yoke'),
    'Jeans must model back_yoke panel',
  );

  const shirt = buildSourceGarment({ id: 's1', name: 'Shirt', category: 'shirt', fabricType: 'cotton' });
  assert.ok(shirt.recoveredPanels.some((p) => p.sectionType === 'collar'), 'Shirt must model collar');
  assert.ok(
    shirt.recoveredPanels.some((p) => p.sectionType === 'cuffs_plackets'),
    'Shirt must model cuffs_plackets',
  );

  const dress = buildSourceGarment({ id: 'd1', name: 'Dress', category: 'dress', fabricType: 'linen' });
  assert.ok(dress.recoveredPanels.some((p) => p.sectionType === 'sleeves_straps'));
  assert.ok(dress.recoveredPanels.some((p) => p.sectionType === 'lining_facings'));
});

// TEST 7: Panel-based target garment requirements
test('Audit 7: estimateTargetGarmentRequirements computes panel-level requiredPanels and continuous panel dimensions', () => {
  const dressReq = estimateTargetGarmentRequirements({
    targetCategory: 'dress',
    targetSize: 'M',
    profileId: 'womenswear',
    fit: 'regular',
    length: 'midi',
  });
  assert.ok(dressReq.requiredPanels.length >= 4);
  assert.ok(dressReq.minContinuousPanelLengthCm >= 45);
  assert.ok(dressReq.minContinuousPanelWidthCm >= 25);
});

// TEST 8: Material Feasibility Controls Design — Two T-Shirts requested for a Dress!
test('Audit 8: Two T-shirts requested for a dress strictly preserve requested category with honest deficit disclosure', async () => {
  const tshirt1 = buildSourceGarment({
    id: 'ts-1',
    name: 'T-shirt Algodão Branca',
    category: 'tshirt',
    size: 'M',
    fabricType: 'cotton',
    colorHex: '#F3EFEA',
  });
  const tshirt2 = buildSourceGarment({
    id: 'ts-2',
    name: 'T-shirt Algodão Preta',
    category: 'tshirt',
    size: 'M',
    fabricType: 'cotton',
    colorHex: '#1F1F22',
  });

  const brief = buildBrief({
    selectedGarmentIds: ['ts-1', 'ts-2'],
    targetCategory: 'dress',
    targetSize: 'M',
    length: 'midi',
  });

  const gate = AtelierReverieCreativeEngine.assessDesignBriefFeasibility({
    garments: [tshirt1, tshirt2],
    brief,
    language: 'pt-PT',
  });
  assert.equal(gate.tier, 'not_feasible_as_requested');
  assert.equal(gate.recommendedAdaptedCategory, 'top');
  assert.ok(gate.shortfallM2 > 0);

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: [tshirt1, tshirt2],
    brief,
    language: 'pt-PT',
    variationIndex: 0,
    renderVisuals: false,
  });

  assert.equal(result.externalAiCalls, 0);
  assert.equal(result.proposals.length, 3);
  assert.equal(result.feasibilityAssessment.tier, 'not_feasible_as_requested');

  // MANDATORY PRODUCT RULE: ALL 3 proposals MUST strictly remain 'dress' (NEVER auto-switched to top/skirt)
  for (const proposal of result.proposals) {
    assert.equal(proposal.targetCategory, 'dress');
    assert.equal(proposal.creativeEngine?.adaptedFromCategory, undefined);
    assert.notEqual(proposal.creativeEngine?.feasibilityTier, 'feasible_from_supplied');
    assert.ok(
      Boolean(proposal.creativeEngine?.feasibilityExplanation),
      'Each proposal must include a clear per-proposal feasibility explanation',
    );
  }

  // Complementary fabric requirement in m² must be explicitly disclosed on proposals with unplaced pieces
  const withShortfall = result.proposals.filter(
    (p) => (p.feasibilityReport?.unplacedPieces.length ?? 0) > 0,
  );
  assert.ok(withShortfall.length >= 1, 'At least one dress proposal must disclose unplaced pieces');
  for (const p of withShortfall) {
    assert.ok(
      p.additionalMaterials.some((m) => /m²/i.test(m)),
      'Proposal with unplaced pieces must explicitly specify required complementary fabric in m²',
    );
    assert.ok((p.creativeEngine?.complementaryFabricM2 ?? 0) > 0);
  }
});

// TEST 9: Sufficient materials yield 3 genuinely distinct proposals with high differentiation
test('Audit 9: Sufficient source garments produce 3 genuinely distinct proposals', async () => {
  const garments = [
    buildSourceGarment({ id: 'g1', name: 'Calças Ganga', category: 'jeans', fabricType: 'denim', colorHex: '#243B5A' }),
    buildSourceGarment({ id: 'g2', name: 'Saia Preta', category: 'skirt', fabricType: 'wool', colorHex: '#1C1C1E' }),
    buildSourceGarment({ id: 'g3', name: 'Camisa Branca', category: 'shirt', fabricType: 'cotton', colorHex: '#F7F5F0' }),
    buildSourceGarment({ id: 'g4', name: 'Vestido Linho', category: 'dress', fabricType: 'linen', colorHex: '#C5B8A5' }),
  ];
  const brief = buildBrief({
    selectedGarmentIds: garments.map((g) => g.id),
    targetCategory: 'dress',
    targetSize: 'M',
    length: 'midi',
  });

  const gen = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments,
    brief,
    language: 'en',
    renderVisuals: false,
  });

  assert.equal(gen.proposals.length, 3);
  assert.equal(new Set(gen.proposals.map((p) => p.name)).size, 3);
  assert.equal(new Set(gen.proposals.map((p) => p.description)).size, 3);
  assert.equal(gen.differentiation.isSufficientlyDistinct, true);
  assert.ok(gen.differentiation.score >= 70);
});

// TEST 10: Honest visual provenance (never claims procedural preview is generative AI)
test('Audit 10: Visual provenance honestly discloses procedural preview / technical flat (never generative AI)', async () => {
  const g1 = buildSourceGarment({ id: 'g1', name: 'Jeans', category: 'jeans', fabricType: 'denim' });
  const gen = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: [g1],
    brief: buildBrief({ selectedGarmentIds: ['g1'], targetCategory: 'skirt', length: 'mini' }),
    language: 'en',
    renderVisuals: false,
  });

  assert.equal(gen.isGenerativeAiVisual, false);
  for (const p of gen.proposals) {
    assert.equal(p.creativeEngine?.isGenerativeAiVisual, false);
    assert.notEqual(p.visualKind, 'ai_generated');
    assert.ok(
      p.creativeEngine?.visualEngineKind === 'atelier_procedural_compositor' ||
        p.creativeEngine?.visualEngineKind === 'atelier_technical_flat',
    );
  }
});

// TEST 11: Context-preserving conversational refinement
test('Audit 11: Conversational refinement updates pattern pieces, preserves history, and recalculates feasibility', async () => {
  const g1 = buildSourceGarment({ id: 'g1', name: 'Jeans', category: 'jeans', fabricType: 'denim' });
  const g2 = buildSourceGarment({ id: 'g2', name: 'Shirt', category: 'shirt', fabricType: 'cotton' });
  const brief = buildBrief({ selectedGarmentIds: ['g1', 'g2'], targetCategory: 'skirt', length: 'midi' });

  const gen = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: [g1, g2],
    brief,
    language: 'en',
    renderVisuals: false,
  });

  const beforeCount = gen.proposals[0].patternPieces.length;
  const beforeMainHeight = Math.max(...gen.proposals[0].patternPieces.map((p) => p.heightCm ?? 0));
  const refined = await AtelierReverieCreativeEngine.refineProposalWithContext({
    concept: gen.proposals[0],
    instruction: 'Shorten hem by 8 cm and add a structured belt',
    garments: [g1, g2],
    brief,
    proposalIndex: 0,
    language: 'en',
    reRenderVisual: false,
  });

  const afterMainHeight = Math.max(...refined.updated.patternPieces.map((p) => p.heightCm ?? 0));
  assert.equal(refined.externalAiCalls, 0);
  assert.equal(refined.updated.refinementHistory.length, 1);
  assert.ok(
    refined.updated.patternPieces.length > beforeCount || afterMainHeight < beforeMainHeight,
    'Refinement must mutate actual pattern pieces or dimensions',
  );
  assert.ok(refined.feasibility.utilizationPercent >= 0);
});

// TEST 12: 2D Fabric Optimizer — zero overlap, boundary containment, curved allowance, preliminary stage
test('Audit 12: 2D optimizer guarantees zero overlap, boundary containment, curved allowances, and never fakes production_ready', () => {
  const g1 = buildSourceGarment({ id: 'g1', name: 'Jeans', category: 'jeans', fabricType: 'denim' });
  const report = runSmartFabricOptimization({
    patternPieces: [
      {
        id: 'p1',
        name: 'Front Skirt',
        quantity: 2,
        widthCm: 22,
        heightCm: 48,
        seamAllowanceCm: 1.5,
        requiredMaterial: 'denim',
        sourceGarmentId: 'g1',
        sourceGarmentName: 'Jeans',
        grainLocked: true,
        stretchRequired: 'none',
      },
      {
        id: 'p2',
        name: 'Waistband',
        quantity: 1,
        widthCm: 10,
        heightCm: 36,
        seamAllowanceCm: 1.5,
        requiredMaterial: 'denim',
        sourceGarmentId: 'g1',
        sourceGarmentName: 'Jeans',
        grainLocked: false,
        stretchRequired: 'none',
      },
    ],
    availablePanels: g1.recoveredPanels,
    additionalMaterials: [],
    language: 'en',
  });

  assert.equal(report.geometryApproximation, 'rectangular_preliminary');
  assert.notEqual(report.validationStage, 'production_ready');

  for (const layout of report.panelLayouts) {
    assert.ok(layout.panelShape, 'Panel layout must carry shape classification');
    assert.ok(typeof layout.curvedBoundaryAllowanceCm === 'number');
    // Verify containment & zero pairwise overlaps
    for (let i = 0; i < layout.placements.length; i++) {
      const a = layout.placements[i];
      assert.ok(a.xCm >= 0 && a.yCm >= 0);
      assert.ok(a.xCm + a.widthCm <= layout.panelWidthCm + 0.01);
      assert.ok(a.yCm + a.heightCm <= layout.panelHeightCm + 0.01);
      for (let j = i + 1; j < layout.placements.length; j++) {
        const b = layout.placements[j];
        const overlaps =
          a.xCm < b.xCm + b.widthCm - 0.01 &&
          a.xCm + a.widthCm > b.xCm + 0.01 &&
          a.yCm < b.yCm + b.heightCm - 0.01 &&
          a.yCm + a.heightCm > b.yCm + 0.01;
        assert.equal(overlaps, false, 'Placed pattern rectangles must never overlap');
      }
    }
  }
});

// TEST 13: Zero source photo persistence
test('Audit 13: sanitizeSourceGarmentForPersistence and stripSourcePhotosForPersistence remove all tempPhotos and inline data URLs', () => {
  const g1 = buildSourceGarment({ id: 'g1', name: 'Jeans', category: 'jeans', fabricType: 'denim' });
  g1.tempPhotos = [
    {
      id: 'photo-1',
      angle: 'front',
      objectUrl: 'blob:http://localhost:3000/abc',
      transientDataUrl: 'data:image/jpeg;base64,SENSITIVE',
      mimeType: 'image/jpeg',
      sizeBytes: 2048,
      addedAt: new Date().toISOString(),
    },
  ];
  const sanitized = sanitizeSourceGarmentForPersistence(g1);
  assert.equal('tempPhotos' in sanitized, false);
  assert.doesNotMatch(JSON.stringify(sanitized), /blob:|data:image\/|SENSITIVE/);

  const cleanedProject = stripSourcePhotosForPersistence({
    id: 'p1',
    acceptedVisualUrl: 'data:image/jpeg;base64,SECRET',
    acceptedVisualSavedWithConsent: false,
    concepts: [{ previewImageUrl: 'data:image/png;base64,SECRET2', creativeEngine: { generatedViews: { front: 'data:image/png;base64,X' } } }],
  } as unknown as DesignProject);
  assert.equal(cleanedProject.acceptedVisualUrl, undefined);
  assert.equal(cleanedProject.concepts[0].previewImageUrl, undefined);
  assert.equal(cleanedProject.concepts[0].creativeEngine?.generatedViews, undefined);
});

// TEST 14: Cost estimation separation (DIY vs Atelier indicative estimates)
test('Audit 14: Cost estimator keeps DIY and Atelier estimates separated and clearly marked indicative', () => {
  const g1 = buildSourceGarment({ id: 'g1', name: 'Jeans', category: 'jeans', fabricType: 'denim' });
  const concept = {
    id: 'c1',
    name: 'Test',
    description: 'Test',
    targetCategory: 'skirt' as const,
    cutId: 'skirt_a_line',
    cutLabel: 'A-Line',
    style: 'minimalist' as const,
    silhouette: 'A-Line',
    validationStage: 'preliminary_technical' as const,
    visualKind: 'schematic_flat' as const,
    materialsUsed: ['Jeans'],
    originalGarmentIds: ['g1'],
    fabricAllocations: [],
    patternPieces: [],
    additionalMaterials: ['Concealed zipper'],
    sewingSequence: [],
    cuttingInstructions: [],
    assemblyNotes: '',
    estimatedLaborHours: 4.5,
    complexity: 'intermediate' as const,
    paletteHexes: ['#243B5A'],
    refinementHistory: [],
  };
  const assumptions = {
    tailorHourlyRateEur: 24,
    additionalFabricEurPerM2: 18,
    liningEur: 12,
    threadEur: 4,
    zipperAndFasteningsEur: 8,
    decorativeTrimsEur: 6,
    atelierServiceFeeEur: 25,
    deliveryEur: 9,
    platformFeePercent: 10,
    vatPercent: 23,
  };
  const diy = calculateGarmentCost({
    concept,
    assumptions,
    productionMode: 'diy',
    language: 'en',
  });
  const atelier = calculateGarmentCost({
    concept,
    assumptions,
    productionMode: 'atelier',
    language: 'en',
  });

  assert.equal(diy.priceStage, 'estimated');
  assert.equal(atelier.priceStage, 'estimated');
  assert.equal(diy.isEstimatedRange, true);
  assert.equal(atelier.isEstimatedRange, true);
  assert.match(atelier.notes, /Not a binding quotation/i);
  assert.equal(diy.recoveredMaterialsEur, 0);
  assert.equal(diy.laborEur, 0);
  assert.ok(atelier.finalPriceEur > diy.finalPriceEur);
  assert.ok(g1.usableCuttingAreaCm2 > 0);
});

// TEST 15: Firestore connectivity classifier never treats permission_denied as connected
test('Audit 15: classifyFirestoreError distinguishes permission_denied, auth_failure, network_failure, invalid_config accurately', () => {
  const perm = classifyFirestoreError({ code: 'permission-denied', message: 'Missing permissions' });
  assert.equal(perm.status, 'permission_denied');
  assert.notEqual(perm.status, 'connected', 'permission-denied must NEVER be classified as connected');

  const auth = classifyFirestoreError({ code: 'unauthenticated', message: 'Not signed in' });
  assert.equal(auth.status, 'auth_failure');

  const net = classifyFirestoreError({ code: 'unavailable', message: 'Offline' });
  assert.equal(net.status, 'network_failure');

  const cfg = classifyFirestoreError({ code: 'invalid-argument', message: 'Invalid projectId config' });
  assert.equal(cfg.status, 'invalid_config');
});

// TEST 16: Security audit — zero hardcoded personal admin email anywhere in src, server.ts, or firestore.rules
test('Audit 16: Zero hardcoded personal admin email across src/, server.ts, and firestore.rules', () => {
  const filesToInspect = [
    'server.ts',
    'firestore.rules',
    'src/lib/firebase.ts',
    'src/context/StudioContext.tsx',
  ];
  for (const rel of filesToInspect) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.doesNotMatch(
      content,
      /imaginebycarla2023@gmail\.com|BOOTSTRAPPED_ADMIN_EMAIL/i,
      `${rel} must not contain hardcoded admin email`,
    );
  }
});

// TEST 17: Live backend HTTP server boot & API endpoint verification (node server.ts)
test('Audit 17: Express backend boots cleanly with node server.ts and exposes Gemini-free JSON APIs', async () => {
  const testPort = 3197;
  const child = spawn(process.execPath, ['server.ts'], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: 'production', PORT: String(testPort) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    // Wait until server responds on /api/health
    let ready = false;
    for (let i = 0; i < 40; i++) {
      try {
        const probe = await fetch(`http://127.0.0.1:${testPort}/api/health`);
        if (probe.ok) {
          ready = true;
          break;
        }
      } catch {
        // Server still booting
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(ready, true, 'server.ts must boot and answer /api/health');

    // 1. /api/health
    const healthRes = await fetch(`http://127.0.0.1:${testPort}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as Record<string, unknown>;
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.externalAiDependencies, 'none');
    assert.equal(healthJson.generativeWeightsDeployed, false);
    assert.equal('geminiConfigured' in healthJson, false);

    // 2. /api/engine/status
    const engineRes = await fetch(`http://127.0.0.1:${testPort}/api/engine/status`);
    assert.equal(engineRes.status, 200);
    const engineJson = (await engineRes.json()) as {
      externalAiDependencies: string;
      internalModules: string[];
      weightsDeployed: boolean;
      weightsTrained: boolean;
    };
    assert.equal(engineJson.externalAiDependencies, 'none');
    assert.equal(engineJson.weightsTrained, false);
    assert.equal(engineJson.weightsDeployed, false);
    assert.equal(engineJson.internalModules.length, 12);

    // 3. /api/auth/session-role requires Firebase Bearer token
    const roleRes = await fetch(`http://127.0.0.1:${testPort}/api/auth/session-role`);
    assert.equal(roleRes.status, 401);

    // 4. /api/payments/checkout rejects unauthenticated requests cleanly
    const payRes = await fetch(`http://127.0.0.1:${testPort}/api/payments/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'credit_pack', itemId: 'c25', title: 'Test', amountEur: 12 }),
    });
    assert.equal(payRes.status, 401);

    // 5. Unknown /api/* route returns 404 JSON (never HTML)
    const notFoundRes = await fetch(`http://127.0.0.1:${testPort}/api/unknown-endpoint`);
    assert.equal(notFoundRes.status, 404);
    assert.match(notFoundRes.headers.get('content-type') ?? '', /application\/json/i);
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 200));
  }
});
