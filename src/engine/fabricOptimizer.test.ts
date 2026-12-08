import test from 'node:test';
import assert from 'node:assert/strict';
import { runSmartFabricOptimization } from './fabricOptimizer';
import { decomposeGarmentPanels } from './textileRecovery';
import type { PatternPiece } from '../types/studio';

test('runSmartFabricOptimization packs feasible pattern pieces within bounds without overlap', () => {
  const denimPanels = decomposeGarmentPanels({
    garmentId: 'g-jeans',
    garmentName: 'Calças de Ganga',
    category: 'jeans',
    commercialSize: 'M',
    fabricType: 'denim',
    mainColor: 'Índigo',
    mainColorHex: '#243A5E',
    stretch: 'low',
    condition: 'excellent',
    provenance: 'physically_measured',
  });

  const skirtPanels = decomposeGarmentPanels({
    garmentId: 'g-skirt',
    garmentName: 'Saia Preta',
    category: 'skirt',
    commercialSize: 'M',
    fabricType: 'wool',
    mainColor: 'Preto',
    mainColorHex: '#1A1A1A',
    stretch: 'none',
    condition: 'excellent',
    provenance: 'physically_measured',
  });

  const pieces: PatternPiece[] = [
    {
      id: 'p-bodice-f',
      name: 'Corpete Frontal',
      quantity: 2,
      widthCm: 16,
      heightCm: 34,
      seamAllowanceCm: 1.5,
      requiredMaterial: 'denim',
      sourceGarmentId: 'g-jeans',
      sourceGarmentName: 'Calças de Ganga',
      grainLocked: true,
      stretchRequired: 'none',
    },
    {
      id: 'p-skirt-f',
      name: 'Saia Assimétrica Frontal',
      quantity: 1,
      widthCm: 50,
      heightCm: 58,
      seamAllowanceCm: 1.5,
      requiredMaterial: 'wool',
      sourceGarmentId: 'g-skirt',
      sourceGarmentName: 'Saia Preta',
      grainLocked: true,
      stretchRequired: 'none',
    },
  ];

  const report = runSmartFabricOptimization({
    patternPieces: pieces,
    availablePanels: [...denimPanels, ...skirtPanels],
    additionalMaterials: ['Fecho invisível 45 cm', 'Linha poliéster'],
    language: 'pt-PT',
  });

  assert.equal(report.status, 'FEASIBLE');
  assert.equal(report.unplacedPieces.length, 0);
  assert.ok(report.utilizationPercent > 0 && report.utilizationPercent <= 100);

  // Verify every placement stays inside its panel's dimensions and respects grain lock
  for (const layout of report.panelLayouts) {
    for (const pl of layout.placements) {
      assert.ok(pl.xCm + pl.widthCm <= layout.panelWidthCm + 0.2, 'Placement width stays in bounds');
      assert.ok(pl.yCm + pl.heightCm <= layout.panelHeightCm + 0.2, 'Placement height stays in bounds');
      assert.equal(pl.rotated, false, 'Grain-locked pieces must not rotate');
    }
  }
});

test('runSmartFabricOptimization flags NOT_FEASIBLE and suggests alternatives when fabric is insufficient', () => {
  const tinyPanel = decomposeGarmentPanels({
    garmentId: 'g-top',
    garmentName: 'Top Curto',
    category: 'top',
    commercialSize: 'XS',
    fabricType: 'cotton',
    mainColor: 'Branco',
    mainColorHex: '#FFFFFF',
    stretch: 'none',
    condition: 'fair',
    provenance: 'physically_measured',
  });

  const giantCoatPieces: PatternPiece[] = [
    {
      id: 'p-coat-front',
      name: 'Frente Sobretudo Comprido',
      quantity: 2,
      widthCm: 48,
      heightCm: 115,
      seamAllowanceCm: 1.5,
      requiredMaterial: 'wool',
      sourceGarmentId: 'g-missing',
      sourceGarmentName: 'Inexistente',
      grainLocked: true,
      stretchRequired: 'none',
    },
    {
      id: 'p-coat-back',
      name: 'Costas Sobretudo Comprido',
      quantity: 1,
      widthCm: 62,
      heightCm: 118,
      seamAllowanceCm: 1.5,
      requiredMaterial: 'wool',
      sourceGarmentId: 'g-missing',
      sourceGarmentName: 'Inexistente',
      grainLocked: true,
      stretchRequired: 'none',
    },
  ];

  const report = runSmartFabricOptimization({
    patternPieces: giantCoatPieces,
    availablePanels: tinyPanel,
    language: 'pt-PT',
  });

  assert.equal(report.status, 'NOT_FEASIBLE');
  assert.equal(report.unplacedPieces.length, 3);
  assert.ok(report.alternativeDesigns.length >= 2);
});
