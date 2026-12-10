import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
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
  X,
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
import { calculateGarmentCost, DEFAULT_COST_ASSUMPTIONS } from '../../engine/costEstimator';
import { formatEur } from '../../lib/billingCatalog';
import { STUDIO_ASSETS } from '../../data/seedStudio';
import { StudioImage, TechnicalFlatIllustration } from '../GarmentIllustration';
import { PanelInspectionDrawer } from './PanelInspectionDrawer';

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
    recordLocalCreditUsage,
  } = useStudio();

  const isEn = language === 'en';

  // Step 1 — Source garment form state
  const [draft, setDraft] = useState<DraftGarmentForm>(() => emptyDraft(language));
  const [editingGarmentId, setEditingGarmentId] = useState<string | null>(null);
  const [selectedAngle, setSelectedAngle] = useState<PhotoAngle>('front');
  const [isDraggingPhotos, setIsDraggingPhotos] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [aiAnalyzeError, setAiAnalyzeError] = useState<string | null>(null);
  const [showExactMeasurementsDrawer, setShowExactMeasurementsDrawer] = useState(false);
  const [inspectedGarmentId, setInspectedGarmentId] = useState<string | null>(null);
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

  const steps: Array<{ id: CreationStep; num: string; title: string; subtitle: string }> = [
    {
      id: 'sources',
      num: '1',
      title: isEn ? 'Materials' : 'Materiais',
      subtitle: isEn ? 'Your clothes & usable fabric' : 'As suas roupas e o tecido disponível',
    },
    {
      id: 'design_brief',
      num: '2',
      title: isEn ? 'Preferences' : 'Preferências',
      subtitle: isEn ? 'What you would like to create' : 'O que gostaria de criar',
    },
    {
      id: 'proposals',
      num: '3',
      title: isEn ? 'Proposals' : 'Propostas',
      subtitle: isEn ? 'Our 3 tailored suggestions' : 'As nossas 3 sugestões',
    },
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

  // Sync editable project title cleanly when the selected proposal changes (allows full clearing & editing)
  useEffect(() => {
    setCustomTitle(selectedProposal?.name ?? '');
  }, [selectedProposal?.id, selectedProposal?.name]);

  // Keep inspected garment pointing to a valid garment (defaulting to the first garment in session)
  useEffect(() => {
    if (session.sourceGarments.length === 0) {
      setInspectedGarmentId(null);
      return;
    }
    if (!inspectedGarmentId || !session.sourceGarments.some((g) => g.id === inspectedGarmentId)) {
      setInspectedGarmentId(session.sourceGarments[0].id);
    }
  }, [session.sourceGarments, inspectedGarmentId]);

  // Close compare modal with Escape key
  useEffect(() => {
    if (!showCompareModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCompareModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCompareModal]);

  // Live indicative cost preview for the currently selected proposal (DIY vs Professional Atelier)
  const selectedProposalCostPreview = useMemo(() => {
    if (!selectedProposal) return null;
    const diy = calculateGarmentCost({
      concept: selectedProposal,
      feasibility: selectedProposal.feasibilityReport,
      assumptions: DEFAULT_COST_ASSUMPTIONS,
      productionMode: 'diy',
      sourceGarmentsCount: session.sourceGarments.length,
      priceStage: 'estimated',
      language,
    });
    const atelier = calculateGarmentCost({
      concept: selectedProposal,
      feasibility: selectedProposal.feasibilityReport,
      assumptions: DEFAULT_COST_ASSUMPTIONS,
      productionMode: 'atelier',
      sourceGarmentsCount: session.sourceGarments.length,
      priceStage: 'estimated',
      language,
    });
    return { diy, atelier };
  }, [selectedProposal, session.sourceGarments.length, language]);

  const formatM2 = (cm2: number) => {
    const val = (cm2 / 10000).toFixed(2);
    return isEn ? val : val.replace('.', ',');
  };

  // ==================== STEP 1 HANDLERS ====================
  const processPhotoFiles = async (files: File[]) => {
    setPhotoError(null);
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

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    await processPhotoFiles(files);
  };

  const handleDropPhotos = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPhotos(false);
    const files = Array.from(e.dataTransfer.files ?? []).filter((f) =>
      f.type.startsWith('image/'),
    );
    await processPhotoFiles(files);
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
        garmentId: draft.id,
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
      visibleDamage: draft.visibleDamage.trim() || undefined,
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
  const handleRunProprietaryEngine = async (options?: {
    nextSeedOffset?: number;
    overrideBrief?: Partial<typeof session.brief>;
  }) => {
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

    const activeBrief = options?.overrideBrief
      ? { ...session.brief, ...options.overrideBrief }
      : session.brief;

    setGeneratingProposals(true);
    try {
      const seed = variationCounter + (options?.nextSeedOffset ?? 0) + 1;
      setVariationCounter(seed);

      const result = await AtelierReverieCreativeEngine.generateThreeProposals({
        garments: session.sourceGarments,
        brief: activeBrief,
        bodyMeasurements: session.bodyMeasurements,
        finalGarmentMeasurements: session.finalGarmentMeasurements,
        language,
        variationIndex: seed,
        renderVisuals: true,
      });

      setSessionProposals(result.proposals, result.mode);
      setPreviewTab('realistic');
      recordLocalCreditUsage(
        1,
        isEn
          ? `Generated 3 proposals (${t.targetCategories[activeBrief.targetCategory]})`
          : `Geração de 3 propostas (${t.targetCategories[activeBrief.targetCategory]})`,
      );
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

  const handleExploreAlternativeCategoryOptIn = async (altCat: TargetGarmentCategory) => {
    const cuts = getCutsForCategory(altCat);
    const nextCutId = cuts[0]?.id ?? AI_RECOMMEND_CUT_ID;
    const nextCutLabel = getCutLabel(altCat, nextCutId, language);
    const briefPatch = {
      targetCategory: altCat,
      targetCutId: nextCutId,
      targetCutLabel: nextCutLabel,
    };
    updateSessionBrief(briefPatch);
    if (session.step === 'proposals') {
      await handleRunProprietaryEngine({ nextSeedOffset: 0, overrideBrief: briefPatch });
    }
  };

  const handleProceedFromBriefToProposals = async () => {
    setSessionStep('proposals');
    const needsFreshForCategory =
      session.proposals.length === 0 ||
      session.proposals.some((p) => p.targetCategory !== session.brief.targetCategory);
    if (needsFreshForCategory) {
      await handleRunProprietaryEngine({ nextSeedOffset: 0 });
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

  const currentStepIndex = steps.findIndex((s) => s.id === session.step);

  return (
    <div className="space-y-6">
      {/* Editorial Atelier Hero Banner (clean, zero duplicate buttons over mannequin) */}
      <section className="relative overflow-hidden rounded-2xl border border-[#292F17]/20 bg-[#292F17] min-h-[168px] sm:min-h-[192px] flex items-center">
        <img
          src={STUDIO_ASSETS.editorialBannerAtelier}
          alt={isEn ? 'Atelier Reverie dress form draped in olive linen' : 'Manequim do Atelier Reverie com linho verde-oliva'}
          className="absolute inset-0 w-full h-full object-cover object-right opacity-95 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#232914]/96 via-[#2A3117]/88 via-58% to-[#2A3117]/20 pointer-events-none"
        />
        <div className="relative z-10 w-full px-6 sm:px-9 py-6 sm:py-7">
          <div className="max-w-xl space-y-2">
            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[2.65rem] text-[#FAF7F2] font-normal leading-tight tracking-tight">
              {isEn ? 'Create a New Garment' : 'Criar uma Nova Peça'}
            </h1>
            <p className="text-sm text-[#E5DFD2] leading-relaxed max-w-lg">
              {isEn
                ? 'Transform your existing clothes into a unique, sustainable, made-to-measure design.'
                : 'Transforme as suas roupas num design único, sustentável e feito à sua medida.'}
            </p>
            <p className="text-[11px] text-[#DCE4CA] flex items-center gap-1.5 pt-0.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>{t.create.privacyBanner}</span>
            </p>
          </div>
        </div>
      </section>

      {/* Refined Horizontal Numbered Stepper + Inline Discard Action */}
      <nav
        aria-label={isEn ? 'Creation steps' : 'Passos de criação'}
        className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <ol className="flex-1 flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
          {steps.map((s, idx) => {
            const active = session.step === s.id;
            const completed = idx < currentStepIndex;
            const locked = s.id !== 'sources' && session.sourceGarments.length === 0;
            return (
              <React.Fragment key={s.id}>
                <li className="flex-1 min-w-0">
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => setSessionStep(s.id)}
                    className={`w-full flex items-center gap-3 text-left rounded-xl px-2.5 py-2 transition-colors ${
                      locked
                        ? 'opacity-50 cursor-not-allowed'
                        : active
                          ? 'bg-[#F3EFE6] cursor-pointer'
                          : 'hover:bg-[#F7F3EC] cursor-pointer'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 transition-colors ${
                        active
                          ? 'bg-[#3A4222] text-[#FAF7F2]'
                          : completed
                            ? 'bg-[#E6EDE0] text-[#2F4F2F] border border-[#C9D8BE]'
                            : 'bg-[#FDFBF7] text-[#5F5950] border border-[#D4CBBF]'
                      }`}
                    >
                      {completed ? <Check className="w-4 h-4" /> : s.num}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block text-sm font-medium leading-tight truncate ${
                          active ? 'text-[#1D1C19]' : 'text-[#5F5950]'
                        }`}
                      >
                        {s.title}
                      </span>
                      <span className="block text-[11px] text-[#7A7368] truncate mt-0.5">
                        {s.subtitle}
                      </span>
                    </span>
                  </button>
                </li>
                {idx < steps.length - 1 && (
                  <li aria-hidden="true" className="hidden md:block w-8 lg:w-12 h-px bg-[#E3DBD0] shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </ol>

        {session.hasUnsavedChanges && (
          <div className="pt-2 lg:pt-0 lg:pl-4 lg:border-l border-[#E3DBD0] shrink-0">
            <button
              type="button"
              onClick={discardCreationSession}
              className="px-3.5 py-2 rounded-lg border border-[#E3DBD0] bg-[#F7F3EC] text-[#5F5950] text-xs font-medium hover:border-[#9E2A2B] hover:text-[#9E2A2B] hover:bg-[#FDF3F2] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.create.discardSession}
            </button>
          </div>
        )}
      </nav>

      {/* ==================== STEP 1: SOURCE GARMENTS ==================== */}
      {session.step === 'sources' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Garment Form */}
          <form
            onSubmit={handleSaveGarmentToSession}
            className="lg:col-span-7 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 sm:p-7 space-y-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E3DBD0] pb-4">
              <div>
                <h2 className="font-editorial text-2xl sm:text-[1.75rem] text-[#1D1C19] font-normal">
                  {editingGarmentId
                    ? isEn
                      ? 'Edit Source Garment'
                      : 'Editar Peça de Origem'
                    : isEn
                      ? '1. Your Materials'
                      : '1. Os seus Materiais'}
                </h2>
                <p className="text-xs text-[#5F5950] mt-1 leading-relaxed">
                  {isEn
                    ? 'Add the clothes you want to reuse. We identify recoverable panels, assess fabric condition, and estimate realistic usable ranges automatically.'
                    : 'Adicione as peças que gostaria de reutilizar. Identificamos os painéis recuperáveis, avaliamos o estado do tecido e estimamos o aproveitamento de forma realista.'}
                </p>
              </div>
              {editingGarmentId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingGarmentId(null);
                    setDraft(emptyDraft(language));
                  }}
                  className="text-xs text-[#5F5950] hover:text-[#1D1C19] underline cursor-pointer shrink-0"
                >
                  {t.common.cancel}
                </button>
              )}
            </div>

            {/* Warm Dashed Drag-and-Drop Photo Zone (Reference 4) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#1D1C19]">
                  {isEn ? 'Temporary Photographs (Optional)' : 'Fotografias Temporárias (Opcional)'}
                </label>
                <select
                  aria-label={isEn ? 'Photograph angle' : 'Ângulo da fotografia'}
                  value={selectedAngle}
                  onChange={(e) => setSelectedAngle(e.target.value as PhotoAngle)}
                  className="bg-white border border-[#DDD4C6] rounded-lg px-2.5 py-1.5 text-xs text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  {PHOTO_ANGLES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {isEn ? a.en : a.pt}
                    </option>
                  ))}
                </select>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhotos(true);
                }}
                onDragLeave={() => setIsDraggingPhotos(false)}
                onDrop={handleDropPhotos}
                className={`rounded-2xl border-2 border-dashed p-5 sm:p-6 text-center transition-colors ${
                  isDraggingPhotos
                    ? 'border-[#3A4222] bg-[#E9ECE0]/50'
                    : 'border-[#CFC5B5] bg-[#F7F3EC]/85 hover:border-[#3A4222]/55'
                }`}
              >
                <div className="flex flex-col items-center gap-2.5">
                  <div className="w-11 h-11 rounded-full bg-[#EFE9DE] flex items-center justify-center text-[#3A4222]">
                    <CloudUpload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-editorial text-lg text-[#1D1C19]">
                      {isEn ? 'Upload your clothes' : 'Carregar as suas roupas'}
                    </p>
                    <p className="text-xs text-[#5F5950] mt-0.5">
                      {isEn
                        ? 'Drag and drop photographs here or select from your device'
                        : 'Arraste e largue as fotografias aqui ou selecione no seu computador'}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-xs font-medium hover:bg-[#2E351A] transition-colors cursor-pointer mt-1">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Select photographs' : 'Selecionar fotografias'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-[#7A7368]">
                    {isEn
                      ? `Up to ${MAX_PHOTOS_PER_GARMENT} temporary photos per garment · Stay in browser memory only`
                      : `Até ${MAX_PHOTOS_PER_GARMENT} fotografias temporárias por peça · Ficam apenas na memória da sessão`}
                  </p>
                </div>
              </div>

              {photoError && (
                <p className="text-xs text-[#9E2A2B] border border-[#9E2A2B]/30 bg-[#FBEAEA] rounded-lg px-3 py-2">
                  {photoError}
                </p>
              )}

              {draft.tempPhotos.length > 0 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {draft.tempPhotos.map((p) => (
                      <div
                        key={p.id}
                        className="relative rounded-xl overflow-hidden border border-[#E3DBD0] bg-[#F7F3EC] aspect-square"
                      >
                        <img
                          src={p.objectUrl}
                          alt={p.caption || p.angle}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftPhoto(p.id)}
                          aria-label={t.common.delete}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#1D1C19]/80 text-[#FAF7F2] hover:bg-[#9E2A2B] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Local Proprietary Visual Analysis (Zero External AI) */}
                  <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-3.5 space-y-2.5">
                    <p className="text-xs text-[#5F5950] leading-relaxed">
                      {isEn
                        ? 'Atelier Reverie analyzes dominant color tones and surface cues directly inside your browser — zero photographs are ever transmitted to external AI services.'
                        : 'O Atelier Reverie analisa tonalidades dominantes e pistas visuais diretamente no seu navegador — nenhuma fotografia é enviada para serviços de IA externos.'}
                    </p>
                    <button
                      type="button"
                      disabled={analyzingAi}
                      onClick={handleAnalyzePhotosInternally}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#3A4222] bg-white text-[#3A4222] text-xs font-medium hover:bg-[#E9ECE0] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      {analyzingAi ? t.create.aiAnalyzing : t.create.aiAnalyzeBtn}
                    </button>
                    {aiAnalyzeError && <p className="text-xs text-[#9E2A2B]">{aiAnalyzeError}</p>}
                    {draft.aiAnalysis && (
                      <p className="text-xs text-[#2F4F2F]">{draft.aiAnalysis.confidenceNote}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Core Simple Fields */}
            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label htmlFor="draft-category" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Garment Type' : 'Tipo de Peça'}
                </label>
                <select
                  id="draft-category"
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, category: e.target.value as GarmentCategory }))
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  {SOURCE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t.categories[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="draft-name" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Garment Name (Optional)' : 'Nome da Peça (Opcional)'}
                </label>
                <input
                  id="draft-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder={isEn ? 'e.g. Vintage Indigo Jeans' : 'ex.: Calças de Ganga Índigo'}
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] placeholder:text-[#9A9185] focus:border-[#3A4222] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="draft-size" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Commercial Size' : 'Tamanho Comercial'}
                </label>
                <select
                  id="draft-size"
                  value={draft.commercialSize}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      commercialSize: e.target.value as CommercialSize,
                    }))
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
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
                <label htmlFor="draft-sizing-profile" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'European Sizing Profile' : 'Perfil de Tamanhos (EU)'}
                </label>
                <select
                  id="draft-sizing-profile"
                  value={draft.sizingProfile}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      sizingProfile: e.target.value as SizingProfile,
                    }))
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  {SIZING_PROFILES.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {isEn ? sp.en : sp.pt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="draft-fabric" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Main Fabric' : 'Tecido Principal'}
                </label>
                <select
                  id="draft-fabric"
                  value={draft.fabricType}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, fabricType: e.target.value as FabricType }))
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  {FABRIC_TYPES.map((f) => (
                    <option key={f} value={f}>
                      {t.fabrics[f]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="draft-condition" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Condition' : 'Estado da Peça'}
                </label>
                <select
                  id="draft-condition"
                  value={draft.condition}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      condition: e.target.value as GarmentCondition,
                    }))
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  {(['excellent', 'good', 'fair', 'worn'] as GarmentCondition[]).map((c) => (
                    <option key={c} value={c}>
                      {t.conditions[c]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="draft-color" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Color & Swatch' : 'Cor Principal'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={isEn ? 'Color swatch' : 'Amostra de cor'}
                    value={draft.mainColorHex}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, mainColorHex: e.target.value }))
                    }
                    className="w-11 h-10 bg-white border border-[#DDD4C6] rounded-lg p-0.5 cursor-pointer"
                  />
                  <input
                    id="draft-color"
                    type="text"
                    value={draft.mainColor}
                    onChange={(e) => setDraft((prev) => ({ ...prev, mainColor: e.target.value }))}
                    className="flex-1 bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="draft-brand" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Brand (Optional)' : 'Marca (Opcional)'}
                </label>
                <input
                  id="draft-brand"
                  type="text"
                  value={draft.brand}
                  onChange={(e) => setDraft((prev) => ({ ...prev, brand: e.target.value }))}
                  placeholder={isEn ? 'e.g. Levi’s, Zara, Massimo Dutti' : 'ex.: Levi’s, Zara, Massimo Dutti'}
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] placeholder:text-[#9A9185] focus:border-[#3A4222] focus:outline-none"
                />
              </div>
            </div>

            {/* Automatic Live Recovery Range Banner */}
            <div className="rounded-xl border border-[#DDD4C6] bg-[#F7F3EC] p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-[#1D1C19]">
                  {isEn
                    ? draftRecoveryPreview.range.summaryEn
                    : draftRecoveryPreview.range.summaryPt}
                </p>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${confidenceStyle(
                    draftRecoveryPreview.range.confidence,
                  )}`}
                >
                  {confidenceLabel(draftRecoveryPreview.range.confidence)}
                </span>
              </div>
              <p className="text-xs text-[#5F5950] leading-relaxed">
                {isEn
                  ? draftRecoveryPreview.range.confidenceReasonEn
                  : draftRecoveryPreview.range.confidenceReasonPt}
              </p>
            </div>

            {/* Optional Collapsed Drawer: "Tenho as medidas exatas" */}
            <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowExactMeasurementsDrawer((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 text-left text-xs font-medium text-[#1D1C19] hover:bg-[#EFE9DE] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#3A4222]" />
                  {isEn
                    ? 'I know the exact garment measurements (Optional)'
                    : 'Tenho as medidas exatas da peça (Opcional)'}
                </span>
                {showExactMeasurementsDrawer ? (
                  <ChevronUp className="w-4 h-4 text-[#5F5950]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5F5950]" />
                )}
              </button>

              {showExactMeasurementsDrawer && (
                <div className="px-4 pb-4 pt-3 border-t border-[#E3DBD0] bg-[#FDFBF7] space-y-3">
                  <p className="text-xs text-[#5F5950]">
                    {isEn
                      ? 'Optional flat garment dimensions refine the recovery range estimate (tagged as user-reported flat dimensions, not disassembled panels).'
                      : 'Medidas opcionais da peça estendida afinam a estimativa (identificadas como medidas gerais informadas por si, distintas de painéis desmanchados).'}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-[#5F5950] mb-1">
                        {isEn ? 'Length (cm)' : 'Comprimento (cm)'}
                      </label>
                      <input
                        type="number"
                        min={15}
                        max={220}
                        value={draft.lengthCm}
                        onChange={(e) => setDraft((prev) => ({ ...prev, lengthCm: e.target.value }))}
                        placeholder="—"
                        className="w-full bg-white border border-[#DDD4C6] rounded-lg px-2.5 py-2 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#5F5950] mb-1">
                        {isEn ? 'Width (cm)' : 'Largura (cm)'}
                      </label>
                      <input
                        type="number"
                        min={15}
                        max={220}
                        value={draft.widthCm}
                        onChange={(e) => setDraft((prev) => ({ ...prev, widthCm: e.target.value }))}
                        placeholder="—"
                        className="w-full bg-white border border-[#DDD4C6] rounded-lg px-2.5 py-2 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#5F5950] mb-1">
                        {isEn ? 'Waist (cm)' : 'Cintura (cm)'}
                      </label>
                      <input
                        type="number"
                        min={40}
                        max={180}
                        value={draft.waistCm}
                        onChange={(e) => setDraft((prev) => ({ ...prev, waistCm: e.target.value }))}
                        placeholder="—"
                        className="w-full bg-white border border-[#DDD4C6] rounded-lg px-2.5 py-2 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#5F5950] mb-1">
                        {isEn ? 'Chest (cm)' : 'Peito (cm)'}
                      </label>
                      <input
                        type="number"
                        min={50}
                        max={180}
                        value={draft.chestCm}
                        onChange={(e) => setDraft((prev) => ({ ...prev, chestCm: e.target.value }))}
                        placeholder="—"
                        className="w-full bg-white border border-[#DDD4C6] rounded-lg px-2.5 py-2 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-sm font-medium hover:bg-[#2E351A] transition-colors flex items-center justify-center gap-2 cursor-pointer"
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

          {/* Right: Session Garments Summary + Accordion Material Analysis */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-editorial text-2xl text-[#1D1C19] font-normal">
                  {isEn ? 'Selected Clothes' : 'Roupa Selecionada'} ({session.sourceGarments.length})
                </h2>
                {session.sourceGarments.length > 0 && (
                  <span className="text-xs font-mono font-medium px-2.5 py-1 rounded-full bg-[#E9ECE0] text-[#2F4F2F] tabular-nums shrink-0">
                    {formatM2(sessionRecoveryTotals.minCm2)}–{formatM2(sessionRecoveryTotals.maxCm2)} m²
                  </span>
                )}
              </div>

              {/* Primary CTA always visible above the fold as soon as 1+ garment is added */}
              {session.sourceGarments.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSessionStep('design_brief')}
                  className="w-full py-3 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-sm font-medium hover:bg-[#2E351A] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isEn ? 'Continue to Preferences' : 'Continuar para Preferências'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              {session.sourceGarments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#CFC5B5] bg-[#F7F3EC] p-6 text-center space-y-3">
                  <p className="text-xs text-[#5F5950] leading-relaxed">
                    {isEn
                      ? 'Add 1 or more garments on the left, or load 4 example garments to test the Material Analysis immediately.'
                      : 'Adicione 1 ou mais peças à esquerda, ou carregue 4 peças de exemplo para experimentar a Análise do Material de imediato.'}
                  </p>
                  <button
                    type="button"
                    onClick={loadDemoSessionGarments}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#3A4222] bg-white text-[#3A4222] text-xs font-medium hover:bg-[#E9ECE0] transition-colors cursor-pointer"
                  >
                    {t.create.loadDemoPack}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {session.sourceGarments.map((g) => {
                    const isInspected = inspectedGarmentId === g.id;
                    return (
                      <div
                        key={g.id}
                        className={`rounded-xl border p-4 space-y-3 transition-colors ${
                          isInspected
                            ? 'border-[#3A4222]/45 bg-[#F7F3EC]'
                            : 'border-[#E3DBD0] bg-[#FDFBF7]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {g.tempPhotos[0]?.objectUrl ? (
                              <img
                                src={g.tempPhotos[0].objectUrl}
                                alt={g.name}
                                className="w-12 h-12 rounded-lg object-cover border border-[#E3DBD0] shrink-0"
                              />
                            ) : (
                              <span
                                className="w-11 h-11 rounded-lg border border-[#E3DBD0] shrink-0"
                                style={{ backgroundColor: g.mainColorHex }}
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#1D1C19] truncate">{g.name}</p>
                              <p className="text-[11px] text-[#5F5950]">
                                {t.categories[g.category]} · {g.commercialSize} · {t.fabrics[g.fabricType]}
                              </p>
                              <p className="text-[11px] font-mono text-[#3A4222] mt-0.5 tabular-nums">
                                {g.recoveryRange
                                  ? `${isEn ? 'Approx.' : 'Aprox.'} ${formatM2(
                                      g.recoveryRange.usableMinCm2,
                                    )}–${formatM2(g.recoveryRange.usableMaxCm2)} m²`
                                  : `${cm2ToM2(g.usableCuttingAreaCm2)} m²`}
                                {' · '}
                                {g.recoveredPanels.length}{' '}
                                {isEn ? 'panels' : 'painéis'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleEditExistingGarment(g)}
                              className="p-1.5 rounded-md text-[#5F5950] hover:text-[#1D1C19] hover:bg-white cursor-pointer transition-colors"
                              aria-label={`${t.common.edit} ${g.name}`}
                              title={t.common.edit}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSessionSourceGarment(g.id)}
                              className="p-1.5 rounded-md text-[#5F5950] hover:text-[#9E2A2B] hover:bg-white cursor-pointer transition-colors"
                              aria-label={`${t.common.delete} ${g.name}`}
                              title={t.common.delete}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isInspected ? (
                          <PanelInspectionDrawer
                            garment={g}
                            isExpanded={editingPanelsGarmentId === g.id}
                            onToggle={() =>
                              setEditingPanelsGarmentId((cur) => (cur === g.id ? null : g.id))
                            }
                            onUpdatePanel={updateSessionGarmentPanel}
                            language={language}
                            provenanceLabels={t.provenance}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedGarmentId(g.id);
                              setEditingPanelsGarmentId(null);
                            }}
                            className="w-full flex items-center justify-between pt-2.5 border-t border-[#EFE9DE] text-[11px] font-medium text-[#3A4222] hover:text-[#1D1C19] transition-colors cursor-pointer"
                          >
                            <span>
                              {isEn
                                ? `Inspect ${g.recoveredPanels.length} recovered panels`
                                : `Inspecionar ${g.recoveredPanels.length} painéis recuperados`}
                            </span>
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                disabled={session.sourceGarments.length === 0}
                onClick={() => setSessionStep('design_brief')}
                className="w-full py-3.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-sm font-medium hover:bg-[#2E351A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isEn ? 'Continue to Preferences' : 'Continuar para Preferências'}</span>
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
          <div className="lg:col-span-8 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 sm:p-7 space-y-6">
            <div>
              <h2 className="font-editorial text-2xl sm:text-[1.75rem] text-[#1D1C19] font-normal">
                {isEn ? '2. What would you like to create?' : '2. O que gostaria de criar?'}
              </h2>
              <p className="text-xs text-[#5F5950] mt-1 leading-relaxed">
                {isEn
                  ? 'Define the new garment type, its independent target size and fit, cut, and aesthetic style.'
                  : 'Defina o tipo de peça, o tamanho e caimento pretendidos (independentes das peças de origem), o corte e o estilo.'}
              </p>
            </div>

            {/* Target Category */}
            <div className="space-y-2.5">
              <p className="block text-xs font-medium text-[#1D1C19]">
                {t.create.targetCategoryLabel}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TARGET_CATEGORIES.map((cat) => {
                  const active = session.brief.targetCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleSelectTargetCategory(cat)}
                      className={`px-3 py-2.5 rounded-lg text-xs border text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5 ${
                        active
                          ? 'border-[#3A4222] bg-[#3A4222] text-[#FAF7F2] font-medium'
                          : 'border-[#DDD4C6] bg-white text-[#1D1C19] hover:border-[#3A4222]/60'
                      }`}
                    >
                      <span className="leading-tight">{t.targetCategories[cat]}</span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Independent Target Size, Profile & Fit */}
            <div className="grid sm:grid-cols-3 gap-4 border-t border-[#E3DBD0] pt-5 text-xs">
              <div>
                <label htmlFor="brief-target-size" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Target Size (EU)' : 'Tamanho (EU)'}
                </label>
                <select
                  id="brief-target-size"
                  value={session.brief.targetSize || 'M'}
                  onChange={(e) =>
                    updateSessionBrief({ targetSize: e.target.value as CommercialSize })
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  {TARGET_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="brief-sizing-profile" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Target Sizing Profile' : 'Perfil de Tamanhos Alvo'}
                </label>
                <select
                  id="brief-sizing-profile"
                  value={session.brief.targetSizingProfile || 'womenswear'}
                  onChange={(e) =>
                    updateSessionBrief({
                      targetSizingProfile: e.target.value as SizingProfile,
                    })
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  {SIZING_PROFILES.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {isEn ? sp.en : sp.pt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="brief-target-fit" className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Desired Fit' : 'Caimento Pretendido'}
                </label>
                <select
                  id="brief-target-fit"
                  value={session.brief.targetFit || 'regular'}
                  onChange={(e) =>
                    updateSessionBrief({ targetFit: e.target.value as TargetFit })
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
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
            <div className="space-y-2.5 border-t border-[#E3DBD0] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#1D1C19]">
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
                  className={`px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                    session.brief.targetCutId === AI_RECOMMEND_CUT_ID
                      ? 'border-[#3A4222] bg-[#3A4222] text-[#FAF7F2] font-medium'
                      : 'border-[#DDD4C6] bg-white text-[#5F5950] hover:text-[#1D1C19] hover:border-[#3A4222]/50'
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
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#3A4222] bg-[#E9ECE0]/70 text-[#1D1C19]'
                          : 'border-[#E3DBD0] bg-white text-[#1D1C19] hover:border-[#3A4222]/50'
                      }`}
                    >
                      <p className="text-xs font-medium">{isEn ? cut.labelEn : cut.labelPt}</p>
                      <p className="text-[11px] text-[#5F5950] mt-0.5 leading-snug">
                        {isEn ? cut.descriptionEn : cut.descriptionPt}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aesthetic Styles (Reference 4 tactile olive chips) */}
            <div className="space-y-2.5 border-t border-[#E3DBD0] pt-5">
              <label className="block text-xs font-medium text-[#1D1C19]">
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
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#3A4222] bg-[#3A4222] text-[#FAF7F2] font-medium'
                          : 'border-[#DDD4C6] bg-white text-[#5F5950] hover:border-[#3A4222]/60 hover:text-[#1D1C19]'
                      }`}
                    >
                      <span>{t.styles[style]}</span>
                      {active && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Length, Complexity & Description */}
            <div className="grid sm:grid-cols-2 gap-4 border-t border-[#E3DBD0] pt-5 text-xs">
              <div>
                <label className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Garment Length' : 'Comprimento'}
                </label>
                <select
                  value={session.brief.length}
                  onChange={(e) =>
                    updateSessionBrief({
                      length: e.target.value as 'mini' | 'midi' | 'maxi' | 'cropped' | 'standard',
                    })
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  <option value="cropped">{isEn ? 'Cropped' : 'Curto (Cropped)'}</option>
                  <option value="mini">Mini</option>
                  <option value="standard">{isEn ? 'Standard' : 'Padrão'}</option>
                  <option value="midi">Midi</option>
                  <option value="maxi">{isEn ? 'Maxi / Long' : 'Comprido (Maxi)'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[#5F5950] font-medium mb-1.5">
                  {isEn ? 'Construction Complexity' : 'Complexidade de Construção'}
                </label>
                <select
                  value={session.brief.complexity}
                  onChange={(e) =>
                    updateSessionBrief({
                      complexity: e.target.value as 'simple' | 'intermediate' | 'couture',
                    })
                  }
                  className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                >
                  <option value="simple">{isEn ? 'Simple / DIY' : 'Simples / DIY'}</option>
                  <option value="intermediate">{isEn ? 'Tailored Atelier' : 'Ateliê Intermédio'}</option>
                  <option value="couture">{isEn ? 'Couture / Sculpted' : 'Alta-Costura / Estruturado'}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5F5950] mb-1.5">
                {t.create.dreamLabel}
              </label>
              <textarea
                rows={3}
                value={session.brief.dreamDescription}
                onChange={(e) => updateSessionBrief({ dreamDescription: e.target.value })}
                placeholder={t.create.dreamPlaceholder}
                className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3.5 py-2.5 text-sm text-[#1D1C19] placeholder:text-[#9A9185] focus:border-[#3A4222] focus:outline-none"
              />
            </div>

            {/* Optional Personal Body Measurements Drawer */}
            <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowBodyMeasurementsDrawer((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 text-left text-xs font-medium text-[#1D1C19] hover:bg-[#EFE9DE] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#3A4222]" />
                  {isEn
                    ? 'Personalize with body measurements (Optional)'
                    : 'Personalizar com medidas corporais (Opcional)'}
                </span>
                {showBodyMeasurementsDrawer ? (
                  <ChevronUp className="w-4 h-4 text-[#5F5950]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5F5950]" />
                )}
              </button>

              {showBodyMeasurementsDrawer && (
                <div className="px-4 pb-4 pt-3 border-t border-[#E3DBD0] bg-[#FDFBF7] space-y-3 text-xs">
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
                        <label className="block text-[#5F5950] mb-1">{label}</label>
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
                          className="w-full bg-white border border-[#DDD4C6] rounded-lg px-2.5 py-2 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#5F5950] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={session.saveBodyToProfile}
                      onChange={(e) => setSessionSaveBodyToProfile(e.target.checked)}
                      className="accent-[#3A4222]"
                    />
                    <span>{t.create.saveBodyToProfileLabel}</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Target Size vs Available Source Fabric Comparison */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3A4222]">
                {isEn ? 'Target vs. Source Fabric Check' : 'Verificação de Tecido Alvo vs. Origem'}
              </p>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-[#EFE9DE] pb-2.5">
                  <span className="text-[#5F5950]">
                    {isEn ? 'Available source fabric' : 'Tecido de origem estimado'}
                  </span>
                  <span className="font-mono text-[#1D1C19] font-semibold tabular-nums">
                    {formatM2(sessionRecoveryTotals.minCm2)}–{formatM2(sessionRecoveryTotals.maxCm2)} m²
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-[#EFE9DE] pb-2.5">
                  <span className="text-[#5F5950]">
                    {isEn ? 'Estimated target need' : 'Necessidade da nova peça'}
                  </span>
                  <span className="font-mono text-[#3A4222] font-semibold tabular-nums">
                    {formatM2(targetRequirement.requiredAreaMinCm2)}–
                    {formatM2(targetRequirement.requiredAreaMaxCm2)} m²
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#F7F3EC] border border-[#E3DBD0] p-3.5 space-y-1.5 text-xs text-[#5F5950]">
                <p className="text-[11px] font-semibold text-[#1D1C19]">
                  {isEn ? 'Estimated Finished Dimensions' : 'Dimensões Acabadas Estimadas'}
                </p>
                <p>
                  {isEn ? 'Chest/Bust' : 'Peito/Busto'}:{' '}
                  <span className="font-mono text-[#1D1C19]">{targetRequirement.finishedBustOrChestCm} cm</span> ·{' '}
                  {isEn ? 'Waist' : 'Cintura'}:{' '}
                  <span className="font-mono text-[#1D1C19]">{targetRequirement.finishedWaistCm} cm</span>
                </p>
                <p>
                  {isEn ? 'Hips' : 'Anca'}:{' '}
                  <span className="font-mono text-[#1D1C19]">{targetRequirement.finishedHipsCm} cm</span> ·{' '}
                  {isEn ? 'Length' : 'Comprimento'}:{' '}
                  <span className="font-mono text-[#1D1C19]">{targetRequirement.finishedLengthCm} cm</span>
                </p>
                <p className="text-[11px] text-[#5F5950] pt-1 leading-relaxed">
                  {isEn ? targetRequirement.explanationEn : targetRequirement.explanationPt}
                </p>
              </div>

              {briefFeasibilityAssessment &&
                (briefFeasibilityAssessment.tier === 'not_feasible_as_requested' ||
                  briefFeasibilityAssessment.tier === 'feasible_with_additional_materials') && (
                  <div
                    role="status"
                    className="rounded-xl border border-[#EAD3AC] bg-[#FBF1DF] p-3.5 text-xs text-[#8A4F0B] space-y-1.5"
                  >
                    <div className="flex items-start gap-2 font-medium">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        {briefFeasibilityAssessment.tier === 'not_feasible_as_requested'
                          ? sessionRecoveryTotals.expectedCm2 >= targetRequirement.requiredAreaMinCm2
                            ? isEn
                              ? 'Panel Geometry Gate: Recovered strips need piecing or adaptation'
                              : 'Geometria dos Painéis: Área total suficiente, mas painéis estreitos para moldes inteiros'
                            : isEn
                              ? 'Material Feasibility Gate: Insufficient fabric for full requested garment'
                              : 'Controlo de Viabilidade Têxtil: Tecido insuficiente para a peça pedida'
                          : isEn
                            ? 'Additional Complementary Fabric Needed'
                            : 'Necessário Tecido Complementar'}
                      </span>
                    </div>
                    <p className="leading-relaxed">
                      {briefFeasibilityAssessment.tier === 'not_feasible_as_requested' &&
                      sessionRecoveryTotals.expectedCm2 >= targetRequirement.requiredAreaMinCm2
                        ? isEn
                          ? 'Although the summed area across pieces is high, individual dismantled panels (such as trouser legs or sleeves) are narrower than the continuous pattern pieces required. Step 3 keeps all 3 proposals in your requested category and specifies the exact missing structural pieces or complementary fabric needed.'
                          : 'Embora a área total somada seja elevada, os painéis individuais desmanchados (como pernas ou mangas) são mais estreitos do que os moldes inteiros exigidos. No Passo 3 mantemos todas as 3 propostas na categoria pedida, indicando exatamente que peças estruturais faltam e quanto tecido complementar é necessário.'
                        : isEn
                          ? briefFeasibilityAssessment.summaryEn
                          : briefFeasibilityAssessment.summaryPt}
                    </p>
                    {briefFeasibilityAssessment.recommendedAdaptedCategory && (
                      <div className="pt-1.5 border-t border-[#EAD3AC]/70 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-[#5F5950]">
                          {isEn
                            ? `All 3 proposals stay in ${t.targetCategories[session.brief.targetCategory]}. Optional alternative using only current cloth:`
                            : `Todas as 3 propostas mantêm-se em ${t.targetCategories[session.brief.targetCategory]}. Alternativa opcional só com os tecidos atuais:`}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectTargetCategory(
                              briefFeasibilityAssessment.recommendedAdaptedCategory!,
                            )
                          }
                          className="px-2.5 py-1 rounded-md border border-[#8A4F0B] bg-white text-[#8A4F0B] text-[11px] font-medium hover:bg-[#FDFBF7] transition-colors cursor-pointer"
                        >
                          {isEn
                            ? `Optionally explore: ${t.targetCategories[briefFeasibilityAssessment.recommendedAdaptedCategory]}`
                            : `Explorar alternativamente: ${t.targetCategories[briefFeasibilityAssessment.recommendedAdaptedCategory]}`}
                        </button>
                      </div>
                    )}
                  </div>
                )}

              {/* Proprietary Module 6: Live Textile & Construction Compatibility Preview */}
              {session.sourceGarments.length > 0 && (
                <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#1D1C19]">
                      {isEn ? 'Atelier Textile Compatibility' : 'Compatibilidade Têxtil Atelier'}
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        briefCompatibilityPreview.overallScore >= 80
                          ? 'text-[#2F4F2F]'
                          : briefCompatibilityPreview.overallScore >= 60
                            ? 'text-[#7A6347]'
                            : 'text-[#8A4F0B]'
                      }`}
                    >
                      {briefCompatibilityPreview.overallScore}/100
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5F5950] leading-relaxed">
                    {isEn
                      ? briefCompatibilityPreview.summaryEn
                      : briefCompatibilityPreview.summaryPt}
                  </p>
                  {briefCompatibilityPreview.preservedSourceDetails.length > 0 && (
                    <p className="text-[11px] text-[#1D1C19]">
                      <span className="text-[#7A6347] font-medium">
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
                  disabled={generatingProposals}
                  onClick={() => void handleProceedFromBriefToProposals()}
                  className="w-full py-3.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-sm font-medium hover:bg-[#2E351A] disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#DCE3C8]" />
                  <span>
                    {generatingProposals
                      ? t.create.generating
                      : session.proposals.length > 0
                        ? isEn
                          ? 'View 3 Proposals'
                          : 'Ver as 3 Propostas'
                        : isEn
                          ? 'Generate 3 Proposals'
                          : 'Gerar 3 Propostas'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSessionStep('sources')}
                  className="w-full py-2.5 rounded-lg border border-[#DDD4C6] bg-white text-[#5F5950] text-xs font-medium hover:text-[#1D1C19] hover:border-[#3A4222]/50 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Back to Materials' : 'Voltar aos Materiais'}</span>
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
          <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#3A4222]">
                  {isEn
                    ? 'Atelier Reverie Creative Engine · 3 Distinct Proposals'
                    : 'Motor Criativo Atelier Reverie · 3 Propostas Distintas'}
                </p>
                <h2 className="font-editorial text-2xl sm:text-[1.75rem] text-[#1D1C19] font-normal mt-0.5">
                  {t.create.proposalsTitle}
                </h2>
                <p className="text-xs text-[#5F5950] mt-1">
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
                  className="px-5 py-3 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-sm font-medium hover:bg-[#2E351A] disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#DCE3C8]" />
                  <span>
                    {generatingProposals ? t.create.generating : t.create.generateLocalBtn}
                  </span>
                </button>

                {session.proposals.length > 0 && (
                  <button
                    type="button"
                    disabled={generatingProposals}
                    onClick={() => handleRunProprietaryEngine({ nextSeedOffset: 1 })}
                    className="px-4 py-3 rounded-lg border border-[#3A4222] bg-white text-[#3A4222] text-xs font-medium hover:bg-[#E9ECE0] disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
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
                className="rounded-xl border border-[#ECCACA] bg-[#FBEAEA] px-4 py-3 text-xs text-[#9E2A2B] flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{generationError}</span>
              </div>
            )}

            {/* Feasibility-Driven Honesty Banner (strictly preserves requested category) */}
            {briefFeasibilityAssessment &&
              (briefFeasibilityAssessment.tier === 'not_feasible_as_requested' ||
                briefFeasibilityAssessment.tier === 'feasible_with_additional_materials') && (
                <div
                  role="status"
                  className="rounded-xl border border-[#EAD3AC] bg-[#FBF1DF] px-4 py-3 text-xs text-[#8A4F0B] space-y-2"
                >
                  <p className="font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn
                        ? `Strict Category Fidelity (${t.targetCategories[session.brief.targetCategory]}) — Individual Feasibility Audited`
                        : `Fidelidade Rigorosa à Categoria (${t.targetCategories[session.brief.targetCategory]}) — Viabilidade Auditada Individualmente`}
                    </span>
                  </p>
                  <p className="text-[#5F5950]">
                    {isEn
                      ? briefFeasibilityAssessment.summaryEn
                      : briefFeasibilityAssessment.summaryPt}
                  </p>
                  {briefFeasibilityAssessment.recommendedAdaptedCategory && (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={generatingProposals}
                        onClick={() =>
                          void handleExploreAlternativeCategoryOptIn(
                            briefFeasibilityAssessment.recommendedAdaptedCategory!,
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-[#8A4F0B] bg-white text-[#8A4F0B] text-[11px] font-medium hover:bg-[#FDFBF7] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {isEn
                          ? `Optionally switch to ${t.targetCategories[briefFeasibilityAssessment.recommendedAdaptedCategory]} (fits current textiles)`
                          : `Explorar alternativamente: ${t.targetCategories[briefFeasibilityAssessment.recommendedAdaptedCategory]} (só com os tecidos atuais)`}
                      </button>
                    </div>
                  )}
                </div>
              )}

            {session.generationMode && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3DBD0] pt-3.5 text-xs text-[#5F5950]">
                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-2 text-[#1D1C19]">
                    <ShieldCheck className="w-4 h-4 text-[#2F4F2F] shrink-0" />
                    {isEn
                      ? 'Atelier Reverie Proprietary Intelligence (12 Internal Modules · 0 External AI Calls · Procedural Visual Previews)'
                      : 'Inteligência Proprietária Atelier Reverie (12 Módulos Internos · 0 Chamadas IA Externas · Pré-visualizações Procedimentais)'}
                  </span>
                  {selectedProposal?.creativeEngine?.differentiationSummary && (
                    <p className="text-[11px] text-[#7A6347] pl-6">
                      {selectedProposal.creativeEngine.differentiationSummary}
                    </p>
                  )}
                </div>
                {session.proposals.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setShowCompareModal(true)}
                    className="inline-flex items-center gap-1.5 text-[#3A4222] font-medium underline cursor-pointer"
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
                const tier = proposal.creativeEngine?.feasibilityTier;
                const compM2 = proposal.creativeEngine?.complementaryFabricM2 ?? 0;
                const missingCount = proposal.creativeEngine?.missingStructuralPieces?.length ?? 0;
                const tierBadge =
                  tier === 'feasible_from_supplied'
                    ? {
                        cls: 'bg-[#E9F2E8] border-[#C4DEC1] text-[#2F4F2F]',
                        label: isEn ? 'Feasible (measured)' : 'Exequível (medido)',
                      }
                    : tier === 'pending_physical_verification'
                      ? {
                          cls: 'bg-[#F4EFE6] border-[#DFD5C5] text-[#6B5A45]',
                          label: isEn ? 'Pending physical measurement' : 'Pendente de medição física',
                        }
                      : tier === 'feasible_with_additional_materials'
                        ? {
                            cls: 'bg-[#FBF1DF] border-[#EAD3AC] text-[#8A4F0B]',
                            label: isEn
                              ? `Needs +${compM2.toFixed(2)} m² extra`
                              : `Requer +${compM2.toFixed(2).replace('.', ',')} m² extra`,
                          }
                        : {
                            cls: 'bg-[#FBEAEA] border-[#ECCACA] text-[#9E2A2B]',
                            label: isEn
                              ? `Insufficient fabric (${missingCount} missing)`
                              : `Tecido insuficiente (${missingCount} em falta)`,
                          };
                return (
                  <button
                    key={proposal.id}
                    type="button"
                    onClick={() => {
                      selectSessionProposal(proposal.id);
                      setCustomTitle(proposal.name);
                      setVisualNote(null);
                    }}
                    className={`text-left border rounded-2xl transition-all bg-[#FDFBF7] flex flex-col overflow-hidden cursor-pointer ${
                      isSelected
                        ? 'border-[#3A4222] ring-2 ring-[#3A4222]/25 shadow-sm'
                        : 'border-[#E3DBD0] hover:border-[#3A4222]/55'
                    }`}
                  >
                    <div className="relative h-64 bg-[#EFE9DE] overflow-hidden">
                      {proposal.previewImageUrl ? (
                        <StudioImage
                          src={proposal.previewImageUrl}
                          alt={proposal.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-4 bg-[#F7F3EC]">
                          <TechnicalFlatIllustration
                            concept={proposal}
                            view="front"
                            targetCategory={proposal.targetCategory ?? session.brief.targetCategory}
                          />
                        </div>
                      )}
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#292F17]/90 text-[#FAF7F2] text-[10px] font-mono">
                        {isEn ? `Option 0${index + 1}` : `Proposta 0${index + 1}`}
                      </span>
                      <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#FDFBF7]/92 border border-[#E3DBD0] text-[#5F5950] text-[9px] font-mono">
                        {proposal.creativeEngine?.visualManifest?.representationMode ===
                        'conceptual_infeasible'
                          ? isEn
                            ? 'Conceptual Preview (Insufficient Fabric)'
                            : 'Conceito Ilustrativo (Tecido Insuficiente)'
                          : isEn
                            ? 'Procedural Preview (Not Generative AI)'
                            : 'Pré-visualização Procedimental'}
                      </span>
                      {isSelected && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#3A4222] text-[#FAF7F2] text-[10px] font-medium inline-flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          {isEn ? 'Selected' : 'Selecionada'}
                        </span>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <span
                          className={`inline-block mb-1.5 px-2 py-0.5 rounded-md border font-mono text-[10px] ${tierBadge.cls}`}
                        >
                          {tierBadge.label}
                        </span>
                        <h3 className="font-editorial text-xl text-[#1D1C19] leading-snug">
                          {proposal.name}
                        </h3>
                        <p className="text-xs text-[#5F5950] mt-1 line-clamp-2 leading-relaxed">
                          {proposal.description}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5">
                          {proposal.paletteHexes.slice(0, 4).map((hex, i) => (
                            <span
                              key={`${proposal.id}-hex-${i}`}
                              className="w-4 h-4 rounded-sm border border-[#E3DBD0]"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <span className="text-[11px] text-[#5F5950] ml-1 truncate">
                            {proposal.cutLabel}
                          </span>
                        </div>
                        <p className="text-[10px] font-mono text-[#7A6347]">{stageLabel}</p>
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
              <div className="lg:col-span-5 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-5 space-y-4">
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
                      className={`px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                        previewTab === tabId
                          ? 'border-[#3A4222] bg-[#3A4222] text-[#FAF7F2] font-medium'
                          : 'border-[#DDD4C6] bg-white text-[#5F5950] hover:text-[#1D1C19]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] min-h-[360px] flex items-center justify-center overflow-hidden">
                  {previewTab === 'realistic' && selectedProposal.previewImageUrl ? (
                    <StudioImage
                      src={selectedProposal.previewImageUrl}
                      alt={selectedProposal.name}
                      className="w-full max-h-[460px] object-contain bg-[#EFE9DE]"
                    />
                  ) : previewTab === 'swatches' ? (
                    <div className="p-5 w-full space-y-3">
                      <p className="text-xs font-medium text-[#3A4222]">
                        {isEn ? 'Source Fabric Allocation' : 'Alocação dos Tecidos de Origem'}
                      </p>
                      {selectedProposal.fabricAllocations.map((alloc, i) => (
                        <div
                          key={`${alloc.garmentId}-${i}`}
                          className="flex items-start gap-3 rounded-xl border border-[#E3DBD0] p-3 bg-white"
                        >
                          <span
                            className="w-8 h-8 rounded-md border border-[#E3DBD0] shrink-0 mt-0.5"
                            style={{ backgroundColor: alloc.colorHex }}
                          />
                          <div className="text-xs">
                            <p className="font-medium text-[#1D1C19]">{alloc.garmentName}</p>
                            <p className="text-[#5F5950] mt-0.5">{alloc.roleInDesign}</p>
                            <p className="text-[11px] font-mono text-[#7A6347] mt-0.5">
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

                <div className="flex items-center justify-between gap-2 text-[11px] rounded-lg bg-[#F7F3EC] border border-[#E3DBD0] px-3 py-2 text-[#5F5950]">
                  <span className="font-mono text-[#1D1C19]">
                    {isEn
                      ? 'Procedural Preview (Not Generative AI)'
                      : 'Pré-visualização Procedimental (Não é IA Generativa)'}
                  </span>
                  <span className="text-[#3A4222] font-mono">Atelier Engine</span>
                </div>

                {selectedProposal.visualSourceNote && (
                  <p className="text-[11px] text-[#5F5950] leading-relaxed">
                    {selectedProposal.visualSourceNote}
                  </p>
                )}

                {/* Internal Procedural Studio View Controls */}
                <div className="border-t border-[#E3DBD0] pt-4 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={isEn ? 'Select studio preview angle' : 'Selecionar ângulo da vista'}
                      value={visualView}
                      onChange={(e) =>
                        setVisualView(e.target.value as 'front' | 'back' | 'side' | 'detail')
                      }
                      className="bg-white border border-[#DDD4C6] rounded-lg px-2.5 py-2 text-xs text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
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
                      className="flex-1 px-3.5 py-2 rounded-lg border border-[#3A4222] bg-white text-[#3A4222] text-xs font-medium hover:bg-[#E9ECE0] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {generatingVisual
                        ? isEn
                          ? 'Rendering Procedural View...'
                          : 'A gerar Vista Procedimental...'
                        : t.create.generateVisualBtn}
                    </button>
                  </div>
                  {visualNote && (
                    <p className="text-[11px] text-[#5F5950] leading-relaxed">{visualNote}</p>
                  )}
                </div>
              </div>

              {/* Specification, Proprietary Engine Audit, Refinement & Accept */}
              <div className="lg:col-span-7 bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl p-6 space-y-5">
                <div>
                  <p className="text-xs font-mono text-[#7A6347]">
                    {t.validationStages[selectedProposal.validationStage] ??
                      selectedProposal.validationStage}
                    {selectedProposal.creativeEngine
                      ? ` · ${isEn ? 'Compatibility' : 'Compatibilidade'} ${selectedProposal.creativeEngine.compatibilityScore}/100`
                      : ''}
                  </p>
                  <h3 className="font-editorial text-2xl sm:text-3xl text-[#1D1C19] mt-1 font-normal">
                    {selectedProposal.name}
                  </h3>
                  <p className="text-sm text-[#5F5950] mt-2 leading-relaxed">
                    {selectedProposal.description}
                  </p>
                </div>

                {(selectedProposal.creativeEngine?.feasibilityExplanation ||
                  selectedProposal.creativeEngine?.adaptationNotice) && (
                  <div
                    className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                      selectedProposal.creativeEngine.feasibilityTier === 'not_feasible_as_requested'
                        ? 'border-[#ECCACA] bg-[#FBEAEA] text-[#9E2A2B]'
                        : selectedProposal.creativeEngine.feasibilityTier === 'feasible_from_supplied'
                          ? 'border-[#C4DEC1] bg-[#E9F2E8] text-[#2F4F2F]'
                          : 'border-[#EAD3AC] bg-[#FBF1DF] text-[#8A4F0B]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        {selectedProposal.creativeEngine.feasibilityExplanation ??
                          selectedProposal.creativeEngine.adaptationNotice}
                      </span>
                    </div>
                    {selectedProposal.creativeEngine.missingStructuralPieces &&
                      selectedProposal.creativeEngine.missingStructuralPieces.length > 0 && (
                        <p className="pl-6 text-[11px]">
                          <strong className="font-medium">
                            {isEn ? 'Missing structural pieces:' : 'Peças estruturais em falta:'}
                          </strong>{' '}
                          {selectedProposal.creativeEngine.missingStructuralPieces.join(', ')}
                        </p>
                      )}
                    {selectedProposal.creativeEngine.visualManifest && (
                      <p className="pl-6 text-[11px] opacity-90">
                        {isEn
                          ? selectedProposal.creativeEngine.visualManifest.honestyLabelEn
                          : selectedProposal.creativeEngine.visualManifest.honestyLabelPt}
                      </p>
                    )}
                  </div>
                )}

                {/* Proprietary Atelier Reverie Construction & Compatibility Breakdown */}
                {selectedProposal.creativeEngine && (
                  <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-[#1D1C19]">
                        {selectedProposal.creativeEngine.constructionTemplateName}
                      </p>
                      <span className="font-mono text-[11px] font-semibold text-[#2F4F2F]">
                        {isEn ? 'Textile Match' : 'Compatibilidade'}:{' '}
                        {selectedProposal.creativeEngine.compatibilityScore}/100
                      </span>
                    </div>
                    <p className="text-[#5F5950]">
                      <span className="text-[#1D1C19] font-medium">
                        {isEn ? 'Seam architecture:' : 'Costuras:'}
                      </span>{' '}
                      {selectedProposal.creativeEngine.seamArchitecture}
                    </p>
                    <p className="text-[#5F5950]">
                      <span className="text-[#1D1C19] font-medium">
                        {isEn ? 'Closure & hardware:' : 'Fechos e ferragens:'}
                      </span>{' '}
                      {selectedProposal.creativeEngine.closureSpec}
                    </p>
                    {selectedProposal.creativeEngine.preservedSourceDetails.length > 0 && (
                      <p className="text-[#5F5950]">
                        <span className="text-[#1D1C19] font-medium">
                          {isEn ? 'Preserved source details:' : 'Detalhes preservados:'}
                        </span>{' '}
                        {selectedProposal.creativeEngine.preservedSourceDetails.join(' · ')}
                      </p>
                    )}
                    {selectedProposal.creativeEngine.compatibilityMitigations.length > 0 && (
                      <p className="text-[#7A6347]">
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
                  <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-4 space-y-2 text-xs">
                    <p className="text-[#1D1C19] font-medium">
                      {selectedProposal.feasibilityReport.summary}
                    </p>
                    <p className="text-[#5F5950]">
                      {isEn ? '2D Rectangular Utilization' : 'Aproveitamento 2D Preliminar'}:{' '}
                      <span className="font-mono text-[#1D1C19] font-medium">
                        {selectedProposal.feasibilityReport.utilizationPercent}%
                      </span>{' '}
                      · {isEn ? 'Pattern Pieces' : 'Peças de Molde'}:{' '}
                      <span className="font-mono text-[#1D1C19]">
                        {selectedProposal.patternPieces.length}
                      </span>
                    </p>
                    {selectedProposal.additionalMaterials.length > 0 && (
                      <p className="text-[#7A6347]">
                        {isEn ? 'Additional findings/materials' : 'Materiais adicionais sugeridos'}:{' '}
                        {selectedProposal.additionalMaterials.join(', ')}
                      </p>
                    )}
                  </div>
                )}

                {/* Sewing Sequence Preview */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#1D1C19]">
                    {isEn ? 'Construction Sequence' : 'Sequência de Confeção'}
                  </p>
                  <ol className="space-y-1.5 text-xs text-[#5F5950]">
                    {selectedProposal.sewingSequence.slice(0, 6).map((step, i) => (
                      <li key={i} className="flex gap-2">
                        <Scissors className="w-3.5 h-3.5 text-[#3A4222] shrink-0 mt-0.5" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Conversational Refinement (Module 10 — Context-Preserving) */}
                <form
                  onSubmit={handleRefineSelected}
                  className="border-t border-[#E3DBD0] pt-4 space-y-2.5"
                >
                  <label className="block text-xs font-medium text-[#1D1C19]">
                    {isEn
                      ? 'Refine This Proposal (Preserves Project Context)'
                      : 'Refinar Esta Proposta (Preserva o Contexto)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={refinementInput}
                      onChange={(e) => setRefinementInput(e.target.value)}
                      placeholder={t.create.refinePlaceholder}
                      className="flex-1 bg-white border border-[#DDD4C6] rounded-lg px-3 py-2 text-xs text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={refining || !refinementInput.trim()}
                      className="px-4 py-2 rounded-lg border border-[#3A4222] bg-white text-[#3A4222] text-xs font-medium hover:bg-[#E9ECE0] disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {refining ? t.create.refining : t.create.refineBtn}
                    </button>
                  </div>
                  {refinementMessage && (
                    <p className="text-xs text-[#2F4F2F]">{refinementMessage}</p>
                  )}
                  {selectedProposal.refinementHistory.length > 0 && (
                    <div className="text-[11px] text-[#5F5950] pt-1 space-y-0.5">
                      <p className="font-medium text-[#1D1C19]">
                        {isEn ? 'Applied Refinements:' : 'Refinamentos Aplicados:'}
                      </p>
                      {selectedProposal.refinementHistory.map((item, idx) => (
                        <p key={idx}>• {item}</p>
                      ))}
                    </div>
                  )}
                </form>

                {/* Indicative Estimated Amount Due Preview (DIY vs Professional Atelier) */}
                {selectedProposalCostPreview && (
                  <div className="rounded-xl border border-[#3A4222]/30 bg-[#F7F3EC] p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#1D1C19]">
                        <Calculator className="w-3.5 h-3.5 text-[#3A4222]" />
                        {isEn ? 'Indicative Estimated Amount' : 'Valor Estimado Indicativo'}
                      </span>
                      <span className="text-[10px] font-mono text-[#7A6347]">
                        {isEn ? 'IVA incl. · No charge now' : 'IVA incl. · Sem cobrança agora'}
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <div className="rounded-lg bg-[#FDFBF7] border border-[#E3DBD0] px-3 py-2 flex items-center justify-between">
                        <span className="text-[#5F5950]">
                          {isEn ? 'Option A · DIY Materials' : 'Opção A · Materiais DIY'}
                        </span>
                        <span className="font-mono font-semibold text-[#1D1C19] tabular-nums">
                          ~{formatEur(selectedProposalCostPreview.diy.finalPriceEur, language)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#FDFBF7] border border-[#3A4222]/35 px-3 py-2 flex items-center justify-between">
                        <span className="text-[#3A4222] font-medium">
                          {isEn ? 'Option B · Atelier Tailoring' : 'Opção B · Ateliê Parceiro'}
                        </span>
                        <span className="font-mono font-semibold text-[#3A4222] tabular-nums">
                          ~{formatEur(selectedProposalCostPreview.atelier.finalPriceEur, language)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Accept & Save to Unified Project Workspace */}
                <div className="border-t border-[#E3DBD0] pt-5 space-y-3">
                  <div>
                    <label
                      htmlFor="proposal-custom-title"
                      className="block text-xs font-medium text-[#5F5950] mb-1.5"
                    >
                      {isEn ? 'Project Title' : 'Título do Projeto'}
                    </label>
                    <input
                      id="proposal-custom-title"
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder={selectedProposal.name}
                      className="w-full bg-white border border-[#DDD4C6] rounded-lg px-3.5 py-2.5 text-sm text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#5F5950] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveVisualWithConsent}
                      onChange={(e) => setSaveVisualWithConsent(e.target.checked)}
                      className="mt-0.5 accent-[#3A4222]"
                    />
                    <span>{t.create.saveVisualConsentLabel}</span>
                  </label>

                  <button
                    type="button"
                    disabled={accepting}
                    onClick={handleAcceptProposal}
                    className="w-full py-3.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-sm font-medium hover:bg-[#2E351A] disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#DCE3C8]" />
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
              className="px-4 py-2.5 rounded-lg border border-[#DDD4C6] bg-[#FDFBF7] text-[#5F5950] text-xs font-medium hover:text-[#1D1C19] hover:border-[#3A4222]/50 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Back to Preferences' : 'Voltar às Preferências'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {showCompareModal && session.proposals.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-proposals-heading"
          onClick={() => setShowCompareModal(false)}
          className="fixed inset-0 z-50 bg-[#1D1C19]/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[#E3DBD0] bg-[#F7F3EC] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E3DBD0] pb-3">
              <h3 id="compare-proposals-heading" className="font-editorial text-2xl text-[#1D1C19] font-normal">
                {isEn ? 'Compare 3 Proposals' : 'Comparação das 3 Propostas'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#DDD4C6] bg-white text-xs text-[#1D1C19] hover:bg-[#EFE9DE] cursor-pointer"
              >
                {t.common.close}
              </button>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              {session.proposals.map((p, idx) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-[#E3DBD0] bg-[#FDFBF7] p-4 space-y-3"
                >
                  <div className="h-44 rounded-xl bg-[#EFE9DE] border border-[#E3DBD0] overflow-hidden flex items-center justify-center">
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
                  <p className="text-[11px] font-mono text-[#7A6347]">
                    0{idx + 1} · {p.cutLabel}
                  </p>
                  <h4 className="font-editorial text-xl text-[#1D1C19]">{p.name}</h4>
                  <p className="text-xs text-[#5F5950] leading-relaxed">{p.description}</p>
                  <div className="text-xs space-y-1 border-t border-[#EFE9DE] pt-3 text-[#5F5950]">
                    <p>
                      {isEn ? 'Pieces' : 'Peças de molde'}:{' '}
                      <span className="font-mono text-[#1D1C19]">{p.patternPieces.length}</span>
                    </p>
                    <p>
                      {isEn ? '2D Utilization' : 'Aproveitamento 2D'}:{' '}
                      <span className="font-mono text-[#2F4F2F]">
                        {p.feasibilityReport?.utilizationPercent ?? 0}%
                      </span>
                    </p>
                    <p>
                      {isEn ? 'Status' : 'Estado'}:{' '}
                      <span className="text-[#1D1C19]">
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
                    className="w-full py-2.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-xs font-medium hover:bg-[#2E351A] transition-colors cursor-pointer"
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
