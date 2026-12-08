import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateSourceGarmentRecovery,
  estimateTargetGarmentRequirements,
} from './garmentSizeEstimator';
import { EUROPEAN_SIZING_PROFILES, resolveReferenceBody } from '../data/sizeStandards';

test('EU reference sizing standards cover XS to XXXL across womenswear, menswear, and unisex monotonically', () => {
  assert.ok(EUROPEAN_SIZING_PROFILES.womenswear.version.startsWith('EU-REF-'));
  const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const;

  for (const profile of ['womenswear', 'menswear', 'unisex'] as const) {
    let prevChest = 0;
    for (const size of sizes) {
      const { body, isExactSizeMatch } = resolveReferenceBody(size, profile);
      assert.equal(isExactSizeMatch, true);
      assert.ok(body.bustOrChestCm > prevChest, `${profile} ${size} bustOrChestCm must increase monotonically`);
      prevChest = body.bustOrChestCm;
    }
  }
});

test('estimateSourceGarmentRecovery scales realistically from XS to XXXL and never assigns physically_measured', () => {
  const xs = estimateSourceGarmentRecovery({
    garmentId: 'g-xs',
    garmentName: 'Casaco XS',
    category: 'jacket',
    commercialSize: 'XS',
    sizingProfile: 'womenswear',
    fabricType: 'denim',
    mainColor: 'Indigo',
    mainColorHex: '#243B5A',
    stretch: 'none',
    condition: 'good',
    language: 'pt-PT',
  });

  const xxxl = estimateSourceGarmentRecovery({
    garmentId: 'g-xxxl',
    garmentName: 'Casaco XXXL',
    category: 'jacket',
    commercialSize: 'XXXL',
    sizingProfile: 'menswear',
    fabricType: 'denim',
    mainColor: 'Indigo',
    mainColorHex: '#243B5A',
    stretch: 'none',
    condition: 'good',
    language: 'pt-PT',
  });

  assert.ok(xs.range.usableMinCm2 < xs.range.expectedUsableCm2);
  assert.ok(xs.range.expectedUsableCm2 < xs.range.usableMaxCm2);
  assert.ok(xxxl.range.expectedUsableCm2 > xs.range.expectedUsableCm2 * 1.3);
  for (const p of [...xs.panels, ...xxxl.panels]) {
    assert.equal(p.provenance, 'standard_size_estimate');
    assert.notEqual(p.provenance, 'physically_measured');
  }
});

test('supplying flat garment measurements upgrades provenance to user_reported_garment, never physically_measured', () => {
  const result = estimateSourceGarmentRecovery({
    garmentId: 'g-shirt',
    garmentName: 'Camisa Linho',
    category: 'shirt',
    commercialSize: 'M',
    sizingProfile: 'unisex',
    fabricType: 'linen',
    mainColor: 'Cru',
    mainColorHex: '#E8E1D5',
    stretch: 'none',
    condition: 'excellent',
    lengthCm: 74,
    widthCm: 56,
    language: 'pt-PT',
  });

  assert.equal(result.range.confidence, 'higher');
  for (const p of result.panels) {
    assert.equal(p.provenance, 'user_reported_garment');
    assert.notEqual(p.provenance, 'physically_measured');
  }
});

test('estimateTargetGarmentRequirements decouples target size and fit from source garments', () => {
  const fittedS = estimateTargetGarmentRequirements({
    targetCategory: 'dress',
    targetSize: 'S',
    profileId: 'womenswear',
    fit: 'fitted',
    length: 'mini',
  });

  const oversizedXXL = estimateTargetGarmentRequirements({
    targetCategory: 'dress',
    targetSize: 'XXL',
    profileId: 'womenswear',
    fit: 'oversized',
    length: 'maxi',
  });

  assert.ok(fittedS.requiredAreaMinCm2 > 5000);
  assert.ok(oversizedXXL.requiredAreaMinCm2 > fittedS.requiredAreaMinCm2 * 1.5);
  assert.ok(oversizedXXL.requiredAreaMinCm2 < oversizedXXL.requiredAreaMaxCm2);
  assert.ok(oversizedXXL.finishedBustOrChestCm > fittedS.finishedBustOrChestCm);
});
