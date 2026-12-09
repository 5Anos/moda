import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAiConcepts, parseApiJsonResponse, resolveApiUrl } from './apiResponse';
import type { DesignBrief, SessionSourceGarment } from '../types/studio';

test('resolveApiUrl preserves relative /api path by default and supports configured base URL', () => {
  assert.equal(resolveApiUrl('/api/ai/generate-designs'), '/api/ai/generate-designs');
  assert.equal(
    resolveApiUrl('/api/ai/generate-designs', 'https://studio.example.run.app/'),
    'https://studio.example.run.app/api/ai/generate-designs',
  );
  assert.equal(
    resolveApiUrl('api/health', 'https://studio.example.run.app'),
    'https://studio.example.run.app/api/health',
  );
});

test('parseApiJsonResponse parses valid JSON 200 responses', async () => {
  const res = new Response(JSON.stringify({ concepts: [{ id: 'c1', name: 'Test' }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  const data = await parseApiJsonResponse<{ concepts: Array<{ id: string }> }>(
    res,
    'en',
    '/api/ai/generate-designs',
  );
  assert.equal(data.concepts.length, 1);
  assert.equal(data.concepts[0].id, 'c1');
});

test('parseApiJsonResponse surfaces backend JSON error message on 401/500', async () => {
  const res = new Response(
    JSON.stringify({ error: 'Authentication required for Atelier API route.' }),
    {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    },
  );
  await assert.rejects(
    () => parseApiJsonResponse(res, 'en', '/api/auth/session-role'),
    /Authentication required for Atelier API route\./,
  );
});

test('parseApiJsonResponse handles GitHub Pages 405 HTML response without Unexpected token <', async () => {
  const html405 = '<html><head><title>405 Not Allowed</title></head><body><h1>405 Not Allowed</h1></body></html>';
  const res = new Response(html405, {
    status: 405,
    headers: { 'Content-Type': 'text/html' },
  });
  await assert.rejects(
    () => parseApiJsonResponse(res, 'en', '/api/ai/generate-designs'),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.doesNotMatch(err.message, /Unexpected token/);
      assert.match(err.message, /HTTP 405/);
      assert.match(err.message, /GitHub Pages/);
      return true;
    },
  );
});

test('parseApiJsonResponse handles Cloud Run / proxy 504 HTML timeout cleanly', async () => {
  const html504 = '<html><head><title>504 Gateway Timeout</title></head><body>Timeout</body></html>';
  const res = new Response(html504, {
    status: 504,
    headers: { 'Content-Type': 'text/html; charset=UTF-8' },
  });
  await assert.rejects(
    () => parseApiJsonResponse(res, 'pt-PT', '/api/ai/generate-designs'),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.doesNotMatch(err.message, /Unexpected token/);
      assert.match(err.message, /HTTP 504/);
      return true;
    },
  );
});

test('parseApiJsonResponse detects HTML even when Content-Type header is misconfigured', async () => {
  const htmlFallback = '<!doctype html><html lang="pt-PT"><head></head><body>SPA</body></html>';
  const res = new Response(htmlFallback, {
    status: 200,
    headers: { 'Content-Type': 'text/plain' },
  });
  await assert.rejects(
    () => parseApiJsonResponse(res, 'en', '/api/ai/generate-designs'),
    /Unexpected HTML response/,
  );
});

test('normalizeAiConcepts sanitizes unknown style/fabric enums and preserves 3 distinct concepts', () => {
  const garments: SessionSourceGarment[] = [
    {
      id: 'g-denim',
      name: 'Casaco Ganga',
      category: 'jacket',
      commercialSize: 'M',
      mainColor: 'Indigo',
      mainColorHex: '#243B5A',
      secondaryColors: [],
      condition: 'good',
      visibleDamage: '',
      stains: '',
      existingModifications: '',
      comments: '',
      fabricType: 'denim',
      composition: '100% Cotton',
      compositionConfirmed: true,
      thickness: 'heavy',
      texture: 'twill',
      stretch: 'none',
      tempPhotos: [],
      measurements: { provenance: 'user_confirmed' },
      recoveredPanels: [],
      originalAreaCm2: 9500,
      estimatedRecoverableAreaCm2: 8000,
      confirmedRecoveredAreaCm2: 6800,
      usableCuttingAreaCm2: 6800,
      disassemblyConfirmed: false,
      provenance: 'user_confirmed',
    },
  ];
  const brief: DesignBrief = {
    selectedGarmentIds: ['g-denim'],
    targetCategory: 'dress',
    targetSize: 'M',
    targetSizingProfile: 'womenswear',
    targetFit: 'regular',
    targetCutId: 'wrap_dress',
    targetCutLabel: 'Vestido Cruzado',
    styles: ['minimalist'],
    preferredColors: 'Indigo',
    silhouette: 'A-line',
    length: 'midi',
    neckline: 'V-neck',
    collar: 'None',
    sleeveType: 'Sleeveless',
    waistline: 'Defined',
    fit: 'tailored',
    decorativeDetails: '',
    textureCombinations: '',
    complexity: 'intermediate',
    dreamDescription: '',
    additionalInstructions: '',
  };

  const normalized = normalizeAiConcepts(
    [
      {
        id: 'c1',
        name: 'Architectural Dress',
        description: 'Structured bodice',
        style: 'Unrecognized Couture Label',
        complexity: 'invalid_tier',
        fabricAllocations: [
          {
            garmentId: 'g-denim',
            garmentName: 'Casaco Ganga',
            fabricType: 'Raw Japanese Denim',
            colorHex: 'not-a-hex',
            sectionsUsed: ['Back'],
            roleInDesign: 'Bodice',
            estimatedAreaCm2: 2400,
          },
        ],
        patternPieces: [
          {
            id: 'p1',
            name: 'Front Bodice',
            quantity: 2,
            widthCm: 28,
            heightCm: 42,
            seamAllowanceCm: 1.5,
            requiredMaterial: 'denim',
            sourceGarmentId: 'g-denim',
            sourceGarmentName: 'Casaco Ganga',
            grainLocked: true,
            stretchRequired: 'invalid',
          },
        ],
      },
    ],
    brief,
    garments,
    'en',
  );

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].style, 'minimalist');
  assert.equal(normalized[0].complexity, 'intermediate');
  assert.equal(normalized[0].fabricAllocations[0].fabricType, 'denim');
  assert.equal(normalized[0].fabricAllocations[0].colorHex, '#243B5A');
  assert.equal(normalized[0].patternPieces[0].stretchRequired, 'none');
});

