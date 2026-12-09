import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns,
  Edit3,
  Lock,
  Plus,
  RefreshCw,
  Ruler,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import type {
  CommercialSize,
  CreationStep,
  FabricThickness,
  FabricType,
  FashionConcept,
  FashionStyle,
  GarmentCategory,
  GarmentCondition,
  PhotoAngle,
  SessionSourceGarment,
  SizingProfile,
  StretchLevel,
  TargetFit,
  TargetGarmentCategory,
  TempSourcePhoto,
} from '../../types/studio';
import { AI_RECOMMEND_CUT_ID, getCutLabel, getCutsForCategory } from '../../data/cutCatalog';
import {
  createTemporarySourcePhoto,
  MAX_PHOTOS_PER_GARMENT,
  revokeGarmentPhotoUrls,
} from '../../lib/imagePrivacy';
import { AtelierReverieCreativeEngine } from '../../engine/creative/atelierCreativeEngine';
import { sampleDominantColorFromPhotoUrl } from '../../engine/realisticGarmentCompositor';
import { cm2ToM2 } from '../../engine/textileRecovery';
import { StudioImage, TechnicalFlatIllustration } from '../GarmentIllustration';

const SOURCE_CATEGORIES: GarmentCategory[] = [
  'jeans',
  'trousers',
  'skirt',
  'dress',
  'shirt',
  'tshirt',
  'sweater',
  'jacket',
  'coat',
  'blouse',
  'top',
  'corset',
  'fabric_remnant',
  'other',
];

const TARGET_CATEGORIES: TargetGarmentCategory[] = [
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

const ALL_STYLES: FashionStyle[] = [
  'rock',
  'punk',
  'gothic',
  'elegant',
  'luxury',
  'party',
  'vintage',
  'bohemian',
  'minimalist',
  'casual',
  'streetwear',
  'avant_garde',
  'romantic',
  'futuristic',
];

const FABRIC_TYPES: FabricType[] = [
  'denim',
  'cotton',
  'linen',
  'wool',
  'polyester',
  'silk',
  'leather',
  'elastane',
  'mixed',
  'unknown',
];

const COMMERCIAL_SIZES: CommercialSize[] = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'XXXL',
  'Other',
  'Unknown',
];

const TARGET_SIZES: CommercialSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

const TARGET_FITS: Array<{ id: TargetFit; pt: string; en: string }> = [
  { id: 'fitted', pt: 'Ajustado', en: 'Fitted' },
  { id: 'regular', pt: 'Regular', en: 'Regular' },
  { id: 'relaxed', pt: 'Descontraído', en: 'Relaxed' },
  { id: 'oversized', pt: 'Oversized', en: 'Oversized' },
];

const SIZING_PROFILES: Array<{ id: SizingProfile; pt: string; en: string }> = [
  { id: 'womenswear', pt: 'Senhora (EU)', en: 'Womenswear (EU)' },
  { id: 'menswear', pt: 'Homem (EU)', en: 'Menswear (EU)' },
  { id: 'unisex', pt: 'Unissexo (EU)', en: 'Unisex (EU)' },
];

const PHOTO_ANGLES: Array<{ id: PhotoAngle; pt: string; en: string }> = [
  { id: 'front', pt: 'Frente', en: 'Front' },
  { id: 'back', pt: 'Costas', en: 'Back' },
  { id: 'fabric_closeup', pt: 'Detalhe do Tecido', en: 'Fabric Close-up' },
  { id: 'damage_detail', pt: 'Desgaste / Danos', en: 'Wear / Damage' },
  { id: 'side', pt: 'Perfil', en: 'Side' },
  { id: 'disassembled', pt: 'Desmanchada', en: 'Disassembled' },
];

interface DraftGarmentForm {
  id: string;
  name: string;
  category: GarmentCategory;
  brand: string;
  commercialSize: CommercialSize;
  sizingProfile: SizingProfile;
  mainColor: string;
  mainColorHex: string;
  condition: GarmentCondition;
  visibleDamage: string;
  fabricType: FabricType;
  composition: string;
  compositionConfirmed: boolean;
  thickness: FabricThickness;
  stretch: StretchLevel;
  texture: string;
  comments: string;
  lengthCm: string;
  widthCm: string;
  waistCm: string;
  chestCm: string;
  tempPhotos: TempSourcePhoto[];
  aiAnalysis?: SessionSourceGarment['aiAnalysis'];
}

