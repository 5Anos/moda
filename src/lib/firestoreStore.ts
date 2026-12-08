import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import type {
  DesignProject,
  Garment,
  MaterialInventoryItem,
  NotificationItem,
  Order,
  PlatformConfig,
  Quotation,
  UserProfile,
} from '../types/studio';

const MAX_STR = (val: string | undefined, max: number): string =>
  (val ?? '').trim().slice(0, max);

const SAFE_ID = (id: string): string =>
  id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || `id_${Date.now()}`;

function normalizeTimestamps<T extends Record<string, any>>(data: T): T {
  const out: Record<string, any> = { ...data };
  for (const key of ['createdAt', 'updatedAt']) {
    if (out[key] instanceof Timestamp) {
      out[key] = out[key].toDate().toISOString();
    }
  }
  return out as T;
}

/**
 * Uploads a compressed base64 garment photo to Firebase Storage when authenticated,
 * returning its persistent download URL. Falls back gracefully if Storage bucket rules reject.
 */
export async function uploadGarmentPhotoToStorage(
  uid: string,
  garmentId: string,
  photoId: string,
  dataUrl: string,
): Promise<string> {
  try {
    const safeUid = SAFE_ID(uid);
    const safeGarment = SAFE_ID(garmentId);
    const safePhoto = SAFE_ID(photoId);
    const storageRef = ref(storage, `users/${safeUid}/garments/${safeGarment}/${safePhoto}.jpg`);
    await uploadString(storageRef, dataUrl, 'data_url');
    return await getDownloadURL(storageRef);
  } catch {
    // Return original data URL if Firebase Storage bucket is not initialized yet
    return dataUrl;
  }
}

