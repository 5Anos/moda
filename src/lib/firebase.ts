import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import type { FirestoreConnectionReport, FirestoreConnectionStatus } from '../types/studio';

export const app = initializeApp(firebaseConfig);

// CRITICAL: Always pass explicit firestoreDatabaseId from provisioned config
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Pure diagnostic classifier for Firestore connectivity failures.
 * NEVER conflates permission-denied or auth errors with a successful verified connection.
 */
export function classifyFirestoreError(error: unknown): {
  status: FirestoreConnectionStatus;
  code: string;
  message: string;
} {
  const errObj = error as { code?: string; message?: string } | null;
  const code = String(errObj?.code || '').toLowerCase();
  const msg = String(errObj?.message || error || '');
  const lowerMsg = msg.toLowerCase();

  if (code === 'permission-denied' || lowerMsg.includes('missing or insufficient permissions')) {
    return {
      status: 'permission_denied',
      code: code || 'permission-denied',
      message: msg || 'Firestore rejected the request due to security rules (permission-denied).',
    };
  }
  if (
    code === 'unauthenticated' ||
    code.startsWith('auth/') ||
    lowerMsg.includes('unauthenticated') ||
    lowerMsg.includes('invalid credential')
  ) {
    return {
      status: 'auth_failure',
      code: code || 'unauthenticated',
      message: msg || 'Firebase authentication credential was rejected.',
    };
  }
  if (
    code === 'invalid-argument' ||
    code === 'failed-precondition' ||
    code === 'not-found' ||
    lowerMsg.includes('database') && lowerMsg.includes('does not exist') ||
    lowerMsg.includes('api key not valid') ||
    lowerMsg.includes('project not found')
  ) {
    return {
      status: 'invalid_config',
      code: code || 'invalid-config',
      message: msg || 'Firebase project or Firestore database configuration appears invalid.',
    };
  }
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    lowerMsg.includes('the client is offline') ||
    lowerMsg.includes('failed to get document because the client is offline') ||
    lowerMsg.includes('network') ||
    lowerMsg.includes('timed out')
  ) {
    return {
      status: 'network_failure',
      code: code || 'unavailable',
      message: msg || 'Unable to reach Firestore servers (network failure or client offline).',
    };
  }

  return {
    status: 'unavailable',
    code: code || 'unknown',
    message: msg || 'Firestore connectivity could not be confirmed.',
  };
}

/**
 * Honest Firestore connectivity probe.
 * Distinguishes:
 *  - 'connected': live server round-trip succeeded and test doc exists
 *  - 'missing_test_doc': live server round-trip succeeded and doc does not exist
 *  - 'permission_denied': server rejected read due to security rules (NOT treated as verified connected)
 *  - 'auth_failure': invalid/unauthenticated credentials
 *  - 'invalid_config': project/database ID misconfiguration
 *  - 'network_failure': offline / network / timeout
 *  - 'unavailable': unknown failure
 */
export async function testFirestoreConnection(): Promise<FirestoreConnectionReport> {
  const checkedAt = new Date().toISOString();
  const projectId = firebaseConfig.projectId || '';
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';

  if (!projectId || !firebaseConfig.apiKey) {
    return {
      status: 'invalid_config',
      reachable: false,
      databaseId,
      projectId,
      code: 'missing-config',
      message: 'firebase-applet-config.json is missing projectId or apiKey.',
      checkedAt,
    };
  }

  try {
    const snap = await getDocFromServer(doc(db, 'test', 'connection'));
    if (snap.exists()) {
      return {
        status: 'connected',
        reachable: true,
        databaseId,
        projectId,
        message: 'Verified live Firestore server connection (test/connection readable).',
        checkedAt,
      };
    }
    return {
      status: 'missing_test_doc',
      reachable: true,
      databaseId,
      projectId,
      message:
        'Firestore server round-trip succeeded; diagnostic document test/connection does not exist.',
      checkedAt,
    };
  } catch (error) {
    const classified = classifyFirestoreError(error);
    return {
      status: classified.status,
      reachable: false,
      databaseId,
      projectId,
      code: classified.code,
      message: classified.message,
      checkedAt,
    };
  }
}
