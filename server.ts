import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL?.trim() || 'gemini-3.1-flash-lite';
const GEMINI_DESIGN_MODEL = process.env.GEMINI_DESIGN_MODEL?.trim() || 'gemini-3.1-flash-lite';
const GEMINI_FALLBACK_TEXT_MODEL =
  GEMINI_TEXT_MODEL === 'gemini-3.1-flash-lite' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
const GEMINI_IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL?.trim() || '';
const GEMINI_ATTEMPT_TIMEOUT_MS = 35_000;

const BOOTSTRAPPED_ADMIN_EMAIL = 'imaginebycarla2023@gmail.com';
const PARTNER_EMAILS = new Set(
  (process.env.PARTNER_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTOS_PER_REQUEST = 6;
const MAX_VISUAL_REF_PHOTOS = 4;
const MAX_SINGLE_PHOTO_BYTES = 1_250_000; // ~1.25 MB per compressed image
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 30;

const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
);

const VALID_STYLE_ENUM = [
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

const VALID_FABRIC_ENUM = [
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

const VALID_COMPLEXITY_ENUM = ['simple', 'intermediate', 'couture'];
const VALID_STRETCH_ENUM = ['none', 'low', 'medium', 'high'];

function safeParseGeminiJson<T>(rawText: string | undefined): T {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    throw new SyntaxError('Empty Gemini response text');
  }
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(unfenced) as T;
}

function classifyGeminiError(
  error: unknown,
  isPt: boolean,
  fallbackPt: string,
  fallbackEn: string,
): { status: number; message: string } {
  const errObj = error as { status?: number; code?: number; message?: string; name?: string } | null;
  const rawMsg = typeof errObj?.message === 'string' ? errObj.message : '';
  const upperMsg = rawMsg.toUpperCase();
  const statusCode = Number(errObj?.status ?? errObj?.code ?? 0);

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    upperMsg.includes('API_KEY_INVALID') ||
    upperMsg.includes('API KEY NOT VALID') ||
    upperMsg.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 502,
      message: isPt
        ? 'A chave GEMINI_API_KEY do servidor foi rejeitada ou não tem permissões para o modelo configurado.'
        : 'The server GEMINI_API_KEY was rejected or lacks permission for the configured Gemini model.',
    };
  }

  if (statusCode === 404 || upperMsg.includes('NOT_FOUND') || upperMsg.includes('IS NOT FOUND')) {
    return {
      status: 502,
      message: isPt
        ? `O modelo Gemini configurado (${GEMINI_TEXT_MODEL}) não está disponível para esta conta.`
        : `The configured Gemini model (${GEMINI_TEXT_MODEL}) is not available for this account.`,
    };
  }

  if (
    statusCode === 429 ||
    upperMsg.includes('RESOURCE_EXHAUSTED') ||
    upperMsg.includes('QUOTA') ||
    upperMsg.includes('RATE LIMIT')
  ) {
    return {
      status: 429,
      message: isPt
        ? 'Limite temporário de quota da API Google Gemini atingido. Tente novamente dentro de instantes.'
        : 'Temporary Google Gemini API quota limit reached. Please try again shortly.',
    };
  }

  if (
    statusCode === 503 ||
    upperMsg.includes('UNAVAILABLE') ||
    upperMsg.includes('HIGH DEMAND') ||
    upperMsg.includes('OVERLOADED')
  ) {
    return {
      status: 503,
      message: isPt
        ? 'O modelo Google Gemini está temporariamente sobrecarregado. Tente novamente dentro de alguns segundos.'
        : 'The Google Gemini model is temporarily experiencing high demand. Please retry in a few seconds.',
    };
  }

  if (
    statusCode === 504 ||
    upperMsg.includes('DEADLINE_EXCEEDED') ||
    upperMsg.includes('TIMEOUT') ||
    upperMsg.includes('ETIMEDOUT') ||
    errObj?.name === 'AbortError'
  ) {
    return {
      status: 504,
      message: isPt
        ? 'O pedido ao Google Gemini excedeu o tempo limite. Tente novamente.'
        : 'The Google Gemini request timed out. Please try again.',
    };
  }

  if (error instanceof SyntaxError) {
    return {
      status: 502,
      message: isPt
        ? 'A resposta estruturada da IA chegou incompleta. Tente gerar novamente.'
        : 'The AI structured response was incomplete. Please try generating again.',
    };
  }

  return {
    status: 500,
    message: isPt ? fallbackPt : fallbackEn,
  };
}

function isTransientModelUnavailable(error: unknown): boolean {
  const errObj = error as { status?: number; code?: number; message?: string } | null;
  const statusCode = Number(errObj?.status ?? errObj?.code ?? 0);
  const upperMsg = typeof errObj?.message === 'string' ? errObj.message.toUpperCase() : '';
  return (
    statusCode === 503 ||
    statusCode === 504 ||
    upperMsg.includes('UNAVAILABLE') ||
    upperMsg.includes('HIGH DEMAND') ||
    upperMsg.includes('OVERLOADED')
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const timeoutErr = new Error(`${label} timed out after ${timeoutMs}ms`);
          (timeoutErr as { status?: number }).status = 504;
          reject(timeoutErr);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateJsonWithFallback(params: {
  contents: unknown;
  responseSchema: Record<string, unknown>;
  primaryModel?: string;
}): Promise<{ text: string | undefined; modelUsed: string }> {
  if (!ai) {
    throw new Error('GEMINI_API_KEY not configured');
  }
  const primary = params.primaryModel || GEMINI_TEXT_MODEL;
  const fallback =
    primary === 'gemini-3.1-flash-lite' ? 'gemini-4-hydrogen' : GEMINI_FALLBACK_TEXT_MODEL;
  const modelsToTry = primary === fallback ? [primary] : [primary, fallback];
  let lastError: unknown;

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    const config: Record<string, unknown> = {
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
    };
    if (model.startsWith('gemini-4')) {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents as never,
          config: config as never,
        }),
        GEMINI_ATTEMPT_TIMEOUT_MS,
        `Gemini (${model})`,
      );
      return { text: response.text, modelUsed: model };
    } catch (err) {
      lastError = err;
      if (i === 0 && modelsToTry.length > 1 && isTransientModelUnavailable(err)) {
        console.warn(
          `Primary Gemini model ${model} temporarily unavailable/timed out; retrying with ${modelsToTry[1]}.`,
        );
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function extractDistinctValidConcepts(rawConcepts: unknown): Record<string, unknown>[] {
  if (!Array.isArray(rawConcepts)) return [];
  const seenNames = new Set<string>();
  const valid: Record<string, unknown>[] = [];
  for (const item of rawConcepts) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawName = typeof rec.name === 'string' ? rec.name.trim() : '';
    if (!rawName) continue;
    const key = rawName.toLowerCase().replace(/\s+/g, ' ');
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    valid.push(rec);
  }
  return valid;
}

function validateAndParseInlineImage(
  dataUrl: unknown,
): { ok: true; mimeType: string; data: string } | { ok: false; status: number; error: string } {
  if (typeof dataUrl !== 'string') {
    return { ok: false, status: 400, error: 'Formato de imagem inválido.' };
  }
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { ok: false, status: 400, error: 'Formato de imagem inválido.' };
  }
  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return { ok: false, status: 400, error: 'Apenas imagens JPEG, PNG ou WEBP são permitidas.' };
  }
  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  if (approxBytes > MAX_SINGLE_PHOTO_BYTES) {
    return {
      ok: false,
      status: 413,
      error: 'Uma das fotografias excede o tamanho máximo permitido após compressão.',
    };
  }
  return { ok: true, mimeType, data: base64Data };
}

function verifyStripeWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader || !secret) return false;
  const segments = signatureHeader.split(',').map((s) => s.trim());
  let timestamp = '';
  const v1Signatures: string[] = [];
  for (const segment of segments) {
    const [key, value] = segment.split('=');
    if (key === 't' && value) timestamp = value;
    if (key === 'v1' && value) v1Signatures.push(value);
  }
  if (!timestamp || v1Signatures.length === 0) return false;

  // Reject replayed webhooks older than 5 minutes
  const tsSeconds = Number(timestamp);
  if (!Number.isFinite(tsSeconds)) return false;
  const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - tsSeconds);
  if (ageSeconds > 300) return false;

  const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
  const expectedHex = crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');

  for (const candidate of v1Signatures) {
    if (!/^[a-fA-F0-9]+$/.test(candidate)) continue;
    const candidateBuf = Buffer.from(candidate, 'hex');
    if (candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf)) {
      return true;
    }
  }
  return false;
}

// Initialize Firebase Admin Auth strictly with projectId (zero-IAM ID token verification works on all projects)
let firebaseProjectId = process.env.GOOGLE_CLOUD_PROJECT || '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (parsedCfg.projectId) firebaseProjectId = parsedCfg.projectId;
  }
} catch {
  // Config file absent in minimal environments
}

if (firebaseProjectId && getApps().length === 0) {
  initializeApp({ projectId: firebaseProjectId });
}

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface AuthenticatedRequest extends Request {
  verifiedUid?: string;
  verifiedEmail?: string;
  verifiedEmailVerified?: boolean;
  verifiedRole?: 'customer' | 'partner' | 'admin';
}

// Per-user sliding window rate limiter (in-memory per server instance)
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(uid: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (rateBuckets.get(uid) ?? []).filter((t) => t > cutoff);
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    rateBuckets.set(uid, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  rateBuckets.set(uid, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

function resolveVerifiedRole(decoded: {
  email?: string;
  email_verified?: boolean;
  role?: unknown;
  admin?: unknown;
  partner?: unknown;
}): 'customer' | 'partner' | 'admin' {
  const email = (decoded.email ?? '').trim().toLowerCase();
  const isVerified = decoded.email_verified === true;
  if (isVerified && email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return 'admin';
  }
  if (decoded.role === 'admin' || decoded.admin === true) {
    return 'admin';
  }
  if (decoded.role === 'partner' || decoded.partner === true) {
    return 'partner';
  }
  if (isVerified && email && PARTNER_EMAILS.has(email)) {
    return 'partner';
  }
  return 'customer';
}

/**
 * Verifies the Firebase ID token from Authorization: Bearer <token> using Firebase Admin SDK.
 * Also applies per-user sliding-window rate limiting.
 */
async function requireVerifiedFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error:
        'Autenticação obrigatória: inicie sessão com Firebase para utilizar os serviços em direto.',
    });
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    return res.status(401).json({ error: 'Token de autenticação inválido.' });
  }

  if (getApps().length === 0) {
    return res.status(503).json({
      error: 'Configuração de projeto Firebase em falta no servidor para validar sessões.',
    });
  }

  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    req.verifiedUid = decoded.uid;
    req.verifiedEmail = decoded.email ?? '';
    req.verifiedEmailVerified = decoded.email_verified === true;
    req.verifiedRole = resolveVerifiedRole(decoded as never);

    const rate = checkRateLimit(decoded.uid);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      return res.status(429).json({
        error: `Limite temporário de pedidos atingido. Tente novamente em ${rate.retryAfterSec} segundos.`,
      });
    }
    return next();
  } catch {
    return res.status(401).json({
      error: 'Sessão expirada ou inválida. Volte a iniciar sessão para continuar.',
    });
  }
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (req.verifiedRole !== 'admin' || !req.verifiedEmailVerified) {
    return res.status(403).json({
      error: 'Acesso reservado a administradores verificados.',
    });
  }
  return next();
}

function requirePartnerOrAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (
    (req.verifiedRole !== 'partner' && req.verifiedRole !== 'admin') ||
    !req.verifiedEmailVerified
  ) {
    return res.status(403).json({
      error:
        'Apenas ateliês parceiros verificados ou administradores podem emitir validação técnica de produção.',
    });
  }
  return next();
}

const app = express();

// Ensure all /api/* routes handle allowlisted CORS (when configured) and default to JSON responses
app.use('/api', (req, res, next) => {
  res.type('application/json');
  const origin = req.headers.origin?.replace(/\/+$/, '');
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,Accept');
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  return next();
});

/**
 * STRIPE WEBHOOK — mounted BEFORE express.json() so HMAC-SHA256 verification uses exact raw Buffer bytes.
 */
app.post(
  '/api/payments/webhook',
  express.raw({ type: 'application/json', limit: '2mb' }),
  (req: Request, res: Response) => {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
    if (!webhookSecret) {
      return res.status(503).json({
        received: false,
        available: false,
        missingEnvVars: ['STRIPE_WEBHOOK_SECRET'],
        error:
          'Webhook Stripe não configurado no servidor: defina STRIPE_WEBHOOK_SECRET antes de ativar pagamentos.',
      });
    }

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    const signatureHeader = req.headers['stripe-signature'];
    const sigValue = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;

    if (!verifyStripeWebhookSignature(rawBody, sigValue, webhookSecret)) {
      return res.status(400).json({
        received: false,
        error: 'Assinatura Stripe-Signature ausente ou inválida.',
      });
    }

    try {
      const event = JSON.parse(rawBody.toString('utf8')) as {
        id?: string;
        type?: string;
      };
      return res.status(200).json({
        received: true,
        verified: true,
        eventId: event.id ?? null,
        eventType: event.type ?? 'unknown',
      });
    } catch {
      return res.status(400).json({
        received: false,
        error: 'Payload JSON do webhook Stripe inválido.',
      });
    }
  },
);

