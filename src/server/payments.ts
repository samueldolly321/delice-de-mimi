/**
 * Paiement en ligne : MVola (API Merchant Pay, en direct) et carte bancaire (passerelle Papi).
 *
 * Tout se règle par variables d'environnement (jamais dans le code ni dans la base) :
 *   MVola : MVOLA_CONSUMER_KEY, MVOLA_CONSUMER_SECRET, MVOLA_MERCHANT_NUMBER, MVOLA_PARTNER_NAME,
 *           MVOLA_ENV = sandbox (défaut) | production
 *   Papi  : PAPI_API_KEY, PAPI_WEBHOOK_SECRET (secret « pwhsec_… » des notifications)
 *   Test  : PAYMENT_SIMULATION=true → sans identifiants, simule les paiements (hors production uniquement)
 *
 * ⚠️ API MVola : écrite d'après la spécification Merchant Pay connue (portail développeur MVola
 * inaccessible au moment de l'écriture). À vérifier avec la documentation officielle reçue de MVola
 * (adresse du jeton, en-têtes, champs) avant le passage en production.
 */
import crypto from 'crypto';

export type ProviderState = 'live' | 'sandbox' | 'simulation' | 'off';

const isProduction = process.env.NODE_ENV === 'production';
const simulationAllowed = !isProduction && /^(1|true|oui)$/i.test(process.env.PAYMENT_SIMULATION || '');

// ============================================================ MVola

const MVOLA_BASE = {
  sandbox: 'https://devapi.mvola.mg',
  production: 'https://api.mvola.mg',
};
const MVOLA_PATH = '/mvola/mm/transactions/type/merchantpay/1.0.0';

function mvolaEnv() {
  const key = (process.env.MVOLA_CONSUMER_KEY || '').trim();
  const secret = (process.env.MVOLA_CONSUMER_SECRET || '').trim();
  const merchant = (process.env.MVOLA_MERCHANT_NUMBER || '').replace(/[^0-9]/g, '');
  const partnerName = (process.env.MVOLA_PARTNER_NAME || 'Les Delices de Mimi').trim();
  const mode = (process.env.MVOLA_ENV || 'sandbox').toLowerCase() === 'production' ? 'production' : 'sandbox';
  return { key, secret, merchant, partnerName, mode: mode as 'sandbox' | 'production', configured: Boolean(key && secret && merchant) };
}

export function mvolaState(): ProviderState {
  const env = mvolaEnv();
  if (env.configured) return env.mode === 'production' ? 'live' : 'sandbox';
  return simulationAllowed ? 'simulation' : 'off';
}

let mvolaToken: { value: string; expiresAt: number } | null = null;

async function mvolaAccessToken(): Promise<string> {
  if (mvolaToken && mvolaToken.expiresAt > Date.now() + 30_000) return mvolaToken.value;
  const env = mvolaEnv();
  const res = await fetch(`${MVOLA_BASE[env.mode]}/token`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${env.key}:${env.secret}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
      'Cache-Control': 'no-cache',
    },
    body: 'grant_type=client_credentials&scope=EXT_INT_MVOLA_SCOPE',
    signal: AbortSignal.timeout(20_000),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(`MVola : jeton refusé (HTTP ${res.status}). Vérifiez MVOLA_CONSUMER_KEY / MVOLA_CONSUMER_SECRET.`);
  }
  mvolaToken = { value: data.access_token, expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000 };
  return mvolaToken.value;
}

function mvolaHeaders(token: string, callbackUrl?: string): Record<string, string> {
  const env = mvolaEnv();
  const h: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Version: '1.0',
    'X-CorrelationID': crypto.randomUUID(),
    UserLanguage: 'FR',
    UserAccountIdentifier: `msisdn;${env.merchant}`,
    partnerName: env.partnerName,
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache',
  };
  if (callbackUrl) h['X-Callback-URL'] = callbackUrl;
  return h;
}

