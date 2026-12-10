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
import { deleteObject, getDownloadURL, listAll, ref, uploadString } from 'firebase/storage';
import { deleteUser, type User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { stripSourcePhotosForPersistence } from './imagePrivacy';
import type {
  AtelierApprovalRecord,
  DesignProject,
  NotificationItem,
  Order,
  PartnerAtelier,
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

    // Protected fields (role, aiCredits, planId, partnerAtelierId) are intentionally excluded on client profile updates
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
      projectVersion: Math.max(1, Number(cleanProject.projectVersion) || 1),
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
    if (cleanProject.atelierApproval) {
      payload.atelierApproval = cleanProject.atelierApproval;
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

export async function updateProjectFavoriteDoc(
  projectId: string,
  isFavorite: boolean,
): Promise<void> {
  const id = SAFE_ID(projectId);
  const path = `projects/${id}`;
  try {
    await updateDoc(doc(db, 'projects', id), {
      isFavorite: Boolean(isFavorite),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProjectStatusDoc(
  projectId: string,
  status: DesignProject['status'],
): Promise<void> {
  const id = SAFE_ID(projectId);
  const path = `projects/${id}`;
  try {
    await updateDoc(doc(db, 'projects', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveAtelierApprovalDoc(
  approval: AtelierApprovalRecord,
  ownerId: string,
): Promise<void> {
  const id = SAFE_ID(approval.id);
  const path = `atelierApprovals/${id}`;
  try {
    await setDoc(doc(db, 'atelierApprovals', id), {
      id,
      ownerId: SAFE_ID(ownerId),
      projectId: SAFE_ID(approval.projectId),
      approvedByUid: SAFE_ID(approval.approvedByUid),
      approvedByEmail: MAX_STR(approval.approvedByEmail, 254),
      approvedByRole: approval.approvedByRole === 'admin' ? 'admin' : 'partner',
      projectVersion: Math.max(1, Number(approval.projectVersion) || 1),
      checksCompleted: (approval.checksCompleted ?? []).slice(0, 12),
      conditions: MAX_STR(approval.conditions, 600),
      approvedAt: MAX_STR(approval.approvedAt, 64),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ==================== REAL PARTNER ATELIERS ====================
export async function fetchPartnerAteliers(): Promise<PartnerAtelier[]> {
  const path = 'partners';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeTimestamps(d.data()) as PartnerAtelier);
  } catch {
    return [];
  }
}

export async function savePartnerAtelierDoc(partner: PartnerAtelier): Promise<void> {
  const id = SAFE_ID(partner.id);
  const path = `partners/${id}`;
  try {
    const docRef = doc(db, 'partners', id);
    const existingSnap = await getDoc(docRef);
    await setDoc(docRef, {
      id,
      ownerUid: partner.ownerUid ? SAFE_ID(partner.ownerUid) : '',
      email: MAX_STR(partner.email, 254),
      name: MAX_STR(partner.name, 140),
      city: MAX_STR(partner.city, 100),
      specialties: (partner.specialties ?? []).slice(0, 12),
      supportedCategories: (partner.supportedCategories ?? []).slice(0, 12),
      services: (partner.services ?? []).slice(0, 12),
      hourlyRateEur: Math.max(5, Number(partner.hourlyRateEur) || 20),
      leadTimeDays: Math.max(1, Number(partner.leadTimeDays) || 12),
      bioPt: MAX_STR(partner.bioPt, 600),
      bioEn: MAX_STR(partner.bioEn, 600),
      isDemoExample: false,
      verified: Boolean(partner.verified),
      active: partner.active !== false,
      updatedAt: serverTimestamp(),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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

// ==================== GDPR PAGINATED DATA & ACCOUNT DELETION ====================
export interface CloudDeletionReport {
  deletedDocs: number;
  deletedStorageFiles: number;
  authAccountDeleted: boolean;
  warnings: string[];
}

async function deleteStoragePrefixRecursive(prefixPath: string): Promise<number> {
  let count = 0;
  const folderRef = ref(storage, prefixPath);
  const listing = await listAll(folderRef);
  for (const item of listing.items) {
    await deleteObject(item);
    count += 1;
  }
  for (const subPrefix of listing.prefixes) {
    count += await deleteStoragePrefixRecursive(subPrefix.fullPath);
  }
  return count;
}

/**
 * Deletes ALL user-owned Firestore documents using paginated loops until empty,
 * deletes any accepted visuals in Firebase Storage, and attempts to delete the Firebase Auth account.
 * Reports every step transparently so partial failures are never disguised as complete erasure.
 */
export async function deleteAllUserCloudData(
  uid: string,
  firebaseUser?: User | null,
): Promise<CloudDeletionReport> {
  const safeUid = SAFE_ID(uid);
  const collectionsToPurge = [
    'projects',
    'quotations',
    'orders',
    'notifications',
    'creditTransactions',
    'atelierApprovals',
    'garments',
    'materialInventory',
  ];

  let deletedDocs = 0;
  let deletedStorageFiles = 0;
  let authAccountDeleted = false;
  const warnings: string[] = [];

  for (const colName of collectionsToPurge) {
    try {
      let hasMore = true;
      let guard = 0;
      while (hasMore && guard < 25) {
        guard += 1;
        const q = query(collection(db, colName), where('ownerId', '==', safeUid), limit(100));
        const snap = await getDocs(q);
        if (snap.empty) {
          hasMore = false;
          break;
        }
        await Promise.all(
          snap.docs.map(async (d) => {
            await deleteDoc(d.ref);
            deletedDocs += 1;
          }),
        );
        if (snap.size < 100) {
          hasMore = false;
        }
      }
    } catch (err) {
      warnings.push(
        `Firestore (${colName}): ${err instanceof Error ? err.message : 'permission or network error'}`,
      );
    }
  }

  try {
    await deleteDoc(doc(db, 'users', safeUid));
    deletedDocs += 1;
  } catch (err) {
    warnings.push(`Firestore (users/${safeUid}): ${err instanceof Error ? err.message : 'failed'}`);
  }

  try {
    deletedStorageFiles = await deleteStoragePrefixRecursive(`users/${safeUid}/accepted-designs`);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code !== 'storage/object-not-found') {
      warnings.push(
        `Storage (accepted-designs): ${err instanceof Error ? err.message : 'cleanup skipped'}`,
      );
    }
  }

  if (firebaseUser) {
    try {
      await deleteUser(firebaseUser);
      authAccountDeleted = true;
    } catch (err: any) {
      const code = String(err?.code || '');
      warnings.push(
        code === 'auth/requires-recent-login'
          ? 'Firebase Auth requer início de sessão recente antes de eliminar a conta de autenticação. Inicie sessão novamente e repita o pedido para remover também a conta Google/Firebase.'
          : `Firebase Auth: ${err instanceof Error ? err.message : 'failed to delete auth user'}`,
      );
    }
  }

  return { deletedDocs, deletedStorageFiles, authAccountDeleted, warnings };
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
