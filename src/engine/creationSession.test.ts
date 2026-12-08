import test from 'node:test';
import assert from 'node:assert/strict';
import { AI_RECOMMEND_CUT_ID, getCutLabel, getCutsForCategory } from '../data/cutCatalog';
import {
  sanitizeSourceGarmentForPersistence,
  stripSourcePhotosForPersistence,
  validateSourceImageFile,
} from '../lib/imagePrivacy';
import {
  buildDemoDesignBrief,
  buildDemoExampleProposals,
  buildDemoSampleSessionGarments,
} from '../data/seedStudio';
import { DEFAULT_COST_ASSUMPTIONS } from './costEstimator';
import type { DesignProject, TargetGarmentCategory } from '../types/studio';

test('dynamic cut catalog provides distinct category-specific cuts for every target garment category', () => {
  const categories: TargetGarmentCategory[] = [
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

  for (const cat of categories) {
    const cuts = getCutsForCategory(cat);
    assert.ok(cuts.length >= 2, `Category ${cat} must have at least 2 cuts`);
    for (const cut of cuts) {
      assert.equal(cut.category, cat);
      assert.ok(cut.labelPt.length > 0);
      assert.ok(cut.labelEn.length > 0);
    }
  }

  const trouserCutIds = getCutsForCategory('trousers').map((c) => c.id);
  const skirtCutIds = getCutsForCategory('skirt').map((c) => c.id);
  const dressCutIds = getCutsForCategory('dress').map((c) => c.id);

  assert.ok(trouserCutIds.includes('trousers_palazzo'));
  assert.ok(trouserCutIds.includes('trousers_straight'));
  assert.ok(!trouserCutIds.includes('skirt_pencil'));
  assert.ok(skirtCutIds.includes('skirt_pencil'));
  assert.ok(dressCutIds.includes('dress_wrap'));
  assert.ok(getCutLabel('trousers', AI_RECOMMEND_CUT_ID, 'pt-PT').includes('IA'));
});

test('image validation enforces MIME allowlist and file size limits', () => {
  assert.equal(validateSourceImageFile({ type: 'image/jpeg', size: 1024 }).valid, true);
  assert.equal(validateSourceImageFile({ type: 'image/png', size: 1024 }).valid, true);
  assert.equal(validateSourceImageFile({ type: 'image/webp', size: 1024 }).valid, true);
  assert.equal(validateSourceImageFile({ type: 'image/svg+xml', size: 1024 }).valid, false);
  assert.equal(validateSourceImageFile({ type: 'application/pdf', size: 1024 }).valid, false);
  assert.equal(validateSourceImageFile({ type: 'image/jpeg', size: 15 * 1024 * 1024 }).valid, false);
  assert.equal(validateSourceImageFile({ type: 'image/jpeg', size: 0 }).valid, false);
});

test('stripSourcePhotosForPersistence guarantees ZERO source photos, blob URLs, or base64 data URLs persist in DesignProject', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  garments[0].tempPhotos.push({
    id: 'secret-user-photo',
    angle: 'front',
    objectUrl: 'blob:http://localhost:3000/private-photo-123',
    transientDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    mimeType: 'image/jpeg',
    sizeBytes: 50000,
    addedAt: new Date().toISOString(),
  });

  const summaries = garments.map(sanitizeSourceGarmentForPersistence);
  for (const s of summaries) {
    assert.equal('tempPhotos' in s, false);
    assert.equal('photos' in s, false);
  }

  const brief = buildDemoDesignBrief(garments.map((g) => g.id), 'pt-PT');
  const proposals = buildDemoExampleProposals(garments, brief, 'pt-PT');
  proposals[0].previewImageUrl = 'data:image/png;base64,iVBORw0KGgo=';
  proposals[1].previewImageUrl = 'blob:http://localhost:3000/temp-visual';

  const project: DesignProject = {
    id: 'proj-privacy-test',
    ownerId: 'user-1',
    title: 'Teste Privacidade',
    brief,
    sourceMaterials: summaries,
    concepts: proposals,
    selectedConceptId: proposals[0].id,
    acceptedVisualUrl: 'data:image/png;base64,iVBORw0KGgo=',
    acceptedVisualSavedWithConsent: true,
    validationStage: 'preliminary_technical',
    costAssumptions: DEFAULT_COST_ASSUMPTIONS,
    sustainability: {
      garmentsReusedCount: 4,
      recoveredFabricM2: 3.1,
      fabricUsedM2: 2.0,
      remainingUsableM2: 1.1,
      estimatedTextileWasteAvoidedKg: 0.5,
      additionalMaterialsCount: 2,
      isConfirmedMeasurement: false,
    },
    atelierValidated: false,
    isFavorite: false,
    status: 'accepted',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const sanitized = stripSourcePhotosForPersistence(project);
  const serialized = JSON.stringify(sanitized);

  assert.equal(serialized.includes('data:image/'), false, 'No data:image base64 allowed in persisted project');
  assert.equal(serialized.includes('blob:'), false, 'No blob: URLs allowed in persisted project');
  assert.equal(serialized.includes('tempPhotos'), false, 'No tempPhotos key allowed in persisted project');
  assert.equal(sanitized.acceptedVisualUrl, undefined);
  assert.equal(sanitized.acceptedVisualSavedWithConsent, false);
});

test('demo proposal generator always outputs exactly 3 distinct proposals matching chosen category and cut', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const brief = buildDemoDesignBrief(garments.map((g) => g.id), 'pt-PT');
  brief.targetCategory = 'trousers';
  brief.targetCutId = 'trousers_palazzo';
  brief.targetCutLabel = getCutLabel('trousers', 'trousers_palazzo', 'pt-PT');

  const proposals = buildDemoExampleProposals(garments, brief, 'pt-PT');
  assert.equal(proposals.length, 3);
  assert.equal(new Set(proposals.map((p) => p.name)).size, 3);
  for (const p of proposals) {
    assert.equal(p.targetCategory, 'trousers');
    assert.equal(p.cutId, 'trousers_palazzo');
    assert.equal(p.isDemoConcept, true);
  }
});