app.use(express.json({ limit: '8mb' }));

// Health check (never exposes secrets or user payloads)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(ai),
    textModel: GEMINI_TEXT_MODEL,
    designModel: GEMINI_DESIGN_MODEL,
    imageModelConfigured: Boolean(ai && GEMINI_IMAGE_MODEL),
    authVerificationReady: getApps().length > 0,
    stripeConfigured: Boolean(
      process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim(),
    ),
  });
});

/**
 * ADMIN SERVER CONFIGURATION HEALTH (verified admin only, zero secrets exposed)
 */
app.get(
  '/api/admin/config-health',
  requireVerifiedFirebaseUser,
  requireAdmin,
  (_req: AuthenticatedRequest, res) => {
    return res.json({
      ok: true,
      environment: process.env.NODE_ENV || 'development',
      geminiApiKeyConfigured: Boolean(ai),
      geminiTextModel: GEMINI_TEXT_MODEL,
      geminiImageModelConfigured: Boolean(ai && GEMINI_IMAGE_MODEL),
      geminiImageModel: GEMINI_IMAGE_MODEL || null,
      firebaseAdminConfigured: getApps().length > 0,
      stripeSecretConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      stripeWebhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
      corsOriginsConfigured: ALLOWED_ORIGINS.size > 0,
      checkedAt: new Date().toISOString(),
    });
  },
);

/**
 * SERVER-VERIFIED PROFESSIONAL ATELIER APPROVAL
 * Customers can NEVER self-issue production_ready approvals.
 */
app.post(
  '/api/atelier/approve-project',
  requireVerifiedFirebaseUser,
  requirePartnerOrAdmin,
  (req: AuthenticatedRequest, res) => {
    const {
      projectId = '',
      projectVersion = 1,
      checksCompleted = [],
      conditions = '',
      language = 'pt-PT',
    } = req.body ?? {};
    const isPt = language !== 'en';

    const cleanProjectId = typeof projectId === 'string' ? projectId.trim().slice(0, 120) : '';
    const cleanVersion = Number.isInteger(Number(projectVersion)) && Number(projectVersion) > 0
      ? Number(projectVersion)
      : 1;
    const cleanChecks = Array.isArray(checksCompleted)
      ? checksCompleted
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          .map((c) => c.trim().slice(0, 180))
          .slice(0, 12)
      : [];
    const cleanConditions =
      typeof conditions === 'string' ? conditions.trim().slice(0, 600) : '';

    if (!cleanProjectId) {
      return res.status(400).json({
        error: isPt ? 'projectId é obrigatório.' : 'projectId is required.',
      });
    }
    if (cleanChecks.length === 0) {
      return res.status(400).json({
        error: isPt
          ? 'Indique pelo menos uma verificação técnica concluída.'
          : 'Provide at least one completed technical check.',
      });
    }

    const approvedByRole: 'partner' | 'admin' =
      req.verifiedRole === 'admin' ? 'admin' : 'partner';

    const approval = {
      id: `apr-${crypto.randomUUID()}`,
      projectId: cleanProjectId,
      approvedByUid: req.verifiedUid || '',
      approvedByEmail: req.verifiedEmail || '',
      approvedByRole,
      approvedAt: new Date().toISOString(),
      projectVersion: cleanVersion,
      checksCompleted: cleanChecks,
      conditions: cleanConditions,
    };

    return res.json({ approval });
  },
);

/**
 * HONEST STRIPE CHECKOUT SESSION ENDPOINT
 * Returns 503 with exact missing env vars when Stripe is not configured — never fakes payment success.
 */
app.post('/api/payments/checkout', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const {
    mode = 'credit_pack',
    itemId = '',
    title = '',
    amountEur = 0,
    projectId = '',
    orderId = '',
    language = 'pt-PT',
  } = req.body ?? {};
  const isPt = language !== 'en';

  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim() || '';
  const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  const missingEnvVars: string[] = [];
  if (!stripeSecret) missingEnvVars.push('STRIPE_SECRET_KEY');
  if (!stripeWebhookSecret) missingEnvVars.push('STRIPE_WEBHOOK_SECRET');

  if (missingEnvVars.length > 0) {
    return res.status(503).json({
      available: false,
      missingEnvVars,
      error: isPt
        ? `Pagamentos Stripe não configurados neste servidor. Variáveis em falta: ${missingEnvVars.join(', ')}. Nenhum valor foi cobrado.`
        : `Stripe payments are not configured on this server. Missing environment variables: ${missingEnvVars.join(', ')}. No charge was made.`,
    });
  }

  const parsedAmount = Number(amountEur);
  const safeTitle = typeof title === 'string' ? title.trim().slice(0, 120) : '';
  const safeItemId = typeof itemId === 'string' ? itemId.trim().slice(0, 80) : '';
  if (!safeTitle || !safeItemId || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 25000) {
    return res.status(400).json({
      available: false,
      error: isPt
        ? 'Dados do item ou montante inválidos para iniciar o checkout.'
        : 'Invalid item metadata or amount to start checkout.',
    });
  }

  const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(
    /\/+$/,
    '',
  );

  try {
    const unitAmountCents = Math.round(parsedAmount * 100);
    const params = new URLSearchParams();
    params.set('mode', mode === 'subscription' ? 'subscription' : 'payment');
    params.set('success_url', `${baseUrl}/?checkout=success&item=${encodeURIComponent(safeItemId)}`);
    params.set('cancel_url', `${baseUrl}/?checkout=cancelled&item=${encodeURIComponent(safeItemId)}`);
    params.set('line_items[0][quantity]', '1');
    params.set('line_items[0][price_data][currency]', 'eur');
    params.set('line_items[0][price_data][unit_amount]', String(unitAmountCents));
    params.set('line_items[0][price_data][product_data][name]', safeTitle);
    if (mode === 'subscription') {
      params.set('line_items[0][price_data][recurring][interval]', 'month');
    }
    params.set('metadata[uid]', req.verifiedUid || '');
    params.set('metadata[mode]', String(mode));
    params.set('metadata[itemId]', safeItemId);
    if (projectId) params.set('metadata[projectId]', String(projectId).slice(0, 80));
    if (orderId) params.set('metadata[orderId]', String(orderId).slice(0, 80));

    const stripeRes = await withTimeout(
      fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeSecret}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }),
      20_000,
      'Stripe Checkout',
    );

    const stripeJson = (await stripeRes.json()) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };

    if (!stripeRes.ok || !stripeJson.url) {
      return res.status(502).json({
        available: false,
        error:
          stripeJson.error?.message ||
          (isPt
            ? 'O Stripe não conseguiu criar a sessão de pagamento.'
            : 'Stripe could not create the checkout session.'),
      });
    }

    return res.json({
      available: true,
      checkoutUrl: stripeJson.url,
      sessionId: stripeJson.id,
    });
  } catch (error) {
    console.error(
      'Stripe checkout creation error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return res.status(502).json({
      available: false,
      error: isPt
        ? 'Erro de comunicação com o Stripe ao iniciar o checkout.'
        : 'Communication error with Stripe while creating checkout session.',
    });
  }
});

