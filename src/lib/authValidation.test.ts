import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyProjectLifecycleStatus,
  filterAndSortProjects,
  mapFirebaseAuthError,
  validatePasswordResetForm,
  validateSignInForm,
  validateSignUpForm,
} from './authValidation';
import type { DesignProject, Order, Quotation } from '../types/studio';

test('validateSignInForm rejects empty/malformed email and short password', () => {
  assert.equal(validateSignInForm({ email: '', password: 'secret', language: 'pt-PT' }).valid, false);
  assert.equal(validateSignInForm({ email: 'not-an-email', password: 'secret', language: 'pt-PT' }).valid, false);
  assert.equal(validateSignInForm({ email: 'ana@atelier.pt', password: '123', language: 'pt-PT' }).valid, false);
  assert.equal(validateSignInForm({ email: 'ana@atelier.pt', password: 'password123', language: 'pt-PT' }).valid, true);
});

test('validateSignUpForm enforces name, email, password strength, and confirmation match', () => {
  assert.equal(
    validateSignUpForm({
      displayName: 'A',
      email: 'ana@atelier.pt',
      password: 'password123',
      confirmPassword: 'password123',
      language: 'pt-PT',
    }).valid,
    false,
  );
  assert.equal(
    validateSignUpForm({
      displayName: 'Ana Silva',
      email: 'ana@atelier.pt',
      password: 'password123',
      confirmPassword: 'different123',
      language: 'pt-PT',
    }).valid,
    false,
  );
  assert.equal(
    validateSignUpForm({
      displayName: 'Ana Silva',
      email: 'ana@atelier.pt',
      password: 'password123',
      confirmPassword: 'password123',
      language: 'en',
    }).valid,
    true,
  );
});

test('validatePasswordResetForm requires valid email and mapFirebaseAuthError returns localized copy', () => {
  assert.equal(validatePasswordResetForm({ email: 'bad', language: 'pt-PT' }).valid, false);
  assert.equal(validatePasswordResetForm({ email: 'ana@atelier.pt', language: 'pt-PT' }).valid, true);
  const msgPt = mapFirebaseAuthError('auth/operation-not-allowed', '', 'pt-PT');
  assert.match(msgPt, /Firebase/i);
  const msgEn = mapFirebaseAuthError('auth/invalid-credential', '', 'en');
  assert.match(msgEn, /Invalid email or password/i);
});

test('classifyProjectLifecycleStatus and filterAndSortProjects reflect real project state', () => {
  const makeProject = (id: string, title: string, overrides: Partial<DesignProject> = {}): DesignProject => ({
    id,
    ownerId: 'u1',
    title,
    brief: {
      targetCategory: 'dress',
      targetCutId: 'a_line',
      targetCutLabel: 'Linha A',
      targetSize: 'M',
      targetSizingProfile: 'womenswear',
      targetFit: 'regular',
      styles: ['minimalist'],
      preferredColors: '',
      silhouette: 'A-line',
      length: 'midi',
      fit: 'tailored',
      neckline: '',
      collar: '',
      sleeveType: '',
      waistline: '',
      decorativeDetails: '',
      textureCombinations: '',
      complexity: 'intermediate',
      dreamDescription: '',
      additionalInstructions: '',
      selectedGarmentIds: [],
    },
    sourceMaterials: [],
    concepts: [],
    selectedConceptId: 'c1',
    acceptedVisualSavedWithConsent: false,
    validationStage: 'standard_size_estimate',
    costAssumptions: {
      tailorHourlyRateEur: 28,
      additionalFabricEurPerM2: 18,
      liningEur: 12,
      threadEur: 4,
      zipperAndFasteningsEur: 8,
      decorativeTrimsEur: 6,
      atelierServiceFeeEur: 15,
      deliveryEur: 9,
      platformFeePercent: 10,
      vatPercent: 23,
    },
    sustainability: {
      garmentsReusedCount: 2,
      recoveredFabricM2: 1.4,
      fabricUsedM2: 1.1,
      remainingUsableM2: 0.3,
      estimatedTextileWasteAvoidedKg: 0.45,
      additionalMaterialsCount: 0,
      isConfirmedMeasurement: false,
    },
    atelierValidated: false,
    isFavorite: false,
    status: 'accepted',
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  });

  const p1 = makeProject('p1', 'Vestido Origem', { updatedAt: '2026-01-05T10:00:00.000Z' });
  const p2 = makeProject('p2', 'Casaco Horizonte', {
    validationStage: 'production_ready',
    isFavorite: true,
    updatedAt: '2026-01-12T10:00:00.000Z',
  });
  const p3 = makeProject('p3', 'Saia Patchwork', { updatedAt: '2026-01-03T10:00:00.000Z' });

  const quotes: Quotation[] = [
    {
      id: 'q1',
      projectId: 'p3',
      projectTitle: 'Saia Patchwork',
      ownerId: 'u1',
      atelierId: 'a1',
      atelierName: 'Ateliê Lisboa',
      requestedAt: '2026-01-04T10:00:00.000Z',
      estimatedTotalEur: 120,
      quotedTotalEur: null,
      leadTimeDays: 10,
      notes: '',
      status: 'requested',
      updatedAt: '2026-01-04T10:00:00.000Z',
    },
  ];
  const orders: Order[] = [];

  assert.equal(classifyProjectLifecycleStatus(p1, quotes, orders), 'in_progress');
  assert.equal(classifyProjectLifecycleStatus(p2, quotes, orders), 'completed');
  assert.equal(classifyProjectLifecycleStatus(p3, quotes, orders), 'awaiting_quote');

  const completedOnly = filterAndSortProjects({
    projects: [p1, p2, p3],
    quotations: quotes,
    orders,
    filter: 'completed',
    query: '',
    sort: 'recent',
  });
  assert.deepEqual(completedOnly.map((p) => p.id), ['p2']);

  const searched = filterAndSortProjects({
    projects: [p1, p2, p3],
    quotations: quotes,
    orders,
    filter: 'all',
    query: 'origem',
    sort: 'recent',
  });
  assert.deepEqual(searched.map((p) => p.id), ['p1']);

  const sortedByTitle = filterAndSortProjects({
    projects: [p1, p2, p3],
    quotations: quotes,
    orders,
    filter: 'all',
    query: '',
    sort: 'title',
  });
  assert.deepEqual(sortedByTitle.map((p) => p.id), ['p2', 'p3', 'p1']);
});
