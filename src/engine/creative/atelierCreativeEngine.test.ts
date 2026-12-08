import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  DesignBrief,
  DesignProject,
  SessionSourceGarment,
  TargetGarmentCategory,
} from '../../types/studio';
import {
  extractPreservableSourceDetails,
  getTemplatesForCategory,
  selectThreeDistinctTemplates,
} from './silhouetteLibrary';
import { evaluateMaterialCompatibility } from './materialCompatibility';
import {
  buildHonestVisualDisclosure,
  buildProprietaryDesignBlueprints,
  evaluateProposalDifferentiation,
  serializeBlueprintsForAi,
} from './designReasoningEngine';
import { extractConsentedReferencePhotos } from './visualGenerationPipeline';
import { AtelierReverieCreativeEngine } from './atelierCreativeEngine';
import { stripSourcePhotosForPersistence } from '../../lib/imagePrivacy';
import { decomposeGarmentWithRange, summarizeGarmentRecovery } from '../textileRecovery';

function makeSourceGarment(overrides: Partial<SessionSourceGarment> = {}): SessionSourceGarment {
  const id = overrides.id ?? 'src-denim-1';
  const name = overrides.name ?? 'Calças de Ganga Índigo';
  const category = overrides.category ?? 'jeans';
  const { panels, range } = decomposeGarmentWithRange({
    garmentId: id,
    garmentName: name,
    category,
    commercialSize: overrides.commercialSize ?? 'M',
    sizingProfile: 'womenswear',
    fabricType: overrides.fabricType ?? 'denim',
    mainColor: overrides.mainColor ?? 'Azul Índigo',
    mainColorHex: overrides.mainColorHex ?? '#2B425E',
    stretch: overrides.stretch ?? 'none',
    condition: overrides.condition ?? 'good',
    language: 'pt-PT',
  });
  const summary = summarizeGarmentRecovery(panels);

  return {
    id,
    name,
    category,
    commercialSize: overrides.commercialSize ?? 'M',
    sizingProfile: 'womenswear',
    mainColor: overrides.mainColor ?? 'Azul Índigo',
    mainColorHex: overrides.mainColorHex ?? '#2B425E',
    secondaryColors: [],
    condition: overrides.condition ?? 'good',
    visibleDamage: overrides.visibleDamage ?? '',
    stains: '',
    existingModifications: '',
    comments: '',
    fabricType: overrides.fabricType ?? 'denim',
    composition: 'Desconhecida',
    compositionConfirmed: false,
    thickness: overrides.thickness ?? 'heavy',
    texture: 'Sarja diagonal firme',
    stretch: overrides.stretch ?? 'none',
    tempPhotos: overrides.tempPhotos ?? [],
    measurements: { provenance: 'standard_size_estimate' },
    aiAnalysis: overrides.aiAnalysis,
    recoveredPanels: panels,
    recoveryRange: range,
    ...summary,
    disassemblyConfirmed: false,
    provenance: 'standard_size_estimate',
  };
}

function makeBrief(overrides: Partial<DesignBrief> = {}): DesignBrief {
  return {
    selectedGarmentIds: ['src-denim-1', 'src-cotton-2'],
    targetCategory: overrides.targetCategory ?? 'dress',
    targetSize: overrides.targetSize ?? 'M',
    targetSizingProfile: 'womenswear',
    targetFit: 'regular',
    targetCutId: overrides.targetCutId ?? 'ai_recommend',
    targetCutLabel: overrides.targetCutLabel ?? 'Recomendação IA',
    styles: overrides.styles ?? ['minimalist', 'elegant', 'avant_garde'],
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
    dreamDescription: 'Silhueta contemporânea com contraste entre ganga e algodão claro.',
    additionalInstructions: '',
  };
}

