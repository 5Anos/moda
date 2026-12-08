import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areAllPanelsPhysicallyMeasured,
  calculatePanelUsableArea,
  decomposeGarmentPanels,
  detectMissingMeasurements,
  summarizeGarmentRecovery,
} from './textileRecovery';

test('calculatePanelUsableArea conservatively deducts seam allowances, shape, damage, and cutting loss', () => {
  const { grossAreaCm2, usableAreaCm2 } = calculatePanelUsableArea(100, 50, 'rectangle', 0);
  assert.equal(grossAreaCm2, 5000);
  // (100-3) * (50-3) * 0.96 * 1.0 * 0.86 = 3763.84 -> 3764
  assert.equal(usableAreaCm2, 3764);
  assert.ok(usableAreaCm2 < grossAreaCm2);

  const damaged = calculatePanelUsableArea(100, 50, 'irregular', 40);
  assert.ok(damaged.usableAreaCm2 < usableAreaCm2 * 0.5);
});

test('decomposeGarmentPanels marks commercial-size-only estimates as ai_estimated and never confirms recovered area without physical measurements', () => {
  const panels = decomposeGarmentPanels({
    garmentId: 'g-jeans',
    garmentName: 'Calças de Ganga',
    category: 'jeans',
    commercialSize: 'M',
    fabricType: 'denim',
    mainColor: 'Azul',
    mainColorHex: '#243B5A',
    stretch: 'none',
    condition: 'good',
    provenance: 'user_confirmed', // No lengthCm/widthCm supplied!
    language: 'pt-PT',
  });

  assert.ok(panels.length >= 4);
  assert.equal(areAllPanelsPhysicallyMeasured(panels), false);
  const summary = summarizeGarmentRecovery(panels);
  assert.equal(summary.confirmedRecoveredAreaCm2, 0);
  assert.ok(summary.estimatedRecoverableAreaCm2 > 0);
  assert.ok(summary.usableCuttingAreaCm2 < summary.originalAreaCm2);
});

test('clicking disassembly without physical measurements still keeps confirmedRecoveredAreaCm2 at 0', () => {
  const panels = decomposeGarmentPanels({
    garmentId: 'g-shirt',
    garmentName: 'Camisa',
    category: 'shirt',
    commercialSize: 'M',
    fabricType: 'cotton',
    mainColor: 'Branco',
    mainColorHex: '#FFFFFF',
    stretch: 'none',
    condition: 'excellent',
    provenance: 'ai_estimated',
    language: 'pt-PT',
  }).map((p) => ({ ...p, confirmedDisassembled: true }));

  const summary = summarizeGarmentRecovery(panels);
  assert.equal(summary.confirmedRecoveredAreaCm2, 0);
});

test('detectMissingMeasurements flags missing cm dimensions and unconfirmed fiber composition', () => {
  const missing = detectMissingMeasurements({
    category: 'jeans',
    measurements: { provenance: 'ai_estimated' },
    weightGsm: undefined,
    compositionConfirmed: false,
  });

  assert.ok(missing.includes('lengthCm'));
  assert.ok(missing.includes('widthCm'));
  assert.ok(missing.includes('waistCm'));
  assert.ok(missing.includes('weightGsm'));
  assert.ok(missing.includes('composition'));
});
