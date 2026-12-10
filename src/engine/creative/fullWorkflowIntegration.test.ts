import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  DesignBrief,
  DesignProject,
  FabricType,
  GarmentCategory,
  PhotoAngle,
  RecoveredPanel,
  SessionSourceGarment,
  TargetGarmentCategory,
} from '../../types/studio';
import {
  decomposeGarmentWithRange,
  summarizeGarmentRecovery,
} from '../textileRecovery';
import { verifyPanelLayoutGeometry } from '../fabricOptimizer';
import { AtelierReverieCreativeEngine } from './atelierCreativeEngine';
import { stripSourcePhotosForPersistence } from '../../lib/imagePrivacy';
import { AI_RECOMMEND_CUT_ID } from '../../data/cutCatalog';

async function buildAnalyzedGarment(params: {
  id: string;
  name: string;
  category: GarmentCategory;
  size: SessionSourceGarment['commercialSize'];
  fabricType: FabricType;
  colorName: string;
  colorHex: string;
  notes: string;
  measured?: boolean;
  photoAngles: PhotoAngle[];
}): Promise<SessionSourceGarment> {
  const analysis = await AtelierReverieCreativeEngine.analyzeSourceGarment({
    garmentId: params.id,
    photos: params.photoAngles.map((angle, i) => ({
      dataUrl: `data:image/jpeg;base64,TRANSIENT_${params.id}_${angle}_${i}`,
      angle,
    })),
    notes: params.notes,
    language: 'pt-PT',
  });

  // Verify multi-photo fusion invariant during workflow ingestion
  assert.equal(analysis.representsSingleGarment, true);
  assert.equal(analysis.analyzedPhotoCount, params.photoAngles.length);
  assert.equal(analysis.perPhotoAnalyses.length, params.photoAngles.length);

  const decomp = decomposeGarmentWithRange({
    garmentId: params.id,
    garmentName: params.name,
    category: params.category,
    commercialSize: params.size,
    sizingProfile: 'womenswear',
    fabricType: params.fabricType,
    mainColor: params.colorName,
    mainColorHex: params.colorHex,
    condition: 'good',
    stretch: 'none',
    language: 'pt-PT',
  });

  const recoveredPanels: RecoveredPanel[] = decomp.panels.map((p) =>
    params.measured
      ? {
          ...p,
          provenance: 'physically_measured',
          confirmedDisassembled: true,
        }
      : p,
  );
  const summary = summarizeGarmentRecovery(recoveredPanels);

  return {
    id: params.id,
    name: params.name,
    category: params.category,
    commercialSize: params.size,
    sizingProfile: 'womenswear',
    mainColor: params.colorName,
    mainColorHex: params.colorHex,
    secondaryColors: [],
    condition: 'good',
    visibleDamage: params.photoAngles.includes('damage_detail')
      ? 'Pequeno rasgo localizado na bainha'
      : '',
    stains: '',
    existingModifications: '',
    fabricType: params.fabricType,
    composition: params.fabricType,
    compositionConfirmed: true,
    thickness: 'medium',
    stretch: 'none',
    texture: analysis.textureDescription,
    comments: params.notes,
    measurements: {
      provenance: params.measured ? 'physically_measured' : 'standard_size_estimate',
    },
    tempPhotos: params.photoAngles.map((angle, i) => ({
      id: `${params.id}-p-${i}`,
      angle,
      objectUrl: `blob:atelier/${params.id}/${angle}`,
      transientDataUrl: `data:image/jpeg;base64,TRANSIENT_${params.id}_${angle}_${i}`,
      mimeType: 'image/jpeg',
      sizeBytes: 4096,
      addedAt: new Date().toISOString(),
    })),
    aiAnalysis: {
      silhouette: analysis.silhouette,
      fabricAppearance: analysis.fabricAppearance,
      patternsAndPrints: analysis.patternsAndPrints,
      drapeClues: analysis.drapeClues,
      visibleConstruction: analysis.visibleConstruction,
      detectedFastenings: analysis.detectedFastenings,
      reusableSections: analysis.reusableSections,
      detailsWorthPreserving: analysis.detailsWorthPreserving,
      missingMeasurements: analysis.missingMeasurements,
      confidenceNote: analysis.confidenceNote,
      analyzedAt: new Date().toISOString(),
    },
    recoveredPanels,
    recoveryRange: decomp.range,
    ...summary,
    disassemblyConfirmed: Boolean(params.measured),
    provenance: params.measured ? 'physically_measured' : 'standard_size_estimate',
  };
}