test('Module 5: Silhouette & construction library covers all 11 target categories with 3 distinct templates each', () => {
  const allCategories: TargetGarmentCategory[] = [
    'dress',
    'skirt',
    'trousers',
    'jacket',
    'coat',
    'shirt',
    'blouse',
    'top',
    'corset',
    'two_piece',
    'custom',
  ];

  for (const cat of allCategories) {
    const templates = getTemplatesForCategory(cat);
    assert.equal(templates.length, 3, `Category ${cat} must have 3 proprietary templates`);
    const ids = new Set(templates.map((t) => t.id));
    assert.equal(ids.size, 3, `Category ${cat} template IDs must be unique`);
    for (const tpl of templates) {
      assert.ok(tpl.seamArchitecturePt.length > 10);
      assert.ok(tpl.closureSpecPt.length > 10);
      assert.ok(tpl.components.length >= 3);
    }
  }
});

test('Module 5: extractPreservableSourceDetails combines real visual AI findings with internal library knowledge', () => {
  const jeans = makeSourceGarment({
    id: 'g1',
    name: 'Ganga Vintage',
    category: 'jeans',
    aiAnalysis: {
      silhouette: 'Perna direita',
      visibleConstruction: ['Pesponto ocre'],
      detectedFastenings: ['Fecho metálico latão'],
      reusableSections: ['Pernas'],
      detailsWorthPreserving: ['Bolsos traseiros bordados'],
      missingMeasurements: [],
      confidenceNote: 'OK',
      analyzedAt: new Date().toISOString(),
    },
  });
  const details = extractPreservableSourceDetails([jeans], 'pt-PT');
  assert.ok(details.some((d) => d.includes('Bolsos traseiros bordados')));
  assert.ok(details.some((d) => d.includes('Fecho metálico latão')));
});

test('Module 6: Material compatibility detects stretch mismatch, rigid corset conflict, and worn garment zones', () => {
  const rigidDenim = makeSourceGarment({
    id: 'g-denim',
    name: 'Ganga Rígida',
    fabricType: 'denim',
    thickness: 'heavy',
    stretch: 'none',
    condition: 'worn',
    visibleDamage: 'Rasgão no joelho',
  });
  const highStretchTop = makeSourceGarment({
    id: 'g-stretch',
    name: 'Malha Elastano',
    category: 'top',
    fabricType: 'elastane',
    thickness: 'light',
    stretch: 'high',
    condition: 'good',
  });

  const [corsetTemplate] = selectThreeDistinctTemplates('corset', 0);
  const report = evaluateMaterialCompatibility({
    garments: [rigidDenim, highStretchTop],
    template: corsetTemplate,
    language: 'pt-PT',
  });

  assert.ok(report.overallScore >= 35 && report.overallScore <= 99);
  assert.ok(
    report.issues.some((i) => i.code === 'STRETCH_MISMATCH'),
    'Must flag stretch mismatch between rigid denim and high-stretch elastane',
  );
  assert.ok(
    report.issues.some((i) => i.code === 'WEAR_OR_DAMAGE_ZONE'),
    'Must flag worn/damaged primary garment with routing mitigation',
  );

  // Rigid corset with ONLY high-stretch fabric must trigger critical warning
  const criticalReport = evaluateMaterialCompatibility({
    garments: [highStretchTop],
    template: corsetTemplate,
    language: 'en',
  });
  assert.ok(
    criticalReport.issues.some(
      (i) => i.code === 'HIGH_STRETCH_IN_RIGID_CORSET' && i.severity === 'critical',
    ),
    'Must emit critical warning for high-stretch cloth in rigid boned corset',
  );
});

test('Modules 4 & 8: Proprietary design blueprints and differentiation engine guarantee 3 distinct directions', () => {
  const g1 = makeSourceGarment({ id: 'g1', name: 'Calças Ganga', fabricType: 'denim', mainColorHex: '#2B425E' });
  const g2 = makeSourceGarment({
    id: 'g2',
    name: 'Camisa Algodão Cru',
    category: 'shirt',
    fabricType: 'cotton',
    thickness: 'light',
    mainColor: 'Cru',
    mainColorHex: '#EAE3D5',
  });
  const brief = makeBrief({ targetCategory: 'dress', targetCutId: 'ai_recommend' });

  const blueprints = buildProprietaryDesignBlueprints({
    garments: [g1, g2],
    brief,
    language: 'pt-PT',
    variationIndex: 0,
  });

  assert.equal(blueprints.length, 3);
  const templateIds = new Set(blueprints.map((b) => b.template.id));
  assert.equal(templateIds.size, 3);

  const serialized = serializeBlueprintsForAi(blueprints, 'pt-PT');
  assert.equal(serialized.length, 3);
  assert.ok(typeof serialized[0].seamArchitecture === 'string');
});

