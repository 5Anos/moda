import type { Language } from '../types/studio';

export type CheckoutMode = 'credit_pack' | 'subscription' | 'atelier_order';

export interface CatalogItemSpec {
  itemId: string;
  mode: 'credit_pack' | 'subscription';
  amountEur: number;
  billingCycle: 'one_time' | 'monthly';
  titlePt: string;
  titleEn: string;
  creditsIncluded?: number;
}

/**
 * Authoritative pricing catalog shared by server checkout validation and client display.
 * Server-side checkout MUST always resolve catalog item prices from this map — never trusting
 * client-supplied prices for plans or credit packs.
 */
export const BILLING_CATALOG: Record<string, CatalogItemSpec> = {
  atelier_pro: {
    itemId: 'atelier_pro',
    mode: 'subscription',
    amountEur: 14.9,
    billingCycle: 'monthly',
    titlePt: 'Plano Atelier Pro (Mensal)',
    titleEn: 'Atelier Pro Plan (Monthly)',
    creditsIncluded: 120,
  },
  maison_partner: {
    itemId: 'maison_partner',
    mode: 'subscription',
    amountEur: 39.0,
    billingCycle: 'monthly',
    titlePt: 'Plano Maison & Ateliê (Mensal)',
    titleEn: 'Maison & Atelier Plan (Monthly)',
    creditsIncluded: 500,
  },
  credits_25: {
    itemId: 'credits_25',
    mode: 'credit_pack',
    amountEur: 12.0,
    billingCycle: 'one_time',
    titlePt: 'Pacote de 25 Créditos Atelier',
    titleEn: '25 Atelier Credits Pack',
    creditsIncluded: 25,
  },
};

export interface ResolvedCheckoutItem {
  ok: true;
  mode: CheckoutMode;
  itemId: string;
  title: string;
  amountEur: number;
  billingCycle: 'one_time' | 'monthly';
  priceSource: 'server_catalog' | 'atelier_order_quote';
}

export interface RejectedCheckoutItem {
  ok: false;
  errorPt: string;
  errorEn: string;
}

export function resolveCheckoutItem(input: {
  mode: unknown;
  itemId: unknown;
  title?: unknown;
  amountEur?: unknown;
  orderId?: unknown;
  language?: Language;
}): ResolvedCheckoutItem | RejectedCheckoutItem {
  const mode = input.mode;
  const safeItemId = typeof input.itemId === 'string' ? input.itemId.trim().slice(0, 80) : '';
  const isEn = input.language === 'en';

  if (mode === 'subscription' || mode === 'credit_pack') {
    const spec = BILLING_CATALOG[safeItemId];
    if (!spec || spec.mode !== mode) {
      return {
        ok: false,
        errorPt: 'Item de faturação desconhecido no catálogo oficial Atelier Reverie.',
        errorEn: 'Unknown billing item in the official Atelier Reverie catalog.',
      };
    }
    return {
      ok: true,
      mode: spec.mode,
      itemId: spec.itemId,
      title: isEn ? spec.titleEn : spec.titlePt,
      amountEur: spec.amountEur,
      billingCycle: spec.billingCycle,
      priceSource: 'server_catalog',
    };
  }

  if (mode === 'atelier_order') {
    const parsedAmount = Number(input.amountEur);
    const safeTitle = typeof input.title === 'string' ? input.title.trim().slice(0, 120) : '';
    const safeOrderId = typeof input.orderId === 'string' ? input.orderId.trim().slice(0, 80) : '';
    if (
      !safeItemId ||
      !safeTitle ||
      !safeOrderId ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      parsedAmount > 25000
    ) {
      return {
        ok: false,
        errorPt: 'Dados da encomenda ou valor a pagar inválidos para checkout.',
        errorEn: 'Invalid order reference or amount due for checkout.',
      };
    }
    return {
      ok: true,
      mode: 'atelier_order',
      itemId: safeItemId,
      title: safeTitle,
      amountEur: Math.round(parsedAmount * 100) / 100,
      billingCycle: 'one_time',
      priceSource: 'atelier_order_quote',
    };
  }

  return {
    ok: false,
    errorPt: 'Modalidade de pagamento inválida.',
    errorEn: 'Invalid checkout mode.',
  };
}

export function formatEur(amount: number, language: Language = 'pt-PT'): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const formatted = safe.toFixed(2);
  return language === 'en' ? `€${formatted}` : `€${formatted.replace('.', ',')}`;
}