/**
 * 1. AI GARMENT RECOGNITION (Temporary Vision Analysis — zero photo retention or logging)
 */
app.post('/api/ai/analyze-garment', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const { photos = [], notes = '', language = 'pt-PT', aiProcessingConsent = false } = req.body ?? {};
    if (!aiProcessingConsent) {
      return res.status(400).json({
        error:
          'É necessário consentimento explícito para enviar fotografias temporárias para análise por IA.',
      });
    }

    const isPt = language !== 'en';
    const safeNotes = typeof notes === 'string' ? notes.slice(0, 800) : '';

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (Array.isArray(photos)) {
      if (photos.length > MAX_PHOTOS_PER_REQUEST) {
        return res.status(400).json({
          error: `Máximo de ${MAX_PHOTOS_PER_REQUEST} fotografias por pedido.`,
        });
      }

      for (const photo of photos) {
        if (typeof photo?.dataUrl !== 'string') continue;
        const parsedImg = validateAndParseInlineImage(photo.dataUrl);
        if (!parsedImg.ok) {
          return res.status(parsedImg.status).json({ error: parsedImg.error });
        }
        parts.push({ inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } });
      }
    }

    parts.push({
      text: isPt
        ? `És um engenheiro têxtil e especialista em modelagem de moda circular. Analisa as fotografias temporárias fornecidas desta peça de vestuário (notas do utilizador: "${safeNotes}").
Responde exclusivamente em Português de Portugal (pt-PT, nunca Português do Brasil).
REGRAS DE RIGOR:
1. Nunca inventes percentagens exatas de composição têxtil, gramagem (GSM) ou dimensões exatas em centímetros a partir de uma fotografia.
2. Se a composição não estiver visível numa etiqueta legível, devolve "Desconhecida" em suggestedComposition.
3. Descreve aspeto do tecido (fabricAppearance), padrões/estampados (patternsAndPrints), indícios de cair/drapeado (drapeClues) e detalhes de construção que vale a pena preservar no upcycling (detailsWorthPreserving, ex.: cós, bolsos, punhos, golas, pespontos).
4. Distingue claramente o que foi detetado visualmente do que é apenas estimativa e lista as medições físicas em falta.`
        : `You are a textile engineer and circular fashion pattern specialist. Analyze the temporary photographs of this garment (user notes: "${safeNotes}").
RIGOR RULES:
1. Never invent exact fiber composition percentages, GSM weight, or exact centimeter dimensions from an ordinary photograph.
2. If fiber composition is not visibly readable on a care label, return "Unknown" for suggestedComposition.
3. Describe visual fabric appearance (fabricAppearance), patterns/prints (patternsAndPrints), drape clues (drapeClues), and original construction details worth preserving in upcycling (detailsWorthPreserving, e.g., waistbands, pockets, cuffs, collars, topstitching).
4. Clearly separate visually detected features from estimates and list missing physical measurements.`,
    });

    const { text: responseText, modelUsed } = await generateJsonWithFallback({
      contents: { parts },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestedName: { type: Type.STRING },
          category: { type: Type.STRING },
          silhouette: { type: Type.STRING },
          fabricAppearance: { type: Type.STRING },
          patternsAndPrints: { type: Type.STRING },
          drapeClues: { type: Type.STRING },
          mainColor: { type: Type.STRING },
          mainColorHex: { type: Type.STRING },
          estimatedFabricType: { type: Type.STRING },
          suggestedComposition: { type: Type.STRING },
          estimatedThickness: { type: Type.STRING },
          estimatedStretch: { type: Type.STRING },
          textureDescription: { type: Type.STRING },
          visibleConstruction: { type: Type.ARRAY, items: { type: Type.STRING } },
          detectedFastenings: { type: Type.ARRAY, items: { type: Type.STRING } },
          reusableSections: { type: Type.ARRAY, items: { type: Type.STRING } },
          detailsWorthPreserving: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingMeasurements: { type: Type.ARRAY, items: { type: Type.STRING } },
          confidenceNote: { type: Type.STRING },
        },
        required: [
          'suggestedName',
          'category',
          'silhouette',
          'fabricAppearance',
          'patternsAndPrints',
          'drapeClues',
          'mainColor',
          'mainColorHex',
          'estimatedFabricType',
          'suggestedComposition',
          'estimatedThickness',
          'estimatedStretch',
          'textureDescription',
          'visibleConstruction',
          'detectedFastenings',
          'reusableSections',
          'detailsWorthPreserving',
          'missingMeasurements',
          'confidenceNote',
        ],
      },
    });

    const parsed = safeParseGeminiJson<Record<string, unknown>>(responseText);
    return res.json({ analysis: parsed, model: modelUsed });
  } catch (error) {
    // Privacy: NEVER log request body or image payloads
    console.error(
      'AI garment analysis error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    const isPt = req.body?.language !== 'en';
    const mapped = classifyGeminiError(
      error,
      isPt,
      'Não foi possível concluir a análise de IA neste momento.',
      'Unable to complete AI garment analysis right now.',
    );
    return res.status(mapped.status).json({ error: mapped.message });
  }
});

/**
 * 2. AI FASHION DESIGNER — ENFORCES EXACTLY 3 DISTINCT PROPOSALS (with 1 retry, zero fabrication)
 */
