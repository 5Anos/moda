import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Columns,
  Download,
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
  CreationStep,
  DesignBrief,
  FabricThickness,
  FabricType,
  FashionConcept,
  FashionStyle,
  GarmentCategory,
  GarmentCondition,
  PhotoAngle,
  SessionSourceGarment,
  StretchLevel,
  TargetGarmentCategory,
  TempSourcePhoto,
} from '../../types/studio';
import { AI_RECOMMEND_CUT_ID, getCutLabel, getCutsForCategory } from '../../data/cutCatalog';
import {
  createTemporarySourcePhoto,
  MAX_PHOTOS_PER_GARMENT,
  revokeGarmentPhotoUrls,
} from '../../lib/imagePrivacy';
import { analyzeGarmentWithAi } from '../../lib/aiClient';
import {
  generateLocalCreativeProposals,
  refineProposalLocally,
} from '../../engine/localCreativeEngine';
import {
  renderRealisticProposalPhoto,
  sampleDominantColorFromPhotoUrl,
} from '../../engine/realisticGarmentCompositor';
import { cm2ToM2, decomposeGarmentPanels, summarizeGarmentRecovery } from '../../engine/textileRecovery';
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

const CONDITIONS: GarmentCondition[] = ['excellent', 'good', 'fair', 'worn'];
const STRETCHES: StretchLevel[] = ['none', 'low', 'medium', 'high'];
const SIZES: SessionSourceGarment['commercialSize'][] = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'Other',
  'Unknown',
];

const PHOTO_ANGLES: Array<{ id: PhotoAngle; labelPt: string; labelEn: string }> = [
  { id: 'front', labelPt: 'Frente', labelEn: 'Front' },
  { id: 'back', labelPt: 'Costas', labelEn: 'Back' },
  { id: 'side', labelPt: 'Lateral', labelEn: 'Side' },
  { id: 'fabric_closeup', labelPt: 'Detalhe Tecido', labelEn: 'Fabric Close-Up' },
  { id: 'seams', labelPt: 'Costuras', labelEn: 'Seams' },
  { id: 'damage_detail', labelPt: 'Danos / Desgaste', labelEn: 'Damage Detail' },
  { id: 'disassembled', labelPt: 'Desmanchada', labelEn: 'Disassembled' },
];

interface DraftGarmentForm {
  id?: string;
  name: string;
  category: GarmentCategory;
  commercialSize: SessionSourceGarment['commercialSize'];
  mainColor: string;
  mainColorHex: string;
  fabricType: FabricType;
  composition: string;
  compositionConfirmed: boolean;
  thickness: FabricThickness;
  weightGsm: string;
  stretch: StretchLevel;
  texture: string;
  condition: GarmentCondition;
  visibleDamage: string;
  stains: string;
  existingModifications: string;
  comments: string;
  lengthCm: string;
  widthCm: string;
  waistCm: string;
  chestCm: string;
  tempPhotos: TempSourcePhoto[];
  aiAnalysis?: SessionSourceGarment['aiAnalysis'];
  provenance: SessionSourceGarment['provenance'];
}

function createEmptyDraft(language: 'pt-PT' | 'en'): DraftGarmentForm {
  return {
    name: '',
    category: 'jeans',
    commercialSize: 'M',
    mainColor: language === 'en' ? 'Indigo Blue' : 'Azul Índigo',
    mainColorHex: '#243B5A',
    fabricType: 'unknown',
    composition: language === 'en' ? 'Unknown' : 'Desconhecida',
    compositionConfirmed: false,
    thickness: 'medium',
    weightGsm: '',
    stretch: 'none',
    texture: '',
    condition: 'good',
    visibleDamage: '',
    stains: '',
    existingModifications: '',
    comments: '',
    lengthCm: '',
    widthCm: '',
    waistCm: '',
    chestCm: '',
    tempPhotos: [],
    provenance: 'user_confirmed',
  };
}

