import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGarmentCost,
  calculateSustainabilityMetrics,
  DEFAULT_COST_ASSUMPTIONS,
} from './costEstimator';
import { decomposeGarmentPanels, summarizeGarmentRecovery } from './textileRecovery';
import type { FashionConcept, Garment } from '../types/studio';

const sampleConcept: FashionConcept = {
  id: 'c-1',
  name: 'Vestido de Noite Rock Assimétrico',
  description: 'Corpete de ganga com saia plissada preta e lapela branca.',
  style: 'rock',
  silhouette: 'A-line assimétrico',
  validationStage: 'technically_evaluated',
  materialsUsed: ['Ganga', 'Lã', 'Algodão'],
  originalGarmentIds: ['g-1'],
  fabricAllocations: [],
  patternPieces: [],
  additionalMaterials: ['Forro preto', 'Fecho invisível'],
  sewingSequence: ['Cortar painéis', 'Costurar corpete'],
  cuttingInstructions: ['Seguir fio direito'],
  assemblyNotes: 'Entretelar lapela',
  estimatedLaborHours: 5,
  complexity: 'intermediate',
  paletteHexes: ['#243A5E', '#1A1A1A', '#FFFFFF'],
  refinementHistory: [],
};

test('calculateGarmentCost separates DIY and Atelier pricing cleanly with zero recovered material cost', () => {
  const diy = calculateGarmentCost({
    concept: sampleConcept,
    assumptions: DEFAULT_COST_ASSUMPTIONS,
    productionMode: 'diy',
    language: 'pt-PT',
  });

  const atelier = calculateGarmentCost({
    concept: sampleConcept,
    assumptions: DEFAULT_COST_ASSUMPTIONS,
    productionMode: 'atelier',
    language: 'pt-PT',
  });

  assert.equal(diy.recoveredMaterialsEur, 0);
  assert.equal(diy.laborEur, 0);
  assert.equal(diy.productionServiceEur, 0);
  assert.equal(diy.platformFeeEur, 0);

  assert.equal(atelier.recoveredMaterialsEur, 0);
  assert.ok(atelier.laborEur > 0);
  assert.ok(atelier.platformFeeEur > 0);
  assert.ok(atelier.taxesEur > 0);
  assert.ok(atelier.finalPriceEur > diy.finalPriceEur);
  assert.equal(
    atelier.finalPriceEur,
    Math.round((atelier.subtotalEur + atelier.taxesEur) * 100) / 100,
  );
});

test('calculateSustainabilityMetrics computes realistic diverted textile weight from GSM and area', () => {
  const panels = decomposeGarmentPanels({
    garmentId: 'g-1',
    garmentName: 'Jeans',
    category: 'jeans',
    commercialSize: 'M',
    fabricType: 'denim',
    mainColor: 'Indigo',
    mainColorHex: '#243A5E',
    stretch: 'none',
    condition: 'good',
    provenance: 'physically_measured',
  });
  const summary = summarizeGarmentRecovery(panels);
  const garment: Garment = {
    id: 'g-1',
    ownerId: 'u-1',
    name: 'Jeans',
    category: 'jeans',
    commercialSize: 'M',
    mainColor: 'Indigo',
    mainColorHex: '#243A5E',
    secondaryColors: [],
    condition: 'good',
    visibleDamage: '',
    stains: '',
    existingModifications: '',
    fabricType: 'denim',
    composition: '100% Algodão',
    thickness: 'heavy',
    weightGsm: 380,
    texture: 'Sarja',
    stretch: 'none',
    photos: [],
    measurements: { lengthCm: 102, widthCm: 42, waistCm: 76, provenance: 'physically_measured' },
    recoveredPanels: panels,
    ...summary,
    disassemblyConfirmed: true,
    provenance: 'physically_measured',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const metrics = calculateSustainabilityMetrics({
    sourceGarments: [garment],
    additionalMaterialsCount: 2,
  });

  assert.equal(metrics.garmentsReusedCount, 1);
  assert.ok(metrics.recoveredFabricM2 > 0.5);
  assert.ok(metrics.estimatedTextileWasteAvoidedKg > 0.1);
  assert.equal(metrics.isConfirmedMeasurement, true);
});