test('Module 9: Reference photo extraction strictly honors explicit AI processing consent & honest visual disclosure', () => {
  const withPhoto = makeSourceGarment({
    id: 'g-photo',
    tempPhotos: [
      {
        id: 'p1',
        angle: 'front',
        objectUrl: 'blob:demo',
        transientDataUrl: 'data:image/jpeg;base64,AAAA',
        mimeType: 'image/jpeg',
        sizeBytes: 1200,
        addedAt: new Date().toISOString(),
      },
    ],
  });

  assert.equal(extractConsentedReferencePhotos([withPhoto], false).length, 0);
  const consented = extractConsentedReferencePhotos([withPhoto], true);
  assert.equal(consented.length, 1);
  assert.equal(consented[0].garmentId, 'g-photo');

  const googleDisclosure = buildHonestVisualDisclosure({
    visualEngineKind: 'google_ai_image_conditioned',
    underlyingVisualModel: 'gemini-3.1-flash-lite-image',
    usedSourceReferencePhotos: 2,
    language: 'en',
  });
  assert.ok(googleDisclosure.includes('Atelier Reverie Creative Engine'));
  assert.ok(googleDisclosure.includes('Google AI'));
  assert.ok(!/banana|midjourney|dall-e|replicate/i.test(googleDisclosure));
});

test('Master Orchestrator (Modules 1-10): generates exactly 3 distinct proposals and preserves full context across multi-turn refinement', async () => {
  const g1 = makeSourceGarment({ id: 'g1', name: 'Calças Ganga Índigo', fabricType: 'denim', mainColorHex: '#2B425E' });
  const g2 = makeSourceGarment({
    id: 'g2',
    name: 'Camisa Linho Areia',
    category: 'shirt',
    fabricType: 'linen',
    thickness: 'medium',
    mainColor: 'Areia',
    mainColorHex: '#D8CEBC',
  });
  const brief = makeBrief({ targetCategory: 'dress', targetCutId: 'ai_recommend' });

  const gen = await AtelierReverieCreativeEngine.generateThreeProposals({
    garments: [g1, g2],
    brief,
    language: 'pt-PT',
    preferGoogleAi: false,
    isAuthenticated: false,
    aiProcessingConsent: false,
    variationIndex: 1,
    renderVisuals: false,
  });

  assert.equal(gen.proposals.length, 3);
  assert.equal(gen.differentiation.isSufficientlyDistinct, true);
  assert.ok(gen.differentiation.score >= 70);

  for (const prop of gen.proposals) {
    assert.ok(prop.feasibilityReport, 'Every proposal must include Module 7 2D feasibility report');
    assert.ok(prop.creativeEngine, 'Every proposal must include proprietary CreativeEngineMetadata');
    assert.ok(prop.creativeEngine.compatibilityScore >= 35);
    assert.ok(prop.creativeEngine.constructionTemplateName.length > 5);
  }

  // Verify differentiation engine catches duplicates if passed 3 identical copies
  const dupDiff = evaluateProposalDifferentiation(
    [gen.proposals[0], gen.proposals[0], gen.proposals[0]],
    'en',
  );
  assert.equal(dupDiff.isSufficientlyDistinct, false);

  // Module 10: Multi-turn context-preserving refinement
  const turn1 = await AtelierReverieCreativeEngine.refineProposalWithContext({
    concept: gen.proposals[0],
    instruction: 'Encurtar a saia em 8 cm e adicionar bolsos aplicados',
    garments: [g1, g2],
    brief,
    proposalIndex: 0,
    useGoogleAi: false,
    isAuthenticated: false,
    aiProcessingConsent: false,
    language: 'pt-PT',
    reRenderVisual: false,
  });

  assert.equal(turn1.updated.refinementHistory.length, 1);
  assert.ok(
    turn1.updated.patternPieces.some((p) => /bolso|pocket/i.test(p.name)),
    'Refinement must add patch pocket pattern pieces',
  );
  assert.ok(turn1.feasibility.utilizationPercent >= 0);

  const turn2 = await AtelierReverieCreativeEngine.refineProposalWithContext({
    concept: turn1.updated,
    instruction: 'Adicionar cinto contrastante na cintura',
    garments: [g1, g2],
    brief,
    proposalIndex: 0,
    useGoogleAi: false,
    isAuthenticated: false,
    aiProcessingConsent: false,
    language: 'pt-PT',
    reRenderVisual: false,
  });

  assert.equal(turn2.updated.refinementHistory.length, 2, 'Refinement history must preserve all prior turns');
  assert.equal(
    turn2.updated.creativeEngine?.constructionTemplateId,
    gen.proposals[0].creativeEngine?.constructionTemplateId,
    'Construction blueprint template ID must remain consistent across refinements',
  );
});

