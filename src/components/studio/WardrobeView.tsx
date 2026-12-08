import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import type {
  DataProvenance,
  FabricThickness,
  FabricType,
  Garment,
  GarmentCategory,
  GarmentCondition,
  GarmentPhoto,
  PhotoAngle,
  StretchLevel,
} from '../../types/studio';
import {
  cm2ToM2,
  decomposeGarmentPanels,
  detectMissingMeasurements,
  estimateFabricGsm,
  summarizeGarmentRecovery,
} from '../../engine/textileRecovery';
import { analyzeGarmentWithAi } from '../../lib/aiClient';
import { uploadGarmentPhotoToStorage } from '../../lib/firestoreStore';
import { StudioImage } from '../GarmentIllustration';

const CATEGORIES: GarmentCategory[] = [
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
  'other',
];

const FABRICS: FabricType[] = [
  'denim',
  'cotton',
  'linen',
  'wool',
  'polyester',
  'silk',
  'leather',
  'elastane',
  'mixed',
];

const SIZES: Garment['commercialSize'][] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Other'];
const CONDITIONS: GarmentCondition[] = ['excellent', 'good', 'fair', 'worn'];
const STRETCHES: StretchLevel[] = ['none', 'low', 'medium', 'high'];
const ANGLES: PhotoAngle[] = [
  'front',
  'back',
  'side',
  'fabric_closeup',
  'seams',
  'pockets',
  'fastenings',
];

interface WardrobeViewProps {
  initialCreateMode?: boolean;
}

