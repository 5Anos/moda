import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { resolveCheckoutItem } from './src/lib/billingCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const PROPRIETARY_ENGINE_VERSION = 'atelier-reverie-proprietary-2.0';

// Optional server-only role allowlists (ZERO hardcoded personal emails in source code).
// Primary role enforcement uses Firebase custom claims (`admin: true` / `role: 'admin' | 'partner'`)
// and Firestore `admins/{uid}` + `partners/{uid}` documents validated by firestore.rules.
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

const PARTNER_EMAILS = new Set(
  (process.env.PARTNER_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 40;

const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
);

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

// Initialize Firebase Admin Auth strictly with projectId (ID token verification works on all projects)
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
  if (decoded.role === 'admin' || decoded.admin === true) {
    return 'admin';
  }
  if (isVerified && email && ADMIN_EMAILS.has(email)) {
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
 * Applies per-user sliding-window rate limiting.
 */
async function requireVerifiedFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Autenticação obrigatória: inicie sessão com Firebase para aceder a este serviço.',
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
 * Strictly optional: returns 503 with missingEnvVars when Stripe is not configured.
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
        settlementStatus: 'signature_verified_pending_billing_activation',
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

app.use(express.json({ limit: '6mb' }));

// Public Health Check (zero secrets, zero Gemini or external AI dependencies)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    engine: PROPRIETARY_ENGINE_VERSION,
    externalAiDependencies: 'none',
    generativeWeightsDeployed: false,
    authVerificationReady: getApps().length > 0,
    stripeConfigured: Boolean(
      process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim(),
    ),
    partnerEmailsConfigured: PARTNER_EMAILS.size > 0,
    adminEmailsConfigured: ADMIN_EMAILS.size > 0,
  });
});

// Proprietary Atelier Reverie Intelligence & Model Runtime Status
app.get('/api/engine/status', (_req, res) => {
  res.json({
    engineVersion: PROPRIETARY_ENGINE_VERSION,
    externalAiDependencies: 'none',
    weightsTrained: false,
    weightsDeployed: false,
    generativeInferenceAvailable: false,
    activeVisualRenderer: 'atelier_procedural_compositor',
    internalModules: [
      '1. Visual Garment Analysis',
      '2. Textile & Material Recognition',
      '3. Garment-Size Estimation & EU Reference Standards',
      '4. Textile & Material Recovery Estimation',
      '5. Fashion Design Reasoning',
      '6. Silhouette & Garment-Construction Logic',
      '7. Fabric & Panel Compatibility Rules',
      '8. Pattern Layout & Geometry Optimization (2D)',
      '9. Material Feasibility Gate & Feasibility-Driven Adaptation',
      '10. Creative Variation & Design Differentiation',
      '11. Visual Representation & Proprietary Generative Model Architecture Spec',
      '12. Conversational Design Refinement',
    ],
    honestDisclosure:
      'Atelier Reverie runs its own 12-module internal intelligence engine with zero external AI dependencies. Visual previews are currently procedural studio composites and technical flats; proprietary generative neural weights are architecturally specified and not yet trained or deployed.',
  });
});

/**
 * SERVER-VERIFIED SESSION ROLE RESOLUTION
 * Eliminates any hardcoded client-side admin email checks.
 */
app.get('/api/auth/session-role', requireVerifiedFirebaseUser, (req: AuthenticatedRequest, res) => {
  return res.json({
    uid: req.verifiedUid || '',
    email: req.verifiedEmail || '',
    emailVerified: Boolean(req.verifiedEmailVerified),
    role: req.verifiedRole || 'customer',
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
      proprietaryEngineVersion: PROPRIETARY_ENGINE_VERSION,
      externalAiDependencies: 'none',
      generativeWeightsDeployed: false,
      firebaseAdminConfigured: getApps().length > 0,
      stripeSecretConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      stripeWebhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
      partnerEmailsConfigured: PARTNER_EMAILS.size > 0,
      adminEmailsConfigured: ADMIN_EMAILS.size > 0,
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
    const cleanVersion =
      Number.isInteger(Number(projectVersion)) && Number(projectVersion) > 0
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
 * HONEST STRIPE CHECKOUT SESSION ENDPOINT (strictly optional)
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
  const lang = isPt ? 'pt-PT' : 'en';

  // Always resolve & validate item price server-side (prevents client price tampering on plans/credits)
  const resolved = resolveCheckoutItem({
    mode,
    itemId,
    title,
    amountEur,
    orderId,
    language: lang,
  });

  if (!resolved.ok) {
    return res.status(400).json({
      available: false,
      error: isPt ? resolved.errorPt : resolved.errorEn,
    });
  }

  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim() || '';
  const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  const missingEnvVars: string[] = [];
  if (!stripeSecret) missingEnvVars.push('STRIPE_SECRET_KEY');
  if (!stripeWebhookSecret) missingEnvVars.push('STRIPE_WEBHOOK_SECRET');

  if (missingEnvVars.length > 0) {
    return res.status(503).json({
      available: false,
      amountDueEur: resolved.amountEur,
      billingCycle: resolved.billingCycle,
      itemTitle: resolved.title,
      missingEnvVars,
      error: isPt
        ? `Valor a pagar: €${resolved.amountEur.toFixed(2).replace('.', ',')}${resolved.billingCycle === 'monthly' ? ' / mês' : ''}. O sistema de pagamento online (Stripe) ainda não está configurado neste servidor — nenhuma cobrança foi efetuada.`
        : `Amount due: €${resolved.amountEur.toFixed(2)}${resolved.billingCycle === 'monthly' ? ' / month' : ''}. Online payment processing (Stripe) is not yet configured on this server — no charge was made.`,
    });
  }

  const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(
    /\/+$/,
    '',
  );

  try {
    const unitAmountCents = Math.round(resolved.amountEur * 100);
    const params = new URLSearchParams();
    params.set('mode', resolved.mode === 'subscription' ? 'subscription' : 'payment');
    params.set('success_url', `${baseUrl}/?checkout=success&item=${encodeURIComponent(resolved.itemId)}`);
    params.set('cancel_url', `${baseUrl}/?checkout=cancelled&item=${encodeURIComponent(resolved.itemId)}`);
    params.set('line_items[0][quantity]', '1');
    params.set('line_items[0][price_data][currency]', 'eur');
    params.set('line_items[0][price_data][unit_amount]', String(unitAmountCents));
    params.set('line_items[0][price_data][product_data][name]', resolved.title);
    if (resolved.mode === 'subscription') {
      params.set('line_items[0][price_data][recurring][interval]', 'month');
    }
    params.set('metadata[uid]', req.verifiedUid || '');
    params.set('metadata[mode]', resolved.mode);
    params.set('metadata[itemId]', resolved.itemId);
    params.set('metadata[priceSource]', resolved.priceSource);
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

// Prevent any unmatched /api/* route from falling through to Vite or SPA HTML fallback
app.all('/api/*', (req, res) => {
  return res.status(404).json({
    error: `Rota de API não encontrada: ${req.method} ${req.originalUrl}`,
  });
});

// Express JSON error middleware
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (!req.path.startsWith('/api')) {
    return next(err);
  }
  const e = err as { type?: string; status?: number; message?: string };
  if (e?.type === 'entity.too.large' || e?.status === 413) {
    return res.status(413).json({
      error: 'O pedido excede o tamanho máximo permitido (6 MB).',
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