app.post('/api/ai/generate-designs', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const {
      garments = [],
      brief = {},
      bodyMeasurements = null,
      finalGarmentMeasurements = null,
      atelierBlueprints = [],
      referencePhotos = [],
      aiProcessingConsent = false,
      language = 'pt-PT',
    } = req.body ?? {};
    const isPt = language !== 'en';

    if (!Array.isArray(garments) || garments.length === 0) {
      return res.status(400).json({
        error: isPt
          ? 'Adicione pelo menos uma peça de origem antes de gerar propostas.'
          : 'Add at least one source garment before generating proposals.',
      });
    }

    // Validate optional transient source reference photos (STRICTLY only when consented; zero logging or storage)
    const inlinePhotoParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    if (aiProcessingConsent && Array.isArray(referencePhotos)) {
      for (const refPhoto of referencePhotos.slice(0, MAX_VISUAL_REF_PHOTOS)) {
        if (!refPhoto || typeof refPhoto.dataUrl !== 'string') continue;
        const parsedImg = validateAndParseInlineImage(refPhoto.dataUrl);
        if (!parsedImg.ok) {
          return res.status(parsedImg.status).json({ error: parsedImg.error });
        }
        inlinePhotoParts.push({
          inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data },
        });
      }
    }
    const usedReferencePhotos = inlinePhotoParts.length;

    // Strip any accidental photo fields from garment summaries before building prompt
    const garmentContext = garments.slice(0, 12).map((g: Record<string, unknown>) => ({
      id: String(g.id ?? '').slice(0, 80),
      name: String(g.name ?? '').slice(0, 140),
      category: String(g.category ?? 'other').slice(0, 40),
      commercialSize: String(g.commercialSize ?? 'M').slice(0, 12),
      sizingProfile: String(g.sizingProfile ?? 'womenswear').slice(0, 20),
      fabricType: String(g.fabricType ?? 'unknown').slice(0, 40),
      composition: String(g.composition ?? '').slice(0, 160),
      color: String(g.mainColor ?? '').slice(0, 60),
      colorHex: String(g.mainColorHex ?? '#141413').slice(0, 16),
      stretch: String(g.stretch ?? 'none').slice(0, 20),
      condition: String(g.condition ?? 'good').slice(0, 20),
      visibleDamage: String(g.visibleDamage ?? '').slice(0, 180),
      usableAreaCm2: Number(g.usableCuttingAreaCm2) || 0,
      recoveryRange: g.recoveryRange ?? null,
      provenance: String(g.provenance ?? 'standard_size_estimate'),
      panels: Array.isArray(g.recoveredPanels)
        ? g.recoveredPanels.slice(0, 12).map((p: Record<string, unknown>) => ({
            name: String(p.name ?? '').slice(0, 100),
            widthCm: Number(p.widthCm) || 0,
            lengthCm: Number(p.lengthCm) || 0,
            usableAreaCm2: Number(p.usableAreaCm2) || 0,
            provenance: String(p.provenance ?? 'standard_size_estimate'),
          }))
        : [],
    }));

    const safeBlueprints = Array.isArray(atelierBlueprints) ? atelierBlueprints.slice(0, 3) : [];
    const blueprintSection =
      safeBlueprints.length > 0
        ? isPt
          ? `\nPlanos Construtivos Proprietários do Motor Criativo Atelier Reverie (segue estas 3 arquiteturas distintas, atribuições de papéis têxteis, costuras e mitigações de compatibilidade):\n${JSON.stringify(safeBlueprints, null, 2)}\n`
          : `\nAtelier Reverie Proprietary Creative Engine Blueprints (follow these 3 distinct construction architectures, fabric role assignments, seam rules, and compatibility mitigations):\n${JSON.stringify(safeBlueprints, null, 2)}\n`
        : '';

    const photoReferenceNote =
      usedReferencePhotos > 0
        ? isPt
          ? `\nREFERÊNCIA VISUAL DIRETA: Foram anexadas ${usedReferencePhotos} fotografia(s) reais das peças de origem do cliente. Observa diretamente a textura, lavagem, estampados, costuras, bolsos e ferragens visíveis nas fotografias e incorpora esses detalhes reais nas 3 propostas (nunca substituas a análise visual real por descrições genéricas).\n`
          : `\nDIRECT VISUAL REFERENCE: ${usedReferencePhotos} actual source garment photograph(s) from the customer are attached. Inspect the real fabric weave, washes, prints, seams, pockets, and hardware directly from the photos and integrate those authentic visual details into all 3 proposals (never substitute real visual inspection with generic descriptions).\n`
        : '';

    const basePrompt = isPt
      ? `És o motor de raciocínio de design de moda do Atelier Reverie (alta-costura circular e modelagem técnica).
Cria EXATAMENTE 3 propostas de design verdadeiramente distintas, originais e fisicamente exequíveis usando APENAS os tecidos, cores e painéis reais destas peças de origem:
${JSON.stringify(garmentContext, null, 2)}
${blueprintSection}${photoReferenceNote}
Briefing, tamanho alvo independente, caimento e corte escolhidos pelo cliente:
${JSON.stringify(brief, null, 2)}

Medidas corporais da sessão (se fornecidas): ${JSON.stringify(bodyMeasurements)}
Medidas desejadas da peça final (se fornecidas): ${JSON.stringify(finalGarmentMeasurements)}

REGRAS OBRIGATÓRIAS DE DESIGN E HONESTIDADE TÉCNICA:
1. Responde exclusivamente em Português de Portugal (pt-PT, nunca Português do Brasil).
2. Devolve EXATAMENTE 3 propostas genuinamente distintas em nome, arquitetura de painéis, construção e nível de complexidade, alinhadas com os 3 Planos Construtivos do Atelier Reverie quando fornecidos.
3. Valoriza a sinergia entre as peças de origem: preserva detalhes de valor existentes (bolsos, cós, punhos, golas, pespontos, ourelas) e adapta a modelagem ao targetSize, targetSizingProfile e targetFit escolhidos.
4. Respeita rigorosamente targetCategory e targetCutLabel. Se targetCutId for "ai_recommend", propõe 3 cortes diferentes adequados à categoria alvo e aos painéis disponíveis.
5. Nunca inventes tecidos inexistentes. Usa os IDs reais das peças fornecidas em sourceGarmentId e garmentId.
6. HONESTIDADE NUMÉRICA: fornece 4 a 6 peças de molde (patternPieces) com dimensões widthCm e heightCm coerentes com os painéis e o tamanho alvo. Se uma medida ou estimativa não puder ser inferida de forma fiável, devolve null nesse campo numérico e regista-o em missingInformation / technicalLimitations (nunca inventes números arbitrários).`
      : `You are the fashion-design reasoning layer inside the Atelier Reverie Creative Engine (circular couture and technical pattern engineering).
Create EXACTLY 3 genuinely distinct, original, physically manufacturable design proposals using ONLY the real fabrics, colors, and panels from these session source garments:
${JSON.stringify(garmentContext, null, 2)}
${blueprintSection}${photoReferenceNote}
Customer brief, independent target size, target fit, and selected cut:
${JSON.stringify(brief, null, 2)}

Session body measurements (if supplied): ${JSON.stringify(bodyMeasurements)}
Desired finished garment measurements (if supplied): ${JSON.stringify(finalGarmentMeasurements)}

MANDATORY DESIGN & TECHNICAL HONESTY RULES:
1. Respond in natural English.
2. Return EXACTLY 3 genuinely distinct proposals differing in title, panel architecture, construction, and complexity, honoring the 3 Atelier Reverie proprietary blueprints when provided.
3. Maximize garment-to-garment synergy: preserve iconic existing construction details (pockets, waistbands, cuffs, collars, topstitching) and scale the pattern for the chosen independent targetSize, targetSizingProfile, and targetFit.
4. Strictly respect targetCategory and targetCutLabel. If targetCutId is "ai_recommend", recommend 3 distinct suitable cuts for the chosen category and available panels.
5. Never invent unavailable fabrics. Reference exact source garment IDs in sourceGarmentId and garmentId.
6. NUMERIC HONESTY: provide 4 to 6 patternPieces with widthCm and heightCm consistent with the panels and target size. If any numeric estimate cannot be responsibly inferred, return null for that field and document it in missingInformation / technicalLimitations (never fabricate arbitrary numbers).`;

    const designResponseSchema = {
      type: Type.OBJECT,
      properties: {
        concepts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              cutLabel: { type: Type.STRING },
              style: { type: Type.STRING, enum: VALID_STYLE_ENUM },
              silhouette: { type: Type.STRING },
              materialsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
              fabricAllocations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    garmentId: { type: Type.STRING },
                    garmentName: { type: Type.STRING },
                    fabricType: { type: Type.STRING, enum: VALID_FABRIC_ENUM },
                    colorHex: { type: Type.STRING },
                    sectionsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
                    roleInDesign: { type: Type.STRING },
                    estimatedAreaCm2: { type: Type.NUMBER, nullable: true },
                  },
                  required: [
                    'garmentId',
                    'garmentName',
                    'fabricType',
                    'colorHex',
                    'sectionsUsed',
                    'roleInDesign',
                  ],
                },
              },
              patternPieces: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    widthCm: { type: Type.NUMBER, nullable: true },
                    heightCm: { type: Type.NUMBER, nullable: true },
                    seamAllowanceCm: { type: Type.NUMBER, nullable: true },
                    requiredMaterial: { type: Type.STRING },
                    sourceGarmentId: { type: Type.STRING },
                    sourceGarmentName: { type: Type.STRING },
                    grainLocked: { type: Type.BOOLEAN },
                    stretchRequired: { type: Type.STRING, enum: VALID_STRETCH_ENUM },
                  },
                  required: [
                    'id',
                    'name',
                    'quantity',
                    'requiredMaterial',
                    'sourceGarmentId',
                    'sourceGarmentName',
                    'grainLocked',
                    'stretchRequired',
                  ],
                },
              },
              additionalMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
              cuttingInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
              sewingSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
              assemblyNotes: { type: Type.STRING },
              estimatedLaborHours: { type: Type.NUMBER, nullable: true },
              complexity: { type: Type.STRING, enum: VALID_COMPLEXITY_ENUM },
              paletteHexes: { type: Type.ARRAY, items: { type: Type.STRING } },
              technicalLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'id',
              'name',
              'description',
              'cutLabel',
              'style',
              'silhouette',
              'materialsUsed',
              'fabricAllocations',
              'patternPieces',
              'additionalMaterials',
              'cuttingInstructions',
              'sewingSequence',
              'assemblyNotes',
              'complexity',
              'paletteHexes',
            ],
          },
        },
      },
      required: ['concepts'],
    };

    let modelUsed = GEMINI_DESIGN_MODEL;
    let distinctConcepts: Record<string, unknown>[] = [];

    // Attempt 1 + at most 1 controlled retry if Gemini returned fewer than 3 distinct concepts
    for (let attempt = 1; attempt <= 2; attempt++) {
      const promptText =
        attempt === 1
          ? basePrompt
          : `${basePrompt}\n\n${
              isPt
                ? 'CORREÇÃO OBRIGATÓRIA: A tentativa anterior devolveu menos de 3 propostas distintas. Devolve AGORA exatamente 3 elementos no array "concepts", cada um com nome único e arquitetura de construção claramente diferente.'
                : 'MANDATORY CORRECTION: The previous attempt returned fewer than 3 distinct proposals. Return NOW exactly 3 distinct items inside the "concepts" array, each with a unique name and clearly different construction architecture.'
            }`;

      const contentsPayload =
        inlinePhotoParts.length > 0
          ? { parts: [...inlinePhotoParts, { text: promptText }] }
          : promptText;

      const result = await generateJsonWithFallback({
        primaryModel: GEMINI_DESIGN_MODEL,
        contents: contentsPayload,
        responseSchema: designResponseSchema,
      });
      modelUsed = result.modelUsed;
      const parsed = safeParseGeminiJson<{ concepts?: unknown[] }>(result.text);
      distinctConcepts = extractDistinctValidConcepts(parsed.concepts);
      if (distinctConcepts.length >= 3) {
        break;
      }
      console.warn(
        `Gemini returned ${distinctConcepts.length} distinct concept(s) on attempt ${attempt}; ${attempt === 1 ? 'retrying once.' : 'returning 502.'}`,
      );
    }

    if (distinctConcepts.length < 3) {
      return res.status(502).json({
        error: isPt
          ? `O Google Gemini devolveu apenas ${distinctConcepts.length} proposta(s) distinta(s) em vez de 3 após nova tentativa. Tente novamente ou ajuste o briefing.`
          : `Google Gemini returned only ${distinctConcepts.length} distinct concept(s) instead of 3 after retry. Please retry or adjust the brief.`,
      });
    }

    return res.json({
      concepts: distinctConcepts.slice(0, 3),
      model: modelUsed,
      usedReferencePhotos,
    });
  } catch (error) {
    console.error(
      'AI design generation error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    const isPt = req.body?.language !== 'en';
    const mapped = classifyGeminiError(
      error,
      isPt,
      'Erro ao gerar propostas de moda com IA.',
      'Failed to generate AI fashion proposals.',
    );
    return res.status(mapped.status).json({ error: mapped.message });
  }
});

