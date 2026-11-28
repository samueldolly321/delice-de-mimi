import { PaymentMethod, PaymentStatus } from '../types';

/** Mode d'un moyen de paiement en ligne : réel, test opérateur, simulation locale ou désactivé. */
export type PaymentProviderState = 'live' | 'sandbox' | 'simulation' | 'off';

export interface PaymentConfig {
  mvola: PaymentProviderState;
  card: PaymentProviderState;
}

export interface PaymentInfo {
  orderId: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus | null;
  amount: number;
  message: string | null;
  simulated: boolean;
  paymentLink?: string | null;
}

let configPromise: Promise<PaymentConfig> | null = null;

/** Moyens de paiement en ligne activés sur le serveur (lu une seule fois). */
export function getPaymentConfig(): Promise<PaymentConfig> {
  if (!configPromise) {
    configPromise = fetch('/api/public-config')
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: any) => ({ mvola: d?.payments?.mvola || 'off', card: d?.payments?.card || 'off' }))
      .catch(() => ({ mvola: 'off', card: 'off' }) as PaymentConfig);
  }
  return configPromise;
}

async function call(url: string, init?: RequestInit): Promise<PaymentInfo> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erreur de paiement (HTTP ${res.status}).`);
  return data as PaymentInfo;
}

const enc = encodeURIComponent;

export const paymentsApi = {
  status: (orderId: string, token: string) => call(`/api/orders/${enc(orderId)}/payment?token=${enc(token)}`),
  startMvola: (orderId: string, token: string, phone: string) =>
    call(`/api/orders/${enc(orderId)}/payment/mvola`, { method: 'POST', body: JSON.stringify({ token, phone }) }),
  startCard: (orderId: string, token: string) =>
    call(`/api/orders/${enc(orderId)}/payment/card`, { method: 'POST', body: JSON.stringify({ token }) }),
  payOffline: (orderId: string, token: string) =>
    call(`/api/orders/${enc(orderId)}/payment/offline`, { method: 'POST', body: JSON.stringify({ token }) }),
};