/** MVola refuse certains caractères dans la description : lettres, chiffres, espaces et - . _ , uniquement. */
function mvolaText(text: string, max = 40): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .,_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export interface MvolaStartResult {
  reference: string; // serverCorrelationId
  simulated: boolean;
}

/** Envoie la demande de paiement sur le téléphone du client (il valide avec son code secret). */
export async function mvolaStart(opts: { orderId: string; amount: number; customerNumber: string; callbackUrl: string }): Promise<MvolaStartResult> {
  const state = mvolaState();
  if (state === 'off') throw new Error('Le paiement MVola n’est pas activé.');
  if (state === 'simulation') return { reference: `SIMU-${crypto.randomUUID()}`, simulated: true };

  const env = mvolaEnv();
  const token = await mvolaAccessToken();
  const body = {
    amount: String(Math.round(opts.amount)),
    currency: 'Ar',
    descriptionText: mvolaText(`Commande ${opts.orderId}`),
    requestingOrganisationTransactionReference: opts.orderId.replace(/[^A-Za-z0-9-]/g, ''),
    requestDate: new Date().toISOString(),
    originalTransactionReference: opts.orderId.replace(/[^A-Za-z0-9-]/g, ''),
    debitParty: [{ key: 'msisdn', value: opts.customerNumber }],
    creditParty: [{ key: 'msisdn', value: env.merchant }],
    metadata: [
      { key: 'partnerName', value: mvolaText(env.partnerName, 50) },
      { key: 'fc', value: 'USD' },
      { key: 'amountFc', value: '1' },
    ],
  };
  const res = await fetch(`${MVOLA_BASE[env.mode]}${MVOLA_PATH}/`, {
    method: 'POST',
    headers: mvolaHeaders(token, opts.callbackUrl),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data.serverCorrelationId) {
    console.error('[MVola] Demande refusée', res.status, JSON.stringify(data).slice(0, 500));
    throw new Error('MVola n’a pas accepté la demande de paiement. Vérifiez le numéro et réessayez.');
  }
  return { reference: String(data.serverCorrelationId), simulated: false };
}

export interface ProviderStatus {
  status: 'pending' | 'paid' | 'failed';
  transactionId?: string;
  message?: string;
}

/** État d'une demande MVola (toujours interrogé auprès de MVola : on ne se fie jamais au seul rappel reçu). */
export async function mvolaStatus(reference: string, startedAt?: string): Promise<ProviderStatus> {
  if (reference.startsWith('SIMU-')) {
    // Simulation : payé ~6 secondes après la demande.
    const elapsed = startedAt ? Date.now() - new Date(startedAt).getTime() : 10_000;
    return elapsed > 6_000 ? { status: 'paid', transactionId: 'SIMU-' + reference.slice(5, 13) } : { status: 'pending' };
  }
  const env = mvolaEnv();
  const token = await mvolaAccessToken();
  const res = await fetch(`${MVOLA_BASE[env.mode]}${MVOLA_PATH}/status/${encodeURIComponent(reference)}`, {
    headers: mvolaHeaders(token),
    signal: AbortSignal.timeout(20_000),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`MVola : état indisponible (HTTP ${res.status}).`);
  const s = String(data.status || '').toLowerCase();
  if (s === 'completed' || s === 'successful' || s === 'success') return { status: 'paid', transactionId: data.objectReference ? String(data.objectReference) : undefined };
  if (s === 'failed' || s === 'rejected' || s === 'cancelled') return { status: 'failed', message: 'Paiement MVola refusé ou annulé.' };
  return { status: 'pending' };
}

// ============================================================ Papi (carte bancaire)

const PAPI_LINKS = 'https://app.papi.mg/engine/api/payment-links';

export function papiState(): ProviderState {
  if ((process.env.PAPI_API_KEY || '').trim()) return 'live';
  return simulationAllowed ? 'simulation' : 'off';
}

export interface CardStartResult {
  paymentLink: string;
  notificationToken?: string;
  simulated: boolean;
}

/** Crée la page de paiement sécurisée Papi ; le client y est redirigé pour saisir sa carte. */
export async function cardStart(opts: {
  orderId: string;
  amount: number;
  clientName: string;
  email?: string;
  phone?: string;
  successUrl: string;
  failureUrl: string;
  notificationUrl: string;
}): Promise<CardStartResult> {
  const state = papiState();
  if (state === 'off') throw new Error('Le paiement par carte n’est pas activé.');
  if (state === 'simulation') return { paymentLink: opts.successUrl + '&simulation=1', simulated: true };
  if (opts.amount < 300) throw new Error('Montant trop faible pour un paiement par carte (minimum 300 Ar).');

  const res = await fetch(PAPI_LINKS, {
    method: 'POST',
    headers: { Token: (process.env.PAPI_API_KEY || '').trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientName: opts.clientName.slice(0, 100) || 'Client',
      amount: Math.round(opts.amount),
      reference: opts.orderId,
      description: `Commande ${opts.orderId}`.slice(0, 255),
      successUrl: opts.successUrl,
      failureUrl: opts.failureUrl,
      notificationUrl: opts.notificationUrl,
      validDuration: 1,
      payerEmail: opts.email || undefined,
      payerPhone: opts.phone || undefined,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const data: any = await res.json().catch(() => ({}));
  const link = data?.data?.paymentLink;
  if (!res.ok || !link) {
    console.error('[Papi] Création du lien refusée', res.status, JSON.stringify(data).slice(0, 500));
    throw new Error('Le paiement par carte est momentanément indisponible. Réessayez ou choisissez un autre moyen de paiement.');
  }
  return { paymentLink: String(link), notificationToken: data.data.notificationToken ? String(data.data.notificationToken) : undefined, simulated: false };
}

/** État d'un paiement Papi, lu directement auprès de Papi. */
export async function cardStatus(orderId: string): Promise<ProviderStatus> {
  const res = await fetch(`${PAPI_LINKS}/${encodeURIComponent(orderId)}`, {
    headers: { Token: (process.env.PAPI_API_KEY || '').trim() },
    signal: AbortSignal.timeout(20_000),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Papi : état indisponible (HTTP ${res.status}).`);
  const d = data?.data || {};
  if (d.paymentStatus === 'SUCCESS' || d.linkStatus === 'PAID') {
    return { status: 'paid', transactionId: d.papiPaymentReference ? String(d.papiPaymentReference) : undefined };
  }
  if (d.paymentStatus === 'FAILED') return { status: 'failed', message: d.message ? String(d.message).slice(0, 200) : 'Paiement par carte refusé.' };
  if (d.linkStatus === 'EXPIRED' || d.linkStatus === 'DISABLED') return { status: 'failed', message: 'La page de paiement a expiré.' };
  return { status: 'pending' };
}

/**
 * Vérifie la signature d'une notification Papi (en-tête X-Papi-Signature : « t=<secondes>,v1=<hex> »).
 * Message signé = t + "." + corps brut ; HMAC-SHA256 avec le secret complet (préfixe pwhsec_ compris).
 */
export function papiSignatureValid(rawBody: Buffer | undefined, header: string | undefined): boolean {
  const secret = (process.env.PAPI_WEBHOOK_SECRET || '').trim();
  if (!secret || !rawBody || !header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.trim().split('=') as [string, string]));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const expected = crypto.createHmac('sha256', Buffer.from(secret, 'utf8')).update(`${parts.t}.`).update(rawBody).digest('hex');
  const given = String(parts.v1 || '');
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

/** Ce que le site peut afficher au client : moyens disponibles et mode (test / simulation). */
export function publicPaymentConfig() {
  return { mvola: mvolaState(), card: papiState() };
}