export const WardrobeView: React.FC<WardrobeViewProps> = ({ initialCreateMode = false }) => {
  const {
    t,
    language,
    firebaseUser,
    profile,
    garments,
    upsertGarment,
    removeGarment,
    loadUatStarterSuite,
    setActiveSection,
    spendAiCredits,
  } = useStudio();

  const [mode, setMode] = useState<'list' | 'form'>(initialCreateMode ? 'form' : 'list');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchText, setSearchText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<GarmentCategory>('jeans');
  const [brand, setBrand] = useState('');
  const [commercialSize, setCommercialSize] = useState<Garment['commercialSize']>('M');
  const [mainColor, setMainColor] = useState(language === 'en' ? 'Indigo Blue' : 'Azul Índigo');
  const [mainColorHex, setMainColorHex] = useState('#243B5A');
  const [condition, setCondition] = useState<GarmentCondition>('good');
  const [visibleDamage, setVisibleDamage] = useState('');
  const [stains, setStains] = useState('');
  const [existingModifications, setExistingModifications] = useState('');
  const [fabricType, setFabricType] = useState<FabricType>('denim');
  const [composition, setComposition] = useState('');
  const [thickness, setThickness] = useState<FabricThickness>('medium');
  const [weightGsm, setWeightGsm] = useState<string>('');
  const [texture, setTexture] = useState('');
  const [stretch, setStretch] = useState<StretchLevel>('none');
  const [lengthCm, setLengthCm] = useState<string>('');
  const [widthCm, setWidthCm] = useState<string>('');
  const [waistCm, setWaistCm] = useState<string>('');
  const [chestCm, setChestCm] = useState<string>('');
  const [photos, setPhotos] = useState<GarmentPhoto[]>([]);
  const [selectedAngle, setSelectedAngle] = useState<PhotoAngle>('front');
  const [provenance, setProvenance] = useState<DataProvenance>('user_confirmed');
  const [aiAnalysis, setAiAnalysis] = useState<Garment['aiAnalysis']>(undefined);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('jeans');
    setBrand('');
    setCommercialSize('M');
    setMainColor(language === 'en' ? 'Indigo Blue' : 'Azul Índigo');
    setMainColorHex('#243B5A');
    setCondition('good');
    setVisibleDamage('');
    setStains('');
    setExistingModifications('');
    setFabricType('denim');
    setComposition('');
    setThickness('medium');
    setWeightGsm('');
    setTexture('');
    setStretch('none');
    setLengthCm('');
    setWidthCm('');
    setWaistCm('');
    setChestCm('');
    setPhotos([]);
    setProvenance('user_confirmed');
    setAiAnalysis(undefined);
    setFormError(null);
  };

  const openEditGarment = (g: Garment) => {
    setEditingId(g.id);
    setName(g.name);
    setCategory(g.category);
    setBrand(g.brand || '');
    setCommercialSize(g.commercialSize);
    setMainColor(g.mainColor);
    setMainColorHex(g.mainColorHex);
    setCondition(g.condition);
    setVisibleDamage(g.visibleDamage);
    setStains(g.stains);
    setExistingModifications(g.existingModifications);
    setFabricType(g.fabricType);
    setComposition(g.composition);
    setThickness(g.thickness);
    setWeightGsm(g.weightGsm ? String(g.weightGsm) : '');
    setTexture(g.texture);
    setStretch(g.stretch);
    setLengthCm(g.measurements.lengthCm ? String(g.measurements.lengthCm) : '');
    setWidthCm(g.measurements.widthCm ? String(g.measurements.widthCm) : '');
    setWaistCm(g.measurements.waistCm ? String(g.measurements.waistCm) : '');
    setChestCm(g.measurements.chestCm ? String(g.measurements.chestCm) : '');
    setPhotos(g.photos);
    setProvenance(g.provenance);
    setAiAnalysis(g.aiAnalysis);
    setFormError(null);
    setMode('form');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFormError(null);

    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) {
        setFormError(
          language === 'en'
            ? 'Please upload valid image files (JPG, PNG, WEBP).'
            : 'Por favor, carregue apenas ficheiros de imagem válidos (JPG, PNG, WEBP).',
        );
        continue;
      }
      if (file.size > 6 * 1024 * 1024) {
        setFormError(
          language === 'en'
            ? 'Each photograph must be smaller than 6 MB.'
            : 'Cada fotografia deve ter menos de 6 MB.',
        );
        continue;
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const newPhoto: GarmentPhoto = {
        id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        angle: selectedAngle,
        url: dataUrl,
        caption: file.name,
        uploadedAt: new Date().toISOString(),
      };
      setPhotos((prev) => [...prev, newPhoto].slice(0, 10));
    }
    e.target.value = '';
  };

  const handleAiAnalyze = async () => {
    if (photos.length === 0 && !name.trim()) {
      setFormError(
        language === 'en'
          ? 'Upload at least one garment photograph or enter a description before running AI recognition.'
          : 'Carrega pelo menos uma fotografia da peça ou indica o nome antes de executar o reconhecimento por IA.',
      );
      return;
    }
    setAnalyzing(true);
    setFormError(null);
    try {
      const result = await analyzeGarmentWithAi({
        photos: photos.map((p) => ({ dataUrl: p.url, angle: p.angle })),
        notes: `${name} ${brand} ${composition} ${texture}`.trim(),
        language,
      });

      if (result.suggestedName && !name.trim()) setName(result.suggestedName);
      if (CATEGORIES.includes(result.category as GarmentCategory)) {
        setCategory(result.category as GarmentCategory);
      }
      if (result.mainColor) setMainColor(result.mainColor);
      if (/^#[0-9a-fA-F]{6}$/.test(result.mainColorHex || '')) {
        setMainColorHex(result.mainColorHex);
      }
      if (FABRICS.includes(result.estimatedFabricType as FabricType)) {
        setFabricType(result.estimatedFabricType as FabricType);
      }
      if (['light', 'medium', 'heavy'].includes(result.estimatedThickness)) {
        setThickness(result.estimatedThickness as FabricThickness);
      }
      if (STRETCHES.includes(result.estimatedStretch as StretchLevel)) {
        setStretch(result.estimatedStretch as StretchLevel);
      }
      if (result.textureDescription) setTexture(result.textureDescription);

      setProvenance('ai_estimated');
      setAiAnalysis({
        silhouette: result.silhouette,
        visibleConstruction: result.visibleConstruction || [],
        detectedFastenings: result.detectedFastenings || [],
        reusableSections: result.reusableSections || [],
        missingMeasurements: result.missingMeasurements || ['lengthCm', 'widthCm'],
        confidenceNote: result.confidenceNote,
        analyzedAt: new Date().toISOString(),
      });
      await spendAiCredits(
        1,
        language === 'en' ? `AI garment recognition: ${result.suggestedName}` : `Reconhecimento IA: ${result.suggestedName}`,
      );
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : language === 'en'
            ? 'AI analysis failed.'
            : 'Falha na análise por IA.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError(
        language === 'en'
          ? 'Please enter a garment name.'
          : 'Por favor, indica um nome para a peça.',
      );
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const id = editingId || `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const parsedLength = lengthCm ? Number(lengthCm) : undefined;
      const parsedWidth = widthCm ? Number(widthCm) : undefined;
      const parsedWaist = waistCm ? Number(waistCm) : undefined;
      const parsedChest = chestCm ? Number(chestCm) : undefined;
      const parsedGsm = weightGsm ? Number(weightGsm) : estimateFabricGsm(fabricType, thickness);

      const hasPhysical = Boolean(parsedLength && parsedWidth);
      const effectiveProvenance: DataProvenance = hasPhysical
        ? 'physically_measured'
        : provenance === 'ai_estimated'
          ? 'ai_estimated'
          : 'user_confirmed';

      // Upload data-URL photos to Firebase Storage if signed in
      const uploadedPhotos: GarmentPhoto[] = await Promise.all(
        photos.map(async (p) => {
          if (firebaseUser && p.url.startsWith('data:image/')) {
            const url = await uploadGarmentPhotoToStorage(firebaseUser.uid, id, p.id, p.url);
            return { ...p, url };
          }
          return p;
        }),
      );

      const panels = decomposeGarmentPanels({
        garmentId: id,
        garmentName: name.trim(),
        category,
        commercialSize,
        fabricType,
        mainColor: mainColor.trim() || 'Neutro',
        mainColorHex,
        stretch,
        condition,
        lengthCm: parsedLength,
        widthCm: parsedWidth,
        provenance: effectiveProvenance,
        language,
      });

      const summary = summarizeGarmentRecovery(panels);
      const now = new Date().toISOString();

      const garment: Garment = {
        id,
        ownerId: firebaseUser?.uid || profile.uid,
        name: name.trim(),
        category,
        brand: brand.trim() || undefined,
        commercialSize,
        mainColor: mainColor.trim() || 'Neutro',
        mainColorHex,
        secondaryColors: [],
        condition,
        visibleDamage: visibleDamage.trim(),
        stains: stains.trim(),
        existingModifications: existingModifications.trim(),
        fabricType,
        composition: composition.trim() || (language === 'en' ? 'Unconfirmed composition' : 'Composição por confirmar'),
        thickness,
        weightGsm: parsedGsm,
        texture: texture.trim() || t.fabrics[fabricType],
        stretch,
        photos: uploadedPhotos,
        measurements: {
          lengthCm: parsedLength,
          widthCm: parsedWidth,
          waistCm: parsedWaist,
          chestCm: parsedChest,
          provenance: effectiveProvenance,
        },
        aiAnalysis,
        recoveredPanels: panels,
        ...summary,
        disassemblyConfirmed: false,
        provenance: effectiveProvenance,
        createdAt: now,
        updatedAt: now,
      };

      await upsertGarment(garment);
      resetForm();
      setMode('list');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao guardar peça.');
    } finally {
      setSaving(false);
    }
  };

  const filteredGarments = useMemo(() => {
    return garments.filter((g) => {
      if (filterCategory !== 'all' && g.category !== filterCategory) return false;
      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        return (
          g.name.toLowerCase().includes(q) ||
          g.mainColor.toLowerCase().includes(q) ||
          t.fabrics[g.fabricType].toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filterCategory, garments, searchText, t.fabrics]);

  if (mode === 'form') {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
          <div>
            <p className="text-xs text-[#8C7355]">{t.nav.wardrobe}</p>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
              {editingId
                ? language === 'en'
                  ? 'Edit Garment Specifications'
                  : 'Editar Especificações da Peça'
                : t.wardrobe.addGarment}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setMode('list');
            }}
            className="px-4 py-2 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#F2EDE6] whitespace-nowrap cursor-pointer"
          >
            {t.common.back}
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="bg-white border border-[#A82424] p-4 text-xs text-[#A82424] flex items-center gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Multi-Photo Upload + AI Recognition */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E5DFD5] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl text-[#141413]">
                  {t.wardrobe.photosLabel}
                </h2>
                <span className="font-mono text-xs text-[#5C564F] tabular-nums">
                  {photos.length}/10
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="sr-only" htmlFor="photo-angle-select">
                  Angle
                </label>
                <select
                  id="photo-angle-select"
                  value={selectedAngle}
                  onChange={(e) => setSelectedAngle(e.target.value as PhotoAngle)}
                  className="border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#141413]"
                >
                  {ANGLES.map((angle) => (
                    <option key={angle} value={angle}>
                      {angle.replace('_', ' ')}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t.wardrobe.uploadPhoto}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>

              {photos.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {photos.map((photo) => (
                    <div key={photo.id} className="relative border border-[#E5DFD5] bg-[#FAF8F5]">
                      <div className="aspect-[4/3] overflow-hidden">
                        <StudioImage src={photo.url} alt={photo.angle} />
                      </div>
                      <div className="p-2 flex items-center justify-between text-[11px] text-[#5C564F]">
                        <span className="truncate">{photo.angle}</span>
                        <button
                          type="button"
                          onClick={() => setPhotos((prev) => prev.filter((p) => p.id !== photo.id))}
                          aria-label={`Remove ${photo.angle}`}
                          className="text-[#A82424] hover:underline cursor-pointer"
                        >
                          {t.common.delete}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border border-dashed border-[#D5CEC2] bg-[#FAF8F5] p-8 text-center space-y-2">
                  <Camera className="w-6 h-6 text-[#8C7355] mx-auto" />
                  <p className="text-xs text-[#5C564F]">
                    {language === 'en'
                      ? 'Add front, back, close-up fabric, seams, pockets, and fastening photographs.'
                      : 'Adiciona fotografias de frente, costas, detalhe do tecido, costuras, bolsos e fechos.'}
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={analyzing}
                onClick={() => void handleAiAnalyze()}
                className="w-full py-3 px-4 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{analyzing ? t.wardrobe.aiAnalyzing : t.wardrobe.aiAnalyzeBtn}</span>
              </button>

              {aiAnalysis && (
                <div className="pt-4 border-t border-[#E5DFD5] space-y-2 text-xs">
                  <p className="font-medium text-[#141413]">
                    {language === 'en' ? 'AI Visual Inspection' : 'Inspeção Visual IA'}
                  </p>
                  <p className="text-[#5C564F]">{aiAnalysis.confidenceNote}</p>
                  {aiAnalysis.visibleConstruction.length > 0 && (
                    <p className="text-[#5C564F]">
                      <strong className="text-[#141413]">
                        {language === 'en' ? 'Construction: ' : 'Construção: '}
                      </strong>
                      {aiAnalysis.visibleConstruction.join(' · ')}
                    </p>
                  )}
                  {aiAnalysis.missingMeasurements.length > 0 && (
                    <p className="text-[#A15C07]">
                      {language === 'en' ? 'Requested measurements: ' : 'Medições pedidas: '}
                      {aiAnalysis.missingMeasurements.join(', ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Garment Specs, Fabric Info, Physical Measurements */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-[#E5DFD5] p-6 space-y-5">
              <h2 className="font-editorial text-xl text-[#141413]">{t.wardrobe.basicInfo}</h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="garment-name" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Garment Name *' : 'Nome da Peça *'}
                  </label>
                  <input
                    id="garment-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      language === 'en'
                        ? 'e.g. Classic Indigo Denim Jeans'
                        : 'Ex.: Calças de Ganga Índigo Clássicas'
                    }
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label htmlFor="garment-category" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Category' : 'Categoria'}
                  </label>
                  <select
                    id="garment-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GarmentCategory)}
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t.categories[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="garment-size" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Commercial Size' : 'Tamanho Comercial'}
                  </label>
                  <select
                    id="garment-size"
                    value={commercialSize}
                    onChange={(e) => setCommercialSize(e.target.value as Garment['commercialSize'])}
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413]"
                  >
                    {SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="garment-brand" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Brand (optional)' : 'Marca (opcional)'}
                  </label>
                  <input
                    id="garment-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413]"
                  />
                </div>

                <div>
                  <label htmlFor="garment-condition" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Condition' : 'Estado de Conservação'}
                  </label>
                  <select
                    id="garment-condition"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as GarmentCondition)}
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413]"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {t.conditions[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="garment-color" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Primary Color' : 'Cor Principal'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      aria-label="Color swatch"
                      value={mainColorHex}
                      onChange={(e) => setMainColorHex(e.target.value)}
                      className="w-11 h-10 border border-[#E5DFD5] bg-white p-1 cursor-pointer"
                    />
                    <input
                      id="garment-color"
                      type="text"
                      value={mainColor}
                      onChange={(e) => setMainColor(e.target.value)}
                      className="flex-1 border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-sm text-[#141413]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="garment-damage" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Visible Damage / Stains' : 'Danos Visíveis / Manchas'}
                  </label>
                  <input
                    id="garment-damage"
                    type="text"
                    value={visibleDamage}
                    onChange={(e) => setVisibleDamage(e.target.value)}
                    placeholder={language === 'en' ? 'None or describe area' : 'Nenhum ou descreve a zona'}
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413]"
                  />
                </div>
              </div>

              <p className="text-xs text-[#A15C07]">{t.wardrobe.commercialSizeWarning}</p>
            </div>

            {/* Fabric Information */}
            <div className="bg-white border border-[#E5DFD5] p-6 space-y-5">
              <h2 className="font-editorial text-xl text-[#141413]">{t.wardrobe.fabricInfo}</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="fabric-type" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Fabric Type' : 'Tipo de Tecido'}
                  </label>
                  <select
                    id="fabric-type"
                    value={fabricType}
                    onChange={(e) => setFabricType(e.target.value as FabricType)}
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413]"
                  >
                    {FABRICS.map((f) => (
                      <option key={f} value={f}>
                        {t.fabrics[f]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="fabric-composition" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Composition (from label, if known)' : 'Composição (da etiqueta, se conhecida)'}
                  </label>
                  <input
                    id="fabric-composition"
                    type="text"
                    value={composition}
                    onChange={(e) => setComposition(e.target.value)}
                    placeholder="Ex.: 98% Algodão, 2% Elastano"
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413]"
                  />
                </div>

                <div>
                  <label htmlFor="fabric-stretch" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Stretch Properties' : 'Elasticidade'}
                  </label>
                  <select
                    id="fabric-stretch"
                    value={stretch}
                    onChange={(e) => setStretch(e.target.value as StretchLevel)}
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141413]"
                  >
                    {STRETCHES.map((s) => (
                      <option key={s} value={s}>
                        {t.stretchLevels[s]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="fabric-gsm" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Weight (GSM, optional)' : 'Gramagem (g/m², opcional)'}
                  </label>
                  <input
                    id="fabric-gsm"
                    type="number"
                    min="40"
                    max="900"
                    value={weightGsm}
                    onChange={(e) => setWeightGsm(e.target.value)}
                    placeholder="Ex.: 320"
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2.5 text-sm font-mono tabular-nums text-[#141413]"
                  />
                </div>
              </div>
            </div>

            {/* Physical Measurements */}
            <div className="bg-white border border-[#E5DFD5] p-6 space-y-5">
              <h2 className="font-editorial text-xl text-[#141413]">
                {t.wardrobe.measurementsInfo}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="meas-length" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Length (cm)' : 'Comprimento (cm)'}
                  </label>
                  <input
                    id="meas-length"
                    type="number"
                    min="10"
                    max="220"
                    value={lengthCm}
                    onChange={(e) => setLengthCm(e.target.value)}
                    placeholder="102"
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="meas-width" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Flat Width (cm)' : 'Largura Plana (cm)'}
                  </label>
                  <input
                    id="meas-width"
                    type="number"
                    min="10"
                    max="180"
                    value={widthCm}
                    onChange={(e) => setWidthCm(e.target.value)}
                    placeholder="48"
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="meas-waist" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Waist (cm)' : 'Cintura (cm)'}
                  </label>
                  <input
                    id="meas-waist"
                    type="number"
                    min="40"
                    max="160"
                    value={waistCm}
                    onChange={(e) => setWaistCm(e.target.value)}
                    placeholder="76"
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="meas-chest" className="block text-xs text-[#5C564F] mb-1.5">
                    {language === 'en' ? 'Chest (cm)' : 'Peito (cm)'}
                  </label>
                  <input
                    id="meas-chest"
                    type="number"
                    min="50"
                    max="160"
                    value={chestCm}
                    onChange={(e) => setChestCm(e.target.value)}
                    placeholder="96"
                    className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#E5DFD5] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setMode('list');
                  }}
                  className="px-5 py-2.5 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? t.common.loading : t.wardrobe.saveGarment}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.wardrobe.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.wardrobe.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {garments.length < 4 && (
            <button
              type="button"
              onClick={() => void loadUatStarterSuite()}
              className="px-4 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] whitespace-nowrap cursor-pointer"
            >
              {t.wardrobe.loadUatPack}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              resetForm();
              setMode('form');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.wardrobe.addGarment}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      {garments.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE6]">
            {(['all', 'jeans', 'skirt', 'shirt', 'sweater', 'jacket', 'dress'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className={`px-3 py-1.5 text-xs transition-colors whitespace-nowrap cursor-pointer ${
                    filterCategory === cat
                      ? 'bg-white text-[#141413] font-medium'
                      : 'text-[#5C564F] hover:text-[#141413]'
                  }`}
                >
                  {cat === 'all'
                    ? language === 'en'
                      ? 'All'
                      : 'Todas'
                    : t.categories[cat]}
                </button>
              ),
            )}
          </div>

          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t.common.search}
            aria-label={t.common.search}
            className="border border-[#E5DFD5] bg-white px-3.5 py-2 text-xs text-[#141413] w-full sm:w-64"
          />
        </div>
      )}

      {/* Wardrobe Grid */}
      {filteredGarments.length === 0 ? (
        <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
          <h2 className="font-editorial text-2xl text-[#141413]">{t.wardrobe.emptyTitle}</h2>
          <p className="text-sm text-[#5C564F] max-w-xl mx-auto">{t.wardrobe.emptyDesc}</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void loadUatStarterSuite()}
              className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
            >
              {t.wardrobe.loadUatPack}
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setMode('form');
              }}
              className="px-5 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#F2EDE6] cursor-pointer"
            >
              {t.wardrobe.addGarment}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredGarments.map((g) => {
            const missing = detectMissingMeasurements(g);
            return (
              <article key={g.id} className="bg-white border border-[#E5DFD5] flex flex-col">
                <div className="aspect-[4/3] bg-[#F2EDE6] overflow-hidden relative">
                  <StudioImage
                    src={g.photos[0]?.url}
                    alt={g.name}
                    swatchHex={g.mainColorHex}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#5C564F]">
                      <span
                        className="w-3 h-3 border border-[#E5DFD5] inline-block shrink-0"
                        style={{ backgroundColor: g.mainColorHex }}
                      />
                      <span>{t.categories[g.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.fabrics[g.fabricType]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{g.commercialSize}</span>
                    </div>

                    <h2 className="font-editorial text-2xl text-[#141413] leading-tight">
                      {g.name}
                    </h2>

                    <p className="text-xs text-[#5C564F]">
                      {g.composition} · {t.provenance[g.provenance]}
                    </p>

                    {missing.length > 0 && (
                      <p className="text-xs text-[#A15C07] flex items-start gap-1.5 pt-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{t.wardrobe.missingMeasurementsAlert}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 pt-4 border-t border-[#E5DFD5]">
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-[#5C564F] block">
                          {language === 'en' ? 'Panels' : 'Painéis'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413]">
                          {g.recoveredPanels.length}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5C564F] block">
                          {language === 'en' ? 'Usable' : 'Área Útil'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413]">
                          {cm2ToM2(g.usableCuttingAreaCm2).toFixed(2)} m²
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5C564F] block">
                          {language === 'en' ? 'Status' : 'Estado'}
                        </span>
                        <span className="text-[#141413]">
                          {g.disassemblyConfirmed
                            ? language === 'en'
                              ? 'Recovered'
                              : 'Recuperado'
                            : language === 'en'
                              ? 'Whole'
                              : 'Inteira'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => openEditGarment(g)}
                        className="px-3 py-2 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                      >
                        {t.common.edit}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSection('materials')}
                        className="flex-1 px-3 py-2 bg-[#141413] text-[#FAF8F5] text-xs hover:bg-[#2B2A27] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        <span>{t.wardrobe.openRecovery}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeGarment(g.id)}
                        aria-label={`${t.wardrobe.deleteGarment} ${g.name}`}
                        className="p-2 border border-[#E5DFD5] text-[#5C564F] hover:text-[#A82424] hover:border-[#A82424] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
