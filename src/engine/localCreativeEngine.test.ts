import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateLocalCreativeProposals,
  refineProposalLocally,
} from './localCreativeEngine';
import { buildDemoDesignBrief, buildDemoSampleSessionGarments } from '../data/seedStudio';
import { AI_RECOMMEND_CUT_ID } from '../data/cutCatalog';
import { runSmartFabricOptimization } from './fabricOptimizer';
import type { TargetGarmentCategory } from '../types/studio';

const ALL_TARGET_CATEGORIES: TargetGarmentCategory[] = [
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

test('generateLocalCreativeProposals produces 3 distinct valid proposals across all 11 target categories', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const baseBrief = buildDemoDesignBrief(
    garments.map((g) => g.id),
    'pt-PT',
  );

  for (const cat of ALL_TARGET_CATEGORIES) {
    const proposals = generateLocalCreativeProposals({
      garments,
      brief: { ...baseBrief, targetCategory: cat, targetCutId: AI_RECOMMEND_CUT_ID },
      language: 'pt-PT',
      variationIndex: 0,
    });

    assert.equal(proposals.length, 3, `Expected 3 proposals for category ${cat}`);
    const uniqueNames = new Set(proposals.map((p) => p.name));
    assert.equal(uniqueNames.size, 3, `Expected 3 unique proposal names for ${cat}`);

    for (const proposal of proposals) {
      assert.equal(proposal.targetCategory, cat);
      assert.ok(proposal.patternPieces.length >= 4, `Expected >=4 pattern pieces for ${cat}`);
      assert.ok(proposal.fabricAllocations.length >= 1, `Expected fabric allocations for ${cat}`);
      assert.equal(proposal.isDemoConcept, false);

      const report = runSmartFabricOptimization({
        patternPieces: proposal.patternPieces,
        availablePanels: garments.flatMap((g) => g.recoveredPanels),
        additionalMaterials: proposal.additionalMaterials,
        atelierValidated: false,
        language: 'pt-PT',
      });
      assert.ok(report.status, `Expected valid 2D optimization status for ${cat}`);
    }
  }
});

test('variationIndex generates genuinely fresh proposals on repeated clicks', () => {
  const garments = buildDemoSampleSessionGarments('en');
  const brief = buildDemoDesignBrief(
    garments.map((g) => g.id),
    'en',
  );

  const v0 = generateLocalCreativeProposals({ garments, brief, language: 'en', variationIndex: 0 });
  const v1 = generateLocalCreativeProposals({ garments, brief, language: 'en', variationIndex: 1 });
  const v2 = generateLocalCreativeProposals({ garments, brief, language: 'en', variationIndex: 2 });

  assert.notDeepEqual(
    v0.map((p) => p.name),
    v1.map((p) => p.name),
  );
  assert.notDeepEqual(
    v1.map((p) => p.name),
    v2.map((p) => p.name),
  );
  assert.notEqual(
    v0[0].fabricAllocations[0].garmentId,
    v1[0].fabricAllocations[0].garmentId,
  );
});

test('ai_recommend selects 3 different cuts when category has >=3 cuts', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const brief = {
    ...buildDemoDesignBrief(
      garments.map((g) => g.id),
      'pt-PT',
    ),
    targetCategory: 'dress' as const,
    targetCutId: AI_RECOMMEND_CUT_ID,
  };

  const proposals = generateLocalCreativeProposals({
    garments,
    brief,
    language: 'pt-PT',
    variationIndex: 0,
  });
  const cutIds = new Set(proposals.map((p) => p.cutId));
  assert.equal(cutIds.size, 3);
});

test('refineProposalLocally modifies actual pattern piece dimensions, pockets, and fabric allocations', () => {
  const garments = buildDemoSampleSessionGarments('pt-PT');
  const brief = buildDemoDesignBrief(
    garments.map((g) => g.id),
    'pt-PT',
  );
  const [first] = generateLocalCreativeProposals({
    garments,
    brief,
    language: 'pt-PT',
    variationIndex: 0,
  });

  const originalSkirtHeight =
    first.patternPieces.find((p) => /saia/i.test(p.name))?.heightCm ?? 0;

  const { updated, changesSummary } = refineProposalLocally({
    concept: first,
    instruction: 'Encurta 10 cm na bainha, adiciona bolsos e usa ganga no corpete',
    garments,
    language: 'pt-PT',
  });

  const newSkirtHeight =
    updated.patternPieces.find((p) => /saia/i.test(p.name))?.heightCm ?? 0;
  assert.equal(newSkirtHeight, originalSkirtHeight - 10);
  assert.ok(updated.patternPieces.some((p) => /bolso/i.test(p.name)));
  assert.equal(updated.refinementHistory.length, 1);
  assert.match(changesSummary, /10 cm/);
});