/**
 * 3. AI CONVERSATIONAL REFINEMENT (Preserves full project context, blueprint, history & consented photos)
 */
app.post('/api/ai/refine-design', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const {
      concept,
      instruction,
      garments = [],
      brief = null,
      referencePhotos = [],
      aiProcessingConsent = false,
      language = 'pt-PT',
    } = req.body ?? {};
    const isPt = language !== 'en';
    const safeInstruction = typeof instruction === 'string' ? instruction.trim().slice(0, 600) : '';
    if (!safeInstruction) {
      return res.status(400).json({ error: 'Indique uma instrução de refinamento.' });
    }

    const inlinePhotoParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    if (aiProcessingConsent && Array.isArray(referencePhotos)) {
      for (const refPhoto of referencePhotos.slice(0, MAX_VISUAL_REF_PHOTOS)) {
        if (!refPhoto || typeof refPhoto.dataUrl !== 'string') continue;
        const parsedImg = validateAndParseInlineImage(refPhoto.dataUrl);
        if (!parsedImg.ok) {
          return res.status(parsedImg.status).json({ error: parsedImg.error });
        }
        inlinePhotoParts.push({
          inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data },
        });
      }
    }

    const safeGarments = (Array.isArray(garments) ? garments : []).slice(0, 12).map((g: Record<string, unknown>) => ({
      id: String(g.id ?? ''),
      name: String(g.name ?? ''),
      fabricType: String(g.fabricType ?? ''),
      colorHex: String(g.mainColorHex ?? '#141413'),
      stretch: String(g.stretch ?? 'none'),
      usableAreaCm2: Number(g.usableCuttingAreaCm2) || 0,
    }));

    const priorHistory = Array.isArray(concept?.refinementHistory)
      ? concept.refinementHistory.slice(-10)
      : [];

    const promptText = isPt
      ? `Refina esta proposta do Motor Criativo Atelier Reverie seguindo rigorosamente a nova instrução do cliente: "${safeInstruction}".
Responde em Português de Portugal (pt-PT). Preserva integralmente o contexto do projeto, a coerência construtiva, as peças de origem disponíveis e o histórico de refinamentos anteriores.
Não inventes tecidos fora destas peças disponíveis:
${JSON.stringify(safeGarments)}

Briefing do projeto (se fornecido):
${JSON.stringify(brief)}

Histórico de refinamentos anteriores a preservar:
${JSON.stringify(priorHistory)}

Proposta atual (incluindo arquitetura construtiva do Atelier Reverie):
${JSON.stringify(concept)}

Atualiza a descrição, silhueta, alocações de tecido, dimensões das peças de molde (em cm, ou null se incertas) e sequência de costura de forma coerente.`
      : `Refine this Atelier Reverie Creative Engine proposal strictly following the new customer instruction: "${safeInstruction}".
Respond in English. Preserve complete project context, garment construction consistency, available source materials, and prior refinement history.
Do not invent fabrics outside these available source garments:
${JSON.stringify(safeGarments)}

Project brief (if supplied):
${JSON.stringify(brief)}

Prior refinement instructions to preserve:
${JSON.stringify(priorHistory)}

Current proposal (including Atelier Reverie construction architecture):
${JSON.stringify(concept)}

Update the description, silhouette, fabric allocations, pattern piece cm dimensions (or null if uncertain), and sewing sequence coherently.`;

    const contentsPayload =
      inlinePhotoParts.length > 0
        ? { parts: [...inlinePhotoParts, { text: promptText }] }
        : promptText;

    const { text: responseText, modelUsed } = await generateJsonWithFallback({
      contents: contentsPayload,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          silhouette: { type: Type.STRING },
          fabricAllocations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                garmentId: { type: Type.STRING },
                garmentName: { type: Type.STRING },
                fabricType: { type: Type.STRING, enum: VALID_FABRIC_ENUM },
                colorHex: { type: Type.STRING },
                sectionsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
                roleInDesign: { type: Type.STRING },
                estimatedAreaCm2: { type: Type.NUMBER, nullable: true },
              },
              required: [
                'garmentId',
                'garmentName',
                'fabricType',
                'colorHex',
                'sectionsUsed',
                'roleInDesign',
              ],
            },
          },
          patternPieces: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                name: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                widthCm: { type: Type.NUMBER, nullable: true },
                heightCm: { type: Type.NUMBER, nullable: true },
                seamAllowanceCm: { type: Type.NUMBER, nullable: true },
                requiredMaterial: { type: Type.STRING },
                sourceGarmentId: { type: Type.STRING },
                sourceGarmentName: { type: Type.STRING },
                grainLocked: { type: Type.BOOLEAN },
                stretchRequired: { type: Type.STRING, enum: VALID_STRETCH_ENUM },
              },
              required: [
                'id',
                'name',
                'quantity',
                'requiredMaterial',
                'sourceGarmentId',
                'sourceGarmentName',
                'grainLocked',
                'stretchRequired',
              ],
            },
          },
          additionalMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
          cuttingInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
          sewingSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
          assemblyNotes: { type: Type.STRING },
          estimatedLaborHours: { type: Type.NUMBER, nullable: true },
          technicalLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'name',
          'description',
          'silhouette',
          'fabricAllocations',
          'patternPieces',
          'additionalMaterials',
          'cuttingInstructions',
          'sewingSequence',
          'assemblyNotes',
        ],
      },
    });

    const refined = safeParseGeminiJson<Record<string, unknown>>(responseText);
    return res.json({ refined, model: modelUsed });
  } catch (error) {
    console.error(
      'AI refinement error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    const isPt = req.body?.language !== 'en';
    const mapped = classifyGeminiError(
      error,
      isPt,
      'Erro ao refinar a proposta com IA.',
      'Failed to refine design proposal with AI.',
    );
    return res.status(mapped.status).json({ error: mapped.message });
  }
});

