import type {
  DesignProject,
  SessionSourceGarment,
  SourceMaterialSummary,
  TempSourcePhoto,
  PhotoAngle,
} from '../types/studio';

export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_PHOTO_FILE_BYTES = 8 * 1024 * 1024; // 8 MB raw file limit before compression
export const MAX_PHOTOS_PER_GARMENT = 6;
export const MAX_COMPRESSED_EDGE_PX = 1280;
export const MAX_COMPRESSED_DATA_URL_CHARS = 950_000; // ~700 KB base64 payload safety cap

export interface ImageValidationResult {
  valid: boolean;
  errorPt?: string;
  errorEn?: string;
}

export function validateSourceImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): ImageValidationResult {
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    return {
      valid: false,
      errorPt: 'Formato não suportado. Carregue apenas imagens JPEG, PNG ou WEBP.',
      errorEn: 'Unsupported format. Please upload JPEG, PNG, or WEBP images only.',
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      errorPt: 'O ficheiro de imagem está vazio.',
      errorEn: 'The image file is empty.',
    };
  }
  if (file.size > MAX_PHOTO_FILE_BYTES) {
    return {
      valid: false,
      errorPt: 'A fotografia excede o limite de 8 MB.',
      errorEn: 'Photograph exceeds the 8 MB limit.',
    };
  }
  return { valid: true };
}

/**
 * Compresses an uploaded browser File in-memory via an offscreen canvas,
 * returning a revocable Object URL for preview plus a bounded JPEG data URL
 * strictly for transient local browser analysis (never persisted or sent externally).
 */