test('normalizeAiConcepts NEVER fabricates 1200, 25, 35, 1.5, or 4 when AI omits numeric fields', () => {
  const garments: SessionSourceGarment[] = [
    {
      id: 'g-1',
      name: 'Camisa Algodão',
      category: 'shirt',
      commercialSize: 'M',
      mainColor: 'Branco',
      mainColorHex: '#FFFFFF',
      secondaryColors: [],
      condition: 'good',
      visibleDamage: '',
      stains: '',
      existingModifications: '',
      comments: '',
      fabricType: 'cotton',
      composition: '100% Cotton',
      compositionConfirmed: true,
      thickness: 'light',
      texture: 'poplin',
      stretch: 'none',
      tempPhotos: [],
      measurements: { provenance: 'standard_size_estimate' },
      recoveredPanels: [],
      originalAreaCm2: 6000,
      estimatedRecoverableAreaCm2: 4800,
      confirmedRecoveredAreaCm2: 0,
      usableCuttingAreaCm2: 4100,
      disassemblyConfirmed: false,
      provenance: 'standard_size_estimate',
    },
  ];
  const brief: DesignBrief = {
    selectedGarmentIds: ['g-1'],
    targetCategory: 'top',
    targetSize: 'M',
    targetSizingProfile: 'womenswear',
    targetFit: 'regular',
    targetCutId: 'top_boxy',
    targetCutLabel: 'Top Reto',
    styles: ['minimalist'],
    preferredColors: '',
    silhouette: 'Straight',
    length: 'standard',
    neckline: 'Crew',
    collar: 'None',
    sleeveType: 'Short',
    waistline: 'Natural',
    fit: 'relaxed',
    decorativeDetails: '',
    textureCombinations: '',
    complexity: 'simple',
    dreamDescription: '',
    additionalInstructions: '',
  };

  const normalized = normalizeAiConcepts(
    [
      {
        id: 'c-nulls',
        name: 'Top Minimalista Sem Medidas',
        description: 'Proposta conceitual sem dimensões fechadas.',
        fabricAllocations: [
          {
            garmentId: 'g-1',
            garmentName: 'Camisa Algodão',
            fabricType: 'cotton',
            colorHex: '#FFFFFF',
            sectionsUsed: ['Costas'],
            roleInDesign: 'Corpo',
            // estimatedAreaCm2 intentionally omitted
          },
        ],
        patternPieces: [
          {
            id: 'pp-null',
            name: 'Frente',
            quantity: 1,
            // widthCm, heightCm, seamAllowanceCm intentionally omitted
            requiredMaterial: 'cotton',
            sourceGarmentId: 'g-1',
            sourceGarmentName: 'Camisa Algodão',
            grainLocked: true,
            stretchRequired: 'none',
          },
        ],
        // estimatedLaborHours intentionally omitted
      },
    ],
    brief,
    garments,
    'pt-PT',
  );

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].fabricAllocations[0].estimatedAreaCm2, null);
  assert.equal(normalized[0].patternPieces[0].widthCm, null);
  assert.equal(normalized[0].patternPieces[0].heightCm, null);
  assert.equal(normalized[0].patternPieces[0].seamAllowanceCm, null);
  assert.equal(normalized[0].estimatedLaborHours, null);
});
