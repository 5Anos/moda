import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGarmentCost,
  calculateSustainabilityMetrics,
  DEFAULT_COST_ASSUMPTIONS,
} from './costEstimator';
import { buildDemoDesignBrief, buildDemoExampleProposals, buildDemoSampleSessionGarments } from '../data/seedStudio';

test('calculateGarmentCost charges €0 labor for DIY and applies hourly rate + fees + VAT for Atelier', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const brief = buildDemoDesignBrief(garments.map((g) => g.id), 'pt-PT');
  const concept = buildDemoExampleProposals(garments, brief, 'pt-PT')[0];

  const diy = calculateGarmentCost({
    concept,
    assumptions: DEFAULT_COST_ASSUMPTIONS,
    productionMode: 'diy',
    priceStage: 'estimated',
    language: 'pt-PT',
  });

  const atelier = calculateGarmentCost({
    concept,
    assumptions: DEFAULT_COST_ASSUMPTIONS,
    productionMode: 'atelier',
    priceStage: 'user_adjusted',
    language: 'pt-PT',
  });

  assert.equal(diy.recoveredMaterialsEur, 0);
  assert.equal(diy.laborEur, 0);
  assert.equal(diy.priceStage, 'estimated');
  assert.equal(atelier.priceStage, 'user_adjusted');
  assert.ok(atelier.laborEur > 0);
  assert.ok(atelier.finalPriceEur > diy.finalPriceEur);
  assert.equal(
    Number((atelier.subtotalEur + atelier.taxesEur).toFixed(2)),
    atelier.finalPriceEur,
  );
});

test('calculateSustainabilityMetrics works with sanitized source summaries and detects unconfirmed measurements', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const metrics = calculateSustainabilityMetrics({
    sourceGarments: garments,
    additionalMaterialsCount: 3,
  });

  assert.equal(metrics.garmentsReusedCount, 4);
  assert.ok(metrics.recoveredFabricM2 > 0);
  assert.ok(metrics.estimatedTextileWasteAvoidedKg > 0);
  // 4th demo garment (red sweater) is ai_estimated, so overall confirmed must be false
  assert.equal(metrics.isConfirmedMeasurement, false);
});
