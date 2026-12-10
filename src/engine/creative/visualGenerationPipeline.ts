import type {
  FabricType,
  FashionConcept,
  FeasibilityReport,
  Language,
  ManifestComponentBinding,
  MaterialFeasibilityTier,
  PhotoAngle,
  ProposalVisualManifest,
  SessionSourceGarment,
  VisualEngineKind,
  VisualRepresentationHonesty,
  VisualViewAngle,
} from '../../types/studio';
import { buildHonestVisualDisclosure } from './designReasoningEngine';
import { getProprietaryModelRuntimeStatus } from './proprietaryModelArchitecture';

/**
 * PROPRIETARY MODULE 11 — ATELIER REVERIE UNIFIED VISUAL PIPELINE
 *
 * 100% self-contained inside Atelier Reverie. ZERO calls to Gemini, GoogleGenAI,
 * Banana, Stability, OpenAI, Replicate, or any external image-generation service.
 *
 * Honest Runtime Status & Manifest Binding:
 * - Every rendered or schematic visual is driven by a structured `ProposalVisualManifest`
 *   derived strictly from that proposal's OWN validated `FeasibilityReport` panel layouts.
 * - Source textures are sampled EXCLUSIVELY from garments actually placed onto pattern
 *   pieces in that proposal's cutting layout — NEVER from unassigned or unusable garments.
 * - Missing or complementary fabric zones are marked explicitly in the manifest and visually
 *   differentiated in the compositor.
 */

export interface ConsentedReferencePhoto {
  dataUrl: string;
  angle: string;
  label: string;
  garmentId: string;
}

export interface VisualSynthesisResult {
  concept: FashionConcept;
  manifest: ProposalVisualManifest;
  view: VisualViewAngle;
  visualEngineKind: VisualEngineKind;
  isGenerativeAiVisual: boolean;
  usedSourceReferencePhotos: number;
  disclosure: string;
  fallbackReason?: string;
}

const COMPLEMENTARY_NEUTRAL_HEX = '#D8D0C2';

const PHOTO_ANGLE_PRIORITY: PhotoAngle[] = [
  'fabric_closeup',
  'front',
  'back',
  'side',
  'disassembled',
  'seams',
  'pockets',
  'fastenings',
  'damage_detail',
];

function selectBestPhotoForGarment(
  garment: SessionSourceGarment | undefined,
): { url?: string; angle?: PhotoAngle } {
  if (!garment || !Array.isArray(garment.tempPhotos) || garment.tempPhotos.length === 0) {
    return {};
  }
  for (const preferred of PHOTO_ANGLE_PRIORITY) {
    const match = garment.tempPhotos.find(
      (p) => p.angle === preferred && Boolean(p.objectUrl || p.transientDataUrl),
    );
    if (match) {
      return { url: match.objectUrl || match.transientDataUrl, angle: match.angle };
    }
  }
  const fallback = garment.tempPhotos.find((p) => Boolean(p.objectUrl || p.transientDataUrl));
  return fallback ? { url: fallback.objectUrl || fallback.transientDataUrl, angle: fallback.angle } : {};
}

/**
 * Builds a strict, auditable `ProposalVisualManifest` directly from a proposal's own
 * validated `FeasibilityReport`, mapping every placed pattern piece to its exact source
 * garment & panel and marking unplaced pieces honestly as complementary or missing.
 */