test('Privacy: stripSourcePhotosForPersistence strips generatedViews data URLs while keeping proprietary metadata', () => {
  const project = {
    id: 'proj-1',
    ownerId: 'u1',
    title: 'Teste Privacidade',
    brief: makeBrief(),
    sourceMaterials: [],
    concepts: [
      {
        id: 'c1',
        name: 'Proposta 1',
        description: 'Desc',
        targetCategory: 'dress',
        cutId: 'dress_a_line',
        cutLabel: 'Linha A',
        style: 'minimalist',
        silhouette: 'Evasê',
        validationStage: 'preliminary_technical',
        materialsUsed: [],
        originalGarmentIds: [],
        fabricAllocations: [],
        patternPieces: [],
        additionalMaterials: [],
        sewingSequence: [],
        cuttingInstructions: [],
        assemblyNotes: '',
        estimatedLaborHours: 5,
        complexity: 'intermediate',
        previewImageUrl: 'data:image/jpeg;base64,SECRET_RENDER',
        visualKind: 'local_realistic',
        paletteHexes: ['#141413'],
        refinementHistory: ['Encurtar 5 cm'],
        creativeEngine: {
          engineVersion: 'atelier-reverie-engine-1.0',
          blueprintId: 'bp-1',
          constructionTemplateId: 'ar-dress-architectural-corselet',
          constructionTemplateName: 'Vestido Corpete',
          seamArchitecture: 'Princesa',
          closureSpec: 'Fecho invisível',
          preservedSourceDetails: ['Bolsos traseiros'],
          compatibilityScore: 88,
          compatibilityGrade: 'excellent',
          compatibilitySummary: 'Excelente',
          compatibilityMitigations: [],
          reasoningBackend: 'atelier_engine_offline',
          visualEngineKind: 'atelier_internal_compositor',
          usedSourceReferencePhotos: 1,
          visualDisclosure: 'Motor Criativo Atelier Reverie',
          generatedViews: {
            front: 'data:image/jpeg;base64,INLINE_FRONT',
            back: 'data:image/jpeg;base64,INLINE_BACK',
          },
        },
      },
    ],
    selectedConceptId: 'c1',
    acceptedVisualUrl: 'data:image/jpeg;base64,UNCONSENTED',
    acceptedVisualSavedWithConsent: false,
    validationStage: 'preliminary_technical',
    costAssumptions: {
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
    },
    sustainability: {
      garmentsReusedCount: 2,
      recoveredFabricM2: 2.1,
      fabricUsedM2: 1.6,
      remainingUsableM2: 0.5,
      estimatedTextileWasteAvoidedKg: 0.9,
      additionalMaterialsCount: 2,
      isConfirmedMeasurement: false,
    },
    atelierValidated: false,
    isFavorite: false,
    status: 'accepted',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as DesignProject;

  const clean = stripSourcePhotosForPersistence(project);
  assert.equal(clean.concepts[0].previewImageUrl, undefined);
  assert.equal(clean.concepts[0].creativeEngine?.generatedViews, undefined);
  assert.equal(clean.concepts[0].creativeEngine?.compatibilityScore, 88);
  assert.equal(clean.concepts[0].refinementHistory[0], 'Encurtar 5 cm');
});
