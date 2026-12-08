import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePanelUsableArea,
  consumeReservedInventory,
  decomposeGarmentPanels,
  detectMissingMeasurements,
  reserveMaterialInventory,
  summarizeGarmentRecovery,
} from './textileRecovery';
import type { MaterialInventoryItem } from '../types/studio';

test('decomposeGarmentPanels generates realistic multi-panel jeans anatomy', () => {
  const panels = decomposeGarmentPanels({
    garmentId: 'g-jeans',
    garmentName: 'Calças de Ganga Índigo',
    category: 'jeans',
    commercialSize: 'M',
    fabricType: 'denim',
    mainColor: 'Azul Índigo',
    mainColorHex: '#243A5E',
    stretch: 'low',
    condition: 'good',
    provenance: 'ai_estimated',
    language: 'pt-PT',
  });

  assert.ok(panels.length >= 6, 'Jeans must decompose into legs, waistband, and pockets');
  const summary = summarizeGarmentRecovery(panels);
  assert.ok(summary.originalAreaCm2 > summary.estimatedRecoverableAreaCm2);
  assert.ok(summary.estimatedRecoverableAreaCm2 > summary.usableCuttingAreaCm2);
  assert.equal(summary.confirmedRecoveredAreaCm2, 0, 'Unconfirmed AI panels have 0 confirmed area');
});

test('calculatePanelUsableArea conservatively deducts seam allowance and damage', () => {
  const clean = calculatePanelUsableArea(90, 30, 'rectangle', 0);
  const damaged = calculatePanelUsableArea(90, 30, 'rectangle', 40);
  assert.equal(clean.grossAreaCm2, 2700);
  assert.ok(clean.usableAreaCm2 < 2700);
  assert.ok(damaged.usableAreaCm2 < clean.usableAreaCm2);
});

test('detectMissingMeasurements flags missing physical cm values', () => {
  const missing = detectMissingMeasurements({
    category: 'jeans',
    measurements: { provenance: 'ai_estimated' },
    weightGsm: undefined,
  });
  assert.ok(missing.includes('lengthCm'));
  assert.ok(missing.includes('waistCm'));
  assert.ok(missing.includes('weightGsm'));
});

test('material reservation and consumption never double-count', () => {
  const base: MaterialInventoryItem = {
    id: 'inv-1',
    ownerId: 'u1',
    garmentId: 'g1',
    garmentName: 'Jeans',
    panelId: 'p1',
    panelName: 'Front Leg',
    material: 'denim',
    color: 'Indigo',
    colorHex: '#243A5E',
    lengthCm: 90,
    widthCm: 24,
    grainDirection: 'vertical',
    stretch: 'none',
    totalAreaCm2: 1500,
    reservedAreaCm2: 0,
    consumedAreaCm2: 0,
    remainingAreaCm2: 1500,
    associatedProjectIds: [],
    provenance: 'physically_measured',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const reservedOnce = reserveMaterialInventory(base, 600, 'proj-1', '2026-01-02T00:00:00.000Z');
  assert.equal(reservedOnce.reservedAreaCm2, 600);
  assert.equal(reservedOnce.remainingAreaCm2, 900);

  // Attempting to reserve again for same project must be idempotent
  const reservedTwice = reserveMaterialInventory(reservedOnce, 600, 'proj-1', '2026-01-03T00:00:00.000Z');
  assert.equal(reservedTwice.reservedAreaCm2, 600);
  assert.equal(reservedTwice.remainingAreaCm2, 900);

  const consumed = consumeReservedInventory(reservedTwice, 600, '2026-01-04T00:00:00.000Z');
  assert.equal(consumed.reservedAreaCm2, 0);
  assert.equal(consumed.consumedAreaCm2, 600);
  assert.equal(consumed.remainingAreaCm2, 900);
});