export async function createTemporarySourcePhoto(
  file: File,
  angle: PhotoAngle,
): Promise<TempSourcePhoto> {
  const check = validateSourceImageFile(file);
  if (!check.valid) {
    throw new Error(check.errorPt || check.errorEn || 'Invalid image file.');
  }

  const objectUrl = URL.createObjectURL(file);
  let widthPx: number | undefined;
  let heightPx: number | undefined;
  let transientDataUrl: string | undefined;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível descodificar a imagem carregada.'));
      el.src = objectUrl;
    });

    widthPx = img.naturalWidth;
    heightPx = img.naturalHeight;

    const maxEdge = Math.max(widthPx, heightPx);
    const scale = maxEdge > MAX_COMPRESSED_EDGE_PX ? MAX_COMPRESSED_EDGE_PX / maxEdge : 1;
    const targetW = Math.max(1, Math.round(widthPx * scale));
    const targetH = Math.max(1, Math.round(heightPx * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, targetW, targetH);
      let quality = 0.8;
      let encoded = canvas.toDataURL('image/jpeg', quality);
      while (encoded.length > MAX_COMPRESSED_DATA_URL_CHARS && quality > 0.35) {
        quality -= 0.15;
        encoded = canvas.toDataURL('image/jpeg', quality);
      }
      if (encoded.length <= MAX_COMPRESSED_DATA_URL_CHARS) {
        transientDataUrl = encoded;
      }
    }
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }

  return {
    id: `temp_photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    angle,
    objectUrl,
    transientDataUrl,
    mimeType: file.type,
    sizeBytes: file.size,
    widthPx,
    heightPx,
    caption: file.name,
    addedAt: new Date().toISOString(),
  };
}

/**
 * Revokes temporary browser blob: URLs held by a single garment or list of garments.
 */
export function revokeGarmentPhotoUrls(garments: Array<Pick<SessionSourceGarment, 'tempPhotos'>>): void {
  if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') return;
  for (const g of garments) {
    for (const p of g.tempPhotos ?? []) {
      if (p.objectUrl && p.objectUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(p.objectUrl);
        } catch {
          // Ignore already-revoked blob URLs
        }
      }
    }
  }
}

/**
 * Converts a temporary SessionSourceGarment into a strictly sanitized SourceMaterialSummary.
 * NON-NEGOTIABLE PRIVACY GUARANTEE: Strips ALL temporary photographs and base64 image strings.
 */
export function sanitizeSourceGarmentForPersistence(
  garment: SessionSourceGarment,
): SourceMaterialSummary {
  return {
    id: garment.id,
    name: garment.name,
    category: garment.category,
    commercialSize: garment.commercialSize,
    sizingProfile: garment.sizingProfile,
    mainColor: garment.mainColor,
    mainColorHex: garment.mainColorHex,
    fabricType: garment.fabricType,
    composition: garment.composition,
    compositionConfirmed: garment.compositionConfirmed,
    thickness: garment.thickness,
    weightGsm: garment.weightGsm,
    stretch: garment.stretch,
    condition: garment.condition,
    visibleDamage: garment.visibleDamage,
    measurements: { ...garment.measurements },
    recoveredPanels: garment.recoveredPanels.map((p) => ({ ...p })),
    recoveryRange: garment.recoveryRange ? { ...garment.recoveryRange } : undefined,
    originalAreaCm2: garment.originalAreaCm2,
    estimatedRecoverableAreaCm2: garment.estimatedRecoverableAreaCm2,
    confirmedRecoveredAreaCm2: garment.confirmedRecoveredAreaCm2,
    usableCuttingAreaCm2: garment.usableCuttingAreaCm2,
    disassemblyConfirmed: garment.disassemblyConfirmed,
    provenance: garment.provenance,
  };
}

/**
 * Strips any accidental inline data:image/* blobs or blob: URLs from a DesignProject
 * prior to Firestore persistence, ensuring original source photos and unapproved visuals
 * NEVER enter the database.
 */
export function stripSourcePhotosForPersistence(project: DesignProject): DesignProject {
  const sanitizedConcepts = (project.concepts ?? []).map((concept) => {
    const safePreview =
      concept.previewImageUrl &&
      !concept.previewImageUrl.startsWith('data:image/') &&
      !concept.previewImageUrl.startsWith('blob:')
        ? concept.previewImageUrl
        : undefined;
    const sanitizedManifest = concept.creativeEngine?.visualManifest
      ? {
          ...concept.creativeEngine.visualManifest,
          components: concept.creativeEngine.visualManifest.components.map((comp) => ({
            ...comp,
            sourcePhotoUrl: undefined,
          })),
        }
      : undefined;
    const sanitizedCreativeEngine = concept.creativeEngine
      ? {
          ...concept.creativeEngine,
          visualManifest: sanitizedManifest,
          generatedViews: undefined,
        }
      : undefined;
    return {
      ...concept,
      previewImageUrl: safePreview,
      creativeEngine: sanitizedCreativeEngine,
    };
  });

  const safeAcceptedVisual =
    project.acceptedVisualSavedWithConsent &&
    project.acceptedVisualUrl &&
    !project.acceptedVisualUrl.startsWith('data:image/') &&
    !project.acceptedVisualUrl.startsWith('blob:')
      ? project.acceptedVisualUrl
      : undefined;

  const sanitizedSources: SourceMaterialSummary[] = (project.sourceMaterials ?? []).map((s) => {
    // Explicitly pick only allowed metadata fields — never pass through tempPhotos or photos
    const raw = s as unknown as Record<string, unknown>;
    const clean: SourceMaterialSummary = {
      id: s.id,
      name: s.name,
      category: s.category,
      commercialSize: s.commercialSize,
      sizingProfile: s.sizingProfile,
      mainColor: s.mainColor,
      mainColorHex: s.mainColorHex,
      fabricType: s.fabricType,
      composition: s.composition,
      compositionConfirmed: Boolean(s.compositionConfirmed),
      thickness: s.thickness,
      weightGsm: s.weightGsm,
      stretch: s.stretch,
      condition: s.condition,
      visibleDamage: s.visibleDamage,
      measurements: s.measurements,
      recoveredPanels: s.recoveredPanels,
      recoveryRange: s.recoveryRange ? { ...s.recoveryRange } : undefined,
      originalAreaCm2: s.originalAreaCm2,
      estimatedRecoverableAreaCm2: s.estimatedRecoverableAreaCm2,
      confirmedRecoveredAreaCm2: s.confirmedRecoveredAreaCm2,
      usableCuttingAreaCm2: s.usableCuttingAreaCm2,
      disassemblyConfirmed: Boolean(s.disassemblyConfirmed),
      provenance: s.provenance,
    };
    void raw;
    return clean;
  });

  return {
    ...project,
    sourceMaterials: sanitizedSources,
    concepts: sanitizedConcepts,
    acceptedVisualUrl: safeAcceptedVisual,
    acceptedVisualSavedWithConsent: Boolean(safeAcceptedVisual),
  };
}
