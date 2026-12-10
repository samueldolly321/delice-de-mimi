import { Order, PaymentMethod, PaymentStatus } from '../types';

/** Moyens de paiement réglés en ligne (le serveur suit le paiement). */
export const ONLINE_PAYMENT_METHODS: PaymentMethod[] = ['mvola'];

export function isOnlinePayment(method?: string): boolean {
  return method === 'mvola';
}

/** Nom lisible du moyen de paiement (emails, factures, admin). */
export function paymentMethodLabel(method?: string): string {
  switch (method) {
    case 'mvola':
      return 'MVola (paiement en ligne)';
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
