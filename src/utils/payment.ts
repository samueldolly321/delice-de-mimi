import { Order, PaymentMethod, PaymentStatus } from '../types';

/** Moyens de paiement réglés en ligne (le serveur suit le paiement). */
export const ONLINE_PAYMENT_METHODS: PaymentMethod[] = ['mvola', 'card'];

export function isOnlinePayment(method?: string): boolean {
  return method === 'mvola' || method === 'card';
}

/** Nom lisible du moyen de paiement (emails, factures, admin). */
export function paymentMethodLabel(method?: string): string {
  switch (method) {
    case 'mvola':
      return 'MVola (paiement en ligne)';
    case 'card':
      return 'Carte bancaire (paiement en ligne)';
    case 'mobile_money':
      return 'Mobile Money (MVola / Orange / Airtel)';
    case 'pay_on_site':
      return 'Paiement sur place';
    default:
      return 'Espèces à la livraison';
  }
}

export function paymentStatusLabel(status?: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'Payée';
    case 'pending':
      return 'Paiement en attente';
    case 'failed':
      return 'Paiement échoué';
    default:
      return '';
  }
}

/** Ligne de résumé : « MVola (paiement en ligne) — Payée ». */
export function paymentSummary(order: Pick<Order, 'paymentMethod' | 'paymentStatus'>): string {
  const status = isOnlinePayment(order.paymentMethod) ? paymentStatusLabel(order.paymentStatus) : '';
  return status ? `${paymentMethodLabel(order.paymentMethod)} — ${status}` : paymentMethodLabel(order.paymentMethod);
}

/** Numéro MVola au format local 034xxxxxxx / 038xxxxxxx (vide si invalide). */
export function normalizeMvolaNumber(raw: string): string {
  let digits = (raw || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('261')) digits = '0' + digits.slice(3);
  if (digits.length === 9 && (digits.startsWith('34') || digits.startsWith('38'))) digits = '0' + digits;
  return /^03[48]\d{7}$/.test(digits) ? digits : '';
}