function createBrief(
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
    dreamDescription: 'Transformação circular com respeito integral pela categoria escolhida.',
    additionalInstructions: '',
  };
}

// =========================================================================
// INTEGRATION SCENARIO 1:
// 3 dresses with multiple photos each -> panel decomposition -> request jacket (casaco)
// -> 3 jacket proposals individually validated -> manifest correspondence + privacy strip
// =========================================================================
test('Integration Scenario 1: 3 multi-photo dresses -> panel decomposition -> jacket (casaco) workflow', async () => {
  const dress1 = await buildAnalyzedGarment({
    id: 'dress-navy',
    name: 'Vestido Azul Marinho em Algodão',
    category: 'dress',
    size: 'L',
    fabricType: 'cotton',
    colorName: 'Azul Marinho',
    colorHex: '#1F3047',
    notes: 'Vestido midi em sarja de algodão azul marinho, bom estado',
    measured: true,
    photoAngles: ['front', 'back', 'fabric_closeup'],
  });

  const dress2 = await buildAnalyzedGarment({
    id: 'dress-sand',
    name: 'Vestido Linho Areia',
    category: 'dress',
    size: 'M',
    fabricType: 'linen',
    colorName: 'Areia',
    colorHex: '#C7B89E',
    notes: 'Vestido em linho areia com pequeno dano junto à bainha',
    measured: true,
    photoAngles: ['front', 'back', 'fabric_closeup', 'damage_detail'],
  });

  const dress3 = await buildAnalyzedGarment({
    id: 'dress-olive',
    name: 'Vestido Verde Azeitona',
    category: 'dress',
    size: 'L',
    fabricType: 'cotton',
    colorName: 'Verde Azeitona',
    colorHex: '#3A4A36',
    notes: 'Vestido comprido estruturado em algodão verde azeitona',
    measured: true,
    photoAngles: ['front', 'back', 'fabric_closeup'],
  });

  const garments = [dress1, dress2, dress3];

  // Verify every dress decomposed into individual panels with strict structural vs details separation
  for (const d of garments) {
    assert.ok(d.recoveredPanels.length >= 4, `${d.name} must decompose into multiple panels`);
    const fullArea = d.fullPanelUsableAreaCm2 ?? 0;
    const detailsArea = d.detailsOnlyUsableAreaCm2 ?? 0;
    assert.ok(fullArea > 0);
    assert.equal(
      d.estimatedRecoverableAreaCm2,
      fullArea + detailsArea,
      'Estimated recoverable area must equal exact sum of structural + details pools',
    );
  }

  const brief = createBrief(garments.map((g) => g.id), 'jacket');
  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments,
    brief,
    language: 'pt-PT',
    renderVisuals: false,
  });

  assert.equal(result.externalAiCalls, 0);
  assert.equal(result.proposals.length, 3);

  const uniqueCuts = new Set(result.proposals.map((p) => p.cutId));
  const uniqueNames = new Set(result.proposals.map((p) => p.name));
  assert.equal(uniqueNames.size, 3, 'All 3 jacket proposals must have distinct titles');
  assert.ok(uniqueCuts.size >= 2, 'Jacket proposals must vary in cut/construction');

  const validGarmentIds = new Set(garments.map((g) => g.id));
  const validPanelIds = new Set(garments.flatMap((g) => g.recoveredPanels.map((p) => p.id)));

  for (const proposal of result.proposals) {
    // 1. Strict requested category preservation
    assert.equal(proposal.targetCategory, 'jacket');
    assert.equal(proposal.creativeEngine?.adaptedFromCategory, undefined);

    // 2. Individual geometry & zero-overlap check
    const rep = proposal.feasibilityReport!;
    assert.ok(rep);
    assert.equal(rep.geometryChecksPassed, true);
    for (const layout of rep.panelLayouts) {
      const geo = verifyPanelLayoutGeometry(layout);
      assert.equal(geo.valid, true, `Geometry violation on ${layout.panelName}: ${geo.violations.join('; ')}`);
    }

    // 3. Visual manifest strictly matches assigned garments & panels
    const manifest = proposal.creativeEngine?.visualManifest;
    assert.ok(manifest, 'Proposal must carry a validated ProposalVisualManifest');
    assert.equal(manifest.targetCategory, 'jacket');
    for (const gid of manifest.assignedGarmentIds) {
      assert.ok(validGarmentIds.has(gid), `Unexpected garment ID ${gid} in visual manifest`);
    }
    for (const pid of manifest.assignedPanelIds) {
      assert.ok(validPanelIds.has(pid), `Unexpected panel ID ${pid} in visual manifest`);
    }

    // 4. Privacy check: stripping for Firestore removes all transient sourcePhotoUrl strings
    const mockProject = {
      id: 'proj-test-1',
      ownerId: 'uid-test',
      title: proposal.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sourceMaterials: [],
      brief,
      concepts: [proposal],
      selectedConceptId: proposal.id,
      acceptedVisualSavedWithConsent: false,
      validationStage: proposal.validationStage,
      costAssumptions: {
        atelierHourlyRateEur: 28,
        partnerCommissionPercent: 15,
        shippingAndHandlingEur: 12,
        currency: 'EUR' as const,
      },
      sustainability: {
        divertedGarmentsCount: 3,
        estimatedTextileWeightKg: 1.5,
        estimatedCo2SavedKg: 12,
        estimatedWaterSavedLiters: 4200,
      },
      status: 'evaluated' as const,
      version: 1,
    } as unknown as DesignProject;
    const sanitized = stripSourcePhotosForPersistence(mockProject);
    for (const comp of sanitized.concepts[0].creativeEngine?.visualManifest?.components ?? []) {
      assert.equal(comp.sourcePhotoUrl, undefined, 'Transient sourcePhotoUrl must be stripped before persistence');
    }
  }
});