// ==================== USER PROFILE ====================
export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', SAFE_ID(uid)));
    if (!snap.exists()) return null;
    return normalizeTimestamps(snap.data()) as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(profile: UserProfile, isNew: boolean): Promise<void> {
  const safeUid = SAFE_ID(profile.uid);
  const path = `users/${safeUid}`;
  try {
    const payload: Record<string, any> = {
      uid: safeUid,
      email: MAX_STR(profile.email, 254),
      displayName: MAX_STR(profile.displayName || 'Utilizador Atelier', 120),
      preferredLanguage: profile.preferredLanguage === 'en' ? 'en' : 'pt-PT',
      role: profile.role === 'admin' ? 'admin' : 'customer',
      aiCredits: Math.max(0, Math.min(100000, Number(profile.aiCredits) || 0)),
      planId: MAX_STR(profile.planId || 'free', 64),
      gdprConsent: Boolean(profile.gdprConsent),
      bodyMeasurements: profile.bodyMeasurements,
      updatedAt: serverTimestamp(),
    };
    if (profile.photoURL) payload.photoURL = MAX_STR(profile.photoURL, 600);
    if (profile.gdprConsentAt) payload.gdprConsentAt = MAX_STR(profile.gdprConsentAt, 64);

    if (isNew) {
      payload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'users', safeUid), payload);
    } else {
      const existingSnap = await getDoc(doc(db, 'users', safeUid));
      if (!existingSnap.exists()) {
        payload.createdAt = serverTimestamp();
        await setDoc(doc(db, 'users', safeUid), payload);
      } else {
        payload.createdAt = existingSnap.data().createdAt;
        await setDoc(doc(db, 'users', safeUid), payload);
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// ==================== GARMENTS ====================
export async function fetchUserGarments(uid: string): Promise<Garment[]> {
  const path = 'garments';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeTimestamps(d.data()) as Garment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveGarmentDoc(garment: Garment): Promise<void> {
  const id = SAFE_ID(garment.id);
  const path = `garments/${id}`;
  try {
    const docRef = doc(db, 'garments', id);
    const existingSnap = await getDoc(docRef);

    // Strip oversized inline data URLs if > 40KB so Firestore doc stays lean & under 1MB
    const sanitizedPhotos = (garment.photos ?? []).slice(0, 12).map((p) => ({
      ...p,
      url: p.url.length > 60000 ? p.url.slice(0, 0) : p.url,
    })).filter((p) => p.url.length > 0);

    const payload: Record<string, any> = {
      id,
      ownerId: SAFE_ID(garment.ownerId),
      name: MAX_STR(garment.name, 160),
      category: MAX_STR(garment.category, 40),
      commercialSize: MAX_STR(garment.commercialSize, 16),
      mainColor: MAX_STR(garment.mainColor, 60),
      mainColorHex: MAX_STR(garment.mainColorHex, 16),
      secondaryColors: (garment.secondaryColors ?? []).slice(0, 10),
      condition: garment.condition,
      visibleDamage: MAX_STR(garment.visibleDamage, 300),
      stains: MAX_STR(garment.stains, 200),
      existingModifications: MAX_STR(garment.existingModifications, 200),
      fabricType: MAX_STR(garment.fabricType, 40),
      composition: MAX_STR(garment.composition, 200),
      thickness: garment.thickness,
      texture: MAX_STR(garment.texture, 200),
      stretch: garment.stretch,
      photos: sanitizedPhotos,
      measurements: garment.measurements,
      recoveredPanels: (garment.recoveredPanels ?? []).slice(0, 24),
      originalAreaCm2: Number(garment.originalAreaCm2) || 0,
      estimatedRecoverableAreaCm2: Number(garment.estimatedRecoverableAreaCm2) || 0,
      confirmedRecoveredAreaCm2: Number(garment.confirmedRecoveredAreaCm2) || 0,
      usableCuttingAreaCm2: Number(garment.usableCuttingAreaCm2) || 0,
      disassemblyConfirmed: Boolean(garment.disassemblyConfirmed),
      provenance: MAX_STR(garment.provenance, 40),
      updatedAt: serverTimestamp(),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
    };
    if (garment.brand) payload.brand = MAX_STR(garment.brand, 100);
    if (typeof garment.weightGsm === 'number') payload.weightGsm = garment.weightGsm;
    if (garment.aiAnalysis) payload.aiAnalysis = garment.aiAnalysis;

    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteGarmentDoc(garmentId: string): Promise<void> {
  const id = SAFE_ID(garmentId);
  const path = `garments/${id}`;
  try {
    await deleteDoc(doc(db, 'garments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== MATERIAL INVENTORY ====================
export async function fetchMaterialInventory(uid: string): Promise<MaterialInventoryItem[]> {
  const path = 'materialInventory';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeTimestamps(d.data()) as MaterialInventoryItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMaterialInventoryDoc(item: MaterialInventoryItem): Promise<void> {
  const id = SAFE_ID(item.id);
  const path = `materialInventory/${id}`;
  try {
    const payload = {
      id,
      ownerId: SAFE_ID(item.ownerId),
      garmentId: SAFE_ID(item.garmentId),
      garmentName: MAX_STR(item.garmentName, 160),
      panelId: SAFE_ID(item.panelId),
      panelName: MAX_STR(item.panelName, 160),
      material: MAX_STR(item.material, 40),
      color: MAX_STR(item.color, 60),
      colorHex: MAX_STR(item.colorHex, 16),
      lengthCm: Number(item.lengthCm) || 0,
      widthCm: Number(item.widthCm) || 0,
      grainDirection: MAX_STR(item.grainDirection, 32),
      stretch: item.stretch,
      totalAreaCm2: Number(item.totalAreaCm2) || 0,
      reservedAreaCm2: Number(item.reservedAreaCm2) || 0,
      consumedAreaCm2: Number(item.consumedAreaCm2) || 0,
      remainingAreaCm2: Number(item.remainingAreaCm2) || 0,
      associatedProjectIds: (item.associatedProjectIds ?? []).slice(0, 30),
      provenance: MAX_STR(item.provenance, 40),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'materialInventory', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==================== PROJECTS ====================
export async function fetchUserProjects(uid: string): Promise<DesignProject[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeTimestamps(d.data()) as DesignProject);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProjectDoc(project: DesignProject): Promise<void> {
  const id = SAFE_ID(project.id);
  const path = `projects/${id}`;
  try {
    const docRef = doc(db, 'projects', id);
    const existingSnap = await getDoc(docRef);
    const payload: Record<string, any> = {
      id,
      ownerId: SAFE_ID(project.ownerId),
      title: MAX_STR(project.title, 180),
      brief: project.brief,
      concepts: (project.concepts ?? []).slice(0, 10),
      selectedConceptId: MAX_STR(project.selectedConceptId, 128),
      validationStage: project.validationStage,
      costAssumptions: project.costAssumptions,
      sustainability: project.sustainability,
      materialsReserved: Boolean(project.materialsReserved),
      materialsConsumed: Boolean(project.materialsConsumed),
      isFavorite: Boolean(project.isFavorite),
      status: project.status,
      updatedAt: serverTimestamp(),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
    };
    if (project.feasibilityReport) payload.feasibilityReport = project.feasibilityReport;
    if (project.costEstimateDiy) payload.costEstimateDiy = project.costEstimateDiy;
    if (project.costEstimateAtelier) payload.costEstimateAtelier = project.costEstimateAtelier;
    if (project.bodyMeasurements) payload.bodyMeasurements = project.bodyMeasurements;

    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProjectDoc(projectId: string): Promise<void> {
  const id = SAFE_ID(projectId);
  const path = `projects/${id}`;
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== QUOTATIONS & ORDERS ====================
export async function fetchUserQuotations(uid: string): Promise<Quotation[]> {
  const path = 'quotations';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeTimestamps(d.data()) as Quotation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveQuotationDoc(quotation: Quotation): Promise<void> {
  const id = SAFE_ID(quotation.id);
  const path = `quotations/${id}`;
  try {
    const docRef = doc(db, 'quotations', id);
    const existingSnap = await getDoc(docRef);
    const payload = {
      id,
      ownerId: SAFE_ID(quotation.ownerId),
      projectId: SAFE_ID(quotation.projectId),
      projectTitle: MAX_STR(quotation.projectTitle, 180),
      atelierId: SAFE_ID(quotation.atelierId),
      atelierName: MAX_STR(quotation.atelierName, 160),
      requestedAt: MAX_STR(quotation.requestedAt, 64),
      estimatedTotalEur: Number(quotation.estimatedTotalEur) || 0,
      quotedTotalEur: Number(quotation.quotedTotalEur) || 0,
      leadTimeDays: Math.max(1, Number(quotation.leadTimeDays) || 10),
      status: quotation.status,
      notes: MAX_STR(quotation.notes, 1000),
      updatedAt: serverTimestamp(),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
    };
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeTimestamps(d.data()) as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveOrderDoc(order: Order): Promise<void> {
  const id = SAFE_ID(order.id);
  const path = `orders/${id}`;
  try {
    const docRef = doc(db, 'orders', id);
    const existingSnap = await getDoc(docRef);
    const payload = {
      id,
      ownerId: SAFE_ID(order.ownerId),
      projectId: SAFE_ID(order.projectId),
      projectTitle: MAX_STR(order.projectTitle, 180),
      quotationId: SAFE_ID(order.quotationId),
      atelierId: SAFE_ID(order.atelierId),
      atelierName: MAX_STR(order.atelierName, 160),
      totalPriceEur: Number(order.totalPriceEur) || 0,
      paymentStatus: order.paymentStatus,
      productionStatus: order.productionStatus,
      updatedAt: serverTimestamp(),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
    };
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==================== NOTIFICATIONS ====================
export async function fetchUserNotifications(uid: string): Promise<NotificationItem[]> {
  const path = 'notifications';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeTimestamps(d.data()) as NotificationItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveNotificationDoc(notif: NotificationItem): Promise<void> {
  const id = SAFE_ID(notif.id);
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      ownerId: SAFE_ID(notif.ownerId),
      type: notif.type,
      title: MAX_STR(notif.title, 140),
      message: MAX_STR(notif.message, 500),
      read: Boolean(notif.read),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ==================== PLATFORM CONFIG (ADMIN) ====================
export async function loadPlatformConfig(): Promise<PlatformConfig | null> {
  const path = 'platformConfig/default';
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'default'));
    if (!snap.exists()) return null;
    return normalizeTimestamps(snap.data()) as PlatformConfig;
  } catch {
    return null;
  }
}

export async function savePlatformConfigDoc(config: PlatformConfig): Promise<void> {
  const path = 'platformConfig/default';
  try {
    await setDoc(doc(db, 'platformConfig', 'default'), {
      id: 'default',
      brandName: MAX_STR(config.brandName, 100),
      defaultHourlyRateEur: Number(config.defaultHourlyRateEur) || 18,
      defaultVatPercent: Number(config.defaultVatPercent) || 23,
      defaultPlatformFeePercent: Number(config.defaultPlatformFeePercent) || 8,
      defaultDeliveryEur: Number(config.defaultDeliveryEur) || 6.5,
      paymentGatewayConfigured: Boolean(config.paymentGatewayConfigured),
      paymentProviderName: MAX_STR(config.paymentProviderName, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