export function buildProposalVisualManifest(params: {
  concept: FashionConcept;
  feasibilityReport?: FeasibilityReport;
  garments: SessionSourceGarment[];
  feasibilityTier?: MaterialFeasibilityTier;
  complementaryFabricM2?: number;
  missingStructuralPieces?: string[];
  language: Language;
}): ProposalVisualManifest {
  const { concept, garments } = params;
  const report = params.feasibilityReport ?? concept.feasibilityReport;
  const tier: MaterialFeasibilityTier =
    params.feasibilityTier ??
    concept.creativeEngine?.feasibilityTier ??
    (report?.status === 'FEASIBLE'
      ? 'feasible_from_supplied'
      : report?.status === 'FEASIBLE_WITH_ADDITIONAL_MATERIALS'
        ? 'feasible_with_additional_materials'
        : report?.status === 'NOT_FEASIBLE'
          ? 'not_feasible_as_requested'
          : 'pending_physical_verification');

  // Build exact panelId -> SessionSourceGarment lookup
  const panelToGarment = new Map<string, SessionSourceGarment>();
  const garmentById = new Map<string, SessionSourceGarment>();
  for (const g of garments) {
    garmentById.set(g.id, g);
    for (const p of g.recoveredPanels) {
      panelToGarment.set(p.id, g);
    }
  }

  const components: ManifestComponentBinding[] = [];
  const assignedGarmentIdSet = new Set<string>();
  const assignedPanelIdSet = new Set<string>();

  if (report) {
    for (const layout of report.panelLayouts) {
      const sourceGarment = panelToGarment.get(layout.panelId);
      const bestPhoto = selectBestPhotoForGarment(sourceGarment);

      for (const pl of layout.placements) {
        if (sourceGarment) assignedGarmentIdSet.add(sourceGarment.id);
        assignedPanelIdSet.add(layout.panelId);

        components.push({
          pieceId: pl.pieceId,
          pieceName: pl.pieceName,
          instanceIndex: pl.instanceIndex,
          componentRole: pl.componentRole ?? 'structural_panel',
          allocationStatus: 'placed_from_source',
          requiredWidthCm: pl.widthCm,
          requiredHeightCm: pl.heightCm,
          sourceGarmentId: sourceGarment?.id,
          sourceGarmentName: sourceGarment?.name ?? layout.garmentName,
          sourcePanelId: layout.panelId,
          sourcePanelName: layout.panelName,
          subregionId: pl.subregionId,
          cutPositionCm: {
            xCm: pl.xCm,
            yCm: pl.yCm,
            widthCm: pl.widthCm,
            heightCm: pl.heightCm,
            rotated: pl.rotated,
          },
          fabricType: sourceGarment?.fabricType ?? layout.material,
          colorHex: sourceGarment?.mainColorHex ?? pl.colorHex,
          sourcePhotoUrl: bestPhoto.url,
          sourcePhotoAngle: bestPhoto.angle,
          allocatedAreaCm2: Math.round(pl.widthCm * pl.heightCm),
        });
      }
    }

    for (let uIdx = 0; uIdx < report.unplacedPieces.length; uIdx++) {
      const u = report.unplacedPieces[uIdx];
      const match = /\(#(\d+)\)$/.exec(u.pieceName);
      const instanceIndex = match ? Number(match[1]) : uIdx + 1;
      const cleanName = u.pieceName.replace(/\s*\(#\d+\)$/, '').trim();
      const allocationStatus: ManifestComponentBinding['allocationStatus'] =
        tier === 'feasible_with_additional_materials'
          ? 'complementary_required'
          : 'missing_unplaced';

      components.push({
        pieceId: u.pieceId,
        pieceName: cleanName,
        instanceIndex,
        componentRole: u.componentRole ?? 'structural_panel',
        allocationStatus,
        requiredWidthCm: u.requiredWidthCm,
        requiredHeightCm: u.requiredHeightCm,
        sourceGarmentId: undefined,
        sourceGarmentName: undefined,
        sourcePanelId: undefined,
        sourcePanelName: undefined,
        subregionId: undefined,
        cutPositionCm: undefined,
        fabricType: (u.requiredMaterial as FabricType) || 'unknown',
        colorHex: COMPLEMENTARY_NEUTRAL_HEX,
        sourcePhotoUrl: undefined,
        sourcePhotoAngle: undefined,
        allocatedAreaCm2: Math.round(u.requiredWidthCm * u.requiredHeightCm),
      });
    }
  } else {
    // Fallback if manifest requested before optimization: bind only to concept's explicit allocations
    for (const piece of concept.patternPieces) {
      const g = garmentById.get(piece.sourceGarmentId);
      if (g) assignedGarmentIdSet.add(g.id);
      const bestPhoto = selectBestPhotoForGarment(g);
      const w = piece.widthCm ?? 25;
      const h = piece.heightCm ?? 35;
      components.push({
        pieceId: piece.id,
        pieceName: piece.name,
        instanceIndex: 1,
        componentRole: piece.componentRole ?? 'structural_panel',
        allocationStatus: g ? 'placed_from_source' : 'missing_unplaced',
        requiredWidthCm: w,
        requiredHeightCm: h,
        sourceGarmentId: g?.id,
        sourceGarmentName: g?.name,
        fabricType: g?.fabricType ?? piece.requiredMaterial,
        colorHex: g?.mainColorHex ?? COMPLEMENTARY_NEUTRAL_HEX,
        sourcePhotoUrl: bestPhoto.url,
        sourcePhotoAngle: bestPhoto.angle,
        allocatedAreaCm2: Math.round(w * h),
      });
    }
  }

  const missingStructuralPieces =
    params.missingStructuralPieces ??
    Array.from(
      new Set(
        components
          .filter((c) => c.allocationStatus !== 'placed_from_source' && c.componentRole === 'structural_panel')
          .map((c) => c.pieceName),
      ),
    );

  const unplacedComponents = components.filter((c) => c.allocationStatus !== 'placed_from_source');
  const computedMissingAreaCm2 = unplacedComponents.reduce((s, c) => s + c.allocatedAreaCm2, 0);
  const complementaryFabricM2 =
    params.complementaryFabricM2 ??
    (unplacedComponents.length > 0
      ? Math.max(0.25, Number((computedMissingAreaCm2 / 10000).toFixed(2)))
      : 0);
  const hasComplementaryFabricZones = unplacedComponents.length > 0;

  let representationMode: VisualRepresentationHonesty;
  if (tier === 'not_feasible_as_requested') {
    representationMode = 'conceptual_infeasible';
  } else if (tier === 'feasible_from_supplied' && report?.allPanelsPhysicallyMeasured) {
    representationMode = 'physically_verified_layout';
  } else if (tier === 'pending_physical_verification') {
    representationMode = 'geometry_backed_preliminary';
  } else {
    representationMode = 'source_material_preview';
  }

  const compPt = complementaryFabricM2.toFixed(2).replace('.', ',');
  const compEn = complementaryFabricM2.toFixed(2);
  const placedCount = components.filter((c) => c.allocationStatus === 'placed_from_source').length;

  let honestyLabelPt: string;
  let honestyLabelEn: string;
  switch (representationMode) {
    case 'physically_verified_layout':
      honestyLabelPt = `Estudo visual apoiado em ${placedCount} molde(s) encaixados em painéis medidos fisicamente (${assignedGarmentIdSet.size} peça(s) de origem).`;
      honestyLabelEn = `Visual study backed by ${placedCount} pattern piece(s) placed on physically measured panels (${assignedGarmentIdSet.size} source garment(s)).`;
      break;
    case 'geometry_backed_preliminary':
      honestyLabelPt = `Pré-visualização apoiada em encaixe 2D preliminar (${placedCount} molde(s) alocados · pendente de medição física em cm).`;
      honestyLabelEn = `Preview backed by preliminary 2D nesting (${placedCount} piece(s) allocated · pending physical cm measurement).`;
      break;
    case 'source_material_preview':
      honestyLabelPt = `Pré-visualização com tecidos de origem + zonas em tecido complementar obrigatório (+${compPt} m² para ${unplacedComponents.length} molde(s) em falta).`;
      honestyLabelEn = `Preview using source textiles + mandatory complementary fabric zones (+${compEn} m² for ${unplacedComponents.length} unplaced piece(s)).`;
      break;
    case 'conceptual_infeasible':
    default:
      honestyLabelPt = `Conceito ilustrativo na categoria pedida — NÃO exequível só com os tecidos atuais (faltam ${unplacedComponents.length} molde(s), +${compPt} m² de tecido complementar).`;
      honestyLabelEn = `Conceptual preview in requested category — NOT feasible from supplied textiles alone (${unplacedComponents.length} unplaced piece(s), +${compEn} m² complementary fabric needed).`;
      break;
  }

  return {
    manifestVersion: '1.0',
    proposalId: concept.id,
    targetCategory: concept.targetCategory,
    cutId: concept.cutId,
    cutLabel: concept.cutLabel,
    feasibilityTier: tier,
    representationMode,
    assignedGarmentIds: Array.from(assignedGarmentIdSet),
    assignedPanelIds: Array.from(assignedPanelIdSet),
    hasComplementaryFabricZones,
    complementaryFabricM2,
    missingStructuralPieces,
    components,
    honestyLabelPt,
    honestyLabelEn,
  };
}

/**
 * Extracts up to `maxCount` real, customer-uploaded transient source garment photos
 * ONLY when explicit processing consent is granted.
 */
export function extractConsentedReferencePhotos(
  garments: SessionSourceGarment[],
  aiProcessingConsent: boolean,
  maxCount = 4,
): ConsentedReferencePhoto[] {
  if (!aiProcessingConsent) return [];
  const refs: ConsentedReferencePhoto[] = [];

  for (const g of garments) {
    if (refs.length >= maxCount) break;
    const candidate =
      g.tempPhotos.find((p) => p.angle === 'front' && Boolean(p.transientDataUrl)) ??
      g.tempPhotos.find((p) => Boolean(p.transientDataUrl));
    if (candidate?.transientDataUrl) {
      refs.push({
        dataUrl: candidate.transientDataUrl,
        angle: candidate.angle,
        label: `${g.name} (${g.fabricType}, ${g.mainColor})`,
        garmentId: g.id,
      });
    }
  }

  for (const g of garments) {
    if (refs.length >= maxCount) break;
    const closeup = g.tempPhotos.find(
      (p) =>
        p.angle === 'fabric_closeup' &&
        Boolean(p.transientDataUrl) &&
        !refs.some((r) => r.dataUrl === p.transientDataUrl),
    );
    if (closeup?.transientDataUrl) {
      refs.push({
        dataUrl: closeup.transientDataUrl,
        angle: closeup.angle,
        label: `${g.name} close-up (${g.fabricType}, ${g.mainColor})`,
        garmentId: g.id,
      });
    }
  }

  return refs;
}

/**
 * Synthesizes an honest procedural studio preview (or technical flat in headless Node)
 * strictly bound to the proposal's validated `ProposalVisualManifest`.
 * Zero external AI calls. Never claims procedural output is generative AI.
 */
export async function synthesizeProposalVisual(params: {
  concept: FashionConcept;
  garments: SessionSourceGarment[];
  proposalIndex: number;
  view?: VisualViewAngle;
  language: Language;
  variationSeed?: number;
  manifest?: ProposalVisualManifest;
}): Promise<VisualSynthesisResult> {
  const {
    concept,
    garments,
    proposalIndex,
    view = 'front',
    language,
    variationSeed = 0,
  } = params;

  const manifest =
    params.manifest ??
    concept.creativeEngine?.visualManifest ??
    buildProposalVisualManifest({
      concept,
      feasibilityReport: concept.feasibilityReport,
      garments,
      feasibilityTier: concept.creativeEngine?.feasibilityTier,
      complementaryFabricM2: concept.creativeEngine?.complementaryFabricM2,
      missingStructuralPieces: concept.creativeEngine?.missingStructuralPieces,
      language,
    });

  const modelStatus = getProprietaryModelRuntimeStatus();
  const fallbackReason = modelStatus.generativeInferenceAvailable
    ? undefined
    : language === 'en'
      ? 'Proprietary generative model weights are not yet trained/deployed; using internal procedural textile compositor.'
      : 'Pesos do modelo generativo próprio ainda não treinados/implementados; a usar compositor têxtil procedural interno.';

  const manifestNote = language === 'en' ? manifest.honestyLabelEn : manifest.honestyLabelPt;

  // Layer 1 (Operational in Browser): Atelier Reverie Internal Procedural Textile Compositor
  if (typeof document !== 'undefined') {
    try {
      const { renderRealisticProposalPhoto } = await import('../realisticGarmentCompositor');
      const viewSeedOffset =
        view === 'front' ? 0 : view === 'back' ? 11 : view === 'side' ? 23 : 37;
      const rendered = await renderRealisticProposalPhoto({
        concept,
        garments,
        proposalIndex,
        variationSeed: variationSeed + viewSeedOffset,
        manifest,
        language,
      });

      const visualEngineKind: VisualEngineKind = 'atelier_procedural_compositor';
      const baseDisclosure = buildHonestVisualDisclosure({
        visualEngineKind,
        usedSourceReferencePhotos: rendered.usedRealPhotosCount,
        language,
      });
      const disclosure = `${manifestNote} · ${baseDisclosure}`;

      const nextViews = {
        ...(concept.creativeEngine?.generatedViews ?? {}),
        [view]: rendered.dataUrl,
      };

      const updatedConcept: FashionConcept = {
        ...concept,
        previewImageUrl: rendered.dataUrl,
        visualKind: 'local_realistic',
        visualSourceNote: disclosure,
        creativeEngine: concept.creativeEngine
          ? {
              ...concept.creativeEngine,
              visualEngineKind,
              isGenerativeAiVisual: false,
              underlyingVisualModel: undefined,
              usedSourceReferencePhotos: rendered.usedRealPhotosCount,
              visualDisclosure: disclosure,
              visualManifest: manifest,
              generatedViews: nextViews,
            }
          : undefined,
      };

      return {
        concept: updatedConcept,
        manifest,
        view,
        visualEngineKind,
        isGenerativeAiVisual: false,
        usedSourceReferencePhotos: rendered.usedRealPhotosCount,
        disclosure,
        fallbackReason,
      };
    } catch {
      // Fall through cleanly to technical flat schematic
    }
  }

  // Layer 2 (Headless / Fallback): Deterministic Technical Flat Schematic
  const visualEngineKind: VisualEngineKind = 'atelier_technical_flat';
  const baseDisclosure = buildHonestVisualDisclosure({
    visualEngineKind,
    usedSourceReferencePhotos: 0,
    language,
  });
  const disclosure = `${manifestNote} · ${baseDisclosure}`;

  return {
    concept: {
      ...concept,
      visualKind: 'schematic_flat',
      visualSourceNote: disclosure,
      creativeEngine: concept.creativeEngine
        ? {
            ...concept.creativeEngine,
            visualEngineKind,
            isGenerativeAiVisual: false,
            underlyingVisualModel: undefined,
            usedSourceReferencePhotos: 0,
            visualDisclosure: disclosure,
            visualManifest: manifest,
          }
        : undefined,
    },
    manifest,
    view,
    visualEngineKind,
    isGenerativeAiVisual: false,
    usedSourceReferencePhotos: 0,
    disclosure,
    fallbackReason,
  };
}
