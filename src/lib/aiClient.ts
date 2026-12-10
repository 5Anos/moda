import { auth } from './firebase';
import type { AtelierApprovalRecord, Language } from '../types/studio';
import { parseApiJsonResponse, resolveApiUrl } from './apiResponse';

export interface ServerConfigHealth {
  ok: boolean;
  environment: string;
  proprietaryEngineVersion: string;
  externalAiDependencies: 'none';
  generativeWeightsDeployed: boolean;
  firebaseAdminConfigured: boolean;
  stripeSecretConfigured: boolean;
  stripeWebhookConfigured: boolean;
  partnerEmailsConfigured?: boolean;
  adminEmailsConfigured?: boolean;
  corsOriginsConfigured: boolean;
  checkedAt: string;
}

export interface VerifiedSessionRoleResponse {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: 'customer' | 'partner' | 'admin';
}

export interface StripeCheckoutResponse {
  available: boolean;
  checkoutUrl?: string;
  sessionId?: string;
  amountDueEur?: number;
  billingCycle?: 'one_time' | 'monthly';
  missingEnvVars?: string[];
  reason?: string;
}

const API_BASE_URL =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
    : undefined;

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const user = auth.currentUser;
  if (user) {
    const idToken = await user.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export async function fetchVerifiedSessionRole(
  language: Language,
): Promise<VerifiedSessionRoleResponse | null> {
  if (!auth.currentUser) return null;
  try {
    const endpoint = '/api/auth/session-role';
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
      method: 'GET',
      headers,
    });
    if (!res.ok) return null;
    return await parseApiJsonResponse<VerifiedSessionRoleResponse>(res, language, endpoint);
  } catch {
    return null;
  }
}

export async function fetchAdminConfigHealth(language: Language): Promise<ServerConfigHealth> {
  const endpoint = '/api/admin/config-health';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'GET',
    headers,
  });
  return parseApiJsonResponse<ServerConfigHealth>(res, language, endpoint);
}

export async function requestAtelierProjectApproval(params: {
  projectId: string;
  projectVersion: number;
  checksCompleted: string[];
  conditions: string;
  language: Language;
}): Promise<AtelierApprovalRecord> {
  const endpoint = '/api/atelier/approve-project';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      projectId: params.projectId,
      projectVersion: params.projectVersion,
      checksCompleted: params.checksCompleted,
      conditions: params.conditions,
      language: params.language,
    }),
  });
  const data = await parseApiJsonResponse<{ approval?: AtelierApprovalRecord }>(
    res,
    params.language,
    endpoint,
  );
  if (!data.approval) {
    throw new Error(
      params.language === 'en'
        ? 'Atelier approval endpoint returned an incomplete response.'
        : 'O servidor de validação de ateliê devolveu uma resposta incompleta.',
    );
  }
  return data.approval;
}

export async function createStripeCheckoutSession(params: {
  mode: 'credit_pack' | 'subscription' | 'atelier_order';
  itemId: string;
  title: string;
  amountEur: number;
  projectId?: string;
  orderId?: string;
  language: Language;
}): Promise<StripeCheckoutResponse> {
  const endpoint = '/api/payments/checkout';
  const headers = await getAuthHeaders();
  const res = await fetch(resolveApiUrl(endpoint, API_BASE_URL), {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const rawText = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    return {
      available: false,
      reason:
        params.language === 'en'
          ? 'Payment server is unavailable on this deployment.'
          : 'O servidor de pagamentos está indisponível nesta publicação.',
    };
  }
  if (!res.ok) {
    return {
      available: false,
      amountDueEur: typeof parsed.amountDueEur === 'number' ? parsed.amountDueEur : params.amountEur,
      billingCycle:
        parsed.billingCycle === 'monthly' || parsed.billingCycle === 'one_time'
          ? parsed.billingCycle
          : undefined,
      missingEnvVars: Array.isArray(parsed.missingEnvVars)
        ? (parsed.missingEnvVars as string[])
        : undefined,
      reason:
        typeof parsed.error === 'string'
          ? parsed.error
          : typeof parsed.reason === 'string'
            ? parsed.reason
            : params.language === 'en'
              ? 'Online payments are not yet configured on this server.'
              : 'Os pagamentos online ainda não estão configurados neste servidor.',
    };
  }
  return {
    available: Boolean(parsed.available ?? parsed.checkoutUrl),
    checkoutUrl: typeof parsed.checkoutUrl === 'string' ? parsed.checkoutUrl : undefined,
    sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : undefined,
    reason: typeof parsed.reason === 'string' ? parsed.reason : undefined,
  };
}
