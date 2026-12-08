import test from 'node:test';
import assert from 'node:assert/strict';
import { runSmartFabricOptimization, verifyPanelLayoutGeometry } from './fabricOptimizer';
import type { PatternPiece, RecoveredPanel } from '../types/studio';

function makePanel(overrides: Partial<RecoveredPanel> = {}): RecoveredPanel {
  return {
    id: 'p1',
    garmentId: 'g1',
    garmentName: 'Ganga',
    name: 'Perna Frontal',
    sectionType: 'front_leg',
    shape: 'rectangle',
    lengthCm: 95,
    widthCm: 45,
    grossAreaCm2: 4275,
    usableAreaCm2: 3200,
    material: 'denim',
    color: 'Azul',
    colorHex: '#243B5A',
    grainDirection: 'vertical',
    stretch: 'none',
    damagePercent: 0,
    usability: 'high',
    provenance: 'physically_measured',
    confirmedDisassembled: true,
    ...overrides,
  };
}

function makePiece(overrides: Partial<PatternPiece> = {}): PatternPiece {
  return {
    id: 'pp1',
    name: 'Corpete Frente',
    quantity: 2,
    widthCm: 16,
    heightCm: 36,
    seamAllowanceCm: 1.5,
    requiredMaterial: 'denim',
    sourceGarmentId: 'g1',
    sourceGarmentName: 'Ganga',
    grainLocked: true,
    stretchRequired: 'none',
    ...overrides,
  };
}

test('packs physically measured panels with zero overlaps, containment valid, and rectangular preliminary disclaimer', () => {
  const report = runSmartFabricOptimization({
    patternPieces: [makePiece()],
    availablePanels: [makePanel()],
    language: 'pt-PT',
  });

  assert.equal(report.status, 'FEASIBLE');
  assert.equal(report.validationStage, 'technically_evaluated'); // Not production_ready until atelierValidated
  assert.equal(report.geometryApproximation, 'rectangular_preliminary');
  assert.equal(report.allPanelsPhysicallyMeasured, true);
  assert.equal(report.geometryChecksPassed, true);
  assert.equal(report.unplacedPieces.length, 0);

  for (const layout of report.panelLayouts) {
    const geom = verifyPanelLayoutGeometry(layout);
    assert.equal(geom.valid, true, geom.violations.join('; '));
  }
});

test('never declares production_ready from bare atelierValidated flag — requires verified partner/admin AtelierApprovalRecord', () => {
  const withoutApproval = runSmartFabricOptimization({
    patternPieces: [makePiece()],
    availablePanels: [makePanel()],
    atelierValidated: false,
    language: 'en',
  });
  assert.notEqual(withoutApproval.validationStage, 'production_ready');

  // Bare boolean flag without verified AtelierApprovalRecord MUST NOT grant production_ready
  const bareFlagOnly = runSmartFabricOptimization({
    patternPieces: [makePiece()],
    availablePanels: [makePanel()],
    atelierValidated: true,
    language: 'en',
  });
  assert.notEqual(bareFlagOnly.validationStage, 'production_ready');

  const withVerifiedApproval = runSmartFabricOptimization({
    patternPieces: [makePiece()],
    availablePanels: [makePanel()],
    atelierValidated: true,
    atelierApproval: {
      id: 'apr-verified-1',
      projectId: 'proj-1',
      approvedByUid: 'partner-uid-1',
      approvedByEmail: 'atelier@example.pt',
      approvedByRole: 'partner',
      approvedAt: new Date().toISOString(),
      projectVersion: 1,
      checksCompleted: ['Painéis medidos fisicamente', 'Fio direito verificado'],
      conditions: 'Pronto para corte em mesa.',
    },
    language: 'en',
  });
  assert.equal(withVerifiedApproval.validationStage, 'production_ready');
});

test('flags pattern pieces with null dimensions as MEASUREMENTS_REQUIRED instead of fabricating sizes', () => {
  const report = runSmartFabricOptimization({
    patternPieces: [makePiece({ widthCm: null, heightCm: null })],
    availablePanels: [makePanel()],
    language: 'pt-PT',
  });

  assert.equal(report.status, 'MEASUREMENTS_REQUIRED');
  assert.equal(report.validationStage, 'measurements_required');
  assert.ok(report.missingMeasurements.length > 0);
});

test('returns MEASUREMENTS_REQUIRED when panels are only AI-estimated or commercial-size estimates', () => {
  const report = runSmartFabricOptimization({
    patternPieces: [makePiece()],
    availablePanels: [makePanel({ provenance: 'ai_estimated', confirmedDisassembled: true })],
    atelierValidated: true, // Even if someone toggles atelierValidated, unmeasured panels cannot be production_ready!
    language: 'pt-PT',
  });

  assert.equal(report.status, 'MEASUREMENTS_REQUIRED');
  assert.equal(report.validationStage, 'measurements_required');
  assert.equal(report.allPanelsPhysicallyMeasured, false);
  assert.ok(report.missingMeasurements.length > 0);
});

test('enforces grain lock (no 90-degree rotation when grainLocked is true)', () => {
  const report = runSmartFabricOptimization({
    patternPieces: [makePiece({ quantity: 1, widthCm: 48, heightCm: 20, grainLocked: true })],
    availablePanels: [makePanel({ widthCm: 35, lengthCm: 70 })],
    language: 'en',
  });
  // Width 48+3=51 > effective width ~32, cannot rotate because grainLocked is true
  assert.equal(report.unplacedPieces.length, 1);
  assert.equal(report.status, 'NOT_FEASIBLE');
});

test('enforces stretch compatibility and prevents placing high-stretch pattern on non-stretch fabric', () => {
  const report = runSmartFabricOptimization({
    patternPieces: [makePiece({ quantity: 1, stretchRequired: 'high' })],
    availablePanels: [makePanel({ stretch: 'none' })],
    language: 'en',
  });
  assert.ok(report.materialCompatibilityIssues.length > 0);
  assert.equal(report.unplacedPieces.length, 1);
});

test('verifyPanelLayoutGeometry catches overlapping rectangles', () => {
  const check = verifyPanelLayoutGeometry({
    panelId: 'p1',
    panelName: 'Test Panel',
    garmentName: 'Test',
    material: 'denim',
    colorHex: '#000',
    panelWidthCm: 50,
    panelHeightCm: 50,
    effectiveWidthCm: 47,
    effectiveHeightCm: 47,
    grainDirection: 'vertical',
    usedAreaCm2: 400,
    panelAreaCm2: 2500,
    utilizationPercent: 16,
    placements: [
      {
        pieceId: 'a',
        pieceName: 'A',
        instanceIndex: 1,
        panelId: 'p1',
        panelName: 'Test Panel',
        garmentName: 'Test',
        xCm: 5,
        yCm: 5,
        widthCm: 20,
        heightCm: 20,
        rotated: false,
        colorHex: '#000',
      },
      {
        pieceId: 'b',
        pieceName: 'B',
        instanceIndex: 1,
        panelId: 'p1',
        panelName: 'Test Panel',
        garmentName: 'Test',
        xCm: 15,
        yCm: 15,
        widthCm: 20,
        heightCm: 20,
        rotated: false,
        colorHex: '#000',
      },
    ],
  });
  assert.equal(check.valid, false);
  assert.ok(check.violations.length >= 1);
});