/**
 * 4. ATELIER REVERIE VISUAL SYNTHESIS ROUTE (Google AI image-conditioned synthesis)
 * Uses supported Google AI image model when GEMINI_IMAGE_MODEL is configured inside Google AI infrastructure.
 * Otherwise returns an honest { available: false } response so Atelier Reverie's internal textile compositor renders the preview.
 */
app.post('/api/ai/generate-visual', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const {
    conceptName = '',
    description = '',
    targetCategory = '',
    cutLabel = '',
    style = '',
    silhouette = '',
    materialsUsed = [],
    fabricAllocations = [],
    paletteHexes = [],
    constructionTemplateName = '',
    seamArchitecture = '',
    closureSpec = '',
    preservedSourceDetails = [],
    view = 'front',
    aiProcessingConsent = false,
    referencePhotos = [],
    language = 'pt-PT',
  } = req.body ?? {};
  const isPt = language !== 'en';

  if (!ai || !GEMINI_IMAGE_MODEL) {
    return res.json({
      available: false,
      reason: isPt
        ? 'Modelo visual Google AI não configurado neste ambiente (GEMINI_IMAGE_MODEL). A utilizar o Compositor Têxtil Interno do Atelier Reverie.'
        : 'Google AI visual model is not configured in this environment (GEMINI_IMAGE_MODEL). Using Atelier Reverie Internal Textile Compositor.',
    });
  }

  const viewInstructions: Record<string, string> = {
    front: 'full front-facing editorial studio shot on a tailored linen dress form / ghost mannequin',
    back: 'full back view editorial studio shot showing back seams, closure, and panel structure on a dress form',
    side: 'three-quarter side profile studio shot showing silhouette drape, sleeve/hem line, and side seams',
    detail: 'macro close-up craftsmanship shot highlighting stitched fabric joins, texture contrast, and upcycled hardware',
  };
  const safeView = typeof view === 'string' && view in viewInstructions ? view : 'front';

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  let usedReferencePhotos = 0;

  if (aiProcessingConsent && Array.isArray(referencePhotos)) {
    for (const refPhoto of referencePhotos.slice(0, MAX_VISUAL_REF_PHOTOS)) {
      if (!refPhoto || typeof refPhoto.dataUrl !== 'string') continue;
      const parsedImg = validateAndParseInlineImage(refPhoto.dataUrl);
      if (!parsedImg.ok) {
        return res.status(parsedImg.status).json({ error: parsedImg.error });
      }
      parts.push({ inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } });
      usedReferencePhotos += 1;
    }
  }

  const allocationSummary = Array.isArray(fabricAllocations)
    ? fabricAllocations
        .slice(0, 6)
        .map(
          (a: Record<string, unknown>) =>
            `${String(a.garmentName ?? '')} (${String(a.fabricType ?? '')}, ${String(a.colorHex ?? '')}) used for ${String(a.roleInDesign ?? '')}`,
        )
        .join('; ')
    : '';

  const materialsLine = Array.isArray(materialsUsed)
    ? materialsUsed.slice(0, 6).map((m) => String(m)).join(', ')
    : '';

  const preservedLine = Array.isArray(preservedSourceDetails)
    ? preservedSourceDetails.slice(0, 4).map((d) => String(d)).join('; ')
    : '';

  const prompt = [
    `Atelier Reverie circular couture studio photography on a clean warm alabaster studio background (#FAF8F5), soft natural editorial daylight, hyper-realistic fabric weave, crisp tailored seams and natural drape.`,
    `Camera angle: ${viewInstructions[safeView]}.`,
    usedReferencePhotos > 0
      ? `CRITICAL MATERIAL FIDELITY: The attached ${usedReferencePhotos} reference photograph(s) show the exact real source garments supplied by the customer. Preserve their authentic textile weave, color tones, washes, denim fades, prints, and hardware while tailoring them into the new garment silhouette below.`
      : '',
    `New garment title: ${String(conceptName).slice(0, 120)}.`,
    targetCategory ? `Target category: ${String(targetCategory).slice(0, 40)}.` : '',
    cutLabel ? `Cut / Pattern architecture: ${String(cutLabel).slice(0, 100)}.` : '',
    constructionTemplateName ? `Construction template: ${String(constructionTemplateName).slice(0, 120)}.` : '',
    seamArchitecture ? `Seam architecture: ${String(seamArchitecture).slice(0, 180)}.` : '',
    closureSpec ? `Closure & hardware: ${String(closureSpec).slice(0, 140)}.` : '',
    preservedLine ? `Preserved original source garment details: ${preservedLine}.` : '',
    style ? `Style direction: ${String(style).slice(0, 40)}.` : '',
    `Silhouette: ${String(silhouette).slice(0, 160)}.`,
    `Design details: ${String(description).slice(0, 420)}.`,
    materialsLine ? `Recovered materials: ${materialsLine}.` : '',
    allocationSummary ? `Fabric panel placement: ${allocationSummary}.` : '',
    `Color palette: ${Array.isArray(paletteHexes) ? paletteHexes.slice(0, 5).join(', ') : ''}.`,
    `No text, no labels, no logos, no watermarks, no collages or floating swatches — render a single cohesive, wearable finished garment.`,
  ]
    .filter(Boolean)
    .join(' ');

  parts.push({ text: prompt });

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_IMAGE_MODEL,
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: '3:4',
          },
        },
      }),
      45_000,
      `Google AI Visual (${GEMINI_IMAGE_MODEL})`,
    );

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if ((part as { thought?: boolean }).thought) continue;
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        return res.json({
          available: true,
          dataUrl: `data:${mime};base64,${part.inlineData.data}`,
          model: GEMINI_IMAGE_MODEL,
          usedReferencePhotos,
        });
      }
    }

    return res.json({
      available: false,
      reason: isPt
        ? 'O modelo visual Google AI não devolveu uma imagem; a utilizar o Compositor Têxtil Interno do Atelier Reverie.'
        : 'The Google AI visual model did not return an image; using Atelier Reverie Internal Textile Compositor.',
    });
  } catch (error) {
    console.error(
      'AI visual generation fallback:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return res.json({
      available: false,
      reason: isPt
        ? 'Síntese visual Google AI indisponível com a chave/quota atual. A utilizar o Compositor Têxtil Interno do Atelier Reverie.'
        : 'Google AI visual synthesis unavailable with current key/quota. Using Atelier Reverie Internal Textile Compositor.',
    });
  }
});

// Prevent any unmatched /api/* route from falling through to Vite or SPA HTML fallback
app.all('/api/*', (req, res) => {
  return res.status(404).json({
    error: `Rota de API não encontrada: ${req.method} ${req.originalUrl}`,
  });
});

// Express JSON error middleware: ensures body-parser errors (invalid JSON, payload >8mb)
// and unexpected exceptions on /api/* ALWAYS return valid JSON instead of default HTML pages
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (!req.path.startsWith('/api')) {
    return next(err);
  }
  const e = err as { type?: string; status?: number; message?: string };
  if (e?.type === 'entity.too.large' || e?.status === 413) {
    return res.status(413).json({
      error: 'O pedido excede o tamanho máximo permitido (8 MB).',
    });
  }
  if (err instanceof SyntaxError && e?.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Corpo JSON do pedido inválido.',
    });
  }
  console.error('Unhandled /api error:', err instanceof Error ? err.message : 'Unknown error');
  return res.status(Number(e?.status) || 500).json({
    error: 'Erro interno no servidor de API.',
  });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Reverie server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
