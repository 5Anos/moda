import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGarmentZone,
  isOnPanelSeam,
  resolveStudioBaseKey,
  type FabricRoleSlot,
} from './garmentCompositeZones';
import type { TargetGarmentCategory } from '../types/studio';

const ALL_CATEGORIES: TargetGarmentCategory[] = [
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

test('every target garment category maps to a valid studio base photo key', () => {
  for (const cat of ALL_CATEGORIES) {
    const key = resolveStudioBaseKey(cat);
    assert.ok(['dress', 'jacket', 'skirt', 'trousers', 'top', 'shirt'].includes(key));
  }
});

test('proposals 0, 1, and 2 produce genuinely distinct patchwork layouts for every studio base', () => {
  const bases = ['dress', 'jacket', 'skirt', 'trousers', 'top', 'shirt'] as const;

  for (const base of bases) {
    const signatures: string[] = [];
    for (let v = 0; v < 3; v++) {
      const roles = new Set<FabricRoleSlot>();
      const samples: string[] = [];
      for (let y = 1; y <= 9; y++) {
        for (let x = 1; x <= 9; x++) {
          const r = classifyGarmentZone(base, v, x / 10, y / 10);
          roles.add(r);
          samples.push(r[0]);
        }
      }
      // Every layout must use at least primary + secondary + accent (multi-fabric upcycling!)
      assert.ok(roles.has('primary'), `${base} v${v} missing primary`);
      assert.ok(roles.has('secondary'), `${base} v${v} missing secondary`);
      assert.ok(roles.size >= 3, `${base} v${v} should use at least 3 fabric slots`);
      signatures.push(samples.join(''));
    }
    assert.equal(new Set(signatures).size, 3, `${base} must produce 3 visibly different panel layouts`);
  }
});

test('panel seam detector identifies fabric join lines cleanly', () => {
  let seamHits = 0;
  for (let y = 0; y < 50; y++) {
    for (let x = 0; x < 50; x++) {
      if (isOnPanelSeam('dress', 0, x / 50, y / 50, 1 / 50, 1 / 50)) {
        seamHits++;
      }
    }
  }
  assert.ok(seamHits > 15, 'Should detect continuous atelier panel join seams');
});