function parseOptionalNumber(val: string): number | undefined {
  if (!val.trim()) return undefined;
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export const CreationStudioView: React.FC = () => {
  const {
    t,
    language,
    firebaseUser,
    profile,
    session,
    setSessionStep,
    discardCreationSession,
    loadDemoSessionGarments,
    upsertSessionSourceGarment,
    removeSessionSourceGarment,
    updateSessionGarmentPanel,
    updateSessionBodyMeasurements,
    setSessionSaveBodyToProfile,
    updateSessionFinalGarmentMeasurements,
    updateSessionBrief,
    setSessionProposals,
    selectSessionProposal,
    updateSessionProposal,
    acceptAndSaveSessionProposal,
    grantAiProcessingConsent,
    recordLocalCreditUsage,
    setActiveSection,
    signInWithGoogle,
  } = useStudio();

  const isEn = language === 'en';

  // Discard confirmation inline
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Step 1: Source Garment Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [draft, setDraft] = useState<DraftGarmentForm>(() => createEmptyDraft(language));
  const [selectedAngle, setSelectedAngle] = useState<PhotoAngle>('front');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [aiAnalyzeNotice, setAiAnalyzeNotice] = useState<string | null>(null);

  // Step 2: Inline panel edit state
  const [editingPanel, setEditingPanel] = useState<{
    garmentId: string;
    panelId: string;
    lengthCm: string;
    widthCm: string;
    damagePercent: string;
  } | null>(null);

  // Step 3 & 4: Generation, Refinement, Visual & Save States
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [localVariationSeed, setLocalVariationSeed] = useState(0);
  const [compareOpen, setCompareOpen] = useState(false);
  const [activePreviewTab, setActivePreviewTab] = useState<'front' | 'back' | 'side' | 'swatches'>('front');
  const [refineText, setRefineText] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineNotice, setRefineNotice] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [saveVisualConsent, setSaveVisualConsent] = useState(false);
  const [savingCreation, setSavingCreation] = useState(false);

  const dynamicCuts = useMemo(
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

  const steps: Array<{ id: CreationStep; label: string }> = [
    { id: 'sources', label: t.create.stepSources },
    { id: 'measurements', label: t.create.stepMeasurements },
    { id: 'design_brief', label: t.create.stepBrief },
    { id: 'proposals', label: t.create.stepProposals },
  ];

  // ==================== STEP 1 HANDLERS ====================
  const handleOpenNewForm = () => {
    setDraft(createEmptyDraft(language));
    setPhotoError(null);
    setAiAnalyzeNotice(null);
    setShowAddForm(true);
  };

  const handleEditGarment = (g: SessionSourceGarment) => {
    setDraft({
      id: g.id,
      name: g.name,
      category: g.category,
      commercialSize: g.commercialSize,
      mainColor: g.mainColor,
      mainColorHex: g.mainColorHex,
      fabricType: g.fabricType,
      composition: g.composition,
      compositionConfirmed: g.compositionConfirmed,
      thickness: g.thickness,
      weightGsm: g.weightGsm ? String(g.weightGsm) : '',
      stretch: g.stretch,
      texture: g.texture,
      condition: g.condition,
      visibleDamage: g.visibleDamage,
      stains: g.stains,
      existingModifications: g.existingModifications,
      comments: g.comments,
      lengthCm: g.measurements.lengthCm ? String(g.measurements.lengthCm) : '',
      widthCm: g.measurements.widthCm ? String(g.measurements.widthCm) : '',
      waistCm: g.measurements.waistCm ? String(g.measurements.waistCm) : '',
      chestCm: g.measurements.chestCm ? String(g.measurements.chestCm) : '',
      tempPhotos: g.tempPhotos,
      aiAnalysis: g.aiAnalysis,
      provenance: g.provenance,
    });
    setPhotoError(null);
    setAiAnalyzeNotice(null);
    setShowAddForm(true);
  };

  const handleUploadTempPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setPhotoError(null);
    const remainingSlots = MAX_PHOTOS_PER_GARMENT - draft.tempPhotos.length;
    if (remainingSlots <= 0) {
      setPhotoError(
        isEn
          ? `Maximum ${MAX_PHOTOS_PER_GARMENT} temporary photos per garment.`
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
        setPhotoError(err instanceof Error ? err.message : 'Invalid image file.');
      }
    }
    if (added.length > 0) {
      const sampledHex = await sampleDominantColorFromPhotoUrl(added[0].objectUrl);
      setDraft((prev) => ({
        ...prev,
        tempPhotos: [...prev.tempPhotos, ...added],
        mainColorHex:
          sampledHex && prev.tempPhotos.length === 0 ? sampledHex : prev.mainColorHex,
      }));
    }
  };

  const handleRemoveTempPhoto = (photoId: string) => {
    const target = draft.tempPhotos.find((p) => p.id === photoId);
    if (target) {
      revokeGarmentPhotoUrls([{ tempPhotos: [target] }]);
    }
    setDraft((prev) => ({
      ...prev,
      tempPhotos: prev.tempPhotos.filter((p) => p.id !== photoId),
    }));
  };

  const handleAnalyzePhotos = async () => {
    setAiAnalyzeNotice(null);
    if (!profile.aiProcessingConsent) {
      setAiAnalyzeNotice(
        isEn
          ? 'Please confirm explicit AI photo processing consent before sending temporary photos to Google Gemini.'
          : 'Por favor, confirme o consentimento explícito de processamento por IA antes de enviar fotografias temporárias ao Google Gemini.',
      );
      return;
    }
    if (!firebaseUser) {
      setAiAnalyzeNotice(
        isEn
          ? 'Live Google Gemini vision analysis requires Firebase Google sign-in. In Demo mode, fill in or edit garment metadata manually.'
          : 'A análise visual em direto com Google Gemini requer início de sessão com Google (Firebase). Em modo Demonstração, preencha ou edite os campos manualmente.',
      );
      return;
    }
    const analyzable = draft.tempPhotos.filter((p) => Boolean(p.transientDataUrl));
    if (analyzable.length === 0) {
      setAiAnalyzeNotice(
        isEn
          ? 'Upload at least one local photograph (JPEG, PNG, or WEBP) before running AI analysis.'
          : 'Carregue pelo menos uma fotografia local (JPEG, PNG ou WEBP) antes de executar a análise por IA.',
      );
      return;
    }

    setAnalyzingPhoto(true);
    try {
      const result = await analyzeGarmentWithAi({
        photos: analyzable.map((p) => ({
          dataUrl: p.transientDataUrl!,
          angle: p.angle,
        })),
        notes: draft.comments,
        aiProcessingConsent: profile.aiProcessingConsent,
        language,
      });

      const validCategory = SOURCE_CATEGORIES.includes(result.category as GarmentCategory)
        ? (result.category as GarmentCategory)
        : draft.category;
      const validFabric = FABRIC_TYPES.includes(result.estimatedFabricType as FabricType)
        ? (result.estimatedFabricType as FabricType)
        : 'unknown';
      const validThickness: FabricThickness =
        result.estimatedThickness === 'light' ||
        result.estimatedThickness === 'medium' ||
        result.estimatedThickness === 'heavy'
          ? result.estimatedThickness
          : draft.thickness;
      const validStretch = STRETCHES.includes(result.estimatedStretch as StretchLevel)
        ? (result.estimatedStretch as StretchLevel)
        : draft.stretch;

      setDraft((prev) => ({
        ...prev,
        name: prev.name.trim() || result.suggestedName || prev.name,
        category: validCategory,
        mainColor: result.mainColor || prev.mainColor,
        mainColorHex: /^#[0-9A-Fa-f]{6}$/.test(result.mainColorHex)
          ? result.mainColorHex
          : prev.mainColorHex,
        fabricType: validFabric,
        composition:
          prev.compositionConfirmed && prev.composition
            ? prev.composition
            : result.suggestedComposition || (isEn ? 'Unknown' : 'Desconhecida'),
        thickness: validThickness,
        stretch: validStretch,
        texture: result.textureDescription || prev.texture,
        provenance: 'ai_estimated',
        aiAnalysis: {
          silhouette: result.silhouette,
          visibleConstruction: result.visibleConstruction ?? [],
          detectedFastenings: result.detectedFastenings ?? [],
          reusableSections: result.reusableSections ?? [],
          missingMeasurements: result.missingMeasurements ?? [],
          confidenceNote: result.confidenceNote,
          analyzedAt: new Date().toISOString(),
        },
      }));
      recordLocalCreditUsage(1, isEn ? 'Temporary photo AI analysis' : 'Análise IA de fotografia temporária');
      setAiAnalyzeNotice(
        isEn
          ? 'AI visual observations applied (marked as AI-estimated). Physical measurements must still be entered in centimeters.'
          : 'Observações visuais de IA aplicadas (marcadas como estimadas por IA). As medições físicas continuam a ter de ser introduzidas em centímetros.',
      );
    } catch (err) {
      setAiAnalyzeNotice(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setAnalyzingPhoto(false);
    }
  };

  const handleSaveSourceGarment = (e: React.FormEvent) => {
    e.preventDefault();
    const garmentId = draft.id || `src_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const lengthCm = parseOptionalNumber(draft.lengthCm);
    const widthCm = parseOptionalNumber(draft.widthCm);
    const waistCm = parseOptionalNumber(draft.waistCm);
    const chestCm = parseOptionalNumber(draft.chestCm);
    const hasPhysicalDims = Boolean(lengthCm && widthCm);
    const provenance: SessionSourceGarment['provenance'] = hasPhysicalDims
      ? 'physically_measured'
      : draft.provenance === 'ai_estimated'
        ? 'ai_estimated'
        : 'user_confirmed';

    const garmentName =
      draft.name.trim() || `${t.categories[draft.category]} (${draft.mainColor || '#'})`;

    const panels = decomposeGarmentPanels({
      garmentId,
      garmentName,
      category: draft.category,
      commercialSize: draft.commercialSize,
      fabricType: draft.fabricType,
      mainColor: draft.mainColor || (isEn ? 'Neutral' : 'Neutro'),
      mainColorHex: draft.mainColorHex || '#243B5A',
      stretch: draft.stretch,
      condition: draft.condition,
      lengthCm,
      widthCm,
      provenance,
      language,
    });
    const summary = summarizeGarmentRecovery(panels);

    const nextGarment: SessionSourceGarment = {
      id: garmentId,
      name: garmentName,
      category: draft.category,
      commercialSize: draft.commercialSize,
      mainColor: draft.mainColor || (isEn ? 'Neutral' : 'Neutro'),
      mainColorHex: draft.mainColorHex || '#243B5A',
      secondaryColors: [],
      condition: draft.condition,
      visibleDamage: draft.visibleDamage.trim() || (isEn ? 'None reported' : 'Sem danos reportados'),
      stains: draft.stains.trim() || (isEn ? 'None' : 'Nenhuma'),
      existingModifications: draft.existingModifications.trim() || (isEn ? 'None' : 'Nenhuma'),
      comments: draft.comments.trim(),
      fabricType: draft.fabricType,
      composition:
        draft.composition.trim() || (isEn ? 'Unknown' : 'Desconhecida'),
      compositionConfirmed: draft.compositionConfirmed,
      thickness: draft.thickness,
      weightGsm: parseOptionalNumber(draft.weightGsm),
      texture: draft.texture.trim(),
      stretch: draft.stretch,
      tempPhotos: draft.tempPhotos,
      measurements: {
        lengthCm,
        widthCm,
        waistCm,
        chestCm,
        provenance,
      },
      aiAnalysis: draft.aiAnalysis,
      recoveredPanels: panels,
      ...summary,
      disassemblyConfirmed: false,
      provenance,
    };

    upsertSessionSourceGarment(nextGarment);
    setShowAddForm(false);
    setDraft(createEmptyDraft(language));
  };

  // ==================== STEP 2 HANDLERS ====================
  const handleUpdateGarmentFlatMeasurements = (
    g: SessionSourceGarment,
    field: 'lengthCm' | 'widthCm' | 'waistCm' | 'chestCm',
    rawVal: string,
  ) => {
    const num = parseOptionalNumber(rawVal);
    const nextMeas = {
      ...g.measurements,
      [field]: num,
      provenance:
        (field === 'lengthCm' ? num : g.measurements.lengthCm) &&
        (field === 'widthCm' ? num : g.measurements.widthCm)
          ? ('physically_measured' as const)
          : g.measurements.provenance,
    };
    const nextPanels = decomposeGarmentPanels({
      garmentId: g.id,
      garmentName: g.name,
      category: g.category,
      commercialSize: g.commercialSize,
      fabricType: g.fabricType,
      mainColor: g.mainColor,
      mainColorHex: g.mainColorHex,
      stretch: g.stretch,
      condition: g.condition,
      lengthCm: nextMeas.lengthCm,
      widthCm: nextMeas.widthCm,
      provenance: nextMeas.provenance,
      language,
    });
    const summary = summarizeGarmentRecovery(nextPanels);
    upsertSessionSourceGarment({
      ...g,
      measurements: nextMeas,
      recoveredPanels: nextPanels,
      provenance: nextMeas.provenance,
      ...summary,
    });
  };

  const handleSavePanelEdit = () => {
    if (!editingPanel) return;
    const lengthCm = Math.max(5, Number(editingPanel.lengthCm) || 10);
    const widthCm = Math.max(5, Number(editingPanel.widthCm) || 10);
    const damagePercent = Math.min(95, Math.max(0, Number(editingPanel.damagePercent) || 0));
    updateSessionGarmentPanel(editingPanel.garmentId, editingPanel.panelId, {
      lengthCm,
      widthCm,
      damagePercent,
      provenance: 'physically_measured',
      confirmedDisassembled: true,
    });
    setEditingPanel(null);
  };

  // ==================== STEP 3 HANDLERS ====================
  const handleSelectTargetCategory = (cat: TargetGarmentCategory) => {
    const nextCuts = getCutsForCategory(cat);
    const keepAiRecommend = session.brief.targetCutId === AI_RECOMMEND_CUT_ID;
    const nextCutId = keepAiRecommend
      ? AI_RECOMMEND_CUT_ID
      : nextCuts[0]?.id ?? AI_RECOMMEND_CUT_ID;
    updateSessionBrief({
      targetCategory: cat,
      targetCutId: nextCutId,
      targetCutLabel: getCutLabel(cat, nextCutId, language),
    });
  };

  const handleSelectCut = (cutId: string) => {
    updateSessionBrief({
      targetCutId: cutId,
      targetCutLabel: getCutLabel(session.brief.targetCategory, cutId, language),
    });
  };

  const handleToggleStyle = (style: FashionStyle) => {
    const exists = session.brief.styles.includes(style);
    const nextStyles = exists
      ? session.brief.styles.length > 1
        ? session.brief.styles.filter((s) => s !== style)
        : session.brief.styles
      : [...session.brief.styles, style];
    updateSessionBrief({ styles: nextStyles });
  };

  const handleGenerateLocalEngine = async () => {
    setGenerationError(null);
    if (session.sourceGarments.length === 0) {
      setGenerationError(
        isEn
          ? 'Add at least one source garment (or load the 4 demo garments in Step 1) first.'
          : 'Adicione pelo menos uma peça de origem (ou carregue as 4 peças de exemplo no Passo 1) primeiro.',
      );
      return;
    }

    setGenerating(true);
    try {
      const nextSeed = localVariationSeed;
      const localProposals = generateLocalCreativeProposals({
        garments: session.sourceGarments,
        brief: session.brief,
        bodyMeasurements: session.bodyMeasurements,
        finalGarmentMeasurements: session.finalGarmentMeasurements,
        language,
        variationIndex: nextSeed,
      });

      // Render photorealistic studio garment photographs for ALL 3 proposals 100% offline in the browser,
      // directly draping the user's uploaded garment photos (or woven textile textures) onto real studio folds.
      const renderedProposals = await Promise.all(
        localProposals.map(async (proposal, idx): Promise<FashionConcept> => {
          try {
            const visual = await renderRealisticProposalPhoto({
              concept: proposal,
              proposalIndex: idx,
              garments: session.sourceGarments,
              variationSeed: nextSeed,
            });
            const note =
              visual.usedRealPhotosCount > 0
                ? isEn
                  ? `Realistic studio composite using ${visual.usedRealPhotosCount} of your uploaded garment photo(s) mapped onto real studio drapery (100% offline).`
                  : `Fotomontagem realista de estúdio com ${visual.usedRealPhotosCount} foto(s) real(is) das peças que carregou aplicadas em drapeado real (100% offline).`
                : isEn
                  ? 'Realistic studio composite using woven textile textures matched to your source garments (upload garment photos in Step 1 to drape your real prints & fabrics).'
                  : 'Fotomontagem realista de estúdio com texturas têxteis fiéis às suas peças (carregue fotos das roupas no Passo 1 para aplicar os seus padrões e tecidos reais).';

            return {
              ...proposal,
              previewImageUrl: visual.dataUrl,
              visualKind: 'local_realistic',
              visualSourceNote: note,
            };
          } catch {
            return proposal;
          }
        }),
      );

      setLocalVariationSeed((prev) => prev + 1);
      setSessionProposals(renderedProposals, 'local_engine');
      setActivePreviewTab('front');
      setCustomTitle(renderedProposals[0]?.name ?? '');
      setRefineNotice(null);
    } finally {
      setGenerating(false);
    }
  };

  // ==================== STEP 4 HANDLERS ====================
  const handleRefine = async () => {
    if (!selectedProposal || !refineText.trim()) return;
    setRefineNotice(null);
    const instruction = refineText.trim();
    setRefining(true);
    try {
      const { updated, changesSummary } = refineProposalLocally({
        concept: selectedProposal,
        instruction,
        garments: session.sourceGarments,
        language,
      });

      const proposalIndex = Math.max(
        0,
        session.proposals.findIndex((p) => p.id === selectedProposal.id),
      );
      let finalUpdated: FashionConcept = updated;
      try {
        const visual = await renderRealisticProposalPhoto({
          concept: updated,
          proposalIndex,
          garments: session.sourceGarments,
          variationSeed: Math.max(0, localVariationSeed - 1),
        });
        finalUpdated = {
          ...updated,
          previewImageUrl: visual.dataUrl,
          visualKind: 'local_realistic',
        };
      } catch {
        // Keep existing preview if canvas rendering fails
      }

      updateSessionProposal(finalUpdated);
      setActivePreviewTab('front');
      setRefineText('');
      setRefineNotice(changesSummary);
    } finally {
      setRefining(false);
    }
  };

  const handleDownloadPreview = () => {
    if (!selectedProposal?.previewImageUrl) return;
    const link = document.createElement('a');
    link.href = selectedProposal.previewImageUrl;
    const safeName = (customTitle || selectedProposal.name || 'atelier-reverie')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    link.download = `${safeName || 'proposta'}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAcceptAndSave = async () => {
    if (!selectedProposal) return;
    setSavingCreation(true);
    try {
      const saved = await acceptAndSaveSessionProposal({
        proposalId: selectedProposal.id,
        saveGeneratedVisualWithConsent: saveVisualConsent,
        customTitle: customTitle.trim() || selectedProposal.name,
      });
      if (saved) {
        setActiveSection('creations');
      }
    } finally {
      setSavingCreation(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header + Discard */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8C7355] font-mono">
            {isEn ? 'TEMPORARY CREATION SESSION' : 'SESSÃO TEMPORÁRIA DE CRIAÇÃO'} ·{' '}
            {session.sourceGarments.length}{' '}
            {isEn ? 'source pieces' : 'peças de origem'}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.create.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-3xl">{t.create.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {confirmDiscard ? (
            <div className="flex items-center gap-2 bg-[#F2EDE6] border border-[#E5DFD5] px-3 py-2 text-xs">
              <span className="text-[#141413]">
                {isEn ? 'Clear temporary session & photos?' : 'Limpar sessão e fotos temporárias?'}
              </span>
              <button
                type="button"
                onClick={() => {
                  discardCreationSession();
                  setConfirmDiscard(false);
                  setShowAddForm(false);
                }}
                className="px-2.5 py-1 bg-[#8C2F2B] text-white font-medium cursor-pointer"
              >
                {t.common.confirm}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="px-2.5 py-1 border border-[#E5DFD5] bg-white text-[#141413] cursor-pointer"
              >
                {t.common.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                session.hasUnsavedChanges ? setConfirmDiscard(true) : discardCreationSession()
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E5DFD5] bg-white text-xs text-[#5C564F] hover:text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.create.discardSession}</span>
            </button>
          )}
        </div>
      </div>

      {/* Persistent Photo Privacy Banner */}
      <div className="bg-white border border-[#E5DFD5] p-4 flex items-start gap-3">
        <Lock className="w-4 h-4 text-[#1B6B4A] shrink-0 mt-0.5" />
        <p className="text-xs text-[#5C564F] leading-relaxed">{t.create.privacyBanner}</p>
      </div>

      {/* 4-Step Interactive Stepper */}
      <nav aria-label="Creation steps" className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {steps.map((s) => {
          const active = session.step === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSessionStep(s.id)}
              className={`px-4 py-3 text-left text-xs border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#141413] text-[#FAF8F5] border-[#141413] font-medium'
                  : 'bg-white text-[#5C564F] border-[#E5DFD5] hover:text-[#141413] hover:bg-[#FAF8F5]'
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </nav>

      {/* ==================== STEP 1: SOURCE GARMENTS & TEMP PHOTOS ==================== */}
      {session.step === 'sources' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-2xl text-[#141413] font-normal">
                {t.create.stepSources}
              </h2>
              <p className="text-xs text-[#5C564F] mt-0.5">
                {isEn
                  ? 'Add one or more old garments or fabric remnants for this creation session only.'
                  : 'Adicione uma ou mais peças de roupa antiga ou retalhos apenas para esta sessão de criação.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadDemoSessionGarments}
                className="px-4 py-2.5 border border-[#141413] bg-white text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] cursor-pointer"
              >
                {t.create.loadDemoPack}
              </button>
              <button
                type="button"
                onClick={handleOpenNewForm}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.create.addSourceGarment}</span>
              </button>
            </div>
          </div>

          {/* Add / Edit Source Garment Form */}
          {showAddForm && (
            <form
              onSubmit={handleSaveSourceGarment}
              className="bg-white border border-[#141413] p-6 space-y-6"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#E5DFD5]">
                <h3 className="font-editorial text-xl text-[#141413]">
                  {draft.id
                    ? isEn
                      ? 'Edit Temporary Source Garment'
                      : 'Editar Peça de Origem Temporária'
                    : t.create.addSourceGarment}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="text-xs text-[#5C564F] hover:text-[#141413] cursor-pointer"
                >
                  {t.common.close}
                </button>
              </div>

              {/* Multi-angle Temporary Photo Upload */}
              <div className="space-y-3 bg-[#FAF8F5] border border-[#E5DFD5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#141413]">
                      {isEn
                        ? 'Temporary Session Photographs (Memory-Only, max 6)'
                        : 'Fotografias Temporárias da Sessão (Apenas Memória, máx. 6)'}
                    </p>
                    <p className="text-xs text-[#5C564F]">
                      {isEn
                        ? 'JPEG, PNG or WEBP up to 8 MB. Revoked automatically when discarded or accepted.'
                        : 'JPEG, PNG ou WEBP até 8 MB. Removidas automaticamente ao descartar ou guardar a criação.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={isEn ? 'Photo angle' : 'Ângulo da fotografia'}
                      value={selectedAngle}
                      onChange={(e) => setSelectedAngle(e.target.value as PhotoAngle)}
                      className="border border-[#E5DFD5] bg-white px-2.5 py-2 text-xs text-[#141413]"
                    >
                      {PHOTO_ANGLES.map((a) => (
                        <option key={a.id} value={a.id}>
                          {isEn ? a.labelEn : a.labelPt}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Upload Photos' : 'Carregar Fotos'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(e) => void handleUploadTempPhotos(e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {photoError && (
                  <p className="text-xs text-[#8C2F2B] font-medium">{photoError}</p>
                )}

                {draft.tempPhotos.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
                    {draft.tempPhotos.map((p) => (
                      <div key={p.id} className="relative border border-[#E5DFD5] bg-white">
                        <img
                          src={p.objectUrl}
                          alt={p.caption || p.angle}
                          className="w-full h-20 object-cover"
                        />
                        <div className="px-1.5 py-1 flex items-center justify-between text-[10px] text-[#5C564F]">
                          <span className="truncate">{p.angle}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTempPhoto(p.id)}
                            aria-label={t.common.delete}
                            className="text-[#8C2F2B] hover:underline cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Explicit AI Photo Consent Gate */}
                <div className="pt-3 border-t border-[#E5DFD5] space-y-2.5">
                  <p className="text-xs font-medium text-[#141413]">{t.create.aiConsentTitle}</p>
                  <label className="flex items-start gap-2.5 text-xs text-[#5C564F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profile.aiProcessingConsent}
                      onChange={() => {
                        if (!profile.aiProcessingConsent) {
                          void grantAiProcessingConsent();
                        }
                      }}
                      className="mt-0.5 accent-[#141413]"
                    />
                    <span>{t.create.aiConsentLabel}</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={analyzingPhoto}
                      onClick={() => void handleAnalyzePhotos()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#141413] bg-white text-xs font-medium text-[#141413] hover:bg-[#F2EDE6] disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#8C7355]" />
                      <span>
                        {analyzingPhoto ? t.create.aiAnalyzing : t.create.aiAnalyzeBtn}
                      </span>
                    </button>
                    {aiAnalyzeNotice && (
                      <span className="text-xs text-[#5C564F]">{aiAnalyzeNotice}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Core Garment Identification Fields */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="text-[#5C564F]">{isEn ? 'Garment Name' : 'Nome da Peça'}</span>
                  <input
                    type="text"
                    required
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder={isEn ? 'e.g. Vintage Indigo Jeans' : 'ex.: Calças de Ganga Índigo'}
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[#5C564F]">{isEn ? 'Category' : 'Categoria'}</span>
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({ ...draft, category: e.target.value as GarmentCategory })
                    }
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  >
                    {SOURCE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t.categories[c]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#5C564F]">
                    {isEn ? 'Commercial Size (ref. only)' : 'Tamanho Comercial (ref.)'}
                  </span>
                  <select
                    value={draft.commercialSize}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        commercialSize: e.target.value as SessionSourceGarment['commercialSize'],
                      })
                    }
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  >
                    {SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <span className="text-[#5C564F]">{isEn ? 'Primary Color' : 'Cor Principal'}</span>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={draft.mainColorHex}
                      onChange={(e) => setDraft({ ...draft, mainColorHex: e.target.value })}
                      className="w-10 h-9 border border-[#E5DFD5] bg-white p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={draft.mainColor}
                      onChange={(e) => setDraft({ ...draft, mainColor: e.target.value })}
                      className="flex-1 min-w-0 border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                    />
                  </div>
                </div>

                <label className="space-y-1">
                  <span className="text-[#5C564F]">{isEn ? 'Fabric Type' : 'Tipo de Tecido'}</span>
                  <select
                    value={draft.fabricType}
                    onChange={(e) =>
                      setDraft({ ...draft, fabricType: e.target.value as FabricType })
                    }
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  >
                    {FABRIC_TYPES.map((f) => (
                      <option key={f} value={f}>
                        {t.fabrics[f]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[#5C564F]">
                    {isEn
                      ? 'Fiber Composition (leave Unknown if label is missing)'
                      : 'Composição Têxtil (mantenha Desconhecida se sem etiqueta)'}
                  </span>
                  <input
                    type="text"
                    value={draft.composition}
                    onChange={(e) => setDraft({ ...draft, composition: e.target.value })}
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  />
                </label>

                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.compositionConfirmed}
                    onChange={(e) =>
                      setDraft({ ...draft, compositionConfirmed: e.target.checked })
                    }
                    className="accent-[#141413]"
                  />
                  <span className="text-[#141413]">
                    {isEn ? 'Confirmed on care label' : 'Confirmada na etiqueta'}
                  </span>
                </label>

                <label className="space-y-1">
                  <span className="text-[#5C564F]">{isEn ? 'Thickness' : 'Espessura'}</span>
                  <select
                    value={draft.thickness}
                    onChange={(e) =>
                      setDraft({ ...draft, thickness: e.target.value as FabricThickness })
                    }
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  >
                    <option value="light">{isEn ? 'Light' : 'Leve'}</option>
                    <option value="medium">{isEn ? 'Medium' : 'Média'}</option>
                    <option value="heavy">{isEn ? 'Heavy' : 'Pesada'}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#5C564F]">{isEn ? 'Stretch' : 'Elasticidade'}</span>
                  <select
                    value={draft.stretch}
                    onChange={(e) =>
                      setDraft({ ...draft, stretch: e.target.value as StretchLevel })
                    }
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  >
                    {STRETCHES.map((s) => (
                      <option key={s} value={s}>
                        {t.stretchLevels[s]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#5C564F]">{isEn ? 'Condition' : 'Estado'}</span>
                  <select
                    value={draft.condition}
                    onChange={(e) =>
                      setDraft({ ...draft, condition: e.target.value as GarmentCondition })
                    }
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {t.conditions[c]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#5C564F]">
                    {isEn ? 'Weight GSM (optional)' : 'Gramagem GSM (opcional)'}
                  </span>
                  <input
                    type="number"
                    min={40}
                    max={900}
                    value={draft.weightGsm}
                    onChange={(e) => setDraft({ ...draft, weightGsm: e.target.value })}
                    placeholder="280"
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white font-mono"
                  />
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[#5C564F]">
                    {isEn ? 'Visible Damage / Wear' : 'Danos Visíveis / Desgaste'}
                  </span>
                  <input
                    type="text"
                    value={draft.visibleDamage}
                    onChange={(e) => setDraft({ ...draft, visibleDamage: e.target.value })}
                    placeholder={
                      isEn ? 'e.g. Frayed lower hem (5 cm)' : 'ex.: Desgaste na bainha inferior (5 cm)'
                    }
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  />
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[#5C564F]">
                    {isEn ? 'Texture / Notes' : 'Textura / Comentários'}
                  </span>
                  <input
                    type="text"
                    value={draft.comments}
                    onChange={(e) => setDraft({ ...draft, comments: e.target.value })}
                    placeholder={
                      isEn ? 'Stains, existing alterations, trim notes...' : 'Manchas, arranjos anteriores, notas...'
                    }
                    className="w-full border border-[#E5DFD5] px-3 py-2 text-[#141413] bg-white"
                  />
                </label>
              </div>

              {/* Optional Flat Physical Dimensions right in Step 1 */}
              <div className="pt-3 border-t border-[#E5DFD5] space-y-2">
                <p className="text-xs font-medium text-[#141413]">
                  {isEn
                    ? 'Optional Flat Garment Measurements (cm) — recommended for accurate recovery'
                    : 'Medidas Planas da Peça de Origem (cm, opcional aqui — recomendadas)'}
                </p>
                <p className="text-[11px] text-[#8C7355]">{t.create.commercialSizeWarning}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-[#5C564F]">{isEn ? 'Length (cm)' : 'Comprimento (cm)'}</span>
                    <input
                      type="number"
                      min={10}
                      max={250}
                      value={draft.lengthCm}
                      onChange={(e) => setDraft({ ...draft, lengthCm: e.target.value })}
                      className="w-full border border-[#E5DFD5] px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#5C564F]">{isEn ? 'Width (cm)' : 'Largura (cm)'}</span>
                    <input
                      type="number"
                      min={10}
                      max={250}
                      value={draft.widthCm}
                      onChange={(e) => setDraft({ ...draft, widthCm: e.target.value })}
                      className="w-full border border-[#E5DFD5] px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#5C564F]">{isEn ? 'Waist (cm)' : 'Cintura (cm)'}</span>
                    <input
                      type="number"
                      min={30}
                      max={180}
                      value={draft.waistCm}
                      onChange={(e) => setDraft({ ...draft, waistCm: e.target.value })}
                      className="w-full border border-[#E5DFD5] px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#5C564F]">{isEn ? 'Chest (cm)' : 'Peito (cm)'}</span>
                    <input
                      type="number"
                      min={40}
                      max={180}
                      value={draft.chestCm}
                      onChange={(e) => setDraft({ ...draft, chestCm: e.target.value })}
                      className="w-full border border-[#E5DFD5] px-3 py-2 font-mono"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 border border-[#E5DFD5] text-xs text-[#5C564F] hover:text-[#141413] cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
                >
                  {isEn ? 'Add to Active Session' : 'Adicionar à Sessão Ativa'}
                </button>
              </div>
            </form>
          )}

          {/* Session Source Garments List */}
          {session.sourceGarments.length === 0 ? (
            <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
              <p className="font-editorial text-2xl text-[#141413]">
                {isEn
                  ? 'No source garments in this session yet'
                  : 'Ainda sem peças de origem nesta sessão'}
              </p>
              <p className="text-xs text-[#5C564F] max-w-lg mx-auto leading-relaxed">
                {isEn
                  ? 'Add your own clothes with temporary memory-only photos, or load our 4 labelled demonstration garments to test the complete upcycling pipeline.'
                  : 'Adicione as suas peças com fotografias temporárias em memória ou carregue o conjunto de 4 peças de exemplo para testar todo o fluxo de criação.'}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleOpenNewForm}
                  className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
                >
                  {t.create.addSourceGarment}
                </button>
                <button
                  type="button"
                  onClick={loadDemoSessionGarments}
                  className="px-5 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] cursor-pointer"
                >
                  {t.create.loadDemoPack}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {session.sourceGarments.map((g) => (
                <div key={g.id} className="bg-white border border-[#E5DFD5] flex overflow-hidden">
                  <div className="w-32 shrink-0 bg-[#F2EDE6]">
                    <StudioImage
                      src={g.tempPhotos[0]?.objectUrl}
                      alt={g.name}
                      swatchHex={g.mainColorHex}
                      fallbackTitle={t.categories[g.category]}
                      className="w-full h-full object-cover min-h-[140px]"
                    />
                  </div>
                  <div className="p-4 flex-1 min-w-0 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-medium text-[#141413] truncate">{g.name}</h3>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 border border-[#E5DFD5] text-[#5C564F] shrink-0">
                          {t.provenance[g.provenance]}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C564F]">
                        {t.categories[g.category]} · {t.fabrics[g.fabricType]} ·{' '}
                        {g.commercialSize}
                      </p>
                      <p className="text-[11px] text-[#5C564F] truncate">
                        {g.composition} ({g.tempPhotos.length}{' '}
                        {isEn ? 'temp photo(s)' : 'foto(s) temp.'})
                      </p>
                      <p className="text-[11px] font-mono text-[#141413] tabular-nums">
                        {g.recoveredPanels.length} {isEn ? 'panels' : 'painéis'} ·{' '}
                        {cm2ToM2(g.usableCuttingAreaCm2).toFixed(2)} m²{' '}
                        {isEn ? 'usable' : 'úteis'}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F2EDE6]">
                      <button
                        type="button"
                        onClick={() => handleEditGarment(g)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{t.common.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSessionSourceGarment(g.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E5DFD5] text-xs text-[#8C2F2B] hover:bg-[#FAF8F5] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{t.common.delete}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={session.sourceGarments.length === 0}
              onClick={() => setSessionStep('measurements')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-40 cursor-pointer"
            >
              <span>{t.create.stepMeasurements}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 2: 4 DISTINCT MEASUREMENT GROUPS ==================== */}
      {session.step === 'measurements' && (
        <div className="space-y-8">
          <div className="bg-[#F2EDE6] border border-[#E5DFD5] p-4 flex items-start gap-3 text-xs text-[#5C564F]">
            <Ruler className="w-4 h-4 text-[#8C7355] shrink-0 mt-0.5" />
            <span>
              {t.create.commercialSizeWarning} {t.patterns.bodyVsGarmentNotice}
            </span>
          </div>

          {/* Group A: Source Garment Flat Measurements */}
          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <h2 className="font-editorial text-xl text-[#141413] font-normal">
              {t.create.measGroup1Title}
            </h2>
            {session.sourceGarments.length === 0 ? (
              <p className="text-xs text-[#5C564F]">
                {isEn ? 'Add source garments in Step 1 first.' : 'Adicione peças de origem no Passo 1 primeiro.'}
              </p>
            ) : (
              <div className="space-y-4">
                {session.sourceGarments.map((g) => (
                  <div
                    key={g.id}
                    className="border border-[#E5DFD5] p-4 grid sm:grid-cols-6 gap-3 items-end text-xs"
                  >
                    <div className="sm:col-span-2">
                      <p className="font-medium text-[#141413]">{g.name}</p>
                      <p className="text-[11px] text-[#5C564F]">
                        {t.provenance[g.measurements.provenance]} · {g.commercialSize}
                      </p>
                    </div>
                    <label className="space-y-1">
                      <span className="text-[#5C564F]">{isEn ? 'Length (cm)' : 'Comp. (cm)'}</span>
                      <input
                        type="number"
                        value={g.measurements.lengthCm ?? ''}
                        onChange={(e) =>
                          handleUpdateGarmentFlatMeasurements(g, 'lengthCm', e.target.value)
                        }
                        className="w-full border border-[#E5DFD5] px-2.5 py-1.5 font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#5C564F]">{isEn ? 'Width (cm)' : 'Largura (cm)'}</span>
                      <input
                        type="number"
                        value={g.measurements.widthCm ?? ''}
                        onChange={(e) =>
                          handleUpdateGarmentFlatMeasurements(g, 'widthCm', e.target.value)
                        }
                        className="w-full border border-[#E5DFD5] px-2.5 py-1.5 font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#5C564F]">{isEn ? 'Waist (cm)' : 'Cintura (cm)'}</span>
                      <input
                        type="number"
                        value={g.measurements.waistCm ?? ''}
                        onChange={(e) =>
                          handleUpdateGarmentFlatMeasurements(g, 'waistCm', e.target.value)
                        }
                        className="w-full border border-[#E5DFD5] px-2.5 py-1.5 font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#5C564F]">{isEn ? 'Chest (cm)' : 'Peito (cm)'}</span>
                      <input
                        type="number"
                        value={g.measurements.chestCm ?? ''}
                        onChange={(e) =>
                          handleUpdateGarmentFlatMeasurements(g, 'chestCm', e.target.value)
                        }
                        className="w-full border border-[#E5DFD5] px-2.5 py-1.5 font-mono"
                      />
                    </label>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Group B: Recovered Fabric Panels (cm) */}
          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl text-[#141413] font-normal">
                {t.create.measGroup2Title}
              </h2>
              <span className="text-xs font-mono text-[#5C564F] tabular-nums">
                {isEn ? 'Confirmed measured area:' : 'Área medida confirmada:'}{' '}
                <strong className="text-[#141413]">
                  {cm2ToM2(
                    session.sourceGarments.reduce((s, g) => s + g.confirmedRecoveredAreaCm2, 0),
                  ).toFixed(2)}{' '}
                  m²
                </strong>
              </span>
            </div>

            <div className="space-y-5">
              {session.sourceGarments.map((g) => (
                <div key={g.id} className="border border-[#E5DFD5] overflow-hidden">
                  <div className="bg-[#FAF8F5] px-4 py-2.5 border-b border-[#E5DFD5] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#141413]">
                      {g.name} ({t.fabrics[g.fabricType]})
                    </span>
                    <span className="font-mono text-[#5C564F] tabular-nums">
                      {isEn ? 'Gross' : 'Bruta'}: {cm2ToM2(g.originalAreaCm2).toFixed(2)} m² ·{' '}
                      {isEn ? 'Usable' : 'Útil'}: {cm2ToM2(g.usableCuttingAreaCm2).toFixed(2)} m²
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-[#F2EDE6] text-[#5C564F]">
                          <th className="py-2 px-4 font-normal">{isEn ? 'Panel' : 'Painel'}</th>
                          <th className="py-2 px-3 font-normal">{isEn ? 'Dimensions' : 'Dimensões'}</th>
                          <th className="py-2 px-3 font-normal">{isEn ? 'Damage' : 'Dano'}</th>
                          <th className="py-2 px-3 font-normal">{isEn ? 'Usable' : 'Área Útil'}</th>
                          <th className="py-2 px-3 font-normal">{isEn ? 'Provenance' : 'Origem'}</th>
                          <th className="py-2 px-4 text-right font-normal">{t.common.edit}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2EDE6]">
                        {g.recoveredPanels.map((panel) => {
                          const isEditing =
                            editingPanel?.garmentId === g.id &&
                            editingPanel?.panelId === panel.id;
                          return (
                            <tr key={panel.id}>
                              <td className="py-2.5 px-4 font-medium text-[#141413]">
                                {panel.name}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums">
                                {isEditing ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      value={editingPanel.lengthCm}
                                      onChange={(e) =>
                                        setEditingPanel({
                                          ...editingPanel,
                                          lengthCm: e.target.value,
                                        })
                                      }
                                      className="w-16 border border-[#141413] px-1.5 py-1"
                                    />
                                    <span>×</span>
                                    <input
                                      type="number"
                                      value={editingPanel.widthCm}
                                      onChange={(e) =>
                                        setEditingPanel({
                                          ...editingPanel,
                                          widthCm: e.target.value,
                                        })
                                      }
                                      className="w-16 border border-[#141413] px-1.5 py-1"
                                    />
                                  </div>
                                ) : (
                                  `${panel.lengthCm} × ${panel.widthCm} cm`
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums">
                                {isEditing ? (
                                  <input
                                    type="number"
                                    min={0}
                                    max={95}
                                    value={editingPanel.damagePercent}
                                    onChange={(e) =>
                                      setEditingPanel({
                                        ...editingPanel,
                                        damagePercent: e.target.value,
                                      })
                                    }
                                    className="w-14 border border-[#141413] px-1.5 py-1"
                                  />
                                ) : (
                                  `${panel.damagePercent}%`
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums">
                                {cm2ToM2(panel.usableAreaCm2).toFixed(3)} m²
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`font-mono text-[10px] px-1.5 py-0.5 border ${
                                    panel.provenance === 'physically_measured'
                                      ? 'border-[#1B6B4A] text-[#1B6B4A]'
                                      : 'border-[#B86E1A] text-[#B86E1A]'
                                  }`}
                                >
                                  {t.provenance[panel.provenance]}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                {isEditing ? (
                                  <div className="inline-flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleSavePanelEdit}
                                      className="px-2 py-1 bg-[#141413] text-white cursor-pointer"
                                    >
                                      {t.common.save}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingPanel(null)}
                                      className="px-2 py-1 border border-[#E5DFD5] cursor-pointer"
                                    >
                                      {t.common.cancel}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingPanel({
                                        garmentId: g.id,
                                        panelId: panel.id,
                                        lengthCm: String(panel.lengthCm),
                                        widthCm: String(panel.widthCm),
                                        damagePercent: String(panel.damagePercent),
                                      })
                                    }
                                    className="underline text-[#141413] hover:text-[#8C7355] cursor-pointer"
                                  >
                                    {isEn ? 'Measure (cm)' : 'Medir (cm)'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Group C & Group D side by side */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Group C: Body Measurements (session-only unless opted in) */}
            <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
              <h2 className="font-editorial text-xl text-[#141413] font-normal">
                {t.create.measGroup3Title}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {(
                  [
                    ['bustCm', isEn ? 'Bust (cm)' : 'Busto (cm)'],
                    ['waistCm', isEn ? 'Waist (cm)' : 'Cintura (cm)'],
                    ['hipsCm', isEn ? 'Hips (cm)' : 'Anca (cm)'],
                    ['shoulderWidthCm', isEn ? 'Shoulders (cm)' : 'Ombros (cm)'],
                    ['heightCm', isEn ? 'Height (cm)' : 'Altura (cm)'],
                    ['armLengthCm', isEn ? 'Arm (cm)' : 'Braço (cm)'],
                    ['inseamCm', isEn ? 'Inseam (cm)' : 'Entrepernas (cm)'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="space-y-1">
                    <span className="text-[#5C564F]">{label}</span>
                    <input
                      type="number"
                      value={session.bodyMeasurements[key] ?? ''}
                      onChange={(e) =>
                        updateSessionBodyMeasurements({
                          ...session.bodyMeasurements,
                          [key]: parseOptionalNumber(e.target.value),
                          provenance: 'user_confirmed',
                        })
                      }
                      className="w-full border border-[#E5DFD5] px-2.5 py-2 font-mono"
                    />
                  </label>
                ))}
                <label className="space-y-1">
                  <span className="text-[#5C564F]">{isEn ? 'Wearing Ease' : 'Folga'}</span>
                  <select
                    value={session.bodyMeasurements.easePreference}
                    onChange={(e) =>
                      updateSessionBodyMeasurements({
                        ...session.bodyMeasurements,
                        easePreference: e.target.value as 'close' | 'standard' | 'relaxed',
                      })
                    }
                    className="w-full border border-[#E5DFD5] px-2.5 py-2 bg-white"
                  >
                    <option value="close">{isEn ? 'Close (+2 cm)' : 'Justa (+2 cm)'}</option>
                    <option value="standard">{isEn ? 'Standard (+4 cm)' : 'Padrão (+4 cm)'}</option>
                    <option value="relaxed">{isEn ? 'Relaxed (+8 cm)' : 'Ampla (+8 cm)'}</option>
                  </select>
                </label>
              </div>
              <label className="flex items-start gap-2.5 pt-2 text-xs text-[#5C564F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={session.saveBodyToProfile}
                  onChange={(e) => setSessionSaveBodyToProfile(e.target.checked)}
                  className="mt-0.5 accent-[#141413]"
                />
                <span>{t.create.saveBodyToProfileLabel}</span>
              </label>
            </section>

            {/* Group D: Final Target Garment Measurements */}
            <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
              <h2 className="font-editorial text-xl text-[#141413] font-normal">
                {t.create.measGroup4Title}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {(
                  [
                    ['targetLengthCm', isEn ? 'Garment Length (cm)' : 'Comp. Final (cm)'],
                    ['targetWaistCm', isEn ? 'Garment Waist (cm)' : 'Cintura Peça (cm)'],
                    ['targetBustOrChestCm', isEn ? 'Bust/Chest (cm)' : 'Peito Peça (cm)'],
                    ['targetHipCm', isEn ? 'Garment Hip (cm)' : 'Anca Peça (cm)'],
                    ['targetSleeveLengthCm', isEn ? 'Sleeve (cm)' : 'Manga (cm)'],
                    ['targetInseamCm', isEn ? 'Inseam (cm)' : 'Entrepernas (cm)'],
                    ['targetHemWidthCm', isEn ? 'Hem Width (cm)' : 'Largura Bainha (cm)'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="space-y-1">
                    <span className="text-[#5C564F]">{label}</span>
                    <input
                      type="number"
                      value={session.finalGarmentMeasurements[key] ?? ''}
                      onChange={(e) =>
                        updateSessionFinalGarmentMeasurements({
                          ...session.finalGarmentMeasurements,
                          [key]: parseOptionalNumber(e.target.value),
                        })
                      }
                      className="w-full border border-[#E5DFD5] px-2.5 py-2 font-mono"
                    />
                  </label>
                ))}
              </div>
              <label className="block space-y-1 text-xs">
                <span className="text-[#5C564F]">
                  {isEn ? 'Fit & Proportion Notes' : 'Notas de Caimento e Proporção'}
                </span>
                <input
                  type="text"
                  value={session.finalGarmentMeasurements.fitNotes ?? ''}
                  onChange={(e) =>
                    updateSessionFinalGarmentMeasurements({
                      ...session.finalGarmentMeasurements,
                      fitNotes: e.target.value,
                    })
                  }
                  placeholder={
                    isEn ? 'e.g. Cinched waist, ankle-grazing hem...' : 'ex.: Cintura marcada, bainha midi...'
                  }
                  className="w-full border border-[#E5DFD5] px-3 py-2"
                />
              </label>
            </section>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setSessionStep('sources')}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E5DFD5] bg-white text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.common.back}</span>
            </button>
            <button
              type="button"
              onClick={() => setSessionStep('design_brief')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
            >
              <span>{t.create.stepBrief}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 3: TARGET GARMENT, DYNAMIC CUT & STYLE ==================== */}
      {session.step === 'design_brief' && (
        <div className="space-y-8">
          {/* Target Garment Category Selector */}
          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <h2 className="font-editorial text-xl text-[#141413] font-normal">
              {t.create.targetCategoryLabel}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {TARGET_CATEGORIES.map((cat) => {
                const active = session.brief.targetCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectTargetCategory(cat)}
                    className={`px-3 py-2.5 text-xs border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#141413] text-[#FAF8F5] border-[#141413] font-medium'
                        : 'bg-[#FAF8F5] text-[#141413] border-[#E5DFD5] hover:border-[#8C7355]'
                    }`}
                  >
                    {t.targetCategories[cat]}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Dynamic Category-Specific Cut Selection */}
          <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl text-[#141413] font-normal">
                {t.create.dynamicCutLabel} —{' '}
                <span className="text-[#8C7355]">
                  {t.targetCategories[session.brief.targetCategory]}
                </span>
              </h2>
              <span className="text-xs font-mono text-[#5C564F]">
                {dynamicCuts.length} {isEn ? 'category cuts' : 'cortes da categoria'}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* AI Recommend Option */}
              <button
                type="button"
                aria-pressed={session.brief.targetCutId === AI_RECOMMEND_CUT_ID}
                onClick={() => handleSelectCut(AI_RECOMMEND_CUT_ID)}
                className={`p-4 text-left border transition-colors cursor-pointer space-y-1 ${
                  session.brief.targetCutId === AI_RECOMMEND_CUT_ID
                    ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                    : 'bg-[#FAF8F5] text-[#141413] border-[#8C7355]/50 hover:border-[#141413]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-[#8C7355]" />
                  <span>{t.create.aiRecommendCutLabel}</span>
                </div>
                <p
                  className={`text-[11px] leading-relaxed ${
                    session.brief.targetCutId === AI_RECOMMEND_CUT_ID
                      ? 'text-[#C7B8A1]'
                      : 'text-[#5C564F]'
                  }`}
                >
                  {isEn
                    ? 'Adapts cut geometry automatically to your recovered fabric panel dimensions.'
                    : 'Adapta a geometria do corte automaticamente às dimensões reais dos painéis recuperados.'}
                </p>
              </button>

              {dynamicCuts.map((cut) => {
                const active = session.brief.targetCutId === cut.id;
                return (
                  <button
                    key={cut.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectCut(cut.id)}
                    className={`p-4 text-left border transition-colors cursor-pointer space-y-1 ${
                      active
                        ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                        : 'bg-white text-[#141413] border-[#E5DFD5] hover:border-[#8C7355]'
                    }`}
                  >
                    <p className="text-xs font-medium">
                      {isEn ? cut.labelEn : cut.labelPt}
                    </p>
                    <p
                      className={`text-[11px] leading-relaxed ${
                        active ? 'text-[#C7B8A1]' : 'text-[#5C564F]'
                      }`}
                    >
                      {isEn ? cut.descriptionEn : cut.descriptionPt}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Aesthetic Styles & Construction Preferences */}
          <section className="bg-white border border-[#E5DFD5] p-6 space-y-5">
            <div className="space-y-3">
              <h2 className="font-editorial text-xl text-[#141413] font-normal">
                {t.create.stylesLabel}
              </h2>
              <div className="flex flex-wrap gap-2">
                {ALL_STYLES.map((style) => {
                  const active = session.brief.styles.includes(style);
                  return (
                    <button
                      key={style}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleToggleStyle(style)}
                      className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                          : 'bg-[#FAF8F5] text-[#5C564F] border-[#E5DFD5] hover:text-[#141413]'
                      }`}
                    >
                      {t.styles[style]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-[#F2EDE6]">
              <label className="space-y-1">
                <span className="text-[#5C564F]">{isEn ? 'Length' : 'Comprimento'}</span>
                <select
                  value={session.brief.length}
                  onChange={(e) =>
                    updateSessionBrief({ length: e.target.value as DesignBrief['length'] })
                  }
                  className="w-full border border-[#E5DFD5] px-3 py-2 bg-white"
                >
                  <option value="cropped">{isEn ? 'Cropped' : 'Curto / Cropped'}</option>
                  <option value="mini">Mini</option>
                  <option value="standard">{isEn ? 'Standard' : 'Padrão'}</option>
                  <option value="midi">Midi</option>
                  <option value="maxi">Maxi / Comprido</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#5C564F]">{isEn ? 'Fit' : 'Caimento'}</span>
                <select
                  value={session.brief.fit}
                  onChange={(e) =>
                    updateSessionBrief({ fit: e.target.value as DesignBrief['fit'] })
                  }
                  className="w-full border border-[#E5DFD5] px-3 py-2 bg-white"
                >
                  <option value="fitted">{isEn ? 'Fitted' : 'Ajustado'}</option>
                  <option value="tailored">{isEn ? 'Tailored' : 'Alfaiataria'}</option>
                  <option value="structured">{isEn ? 'Structured' : 'Estruturado'}</option>
                  <option value="asymmetrical">{isEn ? 'Asymmetrical' : 'Assimétrico'}</option>
                  <option value="relaxed">{isEn ? 'Relaxed' : 'Amplo'}</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#5C564F]">{isEn ? 'Complexity' : 'Complexidade'}</span>
                <select
                  value={session.brief.complexity}
                  onChange={(e) =>
                    updateSessionBrief({
                      complexity: e.target.value as DesignBrief['complexity'],
                    })
                  }
                  className="w-full border border-[#E5DFD5] px-3 py-2 bg-white"
                >
                  <option value="simple">{isEn ? 'Simple (DIY Friendly)' : 'Simples (DIY)'}</option>
                  <option value="intermediate">{isEn ? 'Intermediate' : 'Intermédia'}</option>
                  <option value="couture">{isEn ? 'Couture / Atelier' : 'Alta-Costura / Ateliê'}</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#5C564F]">{isEn ? 'Neckline' : 'Decote'}</span>
                <input
                  type="text"
                  value={session.brief.neckline}
                  onChange={(e) => updateSessionBrief({ neckline: e.target.value })}
                  placeholder={isEn ? 'V-neck, asymmetrical lapel...' : 'Decote em V, lapela assimétrica...'}
                  className="w-full border border-[#E5DFD5] px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#5C564F]">{isEn ? 'Sleeve Type' : 'Mangas'}</span>
                <input
                  type="text"
                  value={session.brief.sleeveType}
                  onChange={(e) => updateSessionBrief({ sleeveType: e.target.value })}
                  placeholder={isEn ? 'Sleeveless, tailored long...' : 'Sem mangas, manga comprida...'}
                  className="w-full border border-[#E5DFD5] px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#5C564F]">{isEn ? 'Decorative Details' : 'Detalhes'}</span>
                <input
                  type="text"
                  value={session.brief.decorativeDetails}
                  onChange={(e) => updateSessionBrief({ decorativeDetails: e.target.value })}
                  placeholder={isEn ? 'Topstitching, metal rings...' : 'Pespontos, argolas metálicas...'}
                  className="w-full border border-[#E5DFD5] px-3 py-2"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-[#141413]">{t.create.dreamLabel}</span>
              <textarea
                rows={3}
                value={session.brief.dreamDescription}
                onChange={(e) => updateSessionBrief({ dreamDescription: e.target.value })}
                placeholder={t.create.dreamPlaceholder}
                className="w-full border border-[#E5DFD5] px-3 py-2.5 text-sm text-[#141413]"
              />
            </label>
          </section>

          {generationError && (
            <div className="bg-[#FAF0EE] border border-[#8C2F2B]/40 p-4 text-xs text-[#8C2F2B] flex items-center justify-between gap-3">
              <span>{generationError}</span>
              {!firebaseUser && (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="underline font-medium shrink-0 cursor-pointer"
                >
                  {t.auth.continueWithGoogle}
                </button>
              )}
            </div>
          )}

          {/* Action Bar: Single Clean Offline Realistic 3-Proposal Generator */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSessionStep('measurements')}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E5DFD5] bg-white text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.common.back}</span>
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerateLocalEngine()}
              className="inline-flex items-center gap-2.5 px-6 py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 cursor-pointer"
            >
              {generating ? (
                <RefreshCw className="w-4 h-4 animate-spin text-[#C7B8A1]" />
              ) : (
                <Wand2 className="w-4 h-4 text-[#C7B8A1]" />
              )}
              <span>{generating ? t.create.generating : t.create.generateLocalBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 4: 3 PROPOSALS, COMPARISON, REFINEMENT & ACCEPT ==================== */}
      {session.step === 'proposals' && (
        <div className="space-y-8">
          {session.proposals.length === 0 ? (
            <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
              <p className="font-editorial text-2xl text-[#141413]">
                {isEn ? 'No proposals generated yet' : 'Ainda sem propostas geradas'}
              </p>
              <p className="text-xs text-[#5C564F]">
                {isEn
                  ? 'Return to Step 3 to choose your target garment, dynamic cut, and generate 3 distinct proposals.'
                  : 'Regresse ao Passo 3 para escolher a peça alvo, corte dinâmico e gerar 3 propostas distintas.'}
              </p>
              <button
                type="button"
                onClick={() => setSessionStep('design_brief')}
                className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
              >
                {t.create.stepBrief}
              </button>
            </div>
          ) : (
            <>
              {/* Honest Mode & Separation Banner */}
              <div className="bg-[#F2EDE6] border border-[#E5DFD5] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5 max-w-3xl">
                  <ShieldCheck className="w-4 h-4 text-[#8C7355] shrink-0 mt-0.5" />
                  <span className="text-[#5C564F]">
                    <strong className="text-[#141413]">
                      {session.generationMode === 'local_engine'
                        ? isEn
                          ? 'BUILT-IN CREATIVE ENGINE (OFFLINE · NO EXTERNAL AI) — '
                          : 'MOTOR CRIATIVO PRÓPRIO (OFFLINE · SEM MODELOS EXTERNOS) — '
                        : session.generationMode === 'demo_example'
                          ? isEn
                            ? 'DEMONSTRATION EXAMPLE (0 credits) — '
                            : 'EXEMPLO DE DEMONSTRAÇÃO (0 créditos) — '
                          : isEn
                            ? 'LIVE GEMINI AI PROPOSALS — '
                            : 'PROPOSTAS IA GOOGLE GEMINI — '}
                    </strong>
                    {t.create.separationNotice}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleGenerateLocalEngine()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141413] text-[#FAF8F5] font-medium hover:bg-[#2B2A27] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
                    <span>{generating ? t.create.generating : t.create.regenerateVariationsBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#141413] text-[#141413] font-medium cursor-pointer"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>{t.create.compareBtn}</span>
                  </button>
                </div>
              </div>

              {/* 3 Distinct Realistic Visual Proposal Cards — ALWAYS 3 visible side-by-side on mobile & desktop */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-[#5C564F]">
                  <span className="font-medium text-[#141413]">
                    {isEn
                      ? `3 Generated Proposals — tap any option to inspect`
                      : `3 Propostas Geradas — toque em cada opção para comparar`}
                  </span>
                  <span className="font-mono text-[11px] text-[#8C7355]">
                    {session.proposals.length}/3
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 md:gap-5">
                  {session.proposals.map((prop, index) => {
                    const selected = selectedProposal?.id === prop.id;
                    const status = prop.feasibilityReport?.status;
                    return (
                      <button
                        key={prop.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          selectSessionProposal(prop.id);
                          setCustomTitle(prop.name);
                          setActivePreviewTab('front');
                        }}
                        className={`text-left border transition-all cursor-pointer flex flex-col overflow-hidden ${
                          selected
                            ? 'bg-[#141413] text-[#FAF8F5] border-[#141413] ring-2 ring-[#8C7355]/50'
                            : 'bg-white text-[#141413] border-[#E5DFD5] hover:border-[#8C7355]'
                        }`}
                      >
                        {/* Realistic Garment Photograph Thumbnail directly inside each of the 3 cards */}
                        <div className="relative aspect-[3/4] w-full bg-[#EFEAE1] overflow-hidden border-b border-current/10">
                          {prop.previewImageUrl ? (
                            <img
                              src={prop.previewImageUrl}
                              alt={prop.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center p-2">
                              <TechnicalFlatIllustration
                                concept={prop}
                                view="front"
                                targetCategory={prop.targetCategory}
                              />
                            </div>
                          )}
                          <span
                            className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[10px] font-mono ${
                              selected
                                ? 'bg-[#141413] text-[#FAF8F5]'
                                : 'bg-white/90 text-[#141413]'
                            }`}
                          >
                            0{index + 1}
                          </span>
                        </div>

                        <div className="p-2.5 md:p-4 flex flex-col justify-between flex-1 gap-2">
                          <div className="space-y-1">
                            <div className="hidden md:flex items-center justify-between gap-2 text-[11px] font-mono">
                              <span className={selected ? 'text-[#C7B8A1]' : 'text-[#8C7355]'}>
                                {t.styles[prop.style]}
                              </span>
                              <span className={selected ? 'text-[#C7B8A1]' : 'text-[#5C564F]'}>
                                ~{prop.estimatedLaborHours}h
                              </span>
                            </div>
                            <h3 className="font-editorial text-xs sm:text-sm md:text-lg font-normal leading-snug line-clamp-2">
                              {prop.name}
                            </h3>
                            <p
                              className={`max-md:hidden text-xs leading-relaxed line-clamp-2 ${
                                selected ? 'text-[#E5DFD5]' : 'text-[#5C564F]'
                              }`}
                            >
                              {prop.description}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-current/15 flex flex-wrap items-center justify-between gap-1 text-[10px] md:text-[11px] font-mono">
                            <span className="truncate max-w-full">{prop.cutLabel}</span>
                            {status && (
                              <span
                                className={`hidden sm:inline-block px-1.5 py-0.5 ${
                                  status === 'FEASIBLE'
                                    ? 'bg-[#1B6B4A] text-white'
                                    : status === 'NOT_FEASIBLE'
                                      ? 'bg-[#8C2F2B] text-white'
                                      : 'bg-[#8C7355] text-white'
                                }`}
                              >
                                {t.feasibilityStatuses[status]}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Side-by-Side Comparison Matrix */}
              {compareOpen && (
                <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-[#FAF8F5] border-b border-[#E5DFD5] text-[#5C564F]">
                        <th className="py-3 px-4 font-medium">{isEn ? 'Criterion' : 'Critério'}</th>
                        {session.proposals.map((p) => (
                          <th key={p.id} className="py-3 px-4 font-medium text-[#141413]">
                            {p.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EDE6]">
                      <tr>
                        <td className="py-2.5 px-4 text-[#5C564F]">{isEn ? 'Cut' : 'Corte'}</td>
                        {session.proposals.map((p) => (
                          <td key={p.id} className="py-2.5 px-4">
                            {p.cutLabel}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[#5C564F]">
                          {isEn ? 'Complexity / Labor' : 'Complexidade / Horas'}
                        </td>
                        {session.proposals.map((p) => (
                          <td key={p.id} className="py-2.5 px-4 font-mono">
                            {p.complexity} · {p.estimatedLaborHours}h
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[#5C564F]">
                          {isEn ? '2D Feasibility' : 'Viabilidade 2D'}
                        </td>
                        {session.proposals.map((p) => (
                          <td key={p.id} className="py-2.5 px-4 font-mono">
                            {p.feasibilityReport
                              ? t.feasibilityStatuses[p.feasibilityReport.status]
                              : t.validationStages[p.validationStage]}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[#5C564F]">
                          {isEn ? 'Unplaced Pieces' : 'Peças sem Encaixe'}
                        </td>
                        {session.proposals.map((p) => (
                          <td key={p.id} className="py-2.5 px-4 font-mono">
                            {p.feasibilityReport?.unplacedPieces.length ?? 0}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[#5C564F]">
                          {isEn ? 'Additional Materials' : 'Materiais Adicionais'}
                        </td>
                        {session.proposals.map((p) => (
                          <td key={p.id} className="py-2.5 px-4">
                            {p.additionalMaterials.join(', ') || '—'}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* Selected Proposal Detailed Studio View */}
              {selectedProposal && (
                <div className="grid lg:grid-cols-12 gap-8 items-start">
                  {/* Left: Visual / Technical Flat Preview + Swatches */}
                  <div className="lg:col-span-5 bg-white border border-[#E5DFD5] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F2EDE6]">
                      <div className="flex gap-1 text-xs">
                        {(
                          [
                            ['front', isEn ? 'Realistic Photo' : 'Foto Realista'],
                            ['back', isEn ? 'Technical Flat' : 'Desenho Técnico'],
                            ['swatches', isEn ? 'Fabrics Used' : 'Tecidos Usados'],
                          ] as const
                        ).map(([tab, label]) => (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => setActivePreviewTab(tab)}
                            className={`px-2.5 py-1 cursor-pointer whitespace-nowrap ${
                              activePreviewTab === tab
                                ? 'bg-[#141413] text-[#FAF8F5]'
                                : 'text-[#5C564F] hover:text-[#141413]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <span className="text-[10px] font-mono text-[#8C7355]">
                        {selectedProposal.visualKind === 'local_realistic'
                          ? isEn
                            ? 'OFFLINE STUDIO COMPOSITE'
                            : 'FOTO DE ESTÚDIO · OFFLINE'
                          : isEn
                            ? 'TECHNICAL FLAT'
                            : 'DESENHO TÉCNICO'}
                      </span>
                    </div>

                    {activePreviewTab === 'swatches' ? (
                      <div className="space-y-3 py-2">
                        {selectedProposal.fabricAllocations.map((alloc, i) => {
                          const srcGarment = session.sourceGarments.find(
                            (g) => g.id === alloc.garmentId,
                          );
                          const realThumb = srcGarment?.tempPhotos?.[0]?.objectUrl;
                          return (
                            <div
                              key={`${alloc.garmentId}-${i}`}
                              className="flex items-start gap-3 p-3 bg-[#FAF8F5] border border-[#E5DFD5] text-xs"
                            >
                              {realThumb ? (
                                <img
                                  src={realThumb}
                                  alt={alloc.garmentName}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 object-cover border border-[#141413]/20 shrink-0"
                                />
                              ) : (
                                <div
                                  className="w-10 h-10 border border-[#141413]/20 shrink-0"
                                  style={{ backgroundColor: alloc.colorHex }}
                                />
                              )}
                              <div className="min-w-0">
                                <p className="font-medium text-[#141413]">{alloc.garmentName}</p>
                                <p className="text-[#5C564F]">{alloc.roleInDesign}</p>
                                <p className="text-[11px] font-mono text-[#8C7355] mt-0.5">
                                  {t.fabrics[alloc.fabricType]} · ~
                                  {cm2ToM2(alloc.estimatedAreaCm2).toFixed(2)} m²
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : activePreviewTab === 'front' && selectedProposal.previewImageUrl ? (
                      <div className="space-y-3">
                        <div className="aspect-[3/4] w-full bg-[#EFEAE1] border border-[#E5DFD5] overflow-hidden">
                          <StudioImage
                            src={selectedProposal.previewImageUrl}
                            alt={selectedProposal.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        {/* Source Fabrics Strip showing actual uploaded photos / fabric colors draped onto this proposal */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {selectedProposal.fabricAllocations.map((alloc, i) => {
                            const srcGarment = session.sourceGarments.find(
                              (g) => g.id === alloc.garmentId,
                            );
                            const realThumb = srcGarment?.tempPhotos?.[0]?.objectUrl;
                            return (
                              <div
                                key={`${alloc.garmentId}-strip-${i}`}
                                className="inline-flex items-center gap-1.5 text-[11px] text-[#5C564F]"
                              >
                                {realThumb ? (
                                  <img
                                    src={realThumb}
                                    alt={alloc.garmentName}
                                    referrerPolicy="no-referrer"
                                    className="w-4 h-4 object-cover border border-[#141413]/20"
                                  />
                                ) : (
                                  <span
                                    className="w-3.5 h-3.5 inline-block border border-[#141413]/20"
                                    style={{ backgroundColor: alloc.colorHex }}
                                  />
                                )}
                                <span className="truncate max-w-[140px]">{alloc.garmentName}</span>
                              </div>
                            );
                          })}
                        </div>
                        {selectedProposal.visualSourceNote && (
                          <p className="text-[11px] text-[#5C564F] leading-relaxed">
                            {selectedProposal.visualSourceNote}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <TechnicalFlatIllustration
                          concept={selectedProposal}
                          view={activePreviewTab === 'back' ? 'front' : activePreviewTab}
                          targetCategory={selectedProposal.targetCategory}
                        />
                        <p className="text-[11px] text-[#5C564F] text-center">
                          {isEn
                            ? 'Technical 2D pattern schematic with real dimensions and seam allowance.'
                            : 'Desenho técnico 2D do molde com dimensões reais e margem de costura.'}
                        </p>
                      </div>
                    )}

                    {/* Offline Photo Export Button */}
                    {selectedProposal.previewImageUrl && (
                      <div className="pt-3 border-t border-[#F2EDE6]">
                        <button
                          type="button"
                          onClick={handleDownloadPreview}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 border border-[#E5DFD5] bg-[#FAF8F5] text-xs text-[#141413] hover:bg-[#F2EDE6] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#8C7355]" />
                          <span>
                            {isEn ? 'Download Studio Photo (.jpg)' : 'Guardar Foto Realista (.jpg)'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right: Honest Feasibility + Conversational Refinement + Explicit Acceptance */}
                  <div className="lg:col-span-7 space-y-6">
                    {/* Feasibility Card */}
                    {selectedProposal.feasibilityReport && (
                      <div className="bg-white border border-[#E5DFD5] p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-editorial text-xl text-[#141413]">
                            {t.patterns.feasibilityTitle}
                          </h3>
                          <span
                            className={`text-[11px] font-mono px-2.5 py-1 ${
                              selectedProposal.feasibilityReport.status === 'FEASIBLE'
                                ? 'bg-[#1B6B4A] text-white'
                                : selectedProposal.feasibilityReport.status === 'NOT_FEASIBLE'
                                  ? 'bg-[#8C2F2B] text-white'
                                  : 'bg-[#8C7355] text-white'
                            }`}
                          >
                            {t.feasibilityStatuses[selectedProposal.feasibilityReport.status]}
                          </span>
                        </div>

                        <p className="text-xs text-[#5C564F] leading-relaxed">
                          <strong className="text-[#141413]">
                            {t.validationStages[selectedProposal.feasibilityReport.validationStage]}:
                          </strong>{' '}
                          {selectedProposal.feasibilityReport.summary}
                        </p>

                        <p className="text-[11px] text-[#8C7355] bg-[#FAF8F5] border border-[#E5DFD5] p-3">
                          {t.patterns.rectangularDisclaimer}
                        </p>

                        {selectedProposal.feasibilityReport.missingMeasurements.length > 0 && (
                          <div className="bg-[#FAF0EE] border border-[#8C2F2B]/30 p-3 space-y-2 text-xs">
                            <div className="flex items-center gap-1.5 font-medium text-[#8C2F2B]">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>
                                {isEn
                                  ? 'Physical panel measurements missing:'
                                  : 'Medições físicas em falta nos painéis:'}
                              </span>
                            </div>
                            <ul className="list-disc pl-5 text-[#5C564F] space-y-0.5">
                              {selectedProposal.feasibilityReport.missingMeasurements
                                .slice(0, 4)
                                .map((m, i) => (
                                  <li key={i}>{m}</li>
                                ))}
                            </ul>
                            <button
                              type="button"
                              onClick={() => setSessionStep('measurements')}
                              className="inline-flex items-center gap-1 underline text-[#141413] font-medium cursor-pointer"
                            >
                              <Ruler className="w-3 h-3" />
                              <span>
                                {isEn
                                  ? 'Go to Step 2 to measure panels in cm'
                                  : 'Ir para Passo 2 · Inserir medidas em cm'}
                              </span>
                            </button>
                          </div>
                        )}

                        <div className="grid sm:grid-cols-2 gap-4 pt-2 text-xs">
                          <div className="space-y-1.5">
                            <p className="font-medium text-[#141413] inline-flex items-center gap-1.5">
                              <Scissors className="w-3.5 h-3.5 text-[#8C7355]" />
                              <span>
                                {isEn ? 'Pattern Pieces' : 'Peças de Molde'} (
                                {selectedProposal.patternPieces.length})
                              </span>
                            </p>
                            <ul className="space-y-1 text-[#5C564F]">
                              {selectedProposal.patternPieces.map((pp) => (
                                <li key={pp.id} className="font-mono text-[11px]">
                                  {pp.quantity}× {pp.name} ({pp.widthCm}×{pp.heightCm} cm)
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div className="space-y-1.5">
                            <p className="font-medium text-[#141413]">
                              {isEn ? 'Sewing Sequence' : 'Sequência de Costura'}
                            </p>
                            <ul className="space-y-1 text-[#5C564F]">
                              {selectedProposal.sewingSequence.slice(0, 4).map((step, i) => (
                                <li key={i} className="text-[11px]">
                                  {step}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Conversational Refinement */}
                    <div className="bg-white border border-[#E5DFD5] p-6 space-y-3">
                      <h3 className="font-editorial text-lg text-[#141413]">
                        {isEn ? 'Conversational Refinement' : 'Refinamento Conversacional'}
                      </h3>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={refineText}
                          onChange={(e) => setRefineText(e.target.value)}
                          placeholder={t.create.refinePlaceholder}
                          className="flex-1 min-w-0 border border-[#E5DFD5] px-3 py-2 text-xs text-[#141413]"
                        />
                        <button
                          type="button"
                          disabled={refining || !refineText.trim()}
                          onClick={() => void handleRefine()}
                          className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#141413] bg-white text-xs font-medium text-[#141413] hover:bg-[#F2EDE6] disabled:opacity-40 cursor-pointer"
                        >
                          {refining ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Wand2 className="w-3.5 h-3.5" />
                          )}
                          <span>{refining ? t.create.refining : t.create.refineBtn}</span>
                        </button>
                      </div>
                      {refineNotice && (
                        <p className="text-[11px] text-[#5C564F]">{refineNotice}</p>
                      )}
                    </div>

                    {/* Explicit Acceptance & Save Box */}
                    <div className="bg-[#FAF8F5] border-2 border-[#141413] p-6 space-y-4">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-[#1B6B4A] shrink-0 mt-0.5" />
                        <div>
                          <h3 className="font-editorial text-xl text-[#141413]">
                            {t.create.acceptAndSaveBtn}
                          </h3>
                          <p className="text-xs text-[#5C564F] mt-0.5">
                            {isEn
                              ? 'Only this accepted creation will be saved to My Creations. All temporary source garment photographs will be immediately cleared from browser memory.'
                              : 'Apenas esta criação aceite será guardada em As Minhas Criações. Todas as fotografias temporárias das peças de origem serão limpas de imediato da memória.'}
                          </p>
                        </div>
                      </div>

                      <label className="block space-y-1 text-xs">
                        <span className="text-[#5C564F]">
                          {isEn ? 'Creation Title' : 'Título da Criação'}
                        </span>
                        <input
                          type="text"
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          placeholder={selectedProposal.name}
                          className="w-full border border-[#E5DFD5] bg-white px-3 py-2 text-sm text-[#141413]"
                        />
                      </label>

                      <label className="flex items-start gap-2.5 text-xs text-[#5C564F] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveVisualConsent}
                          onChange={(e) => setSaveVisualConsent(e.target.checked)}
                          className="mt-0.5 accent-[#141413]"
                        />
                        <span>{t.create.saveVisualConsentLabel}</span>
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setSessionStep('design_brief')}
                          className="text-xs text-[#5C564F] hover:text-[#141413] underline cursor-pointer"
                        >
                          {isEn ? 'Adjust brief & regenerate' : 'Ajustar pedido e regenerar'}
                        </button>
                        <button
                          type="button"
                          disabled={savingCreation}
                          onClick={() => void handleAcceptAndSave()}
                          className="inline-flex items-center gap-2 px-6 py-3 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>
                            {savingCreation ? t.common.loading : t.create.acceptAndSaveBtn}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
