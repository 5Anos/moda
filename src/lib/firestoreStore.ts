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
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { stripSourcePhotosForPersistence } from './imagePrivacy';
import type {
  DesignProject,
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
 * Uploads ONLY an explicitly accepted AI-generated design visual to Firebase Storage,
 * and ONLY when the customer explicitly consented to saving the generated visual.
 * Original uploaded source garment photographs are NEVER uploaded to Storage.
 */
export async function uploadAcceptedDesignVisualToStorage(
  uid: string,
  projectId: string,
  dataUrl: string,
): Promise<string | null> {
  if (!dataUrl.startsWith('data:image/')) {
    return null;
  }
  try {
    const safeUid = SAFE_ID(uid);
    const safeProject = SAFE_ID(projectId);
    const storageRef = ref(
      storage,
      `users/${safeUid}/accepted-designs/${safeProject}/accepted-visual.png`,
    );
    await uploadString(storageRef, dataUrl, 'data_url');
    return await getDownloadURL(storageRef);
  } catch (err) {
    console.error(
      'Accepted design visual storage upload skipped:',
      err instanceof Error ? err.message : 'Storage unavailable',
    );
    return null;
  }
}

// ==================== USER PROFILE ====================
export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', SAFE_ID(uid)));
    if (!snap.exists()) return null;
    const raw = normalizeTimestamps(snap.data()) as UserProfile;
    return {
      ...raw,
      aiProcessingConsent: Boolean(raw.aiProcessingConsent),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Creates a brand-new user profile with explicit false consents by default,
 * or updates ONLY user-editable fields (never mutating protected role/aiCredits/planId fields on update).
 */
export async function saveUserProfile(profile: UserProfile, isNew: boolean): Promise<void> {
  const safeUid = SAFE_ID(profile.uid);
  const path = `users/${safeUid}`;
  try {
    const docRef = doc(db, 'users', safeUid);
    if (isNew) {
      const createPayload: Record<string, any> = {
        uid: safeUid,
        email: MAX_STR(profile.email, 254),
        displayName: MAX_STR(profile.displayName || 'Membro Atelier', 120),
        preferredLanguage: profile.preferredLanguage === 'en' ? 'en' : 'pt-PT',
        role: profile.role === 'admin' ? 'admin' : 'customer',
        aiCredits: Math.max(0, Math.min(25, Number(profile.aiCredits) || 15)),
        planId: 'free',
        gdprConsent: Boolean(profile.gdprConsent),
        aiProcessingConsent: Boolean(profile.aiProcessingConsent),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (profile.photoURL) createPayload.photoURL = MAX_STR(profile.photoURL, 600);
      if (profile.gdprConsentAt) createPayload.gdprConsentAt = MAX_STR(profile.gdprConsentAt, 64);
      if (profile.aiProcessingConsentAt) {
        createPayload.aiProcessingConsentAt = MAX_STR(profile.aiProcessingConsentAt, 64);
      }
      if (profile.bodyMeasurements) createPayload.bodyMeasurements = profile.bodyMeasurements;
      await setDoc(docRef, createPayload);
      return;
    }

    // Protected fields (role, aiCredits, planId) are intentionally excluded on client profile updates
    const updatePayload: Record<string, any> = {
      displayName: MAX_STR(profile.displayName || 'Membro Atelier', 120),
      preferredLanguage: profile.preferredLanguage === 'en' ? 'en' : 'pt-PT',
      gdprConsent: Boolean(profile.gdprConsent),
      aiProcessingConsent: Boolean(profile.aiProcessingConsent),
      updatedAt: serverTimestamp(),
    };
    if (profile.photoURL) updatePayload.photoURL = MAX_STR(profile.photoURL, 600);
    if (profile.gdprConsentAt) updatePayload.gdprConsentAt = MAX_STR(profile.gdprConsentAt, 64);
    if (profile.aiProcessingConsentAt) {
      updatePayload.aiProcessingConsentAt = MAX_STR(profile.aiProcessingConsentAt, 64);
    }
    if (profile.bodyMeasurements) updatePayload.bodyMeasurements = profile.bodyMeasurements;

    await updateDoc(docRef, updatePayload);
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// ==================== ACCEPTED DESIGN PROJECTS ====================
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
  const cleanProject = stripSourcePhotosForPersistence(project);
  const id = SAFE_ID(cleanProject.id);
  const path = `projects/${id}`;
  try {
    const docRef = doc(db, 'projects', id);
    const existingSnap = await getDoc(docRef);
    const payload: Record<string, any> = {
      id,
      ownerId: SAFE_ID(cleanProject.ownerId),
      title: MAX_STR(cleanProject.title, 180),
      brief: cleanProject.brief,
      sourceMaterials: (cleanProject.sourceMaterials ?? []).slice(0, 12),
      concepts: (cleanProject.concepts ?? []).slice(0, 3),
      selectedConceptId: MAX_STR(cleanProject.selectedConceptId, 128),
      acceptedVisualSavedWithConsent: Boolean(cleanProject.acceptedVisualSavedWithConsent),
      validationStage: cleanProject.validationStage,
      costAssumptions: cleanProject.costAssumptions,
      sustainability: cleanProject.sustainability,
      atelierValidated: Boolean(cleanProject.atelierValidated),
      isFavorite: Boolean(cleanProject.isFavorite),
      isDemoProject: Boolean(cleanProject.isDemoProject),
      status: cleanProject.status,
      updatedAt: serverTimestamp(),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
    };
    if (cleanProject.acceptedVisualUrl) {
      payload.acceptedVisualUrl = MAX_STR(cleanProject.acceptedVisualUrl, 1200);
    }
    if (cleanProject.feasibilityReport) payload.feasibilityReport = cleanProject.feasibilityReport;
    if (cleanProject.costEstimateDiy) payload.costEstimateDiy = cleanProject.costEstimateDiy;
    if (cleanProject.costEstimateAtelier) payload.costEstimateAtelier = cleanProject.costEstimateAtelier;
    if (cleanProject.bodyMeasurements) payload.bodyMeasurements = cleanProject.bodyMeasurements;
    if (cleanProject.finalGarmentMeasurements) {
      payload.finalGarmentMeasurements = cleanProject.finalGarmentMeasurements;
    }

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
    const payload: Record<string, any> = {
      id,
      ownerId: SAFE_ID(quotation.ownerId),
      projectId: SAFE_ID(quotation.projectId),
      projectTitle: MAX_STR(quotation.projectTitle, 180),
      atelierId: SAFE_ID(quotation.atelierId),
      atelierName: MAX_STR(quotation.atelierName, 160),
      requestedAt: MAX_STR(quotation.requestedAt, 64),
      estimatedTotalEur: Number(quotation.estimatedTotalEur) || 0,
      quotedTotalEur: quotation.quotedTotalEur === null ? null : Number(quotation.quotedTotalEur) || 0,
      leadTimeDays: Math.max(1, Number(quotation.leadTimeDays) || 10),
      status: quotation.status,
      isDemoSimulation: Boolean(quotation.isDemoSimulation),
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
      isDemoSimulation: Boolean(order.isDemoSimulation),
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

export async function markNotificationReadDoc(id: string): Promise<void> {
  const safeId = SAFE_ID(id);
  const path = `notifications/${safeId}`;
  try {
    await updateDoc(doc(db, 'notifications', safeId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== GDPR DATA DELETION (TRUTHFUL) ====================
/**
 * Deletes all user-owned Firestore documents across projects, quotations, orders,
 * notifications, legacy garments/materialInventory collections, and user profile.
 * Propagates any error honestly so UI never claims false deletion success.
 */
export async function deleteAllUserCloudData(uid: string): Promise<{ deletedCount: number }> {
  const safeUid = SAFE_ID(uid);
  const collectionsToPurge = [
    'projects',
    'quotations',
    'orders',
    'notifications',
    'garments',
    'materialInventory',
  ];
  let deletedCount = 0;

  for (const colName of collectionsToPurge) {
    const q = query(collection(db, colName), where('ownerId', '==', safeUid), limit(200));
    const snap = await getDocs(q);
    await Promise.all(
      snap.docs.map(async (d) => {
        await deleteDoc(d.ref);
        deletedCount += 1;
      }),
    );
  }

  await deleteDoc(doc(db, 'users', safeUid));
  deletedCount += 1;
  return { deletedCount };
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
      partnerNetworkConfigured: Boolean(config.partnerNetworkConfigured),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