function emptyDraft(lang: 'pt-PT' | 'en'): DraftGarmentForm {
  return {
    id: `src_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    category: 'jeans',
    brand: '',
    commercialSize: 'M',
    sizingProfile: 'womenswear',
    mainColor: lang === 'en' ? 'Indigo Blue' : 'Azul Índigo',
    mainColorHex: '#2f4562',
    condition: 'good',
    visibleDamage: '',
    fabricType: 'denim',
    composition: lang === 'en' ? 'Unknown' : 'Desconhecida',
    compositionConfirmed: false,
    thickness: 'heavy',
    stretch: 'low',
    texture: '',
    comments: '',
    lengthCm: '',
    widthCm: '',
    waistCm: '',
    chestCm: '',
    tempPhotos: [],
  };
}

export const CreationStudioView: React.FC = () => {
  const {
    t,
    language,
    session,
    setSessionStep,
    discardCreationSession,
    loadDemoSessionGarments,
    upsertSessionSourceGarment,
    removeSessionSourceGarment,
    updateSessionGarmentPanel,
    updateSessionBodyMeasurements,
    setSessionSaveBodyToProfile,
    updateSessionBrief,
    setSessionProposals,
    selectSessionProposal,
    updateSessionProposal,
    acceptAndSaveSessionProposal,
    openProjectWorkspace,
  } = useStudio();

  const isEn = language === 'en';

  // Step 1 — Source garment form state
  const [draft, setDraft] = useState<DraftGarmentForm>(() => emptyDraft(language));
  const [editingGarmentId, setEditingGarmentId] = useState<string | null>(null);
  const [selectedAngle, setSelectedAngle] = useState<PhotoAngle>('front');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [aiAnalyzeError, setAiAnalyzeError] = useState<string | null>(null);
  const [showExactMeasurementsDrawer, setShowExactMeasurementsDrawer] = useState(false);
  const [editingPanelsGarmentId, setEditingPanelsGarmentId] = useState<string | null>(null);

  // Step 2 — Optional body measurements drawer
  const [showBodyMeasurementsDrawer, setShowBodyMeasurementsDrawer] = useState(false);

  // Step 3 — Proposal generation, visuals & refinement state
  const [generatingProposals, setGeneratingProposals] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [variationCounter, setVariationCounter] = useState(0);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [previewTab, setPreviewTab] = useState<'realistic' | 'front' | 'back' | 'side' | 'swatches'>('realistic');
  const [visualView, setVisualView] = useState<'front' | 'back' | 'side' | 'detail'>('front');
  const [generatingVisual, setGeneratingVisual] = useState(false);
  const [visualNote, setVisualNote] = useState<string | null>(null);
  const [refinementInput, setRefinementInput] = useState('');
  const [refining, setRefining] = useState(false);
  const [refinementMessage, setRefinementMessage] = useState<string | null>(null);
  const [saveVisualWithConsent, setSaveVisualWithConsent] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [accepting, setAccepting] = useState(false);

  const steps: Array<{ id: CreationStep; num: string; label: string }> = [
    { id: 'sources', num: '1', label: t.create.stepSources },
    { id: 'design_brief', num: '2', label: t.create.stepBrief },
    { id: 'proposals', num: '3', label: t.create.stepProposals },
  ];

  // Live automatic recovery estimate for current draft garment (Module 2)
  const draftRecoveryPreview = useMemo(() => {
    const parsedL = Number(draft.lengthCm) > 0 ? Number(draft.lengthCm) : undefined;
    const parsedW = Number(draft.widthCm) > 0 ? Number(draft.widthCm) : undefined;
    return AtelierReverieCreativeEngine.estimateTextileRecovery({
      garmentId: draft.id,
      garmentName: draft.name || t.categories[draft.category],
      category: draft.category,
      commercialSize: draft.commercialSize,
      sizingProfile: draft.sizingProfile,
      brand: draft.brand || undefined,
      fabricType: draft.fabricType,
      mainColor: draft.mainColor,
      mainColorHex: draft.mainColorHex,
      stretch: draft.stretch,
      condition: draft.condition,
      lengthCm: parsedL,
      widthCm: parsedW,
      hasAiAnalysis: Boolean(draft.aiAnalysis),
      language,
    });
  }, [
    draft.aiAnalysis,
    draft.brand,
    draft.category,
    draft.commercialSize,
    draft.condition,
    draft.fabricType,
    draft.id,
    draft.lengthCm,
    draft.mainColor,
    draft.mainColorHex,
    draft.name,
    draft.sizingProfile,
    draft.stretch,
    draft.widthCm,
    language,
    t.categories,
  ]);

  // Total estimated usable range across all garments in the session
  const sessionRecoveryTotals = useMemo(() => {
    let minCm2 = 0;
    let maxCm2 = 0;
    let expectedCm2 = 0;

    for (const g of session.sourceGarments) {
      if (g.recoveryRange) {
        minCm2 += g.recoveryRange.usableMinCm2;
        maxCm2 += g.recoveryRange.usableMaxCm2;
        expectedCm2 += g.recoveryRange.expectedUsableCm2;
      } else {
        minCm2 += Math.round(g.usableCuttingAreaCm2 * 0.85);
        maxCm2 += Math.round(g.usableCuttingAreaCm2 * 1.15);
        expectedCm2 += g.usableCuttingAreaCm2;
      }
    }
    return { minCm2, maxCm2, expectedCm2 };
  }, [session.sourceGarments]);

  // Independent target garment calculation (Module 3: target size + fit + optional body measurements)
  const targetRequirement = useMemo(
    () =>
      AtelierReverieCreativeEngine.resolveTargetSizing({
        targetCategory: session.brief.targetCategory,
        targetSize: session.brief.targetSize || 'M',
        profileId: session.brief.targetSizingProfile || 'womenswear',
        fit: session.brief.targetFit || 'regular',
        length: session.brief.length,
        bodyMeasurements: session.bodyMeasurements,
      }),
    [
      session.bodyMeasurements,
      session.brief.length,
      session.brief.targetCategory,
      session.brief.targetFit,
      session.brief.targetSize,
      session.brief.targetSizingProfile,
    ],
  );

  // Live Step-2 Material & Construction Compatibility Preview (Module 7)
  const briefCompatibilityPreview = useMemo(
    () =>
      AtelierReverieCreativeEngine.previewBriefCompatibility({
        garments: session.sourceGarments,
        targetCategory: session.brief.targetCategory,
        language,
      }),
    [session.sourceGarments, session.brief.targetCategory, language],
  );

  // Live Pre-Design Material Feasibility Gate (Module 9: Feasibility Controls Design)
  const briefFeasibilityAssessment = useMemo(() => {
    if (session.sourceGarments.length === 0) return null;
    return AtelierReverieCreativeEngine.assessDesignBriefFeasibility({
      garments: session.sourceGarments,
      brief: session.brief,
      bodyMeasurements: session.bodyMeasurements,
      language,
    });
  }, [session.sourceGarments, session.brief, session.bodyMeasurements, language]);

  const availableCuts = useMemo(
    () => getCutsForCategory(session.brief.targetCategory),
    [session.brief.targetCategory],
  );

  const selectedProposal: FashionConcept | null = useMemo(
    () =>
      session.proposals.find((p) => p.id === session.selectedProposalId) ??
      session.proposals[0] ??
      null,
    [session.proposals, session.selectedProposalId],
  );

  const formatM2 = (cm2: number) => {
    const val = (cm2 / 10000).toFixed(2);
    return isEn ? val : val.replace('.', ',');
  };

  // ==================== STEP 1 HANDLERS ====================
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_PHOTOS_PER_GARMENT - draft.tempPhotos.length;
    if (remainingSlots <= 0) {
      setPhotoError(
        isEn
          ? `Maximum ${MAX_PHOTOS_PER_GARMENT} temporary photographs per garment.`
          : `Máximo de ${MAX_PHOTOS_PER_GARMENT} fotografias temporárias por peça.`,
      );
      return;
    }

    const added: TempSourcePhoto[] = [];
    for (const file of files.slice(0, remainingSlots)) {
      try {
        const tempPhoto = await createTemporarySourcePhoto(file, selectedAngle);
        added.push(tempPhoto);
      } catch (err) {
        setPhotoError(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Invalid photograph file.'
              : 'Ficheiro de imagem inválido.',
        );
      }
    }

    if (added.length > 0) {
      const nextPhotos = [...draft.tempPhotos, ...added];
      setDraft((prev) => ({ ...prev, tempPhotos: nextPhotos }));
      if (draft.tempPhotos.length === 0 && added[0]?.objectUrl) {
        try {
          const sampledHex = await sampleDominantColorFromPhotoUrl(added[0].objectUrl);
          if (sampledHex) {
            setDraft((prev) => ({ ...prev, mainColorHex: sampledHex }));
          }
        } catch {
          // Non-critical color sampling fallback
        }
      }
    }
  };

  const handleRemoveDraftPhoto = (photoId: string) => {
    const target = draft.tempPhotos.find((p) => p.id === photoId);
    if (target) {
      revokeGarmentPhotoUrls([{ tempPhotos: [target] }]);
    }
    setDraft((prev) => ({
      ...prev,
      tempPhotos: prev.tempPhotos.filter((p) => p.id !== photoId),
    }));
  };

  const handleAnalyzePhotosInternally = async () => {
    setAiAnalyzeError(null);
    const sendablePhotos = draft.tempPhotos
      .filter((p) => Boolean(p.transientDataUrl || p.objectUrl))
      .map((p) => ({ dataUrl: p.transientDataUrl || p.objectUrl, angle: p.angle }));
    if (sendablePhotos.length === 0) {
      setAiAnalyzeError(
        isEn
          ? 'Upload at least one temporary garment photograph first.'
          : 'Carregue primeiro pelo menos uma fotografia temporária da peça.',
      );
      return;
    }

    setAnalyzingAi(true);
    try {
      const analysis = await AtelierReverieCreativeEngine.analyzeSourceGarment({
        photos: sendablePhotos,
        notes: `${draft.name} ${draft.comments}`.trim(),
        language,
      });
      setDraft((prev) => ({
        ...prev,
        name: prev.name || analysis.suggestedName || prev.name,
        category: SOURCE_CATEGORIES.includes(analysis.category as GarmentCategory)
          ? (analysis.category as GarmentCategory)
          : prev.category,
        mainColor: analysis.mainColor || prev.mainColor,
        mainColorHex:
          analysis.mainColorHex && /^#[0-9a-fA-F]{6}$/.test(analysis.mainColorHex)
            ? analysis.mainColorHex
            : prev.mainColorHex,
        fabricType: FABRIC_TYPES.includes(analysis.estimatedFabricType as FabricType)
          ? (analysis.estimatedFabricType as FabricType)
          : prev.fabricType,
        thickness: (['light', 'medium', 'heavy'] as FabricThickness[]).includes(
          analysis.estimatedThickness as FabricThickness,
        )
          ? (analysis.estimatedThickness as FabricThickness)
          : prev.thickness,
        stretch: (['none', 'low', 'medium', 'high'] as StretchLevel[]).includes(
          analysis.estimatedStretch as StretchLevel,
        )
          ? (analysis.estimatedStretch as StretchLevel)
          : prev.stretch,
        texture: analysis.textureDescription || prev.texture,
        aiAnalysis: {
          silhouette: analysis.silhouette,
          fabricAppearance: analysis.fabricAppearance,
          patternsAndPrints: analysis.patternsAndPrints,
          drapeClues: analysis.drapeClues,
          visibleConstruction: analysis.visibleConstruction ?? [],
          detectedFastenings: analysis.detectedFastenings ?? [],
          reusableSections: analysis.reusableSections ?? [],
          detailsWorthPreserving: analysis.detailsWorthPreserving ?? [],
          missingMeasurements: analysis.missingMeasurements ?? [],
          confidenceNote: analysis.confidenceNote,
          analyzedAt: new Date().toISOString(),
        },
      }));
    } catch (err) {
      setAiAnalyzeError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Internal visual analysis failed.'
            : 'Falha na análise visual interna.',
      );
    } finally {
      setAnalyzingAi(false);
    }
  };

  const handleSaveGarmentToSession = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName =
      draft.name.trim() || `${t.categories[draft.category]} ${draft.mainColor}`.trim();
    const parsedL = Number(draft.lengthCm) > 0 ? Number(draft.lengthCm) : undefined;
    const parsedW = Number(draft.widthCm) > 0 ? Number(draft.widthCm) : undefined;
    const parsedWaist = Number(draft.waistCm) > 0 ? Number(draft.waistCm) : undefined;
    const parsedChest = Number(draft.chestCm) > 0 ? Number(draft.chestCm) : undefined;

    const { panels, range } = AtelierReverieCreativeEngine.estimateTextileRecovery({
      garmentId: draft.id,
      garmentName: resolvedName,
      category: draft.category,
      commercialSize: draft.commercialSize,
      sizingProfile: draft.sizingProfile,
      brand: draft.brand.trim() || undefined,
      fabricType: draft.fabricType,
      mainColor: draft.mainColor.trim() || (isEn ? 'Neutral' : 'Neutro'),
      mainColorHex: draft.mainColorHex,
      stretch: draft.stretch,
      condition: draft.condition,
      lengthCm: parsedL,
      widthCm: parsedW,
      hasAiAnalysis: Boolean(draft.aiAnalysis),
      language,
    });

    const existing = editingGarmentId
      ? session.sourceGarments.find((g) => g.id === editingGarmentId)
      : undefined;
    const finalPanels =
      existing && existing.recoveredPanels.some((p) => p.provenance === 'physically_measured')
        ? existing.recoveredPanels
        : panels;

    const summary = AtelierReverieCreativeEngine.summarizeTextileRecovery(finalPanels);
    const hasFlatDims = Boolean(parsedL && parsedW);
    const measurementProvenance = hasFlatDims
      ? 'user_reported_garment'
      : draft.aiAnalysis
        ? 'ai_estimated'
        : 'standard_size_estimate';

    const garment: SessionSourceGarment = {
      id: draft.id,
      name: resolvedName,
      category: draft.category,
      brand: draft.brand.trim() || undefined,
      commercialSize: draft.commercialSize,
      sizingProfile: draft.sizingProfile,
      mainColor: draft.mainColor.trim() || (isEn ? 'Neutral' : 'Neutro'),
      mainColorHex: draft.mainColorHex,
      secondaryColors: [],
      condition: draft.condition,
      visibleDamage: draft.visibleDamage.trim(),
      stains: '',
      existingModifications: '',
      comments: draft.comments.trim(),
      fabricType: draft.fabricType,
      composition:
        draft.compositionConfirmed && draft.composition.trim()
          ? draft.composition.trim()
          : isEn
            ? 'Unknown'
            : 'Desconhecida',
      compositionConfirmed: draft.compositionConfirmed,
      thickness: draft.thickness,
      texture: draft.texture.trim(),
      stretch: draft.stretch,
      tempPhotos: draft.tempPhotos,
      measurements: {
        lengthCm: parsedL,
        widthCm: parsedW,
        waistCm: parsedWaist,
        chestCm: parsedChest,
        provenance: measurementProvenance,
      },
      aiAnalysis: draft.aiAnalysis,
      recoveredPanels: finalPanels,
      recoveryRange: {
        grossAreaCm2: range.grossAreaCm2,
        expectedUsableCm2: range.expectedUsableCm2,
        usableMinCm2: range.usableMinCm2,
        usableMaxCm2: range.usableMaxCm2,
        damagedAreaCm2: range.damagedAreaCm2,
        seamAndCuttingLossCm2: range.seamAndCuttingLossCm2,
        confidence: range.confidence,
        confidenceReasonPt: range.confidenceReasonPt,
        confidenceReasonEn: range.confidenceReasonEn,
        profileId: range.profileId,
        profileVersion: range.profileVersion,
        euNumericRef: range.euNumericRef,
        summaryPt: range.summaryPt,
        summaryEn: range.summaryEn,
      },
      ...summary,
      disassemblyConfirmed: false,
      provenance: measurementProvenance,
    };

    upsertSessionSourceGarment(garment);
    setEditingGarmentId(null);
    setDraft(emptyDraft(language));
    setShowExactMeasurementsDrawer(false);
    setPhotoError(null);
    setAiAnalyzeError(null);
  };

  const handleEditExistingGarment = (g: SessionSourceGarment) => {
    setEditingGarmentId(g.id);
    setDraft({
      id: g.id,
      name: g.name,
      category: g.category,
      brand: g.brand ?? '',
      commercialSize: g.commercialSize,
      sizingProfile: g.sizingProfile ?? 'womenswear',
      mainColor: g.mainColor,
      mainColorHex: g.mainColorHex,
      condition: g.condition,
      visibleDamage: g.visibleDamage,
      fabricType: g.fabricType,
      composition: g.composition,
      compositionConfirmed: g.compositionConfirmed,
      thickness: g.thickness,
      stretch: g.stretch,
      texture: g.texture,
      comments: g.comments,
      lengthCm: g.measurements.lengthCm ? String(g.measurements.lengthCm) : '',
      widthCm: g.measurements.widthCm ? String(g.measurements.widthCm) : '',
      waistCm: g.measurements.waistCm ? String(g.measurements.waistCm) : '',
      chestCm: g.measurements.chestCm ? String(g.measurements.chestCm) : '',
      tempPhotos: g.tempPhotos,
      aiAnalysis: g.aiAnalysis,
    });
    setShowExactMeasurementsDrawer(Boolean(g.measurements.lengthCm || g.measurements.widthCm));
  };

  // ==================== STEP 2 HANDLERS ====================
  const handleSelectTargetCategory = (cat: TargetGarmentCategory) => {
    const cuts = getCutsForCategory(cat);
    const nextCutId = cuts[0]?.id ?? AI_RECOMMEND_CUT_ID;
    const nextCutLabel = getCutLabel(cat, nextCutId, language);
    updateSessionBrief({
      targetCategory: cat,
      targetCutId: nextCutId,
      targetCutLabel: nextCutLabel,
    });
  };

  const handleToggleStyle = (style: FashionStyle) => {
    const current = session.brief.styles;
    const exists = current.includes(style);
    const next = exists
      ? current.length > 1
        ? current.filter((s) => s !== style)
        : current
      : [...current, style].slice(0, 4);
    updateSessionBrief({ styles: next });
  };

  // ==================== STEP 3 HANDLERS (100% PROPRIETARY ATELIER REVERIE ENGINE) ====================
  const handleRunProprietaryEngine = async (options?: { nextSeedOffset?: number }) => {
    setGenerationError(null);
    setVisualNote(null);
    if (session.sourceGarments.length === 0) {
      setGenerationError(
        isEn
          ? 'Add at least one source garment in Step 1 first.'
          : 'Adicione primeiro pelo menos uma peça de origem no Passo 1.',
      );
      return;
    }

    setGeneratingProposals(true);
    try {
      const seed = variationCounter + (options?.nextSeedOffset ?? 0) + 1;
      setVariationCounter(seed);

      const result = await AtelierReverieCreativeEngine.generateThreeProposals({
        garments: session.sourceGarments,
        brief: session.brief,
        bodyMeasurements: session.bodyMeasurements,
        finalGarmentMeasurements: session.finalGarmentMeasurements,
        language,
        variationIndex: seed,
        renderVisuals: true,
      });

      setSessionProposals(result.proposals, result.mode);
      setPreviewTab('realistic');
    } catch (err) {
      setGenerationError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'The Atelier Reverie Creative Engine encountered an error.'
            : 'O Motor Criativo Atelier Reverie encontrou um erro.',
      );
    } finally {
      setGeneratingProposals(false);
    }
  };

  const handleSynthesizeStudioView = async () => {
    if (!selectedProposal) return;
    setVisualNote(null);
    const proposalIdx = Math.max(
      0,
      session.proposals.findIndex((p) => p.id === selectedProposal.id),
    );

    setGeneratingVisual(true);
    try {
      const result = await AtelierReverieCreativeEngine.generateProposalVisual({
        concept: selectedProposal,
        garments: session.sourceGarments,
        proposalIndex: proposalIdx,
        view: visualView,
        language,
        variationSeed: variationCounter,
      });

      updateSessionProposal(result.concept);
      setPreviewTab('realistic');
      setVisualNote(result.disclosure);
    } finally {
      setGeneratingVisual(false);
    }
  };

  const handleRefineSelected = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProposal || !refinementInput.trim()) return;
    setRefining(true);
    setRefinementMessage(null);
    const instruction = refinementInput.trim();
    const proposalIdx = Math.max(
      0,
      session.proposals.findIndex((p) => p.id === selectedProposal.id),
    );

    try {
      const result = await AtelierReverieCreativeEngine.refineProposalWithContext({
        concept: selectedProposal,
        instruction,
        garments: session.sourceGarments,
        brief: session.brief,
        proposalIndex: proposalIdx,
        language,
        reRenderVisual: true,
      });

      updateSessionProposal(result.updated);
      setRefinementMessage(result.changesSummary);
      setRefinementInput('');
    } catch (err) {
      setRefinementMessage(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Refinement failed.'
            : 'Falha ao refinar a proposta.',
      );
    } finally {
      setRefining(false);
    }
  };

  const handleAcceptProposal = async () => {
    if (!selectedProposal) return;
    setAccepting(true);
    try {
      const saved = await acceptAndSaveSessionProposal({
        proposalId: selectedProposal.id,
        saveGeneratedVisualWithConsent: saveVisualWithConsent,
        customTitle: customTitle.trim() || selectedProposal.name,
      });
      if (saved) {
        openProjectWorkspace(saved.id, 'design');
      }
    } finally {
      setAccepting(false);
    }
  };

  const confidenceStyle = (conf: 'low' | 'medium' | 'higher') => {
    if (conf === 'higher') return 'border-[#1B6B4A]/35 bg-[#1B6B4A]/10 text-[#1B6B4A]';
    if (conf === 'medium') return 'border-[#8C7355]/40 bg-[#F2EDE6] text-[#8C7355]';
    return 'border-[#A15C07]/40 bg-[#FEF6EC] text-[#A15C07]';
  };

  const confidenceLabel = (conf: 'low' | 'medium' | 'higher') => {
    if (conf === 'higher') return isEn ? 'Higher confidence' : 'Confiança mais elevada';
    if (conf === 'medium') return isEn ? 'Medium confidence' : 'Confiança média';
    return isEn ? 'Lower confidence' : 'Confiança reduzida';
  };

  return (
    <div className="space-y-8">
      {/* Header & Session Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5DFD5] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.create.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.create.subtitle}</p>
          <p className="text-xs text-[#1B6B4A] flex items-center gap-1.5 pt-1">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{t.create.privacyBanner}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          {session.sourceGarments.length === 0 && (
            <button
              type="button"
              onClick={loadDemoSessionGarments}
              className="px-4 py-2.5 border border-[#141413] bg-white text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] transition-colors cursor-pointer"
            >
              {t.create.loadDemoPack}
            </button>
          )}
          {session.hasUnsavedChanges && (
            <button
              type="button"
              onClick={discardCreationSession}
              className="px-4 py-2.5 border border-[#E5DFD5] bg-white text-[#5C564F] text-xs hover:text-[#A82424] hover:border-[#A82424] transition-colors cursor-pointer"
            >
              {t.create.discardSession}
            </button>
          )}
        </div>
      </div>

      {/* 3-Step Guided Stepper */}
      <nav aria-label="Creation steps" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {steps.map((s) => {
          const active = session.step === s.id;
          const locked = s.id !== 'sources' && session.sourceGarments.length === 0;
          return (
            <button
              key={s.id}
              type="button"
              disabled={locked}
              onClick={() => setSessionStep(s.id)}
              className={`flex items-center gap-3 px-4 py-3.5 border text-left transition-colors ${
                active
                  ? 'border-[#141413] bg-[#141413] text-[#FAF8F5]'
                  : locked
                    ? 'border-[#E5DFD5] bg-[#F2EDE6]/60 text-[#A8A095] cursor-not-allowed'
                    : 'border-[#E5DFD5] bg-white text-[#141413] hover:border-[#8C7355] cursor-pointer'
              }`}
            >
              <span
                className={`w-6 h-6 flex items-center justify-center text-xs font-mono border shrink-0 ${
                  active
                    ? 'border-[#C7B8A1] bg-[#C7B8A1] text-[#141413] font-semibold'
                    : 'border-[#E5DFD5] text-[#5C564F]'
                }`}
              >
                {s.num}
              </span>
              <span className="text-xs font-medium leading-snug">{s.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ==================== STEP 1: SOURCE GARMENTS ==================== */}
      {session.step === 'sources' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Garment Form */}
          <form
            onSubmit={handleSaveGarmentToSession}
            className="lg:col-span-7 bg-white border border-[#E5DFD5] p-6 space-y-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5DFD5] pb-4">
              <div>
                <h2 className="font-editorial text-2xl text-[#141413] font-normal">
                  {editingGarmentId
                    ? isEn
                      ? 'Edit Source Garment'
                      : 'Editar Peça de Origem'
                    : t.create.addSourceGarment}
                </h2>
                <p className="text-xs text-[#5C564F] mt-1">
                  {isEn
                    ? 'Select garment type and commercial size — we calculate a realistic usable fabric range automatically.'
                    : 'Selecione o tipo de peça e o tamanho comercial — calculamos automaticamente um intervalo realista de tecido aproveitável.'}
                </p>
              </div>
              {editingGarmentId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingGarmentId(null);
                    setDraft(emptyDraft(language));
                  }}
                  className="text-xs text-[#5C564F] hover:text-[#141413] underline cursor-pointer"
                >
                  {t.common.cancel}
                </button>
              )}
            </div>

            {/* Temporary Photographs */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#141413]">
                  {isEn ? 'Temporary Photographs (Optional)' : 'Fotografias Temporárias (Opcional)'}
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedAngle}
                    onChange={(e) => setSelectedAngle(e.target.value as PhotoAngle)}
                    className="bg-[#FAF8F5] border border-[#E5DFD5] px-2.5 py-1.5 text-xs text-[#141413]"
                  >
                    {PHOTO_ANGLES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {isEn ? a.en : a.pt}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] transition-colors cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {isEn ? 'Upload' : 'Carregar'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {photoError && (
                <p className="text-xs text-[#A82424] border border-[#A82424]/30 bg-[#FEF2F2] px-3 py-2">
                  {photoError}
                </p>
              )}

              {draft.tempPhotos.length > 0 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {draft.tempPhotos.map((p) => (
                      <div key={p.id} className="relative border border-[#E5DFD5] bg-[#FAF8F5]">
                        <img
                          src={p.objectUrl}
                          alt={p.caption || p.angle}
                          className="w-full h-24 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftPhoto(p.id)}
                          aria-label={t.common.delete}
                          className="absolute top-1 right-1 p-1 bg-white/90 text-[#141413] hover:text-[#A82424] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Local Proprietary Visual Analysis (Zero External AI) */}
                  <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-3.5 space-y-2.5">
                    <p className="text-xs text-[#5C564F]">
                      {isEn
                        ? 'Atelier Reverie analyzes dominant color tones and surface cues directly inside your browser — zero photographs are ever transmitted to external AI services.'
                        : 'O Atelier Reverie analisa tonalidades dominantes e pistas visuais diretamente no seu navegador — nenhuma fotografia é enviada para serviços de IA externos.'}
                    </p>
                    <button
                      type="button"
                      disabled={analyzingAi}
                      onClick={handleAnalyzePhotosInternally}
                      className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#141413] bg-white text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] disabled:opacity-50 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-[#8C7355]" />
                      {analyzingAi ? t.create.aiAnalyzing : t.create.aiAnalyzeBtn}
                    </button>
                    {aiAnalyzeError && <p className="text-xs text-[#A82424]">{aiAnalyzeError}</p>}
                    {draft.aiAnalysis && (
                      <p className="text-xs text-[#1B6B4A]">{draft.aiAnalysis.confidenceNote}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Core Simple Fields */}
            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Garment Type' : 'Tipo de Peça'}
                </label>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, category: e.target.value as GarmentCategory }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  {SOURCE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t.categories[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Garment Name (Optional)' : 'Nome da Peça (Opcional)'}
                </label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder={isEn ? 'e.g. Vintage Indigo Jeans' : 'ex.: Calças de Ganga Índigo'}
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                />
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Commercial Size' : 'Tamanho Comercial'}
                </label>
                <select
                  value={draft.commercialSize}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      commercialSize: e.target.value as CommercialSize,
                    }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  {COMMERCIAL_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz === 'Unknown'
                        ? isEn
                          ? 'Unknown'
                          : 'Desconhecido'
                        : sz === 'Other'
                          ? isEn
                            ? 'Other'
                            : 'Outro'
                          : sz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'European Sizing Profile' : 'Perfil de Tamanhos (EU)'}
                </label>
                <select
                  value={draft.sizingProfile}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      sizingProfile: e.target.value as SizingProfile,
                    }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  {SIZING_PROFILES.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {isEn ? sp.en : sp.pt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Main Fabric' : 'Tecido Principal'}
                </label>
                <select
                  value={draft.fabricType}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, fabricType: e.target.value as FabricType }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  {FABRIC_TYPES.map((f) => (
                    <option key={f} value={f}>
                      {t.fabrics[f]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Condition' : 'Estado da Peça'}
                </label>
                <select
                  value={draft.condition}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      condition: e.target.value as GarmentCondition,
                    }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  {(['excellent', 'good', 'fair', 'worn'] as GarmentCondition[]).map((c) => (
                    <option key={c} value={c}>
                      {t.conditions[c]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Color & Swatch' : 'Cor Principal'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.mainColorHex}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, mainColorHex: e.target.value }))
                    }
                    className="w-10 h-9 bg-white border border-[#E5DFD5] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draft.mainColor}
                    onChange={(e) => setDraft((prev) => ({ ...prev, mainColor: e.target.value }))}
                    className="flex-1 bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Brand (Optional)' : 'Marca (Opcional)'}
                </label>
                <input
                  type="text"
                  value={draft.brand}
                  onChange={(e) => setDraft((prev) => ({ ...prev, brand: e.target.value }))}
                  placeholder={isEn ? 'e.g. Levi’s, Zara, Massimo Dutti' : 'ex.: Levi’s, Zara, Massimo Dutti'}
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                />
              </div>
            </div>

            {/* Automatic Live Recovery Range Banner */}
            <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-[#141413]">
                  {isEn
                    ? draftRecoveryPreview.range.summaryEn
                    : draftRecoveryPreview.range.summaryPt}
                </p>
                <span
                  className={`px-2 py-0.5 text-[10px] font-mono border ${confidenceStyle(
                    draftRecoveryPreview.range.confidence,
                  )}`}
                >
                  {confidenceLabel(draftRecoveryPreview.range.confidence)}
                </span>
              </div>
              <p className="text-xs text-[#5C564F] leading-relaxed">
                {isEn
                  ? draftRecoveryPreview.range.confidenceReasonEn
                  : draftRecoveryPreview.range.confidenceReasonPt}
              </p>
            </div>

            {/* Optional Collapsed Drawer: "Tenho as medidas exatas" */}
            <div className="border border-[#E5DFD5] bg-[#FAF8F5]">
              <button
                type="button"
                onClick={() => setShowExactMeasurementsDrawer((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 text-left text-xs font-medium text-[#141413] hover:bg-[#F2EDE6] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#8C7355]" />
                  {isEn
                    ? 'I know the exact garment measurements (Optional)'
                    : 'Tenho as medidas exatas da peça (Opcional)'}
                </span>
                {showExactMeasurementsDrawer ? (
                  <ChevronUp className="w-4 h-4 text-[#5C564F]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5C564F]" />
                )}
              </button>

              {showExactMeasurementsDrawer && (
                <div className="px-4 pb-4 pt-3 border-t border-[#E5DFD5] bg-white space-y-3">
                  <p className="text-xs text-[#5C564F]">
                    {isEn
                      ? 'Optional flat garment dimensions refine the recovery range estimate (tagged as user-reported flat dimensions, not disassembled panels).'
                      : 'Medidas opcionais da peça estendida afinam a estimativa (identificadas como medidas gerais informadas por si, distintas de painéis desmanchados).'}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-[#5C564F] mb-1">
                        {isEn ? 'Length (cm)' : 'Comprimento (cm)'}
                      </label>
                      <input
                        type="number"
                        min={15}
                        max={220}
                        value={draft.lengthCm}
                        onChange={(e) => setDraft((prev) => ({ ...prev, lengthCm: e.target.value }))}
                        placeholder="—"
                        className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-2.5 py-2 font-mono text-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#5C564F] mb-1">
                        {isEn ? 'Width (cm)' : 'Largura (cm)'}
                      </label>
                      <input
                        type="number"
                        min={15}
                        max={220}
                        value={draft.widthCm}
                        onChange={(e) => setDraft((prev) => ({ ...prev, widthCm: e.target.value }))}
                        placeholder="—"
                        className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-2.5 py-2 font-mono text-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#5C564F] mb-1">
                        {isEn ? 'Waist (cm)' : 'Cintura (cm)'}
                      </label>
                      <input
                        type="number"
                        min={40}
                        max={180}
                        value={draft.waistCm}
                        onChange={(e) => setDraft((prev) => ({ ...prev, waistCm: e.target.value }))}
                        placeholder="—"
                        className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-2.5 py-2 font-mono text-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#5C564F] mb-1">
                        {isEn ? 'Chest (cm)' : 'Peito (cm)'}
                      </label>
                      <input
                        type="number"
                        min={50}
                        max={180}
                        value={draft.chestCm}
                        onChange={(e) => setDraft((prev) => ({ ...prev, chestCm: e.target.value }))}
                        placeholder="—"
                        className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-2.5 py-2 font-mono text-[#141413]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editingGarmentId
                ? isEn
                  ? 'Update Garment in Session'
                  : 'Atualizar Peça na Sessão'
                : isEn
                  ? 'Add Garment to Session'
                  : 'Adicionar Peça à Sessão'}
            </button>
          </form>

          {/* Right: Session Garments Summary */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-[#E5DFD5] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl text-[#141413] font-normal">
                  {isEn ? 'Selected Clothes' : 'Roupa Selecionada'} ({session.sourceGarments.length})
                </h2>
                {session.sourceGarments.length > 0 && (
                  <span className="text-xs font-mono text-[#8C7355] tabular-nums">
                    {formatM2(sessionRecoveryTotals.minCm2)}–{formatM2(sessionRecoveryTotals.maxCm2)} m²
                  </span>
                )}
              </div>

              {session.sourceGarments.length === 0 ? (
                <div className="border border-dashed border-[#E5DFD5] bg-[#FAF8F5] p-6 text-center space-y-2">
                  <p className="text-xs text-[#5C564F]">
                    {isEn
                      ? 'Add 1 or more garments on the left, or load 4 example garments to test immediately.'
                      : 'Adicione 1 ou mais peças à esquerda, ou carregue 4 peças de exemplo para experimentar de imediato.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {session.sourceGarments.map((g) => (
                    <div key={g.id} className="border border-[#E5DFD5] bg-[#FAF8F5] p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {g.tempPhotos[0]?.objectUrl ? (
                            <img
                              src={g.tempPhotos[0].objectUrl}
                              alt={g.name}
                              className="w-12 h-12 object-cover border border-[#E5DFD5] shrink-0"
                            />
                          ) : (
                            <span
                              className="w-10 h-10 border border-[#E5DFD5] shrink-0"
                              style={{ backgroundColor: g.mainColorHex }}
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#141413] truncate">{g.name}</p>
                            <p className="text-[11px] text-[#5C564F]">
                              {t.categories[g.category]} · {g.commercialSize} · {t.fabrics[g.fabricType]}
                            </p>
                            <p className="text-[11px] font-mono text-[#8C7355] mt-0.5">
                              {g.recoveryRange
                                ? `${isEn ? 'Approx.' : 'Aprox.'} ${formatM2(
                                    g.recoveryRange.usableMinCm2,
                                  )}–${formatM2(g.recoveryRange.usableMaxCm2)} m²`
                                : `${cm2ToM2(g.usableCuttingAreaCm2)} m²`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditExistingGarment(g)}
                            className="p-1.5 text-[#5C564F] hover:text-[#141413] cursor-pointer"
                            title={t.common.edit}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSessionSourceGarment(g.id)}
                            className="p-1.5 text-[#5C564F] hover:text-[#A82424] cursor-pointer"
                            title={t.common.delete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Optional Individual Panel Measurement Editor */}
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPanelsGarmentId((cur) => (cur === g.id ? null : g.id))
                          }
                          className="text-[11px] text-[#5C564F] hover:text-[#141413] inline-flex items-center gap-1.5 underline cursor-pointer"
                        >
                          <Ruler className="w-3.5 h-3.5 text-[#8C7355]" />
                          {editingPanelsGarmentId === g.id
                            ? isEn
                              ? 'Hide recovered panels'
                              : 'Ocultar painéis recuperados'
                            : isEn
                              ? `Measure disassembled panels (${g.recoveredPanels.length})`
                              : `Medir painéis desmanchados (${g.recoveredPanels.length})`}
                        </button>

                        {editingPanelsGarmentId === g.id && (
                          <div className="mt-3 space-y-2 border-t border-[#E5DFD5] pt-3">
                            <p className="text-[11px] text-[#5C564F]">
                              {isEn
                                ? 'Only panels whose cm dimensions you physically change are marked as "Physically measured".'
                                : 'Apenas os painéis cujas dimensões em cm alterar manualmente passam a "Medido fisicamente".'}
                            </p>
                            {g.recoveredPanels.map((panel) => (
                              <div
                                key={panel.id}
                                className="grid grid-cols-12 gap-2 items-center text-xs bg-white p-2 border border-[#E5DFD5]"
                              >
                                <div className="col-span-5 truncate text-[#141413]">
                                  {panel.name}
                                  <span className="block text-[10px] text-[#8C7355]">
                                    {t.provenance[panel.provenance]}
                                  </span>
                                </div>
                                <div className="col-span-3">
                                  <input
                                    type="number"
                                    min={5}
                                    max={250}
                                    value={panel.lengthCm}
                                    onChange={(e) =>
                                      updateSessionGarmentPanel(g.id, panel.id, {
                                        lengthCm: Number(e.target.value) || panel.lengthCm,
                                      })
                                    }
                                    aria-label={`${panel.name} length cm`}
                                    className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-2 py-1 font-mono text-xs text-[#141413]"
                                  />
                                </div>
                                <div className="col-span-3">
                                  <input
                                    type="number"
                                    min={5}
                                    max={250}
                                    value={panel.widthCm}
                                    onChange={(e) =>
                                      updateSessionGarmentPanel(g.id, panel.id, {
                                        widthCm: Number(e.target.value) || panel.widthCm,
                                      })
                                    }
                                    aria-label={`${panel.name} width cm`}
                                    className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-2 py-1 font-mono text-xs text-[#141413]"
                                  />
                                </div>
                                <span className="col-span-1 text-[10px] text-[#5C564F]">cm</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={session.sourceGarments.length === 0}
                onClick={() => setSessionStep('design_brief')}
                className="w-full py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isEn ? 'Continue to Step 2' : 'Avançar para o Passo 2'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STEP 2: WHAT TO CREATE ==================== */}
      {session.step === 'design_brief' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Target Garment, Independent Target Size, Cut & Styles */}
          <div className="lg:col-span-8 bg-white border border-[#E5DFD5] p-6 space-y-6">
            <div>
              <h2 className="font-editorial text-2xl text-[#141413] font-normal">
                {t.create.stepBrief}
              </h2>
              <p className="text-xs text-[#5C564F] mt-1">
                {isEn
                  ? 'Choose the new garment type, its independent target size and fit, cut, and style.'
                  : 'Escolha o tipo de nova peça, o tamanho e caimento pretendidos (independentes das peças de origem), o corte e o estilo.'}
              </p>
            </div>

            {/* Target Category */}
            <div className="space-y-2.5">
              <label className="block text-xs font-medium text-[#141413]">
                {t.create.targetCategoryLabel}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TARGET_CATEGORIES.map((cat) => {
                  const active = session.brief.targetCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleSelectTargetCategory(cat)}
                      className={`px-3 py-2.5 text-xs border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#141413] bg-[#141413] text-[#FAF8F5] font-medium'
                          : 'border-[#E5DFD5] bg-[#FAF8F5] text-[#141413] hover:border-[#8C7355]'
                      }`}
                    >
                      {t.targetCategories[cat]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Independent Target Size, Profile & Fit */}
            <div className="grid sm:grid-cols-3 gap-4 border-t border-[#E5DFD5] pt-5 text-xs">
              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Target Size (New Garment)' : 'Tamanho da Nova Peça'}
                </label>
                <select
                  value={session.brief.targetSize || 'M'}
                  onChange={(e) =>
                    updateSessionBrief({ targetSize: e.target.value as CommercialSize })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  {TARGET_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Target Sizing Profile' : 'Perfil de Tamanhos Alvo'}
                </label>
                <select
                  value={session.brief.targetSizingProfile || 'womenswear'}
                  onChange={(e) =>
                    updateSessionBrief({
                      targetSizingProfile: e.target.value as SizingProfile,
                    })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  {SIZING_PROFILES.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {isEn ? sp.en : sp.pt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Desired Fit' : 'Caimento Pretendido'}
                </label>
                <select
                  value={session.brief.targetFit || 'regular'}
                  onChange={(e) =>
                    updateSessionBrief({ targetFit: e.target.value as TargetFit })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  {TARGET_FITS.map((fit) => (
                    <option key={fit.id} value={fit.id}>
                      {isEn ? fit.en : fit.pt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Dynamic Cut Catalog */}
            <div className="space-y-2.5 border-t border-[#E5DFD5] pt-5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#141413]">
                  {t.create.dynamicCutLabel}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    updateSessionBrief({
                      targetCutId: AI_RECOMMEND_CUT_ID,
                      targetCutLabel: getCutLabel(
                        session.brief.targetCategory,
                        AI_RECOMMEND_CUT_ID,
                        language,
                      ),
                    })
                  }
                  className={`px-3 py-1 text-xs border cursor-pointer ${
                    session.brief.targetCutId === AI_RECOMMEND_CUT_ID
                      ? 'border-[#141413] bg-[#141413] text-[#FAF8F5]'
                      : 'border-[#E5DFD5] bg-[#FAF8F5] text-[#5C564F] hover:text-[#141413]'
                  }`}
                >
                  {t.create.aiRecommendCutLabel}
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {availableCuts.map((cut) => {
                  const active = session.brief.targetCutId === cut.id;
                  return (
                    <button
                      key={cut.id}
                      type="button"
                      onClick={() =>
                        updateSessionBrief({
                          targetCutId: cut.id,
                          targetCutLabel: isEn ? cut.labelEn : cut.labelPt,
                        })
                      }
                      className={`p-3 border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#141413] bg-[#F2EDE6] text-[#141413]'
                          : 'border-[#E5DFD5] bg-white text-[#141413] hover:border-[#8C7355]'
                      }`}
                    >
                      <p className="text-xs font-medium">{isEn ? cut.labelEn : cut.labelPt}</p>
                      <p className="text-[11px] text-[#5C564F] mt-0.5 leading-snug">
                        {isEn ? cut.descriptionEn : cut.descriptionPt}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aesthetic Styles */}
            <div className="space-y-2.5 border-t border-[#E5DFD5] pt-5">
              <label className="block text-xs font-medium text-[#141413]">
                {t.create.stylesLabel}
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_STYLES.map((style) => {
                  const active = session.brief.styles.includes(style);
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => handleToggleStyle(style)}
                      className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#141413] bg-[#141413] text-[#FAF8F5] font-medium'
                          : 'border-[#E5DFD5] bg-[#FAF8F5] text-[#5C564F] hover:border-[#8C7355] hover:text-[#141413]'
                      }`}
                    >
                      {t.styles[style]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Length, Complexity & Description */}
            <div className="grid sm:grid-cols-2 gap-4 border-t border-[#E5DFD5] pt-5 text-xs">
              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Garment Length' : 'Comprimento'}
                </label>
                <select
                  value={session.brief.length}
                  onChange={(e) =>
                    updateSessionBrief({
                      length: e.target.value as 'mini' | 'midi' | 'maxi' | 'cropped' | 'standard',
                    })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  <option value="cropped">{isEn ? 'Cropped' : 'Curto (Cropped)'}</option>
                  <option value="mini">Mini</option>
                  <option value="standard">{isEn ? 'Standard' : 'Padrão'}</option>
                  <option value="midi">Midi</option>
                  <option value="maxi">{isEn ? 'Maxi / Long' : 'Comprido (Maxi)'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[#5C564F] mb-1">
                  {isEn ? 'Construction Complexity' : 'Complexidade de Construção'}
                </label>
                <select
                  value={session.brief.complexity}
                  onChange={(e) =>
                    updateSessionBrief({
                      complexity: e.target.value as 'simple' | 'intermediate' | 'couture',
                    })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                >
                  <option value="simple">{isEn ? 'Simple / DIY' : 'Simples / DIY'}</option>
                  <option value="intermediate">{isEn ? 'Tailored Atelier' : 'Ateliê Intermédio'}</option>
                  <option value="couture">{isEn ? 'Couture / Sculpted' : 'Alta-Costura / Estruturado'}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#5C564F] mb-1">{t.create.dreamLabel}</label>
              <textarea
                rows={3}
                value={session.brief.dreamDescription}
                onChange={(e) => updateSessionBrief({ dreamDescription: e.target.value })}
                placeholder={t.create.dreamPlaceholder}
                className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
              />
            </div>

            {/* Optional Personal Body Measurements Drawer */}
            <div className="border border-[#E5DFD5] bg-[#FAF8F5]">
              <button
                type="button"
                onClick={() => setShowBodyMeasurementsDrawer((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 text-left text-xs font-medium text-[#141413] hover:bg-[#F2EDE6] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#8C7355]" />
                  {isEn
                    ? 'Personalize with body measurements (Optional)'
                    : 'Personalizar com medidas corporais (Opcional)'}
                </span>
                {showBodyMeasurementsDrawer ? (
                  <ChevronUp className="w-4 h-4 text-[#5C564F]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5C564F]" />
                )}
              </button>

              {showBodyMeasurementsDrawer && (
                <div className="px-4 pb-4 pt-3 border-t border-[#E5DFD5] bg-white space-y-3 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(
                      [
                        ['bustCm', isEn ? 'Bust/Chest (cm)' : 'Peito/Busto (cm)'],
                        ['waistCm', isEn ? 'Waist (cm)' : 'Cintura (cm)'],
                        ['hipsCm', isEn ? 'Hips (cm)' : 'Anca (cm)'],
                        ['heightCm', isEn ? 'Height (cm)' : 'Altura (cm)'],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field}>
                        <label className="block text-[#5C564F] mb-1">{label}</label>
                        <input
                          type="number"
                          value={session.bodyMeasurements[field] ?? ''}
                          onChange={(e) =>
                            updateSessionBodyMeasurements({
                              ...session.bodyMeasurements,
                              [field]: e.target.value ? Number(e.target.value) : undefined,
                              provenance: 'user_confirmed',
                            })
                          }
                          placeholder="—"
                          className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-2.5 py-2 font-mono text-[#141413]"
                        />
                      </div>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#5C564F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={session.saveBodyToProfile}
                      onChange={(e) => setSessionSaveBodyToProfile(e.target.checked)}
                      className="accent-[#141413]"
                    />
                    <span>{t.create.saveBodyToProfileLabel}</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Target Size vs Available Source Fabric Comparison */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E5DFD5] p-6 space-y-4">
              <p className="text-xs font-medium text-[#8C7355]">
                {isEn ? 'Target vs. Source Fabric Check' : 'Verificação de Tecido Alvo vs. Origem'}
              </p>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-[#F2EDE6] pb-2">
                  <span className="text-[#5C564F]">
                    {isEn ? 'Available source fabric' : 'Tecido de origem estimado'}
                  </span>
                  <span className="font-mono text-[#141413] font-medium tabular-nums">
                    {formatM2(sessionRecoveryTotals.minCm2)}–{formatM2(sessionRecoveryTotals.maxCm2)} m²
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-[#F2EDE6] pb-2">
                  <span className="text-[#5C564F]">
                    {isEn ? 'Estimated target need' : 'Necessidade da nova peça'}
                  </span>
                  <span className="font-mono text-[#8C7355] font-medium tabular-nums">
                    {formatM2(targetRequirement.requiredAreaMinCm2)}–
                    {formatM2(targetRequirement.requiredAreaMaxCm2)} m²
                  </span>
                </div>
              </div>

              <div className="bg-[#FAF8F5] border border-[#E5DFD5] p-3.5 space-y-1.5 text-xs text-[#5C564F]">
                <p className="text-[11px] font-medium text-[#141413]">
                  {isEn ? 'Estimated Finished Dimensions' : 'Dimensões Acabadas Estimadas'}
                </p>
                <p>
                  {isEn ? 'Chest/Bust' : 'Peito/Busto'}:{' '}
                  <span className="font-mono text-[#141413]">{targetRequirement.finishedBustOrChestCm} cm</span> ·{' '}
                  {isEn ? 'Waist' : 'Cintura'}:{' '}
                  <span className="font-mono text-[#141413]">{targetRequirement.finishedWaistCm} cm</span>
                </p>
                <p>
                  {isEn ? 'Hips' : 'Anca'}:{' '}
                  <span className="font-mono text-[#141413]">{targetRequirement.finishedHipsCm} cm</span> ·{' '}
                  {isEn ? 'Length' : 'Comprimento'}:{' '}
                  <span className="font-mono text-[#141413]">{targetRequirement.finishedLengthCm} cm</span>
                </p>
                <p className="text-[11px] text-[#5C564F] pt-1">
                  {isEn ? targetRequirement.explanationEn : targetRequirement.explanationPt}
                </p>
              </div>

              {briefFeasibilityAssessment &&
                (briefFeasibilityAssessment.tier === 'not_feasible_as_requested' ||
                  briefFeasibilityAssessment.tier === 'feasible_with_additional_materials') && (
                  <div
                    role="status"
                    className="border border-[#A15C07]/40 bg-[#FEF6EC] p-3.5 text-xs text-[#A15C07] space-y-1.5"
                  >
                    <div className="flex items-start gap-2 font-medium">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        {briefFeasibilityAssessment.tier === 'not_feasible_as_requested'
                          ? isEn
                            ? 'Material Feasibility Gate: Insufficient fabric for full requested garment'
                            : 'Controlo de Viabilidade Têxtil: Tecido insuficiente para a peça pedida'
                          : isEn
                            ? 'Additional Complementary Fabric Needed'
                            : 'Necessário Tecido Complementar'}
                      </span>
                    </div>
                    <p className="leading-relaxed">
                      {isEn
                        ? briefFeasibilityAssessment.summaryEn
                        : briefFeasibilityAssessment.summaryPt}
                    </p>
                    {briefFeasibilityAssessment.recommendedAdaptedCategory && (
                      <p className="font-medium text-[#141413]">
                        {isEn
                          ? `In Step 3, Proposal 1 will be adapted into a feasible ${t.targetCategories[briefFeasibilityAssessment.recommendedAdaptedCategory]}, while Proposal 2 specifies the exact extra fabric (+${briefFeasibilityAssessment.shortfallM2.toFixed(2)} m²).`
                          : `No Passo 3, a Proposta 1 será adaptada para um(a) ${t.targetCategories[briefFeasibilityAssessment.recommendedAdaptedCategory]} exequível, enquanto a Proposta 2 indica o tecido complementar exato (+${briefFeasibilityAssessment.shortfallM2.toFixed(2)} m²).`}
                      </p>
                    )}
                  </div>
                )}

              {/* Proprietary Module 6: Live Textile & Construction Compatibility Preview */}
              {session.sourceGarments.length > 0 && (
                <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#141413]">
                      {isEn ? 'Atelier Textile Compatibility' : 'Compatibilidade Têxtil Atelier'}
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        briefCompatibilityPreview.overallScore >= 80
                          ? 'text-[#1B6B4A]'
                          : briefCompatibilityPreview.overallScore >= 60
                            ? 'text-[#8C7355]'
                            : 'text-[#A15C07]'
                      }`}
                    >
                      {briefCompatibilityPreview.overallScore}/100
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5C564F] leading-relaxed">
                    {isEn
                      ? briefCompatibilityPreview.summaryEn
                      : briefCompatibilityPreview.summaryPt}
                  </p>
                  {briefCompatibilityPreview.preservedSourceDetails.length > 0 && (
                    <p className="text-[11px] text-[#141413]">
                      <span className="text-[#8C7355]">
                        {isEn ? 'Preservable details:' : 'Detalhes preserváveis:'}
                      </span>{' '}
                      {briefCompatibilityPreview.preservedSourceDetails.slice(0, 2).join(' · ')}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSessionStep('proposals')}
                  className="w-full py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isEn ? 'Continue to Step 3' : 'Avançar para o Passo 3'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSessionStep('sources')}
                  className="w-full py-2.5 border border-[#E5DFD5] bg-white text-[#5C564F] text-xs hover:text-[#141413] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Back to Source Clothes' : 'Voltar à Roupa de Origem'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STEP 3: ATELIER REVERIE CREATIVE ENGINE — 3 PROPOSALS ==================== */}
      {session.step === 'proposals' && (
        <div className="space-y-6">
          {/* Unified Proprietary Atelier Reverie Creative Engine Bar */}
          <div className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono text-[#8C7355]">
                  {isEn
                    ? 'ATELIER REVERIE CREATIVE ENGINE · 3 DISTINCT PROPOSALS'
                    : 'MOTOR CRIATIVO ATELIER REVERIE · 3 PROPOSTAS DISTINTAS'}
                </p>
                <h2 className="font-editorial text-2xl text-[#141413] font-normal mt-0.5">
                  {t.create.proposalsTitle}
                </h2>
                <p className="text-xs text-[#5C564F] mt-1">
                  {t.targetCategories[session.brief.targetCategory]} ·{' '}
                  {isEn ? 'Target Size' : 'Tamanho Alvo'} {session.brief.targetSize} ·{' '}
                  {session.brief.targetCutLabel} · {session.sourceGarments.length}{' '}
                  {isEn ? 'source garment(s)' : 'peça(s) de origem'}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={generatingProposals}
                  onClick={() => handleRunProprietaryEngine({ nextSeedOffset: 0 })}
                  className="px-5 py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#C7B8A1]" />
                  <span>
                    {generatingProposals ? t.create.generating : t.create.generateLocalBtn}
                  </span>
                </button>

                {session.proposals.length > 0 && (
                  <button
                    type="button"
                    disabled={generatingProposals}
                    onClick={() => handleRunProprietaryEngine({ nextSeedOffset: 1 })}
                    className="px-5 py-3 border border-[#141413] bg-white text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${generatingProposals ? 'animate-spin' : ''}`} />
                    <span>{t.create.regenerateVariationsBtn}</span>
                  </button>
                )}
              </div>
            </div>

            {generationError && (
              <div
                role="alert"
                className="border border-[#A82424]/35 bg-[#FEF2F2] px-4 py-3 text-xs text-[#A82424] flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{generationError}</span>
              </div>
            )}

            {/* Feasibility-Driven Design Adaptation Banner */}
            {briefFeasibilityAssessment &&
              (briefFeasibilityAssessment.tier === 'not_feasible_as_requested' ||
                briefFeasibilityAssessment.tier === 'feasible_with_additional_materials') && (
                <div
                  role="status"
                  className="border border-[#A15C07]/40 bg-[#FEF6EC] px-4 py-3 text-xs text-[#A15C07] space-y-1"
                >
                  <p className="font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn
                        ? 'Material Feasibility Controls Design — Proposals Adapted Honestly'
                        : 'A Viabilidade Têxtil Controla o Design — Propostas Adaptadas com Rigor'}
                    </span>
                  </p>
                  <p className="text-[#5C564F]">
                    {isEn
                      ? briefFeasibilityAssessment.summaryEn
                      : briefFeasibilityAssessment.summaryPt}
                  </p>
                </div>
              )}

            {session.generationMode && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DFD5] pt-3 text-xs text-[#5C564F]">
                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-2 text-[#141413]">
                    <ShieldCheck className="w-4 h-4 text-[#1B6B4A] shrink-0" />
                    {isEn
                      ? 'Atelier Reverie Proprietary Intelligence (12 Internal Modules · 0 External AI Calls · Procedural Visual Previews)'
                      : 'Inteligência Proprietária Atelier Reverie (12 Módulos Internos · 0 Chamadas IA Externas · Pré-visualizações Procedimentais)'}
                  </span>
                  {selectedProposal?.creativeEngine?.differentiationSummary && (
                    <p className="text-[11px] text-[#8C7355] pl-6">
                      {selectedProposal.creativeEngine.differentiationSummary}
                    </p>
                  )}
                </div>
                {session.proposals.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setShowCompareModal(true)}
                    className="inline-flex items-center gap-1.5 text-[#141413] font-medium underline cursor-pointer"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    {t.create.compareBtn}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 3 Proposal Cards Grid */}
          {session.proposals.length > 0 && (
            <div className="grid md:grid-cols-3 gap-5">
              {session.proposals.map((proposal, index) => {
                const isSelected = selectedProposal?.id === proposal.id;
                const stageLabel =
                  t.validationStages[proposal.validationStage] ?? proposal.validationStage;
                const adaptedFrom = proposal.creativeEngine?.adaptedFromCategory;
                return (
                  <button
                    key={proposal.id}
                    type="button"
                    onClick={() => {
                      selectSessionProposal(proposal.id);
                      setCustomTitle(proposal.name);
                      setVisualNote(null);
                    }}
                    className={`text-left border transition-colors bg-white flex flex-col overflow-hidden cursor-pointer ${
                      isSelected
                        ? 'border-[#141413] ring-1 ring-[#141413]'
                        : 'border-[#E5DFD5] hover:border-[#8C7355]'
                    }`}
                  >
                    <div className="relative h-64 bg-[#F2EDE6] overflow-hidden">
                      {proposal.previewImageUrl ? (
                        <StudioImage
                          src={proposal.previewImageUrl}
                          alt={proposal.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-4 bg-[#FAF8F5]">
                          <TechnicalFlatIllustration
                            concept={proposal}
                            view="front"
                            targetCategory={proposal.targetCategory ?? session.brief.targetCategory}
                          />
                        </div>
                      )}
                      <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#141413]/90 text-[#FAF8F5] text-[10px] font-mono">
                        {isEn ? `Option 0${index + 1}` : `Proposta 0${index + 1}`}
                      </span>
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-white/90 border border-[#E5DFD5] text-[#5C564F] text-[9px] font-mono">
                        {isEn
                          ? 'Procedural Preview (Not Generative AI)'
                          : 'Pré-visualização Procedimental'}
                      </span>
                      {isSelected && (
                        <span className="absolute top-3 right-3 px-2 py-1 bg-[#1B6B4A] text-white text-[10px] font-medium inline-flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          {isEn ? 'Selected' : 'Selecionada'}
                        </span>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        {adaptedFrom && (
                          <span className="inline-block mb-1.5 px-2 py-0.5 bg-[#FEF6EC] border border-[#A15C07]/35 text-[#A15C07] font-mono text-[10px]">
                            {isEn
                              ? `Adapted: ${t.targetCategories[adaptedFrom]} → ${t.targetCategories[proposal.targetCategory]}`
                              : `Adaptada: ${t.targetCategories[adaptedFrom]} → ${t.targetCategories[proposal.targetCategory]}`}
                          </span>
                        )}
                        <h3 className="font-editorial text-xl text-[#141413] leading-snug">
                          {proposal.name}
                        </h3>
                        <p className="text-xs text-[#5C564F] mt-1 line-clamp-2">
                          {proposal.description}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5">
                          {proposal.paletteHexes.slice(0, 4).map((hex, i) => (
                            <span
                              key={`${proposal.id}-hex-${i}`}
                              className="w-4 h-4 border border-[#E5DFD5]"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <span className="text-[11px] text-[#5C564F] ml-1 truncate">
                            {proposal.cutLabel}
                          </span>
                        </div>
                        <p className="text-[10px] font-mono text-[#8C7355]">{stageLabel}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Proposal Detail, Visuals, Refinement & Accept */}
          {selectedProposal && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Visual Inspector */}
              <div className="lg:col-span-5 bg-white border border-[#E5DFD5] p-5 space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['realistic', isEn ? 'Realistic View' : 'Vista Realista'],
                      ['front', t.create.views.front],
                      ['back', t.create.views.back],
                      ['side', t.create.views.side],
                      ['swatches', t.create.views.swatches],
                    ] as const
                  ).map(([tabId, label]) => (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => setPreviewTab(tabId)}
                      className={`px-2.5 py-1.5 text-xs border cursor-pointer ${
                        previewTab === tabId
                          ? 'border-[#141413] bg-[#141413] text-[#FAF8F5]'
                          : 'border-[#E5DFD5] bg-[#FAF8F5] text-[#5C564F] hover:text-[#141413]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="border border-[#E5DFD5] bg-[#FAF8F5] min-h-[360px] flex items-center justify-center overflow-hidden">
                  {previewTab === 'realistic' && selectedProposal.previewImageUrl ? (
                    <StudioImage
                      src={selectedProposal.previewImageUrl}
                      alt={selectedProposal.name}
                      className="w-full max-h-[460px] object-contain bg-[#F2EDE6]"
                    />
                  ) : previewTab === 'swatches' ? (
                    <div className="p-5 w-full space-y-3">
                      <p className="text-xs font-medium text-[#8C7355]">
                        {isEn ? 'Source Fabric Allocation' : 'Alocação dos Tecidos de Origem'}
                      </p>
                      {selectedProposal.fabricAllocations.map((alloc, i) => (
                        <div
                          key={`${alloc.garmentId}-${i}`}
                          className="flex items-start gap-3 border border-[#E5DFD5] p-3 bg-white"
                        >
                          <span
                            className="w-8 h-8 border border-[#E5DFD5] shrink-0 mt-0.5"
                            style={{ backgroundColor: alloc.colorHex }}
                          />
                          <div className="text-xs">
                            <p className="font-medium text-[#141413]">{alloc.garmentName}</p>
                            <p className="text-[#5C564F] mt-0.5">{alloc.roleInDesign}</p>
                            <p className="text-[11px] font-mono text-[#8C7355] mt-0.5">
                              {alloc.estimatedAreaCm2 !== null
                                ? `${cm2ToM2(alloc.estimatedAreaCm2)} m²`
                                : isEn
                                  ? 'Area pending measurement'
                                  : 'Área pendente de medição'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-5 w-full">
                      <TechnicalFlatIllustration
                        concept={selectedProposal}
                        view={previewTab === 'realistic' ? 'front' : previewTab}
                        targetCategory={session.brief.targetCategory}
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-[#5C564F]">
                  <span className="font-mono text-[#141413]">
                    {isEn
                      ? 'Procedural Preview (Not Generative AI)'
                      : 'Pré-visualização Procedimental (Não é IA Generativa)'}
                  </span>
                  <span className="text-[#8C7355] font-mono">Atelier Engine</span>
                </div>

                {selectedProposal.visualSourceNote && (
                  <p className="text-[11px] text-[#5C564F] leading-relaxed">
                    {selectedProposal.visualSourceNote}
                  </p>
                )}

                {/* Internal Procedural Studio View Controls */}
                <div className="border-t border-[#E5DFD5] pt-4 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={isEn ? 'Select studio preview angle' : 'Selecionar ângulo da vista'}
                      value={visualView}
                      onChange={(e) =>
                        setVisualView(e.target.value as 'front' | 'back' | 'side' | 'detail')
                      }
                      className="bg-[#FAF8F5] border border-[#E5DFD5] px-2.5 py-2 text-xs text-[#141413]"
                    >
                      <option value="front">{isEn ? 'Front studio view' : 'Vista frontal'}</option>
                      <option value="back">{isEn ? 'Back view' : 'Vista traseira'}</option>
                      <option value="side">{isEn ? 'Side profile' : 'Perfil lateral'}</option>
                      <option value="detail">{isEn ? 'Fabric detail' : 'Detalhe de tecido'}</option>
                    </select>
                    <button
                      type="button"
                      disabled={generatingVisual}
                      onClick={handleSynthesizeStudioView}
                      className="flex-1 px-3.5 py-2 border border-[#141413] bg-white text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] disabled:opacity-50 cursor-pointer"
                    >
                      {generatingVisual
                        ? isEn
                          ? 'Rendering Procedural View...'
                          : 'A gerar Vista Procedimental...'
                        : t.create.generateVisualBtn}
                    </button>
                  </div>
                  {visualNote && (
                    <p className="text-[11px] text-[#5C564F] leading-relaxed">{visualNote}</p>
                  )}
                </div>
              </div>

              {/* Specification, Proprietary Engine Audit, Refinement & Accept */}
              <div className="lg:col-span-7 bg-white border border-[#E5DFD5] p-6 space-y-5">
                <div>
                  <p className="text-xs font-mono text-[#8C7355]">
                    {t.validationStages[selectedProposal.validationStage] ??
                      selectedProposal.validationStage}
                    {selectedProposal.creativeEngine
                      ? ` · ${isEn ? 'Compatibility' : 'Compatibilidade'} ${selectedProposal.creativeEngine.compatibilityScore}/100`
                      : ''}
                  </p>
                  <h3 className="font-editorial text-2xl text-[#141413] mt-1 font-normal">
                    {selectedProposal.name}
                  </h3>
                  <p className="text-sm text-[#5C564F] mt-2 leading-relaxed">
                    {selectedProposal.description}
                  </p>
                </div>

                {selectedProposal.creativeEngine?.adaptationNotice && (
                  <div className="border border-[#A15C07]/35 bg-[#FEF6EC] p-3.5 text-xs text-[#A15C07] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{selectedProposal.creativeEngine.adaptationNotice}</span>
                  </div>
                )}

                {/* Proprietary Atelier Reverie Construction & Compatibility Breakdown */}
                {selectedProposal.creativeEngine && (
                  <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-[#141413]">
                        {selectedProposal.creativeEngine.constructionTemplateName}
                      </p>
                      <span className="font-mono text-[11px] text-[#1B6B4A]">
                        {isEn ? 'Textile Match' : 'Compatibilidade'}:{' '}
                        {selectedProposal.creativeEngine.compatibilityScore}/100
                      </span>
                    </div>
                    <p className="text-[#5C564F]">
                      <span className="text-[#141413] font-medium">
                        {isEn ? 'Seam architecture:' : 'Costuras:'}
                      </span>{' '}
                      {selectedProposal.creativeEngine.seamArchitecture}
                    </p>
                    <p className="text-[#5C564F]">
                      <span className="text-[#141413] font-medium">
                        {isEn ? 'Closure & hardware:' : 'Fechos e ferragens:'}
                      </span>{' '}
                      {selectedProposal.creativeEngine.closureSpec}
                    </p>
                    {selectedProposal.creativeEngine.preservedSourceDetails.length > 0 && (
                      <p className="text-[#5C564F]">
                        <span className="text-[#141413] font-medium">
                          {isEn ? 'Preserved source details:' : 'Detalhes preservados:'}
                        </span>{' '}
                        {selectedProposal.creativeEngine.preservedSourceDetails.join(' · ')}
                      </p>
                    )}
                    {selectedProposal.creativeEngine.compatibilityMitigations.length > 0 && (
                      <p className="text-[#8C7355]">
                        <span className="font-medium">
                          {isEn ? 'Atelier textile adaptation:' : 'Adaptação técnica recomendada:'}
                        </span>{' '}
                        {selectedProposal.creativeEngine.compatibilityMitigations[0]}
                      </p>
                    )}
                  </div>
                )}

                {/* Honest Feasibility Summary */}
                {selectedProposal.feasibilityReport && (
                  <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-4 space-y-2 text-xs">
                    <p className="text-[#141413] font-medium">
                      {selectedProposal.feasibilityReport.summary}
                    </p>
                    <p className="text-[#5C564F]">
                      {isEn ? '2D Rectangular Utilization' : 'Aproveitamento 2D Preliminar'}:{' '}
                      <span className="font-mono text-[#141413] font-medium">
                        {selectedProposal.feasibilityReport.utilizationPercent}%
                      </span>{' '}
                      · {isEn ? 'Pattern Pieces' : 'Peças de Molde'}:{' '}
                      <span className="font-mono text-[#141413]">
                        {selectedProposal.patternPieces.length}
                      </span>
                    </p>
                    {selectedProposal.additionalMaterials.length > 0 && (
                      <p className="text-[#8C7355]">
                        {isEn ? 'Additional findings/materials' : 'Materiais adicionais sugeridos'}:{' '}
                        {selectedProposal.additionalMaterials.join(', ')}
                      </p>
                    )}
                  </div>
                )}

                {/* Sewing Sequence Preview */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#141413]">
                    {isEn ? 'Construction Sequence' : 'Sequência de Confeção'}
                  </p>
                  <ol className="space-y-1.5 text-xs text-[#5C564F]">
                    {selectedProposal.sewingSequence.slice(0, 6).map((step, i) => (
                      <li key={i} className="flex gap-2">
                        <Scissors className="w-3.5 h-3.5 text-[#8C7355] shrink-0 mt-0.5" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Conversational Refinement (Module 10 — Context-Preserving) */}
                <form
                  onSubmit={handleRefineSelected}
                  className="border-t border-[#E5DFD5] pt-4 space-y-2.5"
                >
                  <label className="block text-xs font-medium text-[#141413]">
                    {isEn ? 'Refine This Proposal (Preserves Project Context)' : 'Refinar Esta Proposta (Preserva o Contexto)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={refinementInput}
                      onChange={(e) => setRefinementInput(e.target.value)}
                      placeholder={t.create.refinePlaceholder}
                      className="flex-1 bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-xs text-[#141413]"
                    />
                    <button
                      type="submit"
                      disabled={refining || !refinementInput.trim()}
                      className="px-4 py-2 border border-[#141413] bg-white text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] disabled:opacity-40 cursor-pointer"
                    >
                      {refining ? t.create.refining : t.create.refineBtn}
                    </button>
                  </div>
                  {refinementMessage && (
                    <p className="text-xs text-[#1B6B4A]">{refinementMessage}</p>
                  )}
                  {selectedProposal.refinementHistory.length > 0 && (
                    <div className="text-[11px] text-[#5C564F] pt-1 space-y-0.5">
                      <p className="font-medium text-[#141413]">
                        {isEn ? 'Applied Refinements:' : 'Refinamentos Aplicados:'}
                      </p>
                      {selectedProposal.refinementHistory.map((item, idx) => (
                        <p key={idx}>• {item}</p>
                      ))}
                    </div>
                  )}
                </form>

                {/* Accept & Save to Unified Project Workspace */}
                <div className="border-t border-[#E5DFD5] pt-5 space-y-3">
                  <div>
                    <label className="block text-xs text-[#5C564F] mb-1">
                      {isEn ? 'Project Title' : 'Título do Projeto'}
                    </label>
                    <input
                      type="text"
                      value={customTitle || selectedProposal.name}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="w-full bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#141413]"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#5C564F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveVisualWithConsent}
                      onChange={(e) => setSaveVisualWithConsent(e.target.checked)}
                      className="mt-0.5 accent-[#141413]"
                    />
                    <span>{t.create.saveVisualConsentLabel}</span>
                  </label>

                  <button
                    type="button"
                    disabled={accepting}
                    onClick={handleAcceptProposal}
                    className="w-full py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#C7B8A1]" />
                    <span>
                      {accepting
                        ? t.common.loading
                        : isEn
                          ? 'Accept & Open Project Workspace'
                          : 'Aceitar e Abrir Espaço do Projeto'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Back to Step 2 */}
          <div>
            <button
              type="button"
              onClick={() => setSessionStep('design_brief')}
              className="px-4 py-2.5 border border-[#E5DFD5] bg-white text-[#5C564F] text-xs hover:text-[#141413] inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Back to Step 2' : 'Voltar ao Passo 2'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {showCompareModal && session.proposals.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-5xl max-h-[88vh] overflow-y-auto border border-[#E5DFD5] bg-[#FAF8F5] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
              <h3 className="font-editorial text-2xl text-[#141413] font-normal">
                {isEn ? 'Compare 3 Proposals' : 'Comparação das 3 Propostas'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="px-3 py-1.5 border border-[#E5DFD5] bg-white text-xs text-[#141413] cursor-pointer"
              >
                {t.common.close}
              </button>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              {session.proposals.map((p, idx) => (
                <div key={p.id} className="border border-[#E5DFD5] bg-white p-4 space-y-3">
                  <div className="h-44 bg-[#F2EDE6] border border-[#E5DFD5] overflow-hidden flex items-center justify-center">
                    {p.previewImageUrl ? (
                      <StudioImage
                        src={p.previewImageUrl}
                        alt={p.name}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="p-2 w-full h-full flex items-center justify-center">
                        <TechnicalFlatIllustration
                          concept={p}
                          view="front"
                          targetCategory={p.targetCategory ?? session.brief.targetCategory}
                        />
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-[#8C7355]">
                    0{idx + 1} · {p.cutLabel}
                  </p>
                  <h4 className="font-editorial text-xl text-[#141413]">{p.name}</h4>
                  <p className="text-xs text-[#5C564F] leading-relaxed">{p.description}</p>
                  <div className="text-xs space-y-1 border-t border-[#F2EDE6] pt-3 text-[#5C564F]">
                    <p>
                      {isEn ? 'Pieces' : 'Peças de molde'}:{' '}
                      <span className="font-mono text-[#141413]">{p.patternPieces.length}</span>
                    </p>
                    <p>
                      {isEn ? '2D Utilization' : 'Aproveitamento 2D'}:{' '}
                      <span className="font-mono text-[#1B6B4A]">
                        {p.feasibilityReport?.utilizationPercent ?? 0}%
                      </span>
                    </p>
                    <p>
                      {isEn ? 'Status' : 'Estado'}:{' '}
                      <span className="text-[#141413]">
                        {t.validationStages[p.validationStage] ?? p.validationStage}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectSessionProposal(p.id);
                      setShowCompareModal(false);
                    }}
                    className="w-full py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
                  >
                    {isEn ? 'Select This Option' : 'Selecionar Esta Proposta'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