// =========================================================================
// INTEGRATION SCENARIO 2:
// Insufficient materials (2 small T-shirts) -> request dress (vestido)
// -> All 3 proposals remain dress, NONE feasible_from_supplied, missing pieces & m² disclosed
// =========================================================================
test('Integration Scenario 2: Insufficient materials (2 small T-shirts) -> dress (vestido) workflow', async () => {
  const tshirt1 = await buildAnalyzedGarment({
    id: 'ts-white',
    name: 'T-shirt Algodão Branca S',
    category: 'tshirt',
    size: 'S',
    fabricType: 'cotton',
    colorName: 'Branco',
    colorHex: '#F3EFEA',
    notes: 'T-shirt básica de algodão tamanho S',
    measured: true,
    photoAngles: ['front', 'back'],
  });

  const tshirt2 = await buildAnalyzedGarment({
    id: 'ts-charcoal',
    name: 'T-shirt Algodão Antracite S',
    category: 'tshirt',
    size: 'S',
    fabricType: 'cotton',
    colorName: 'Antracite',
    colorHex: '#2C2D30',
    notes: 'T-shirt básica de algodão antracite tamanho S',
    measured: true,
    photoAngles: ['front', 'fabric_closeup'],
  });

  const result = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: [tshirt1, tshirt2],
    brief: createBrief(['ts-white', 'ts-charcoal'], 'dress', 'midi'),
    language: 'pt-PT',
    renderVisuals: false,
  });

  assert.equal(result.externalAiCalls, 0);
  assert.equal(result.proposals.length, 3);
  assert.equal(result.feasibilityAssessment.tier, 'not_feasible_as_requested');
  assert.equal(result.feasibilityAssessment.recommendedAdaptedCategory, 'top');

  for (const proposal of result.proposals) {
    assert.equal(proposal.targetCategory, 'dress', 'Must NEVER convert dress to top automatically');
    assert.equal(proposal.creativeEngine?.adaptedFromCategory, undefined);
    assert.notEqual(
      proposal.creativeEngine?.feasibilityTier,
      'feasible_from_supplied',
      'Insufficient dress must NEVER be marked feasible_from_supplied',
    );
    assert.ok(
      (proposal.creativeEngine?.feasibilityExplanation ?? '').length > 20,
      'Must provide clear customer-facing explanation',
    );
    assert.ok(
      (proposal.creativeEngine?.complementaryFabricM2 ?? 0) > 0,
      'Must state exact complementary fabric requirement in m²',
    );
    assert.ok(
      proposal.creativeEngine?.visualManifest?.hasComplementaryFabricZones === true,
      'Visual manifest must flag complementary/missing zones honestly',
    );
  }
});
