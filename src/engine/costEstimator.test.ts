import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGarmentCost,
  calculateSustainabilityMetrics,
  DEFAULT_COST_ASSUMPTIONS,
  estimateDynamicLaborHours,
} from './costEstimator';
import { buildDemoDesignBrief, buildDemoExampleProposals, buildDemoSampleSessionGarments } from '../data/seedStudio';

test('calculateGarmentCost charges €0 labor for DIY and applies dynamic labor + dismantling + fees + VAT for Atelier', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const brief = buildDemoDesignBrief(garments.map((g) => g.id), 'pt-PT');
  const concept = buildDemoExampleProposals(garments, brief, 'pt-PT')[0];

  const diy = calculateGarmentCost({
    concept,
    assumptions: DEFAULT_COST_ASSUMPTIONS,
    productionMode: 'diy',
    priceStage: 'estimated',
    sourceGarmentsCount: garments.length,
    language: 'pt-PT',
  });

  const atelier = calculateGarmentCost({
    concept,
    assumptions: DEFAULT_COST_ASSUMPTIONS,
    productionMode: 'atelier',
    priceStage: 'user_adjusted',
    sourceGarmentsCount: garments.length,
    language: 'pt-PT',
  });

  assert.equal(diy.recoveredMaterialsEur, 0);
  assert.equal(diy.laborEur, 0);
  assert.equal(diy.priceStage, 'estimated');
  assert.equal(atelier.priceStage, 'user_adjusted');
  assert.ok(atelier.laborEur > 0);
  assert.ok((atelier.dismantlingPrepHours ?? 0) > 0);
  assert.ok((atelier.estimatedMinEur ?? 0) < atelier.finalPriceEur);
  assert.ok((atelier.estimatedMaxEur ?? 0) > atelier.finalPriceEur);
  assert.ok(atelier.finalPriceEur > diy.finalPriceEur);
  assert.equal(
    Number((atelier.subtotalEur + atelier.taxesEur).toFixed(2)),
    atelier.finalPriceEur,
  );
});

test('estimateDynamicLaborHours scales with complexity, category, and source garment dismantling count', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const brief = buildDemoDesignBrief(garments.map((g) => g.id), 'pt-PT');
  const baseConcept = buildDemoExampleProposals(garments, brief, 'pt-PT')[0];

  const simpleTop = estimateDynamicLaborHours({
    concept: { ...baseConcept, targetCategory: 'top', complexity: 'simple', estimatedLaborHours: null },
    sourceGarmentsCount: 1,
  });
  const coutureCoat = estimateDynamicLaborHours({
    concept: { ...baseConcept, targetCategory: 'coat', complexity: 'couture', estimatedLaborHours: null },
    sourceGarmentsCount: 4,
  });

  assert.ok(coutureCoat.constructionHours > simpleTop.constructionHours);
  assert.ok(coutureCoat.dismantlingPrepHours > simpleTop.dismantlingPrepHours);
  assert.ok(coutureCoat.totalHours > simpleTop.totalHours * 1.5);
});

test('calculateSustainabilityMetrics works with sanitized source summaries, includes methodologyNote, and detects unconfirmed measurements', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const metrics = calculateSustainabilityMetrics({
    sourceGarments: garments,
    additionalMaterialsCount: 3,
  });

  assert.equal(metrics.garmentsReusedCount, 4);
  assert.ok(metrics.recoveredFabricM2 > 0);
  assert.ok(metrics.estimatedTextileWasteAvoidedKg > 0);
  assert.ok((metrics.methodologyNote ?? '').length > 10);
  // Demo garments are not all physically measured, so overall confirmed must be false
  assert.equal(metrics.isConfirmedMeasurement, false);
});
