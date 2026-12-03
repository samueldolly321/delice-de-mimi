import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Smartphone, AlertCircle } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { PaymentInfo, PaymentProviderState, getPaymentConfig, paymentsApi } from '../services/payments';
import { normalizeMvolaNumber } from '../utils/payment';

interface OnlinePaymentProps {
  orderId: string;
  token: string;
  method: 'mvola';
  amount: number;
  customerPhone?: string;
  /** Livraison à régler en plus au livreur (frais fixés après la commande). */
  deliveryFeeLater?: boolean;
  onChange?: (info: PaymentInfo) => void;
}

const POLL_MS = 4000;
const POLL_MAX_MS = 3 * 60 * 1000;

/** Bandeau « mode test » : aucun argent réel n'est prélevé. */
export const TestModeNotice: React.FC<{ state: PaymentProviderState }> = ({ state }) =>
  state === 'sandbox' || state === 'simulation' ? (
    <p className="text-[11px] font-semibold text-amber-800 bg-amber-100 border border-amber-300 rounded-lg px-2.5 py-1.5">
      {state === 'simulation'
        ? 'Mode simulation : aucun paiement réel, le paiement est validé automatiquement.'
        : 'Mode test MVola : aucun argent réel n’est prélevé.'}
    </p>
  ) : null;

/**
 * Paiement en ligne d'une commande déjà enregistrée (MVola) :
 * demande envoyée sur le téléphone du client, qui valide avec son code secret.
 * L'état est toujours confirmé par le serveur (jamais par le navigateur seul).
 */
export const OnlinePayment: React.FC<OnlinePaymentProps> = ({ orderId, token, method, amount, customerPhone, deliveryFeeLater, onChange }) => {
  const { formatPrice } = useCart();
  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [phone, setPhone] = useState(normalizeMvolaNumber(customerPhone || '') || '');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<PaymentProviderState>('off');
  const pollStart = useRef(0);

  const update = (next: PaymentInfo) => {
    setInfo(next);
    onChange?.(next);
  };

  useEffect(() => {
    getPaymentConfig().then((c) => setMode(c.mvola));
    paymentsApi.status(orderId, token).then(update).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, token, method]);

  // Attente de la validation MVola : interrogation régulière du serveur.
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(async () => {
      try {
        const next = await paymentsApi.status(orderId, token);
        update(next);
        if (next.paymentStatus !== 'pending') setWaiting(false);
        else if (Date.now() - pollStart.current > POLL_MAX_MS) {
          setWaiting(false);
          setTimedOut(true);
        }
      } catch {
        /* nouvel essai au prochain tour */
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, orderId, token]);

  const status = info?.paymentStatus ?? 'pending';
  const toPay = info?.amount ?? amount;

  const payMvola = async () => {
    setError('');
    if (!normalizeMvolaNumber(phone)) {
      setError('Numéro MVola invalide : 034 ou 038 suivi de 7 chiffres.');
      return;
    }
    setBusy(true);
    setTimedOut(false);
    try {
      update(await paymentsApi.startMvola(orderId, token, phone));
      pollStart.current = Date.now();
      setWaiting(true);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const payOffline = async () => {
    setError('');
    setBusy(true);
    try {
      update(await paymentsApi.payOffline(orderId, token));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  // Le client a choisi de payer à la livraison / sur place.
  if (info && info.paymentMethod !== 'mvola') {
    return (
      <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50 text-xs text-stone-700">
        C'est noté : vous réglerez votre commande <strong>{info.paymentMethod === 'pay_on_site' ? 'sur place' : 'à la livraison'}</strong>.
      </div>
    );
  }

  if (status === 'paid') {
    return (
      <div className="p-4 rounded-2xl border border-emerald-300 bg-emerald-50 text-xs flex items-start gap-3">
        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
        <div>
          <p className="font-bold text-emerald-900 text-sm">Paiement reçu : {formatPrice(toPay)}</p>
          <p className="text-emerald-700 mt-0.5">
            Payé avec MVola. Merci ! Votre commande est transmise en cuisine.
            {info?.simulated ? ' (simulation)' : ''}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 rounded-2xl border-2 border-[#111111] bg-white text-xs space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold text-sm text-[#1F1F1F] flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-[#C62828]" />
          Payer avec MVola
        </span>
        <span className="font-serif text-base font-bold text-[#111111]">{formatPrice(toPay)}</span>
      </div>
      <TestModeNotice state={mode} />

      {status === 'failed' && (
        <p className="text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-2 flex items-start gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{info?.message || 'Le paiement n’a pas abouti.'} Vous pouvez réessayer.</span>
        </p>
      )}

      {waiting ? (
        <div className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200">
          <Loader2 className="w-5 h-5 animate-spin text-[#C62828] shrink-0" />
          <div>
            <p className="font-bold text-stone-900">Validez le paiement sur votre téléphone</p>
            <p className="text-stone-600 mt-0.5">
              Une demande MVola a été envoyée au {phone}. Saisissez votre code secret MVola pour confirmer. Cette page se met à jour toute seule.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <label className="block font-semibold text-stone-700">Votre numéro MVola</label>
          <div className="flex gap-2">
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="034 00 000 00"
              className="flex-1 min-w-0 p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#111111] text-sm"
            />
            <button
              type="button"
              onClick={payMvola}
              disabled={busy}
              className="shrink-0 bg-[#C62828] hover:bg-[#8E1B1B] text-white px-4 rounded-xl font-bold disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Envoi…' : timedOut || status === 'failed' ? 'Renvoyer' : 'Payer'}
            </button>
          </div>
          <p className="text-stone-500">
            {timedOut
              ? 'Nous n’avons pas encore reçu la confirmation. Si vous avez validé, patientez un instant ; sinon renvoyez la demande.'
              : 'Vous recevrez une demande de paiement sur ce téléphone : validez-la avec votre code secret MVola. Aucuns frais pour vous.'}
          </p>
        </div>
      )}

      {error && <p className="text-red-700 font-semibold">{error}</p>}

      {deliveryFeeLater && (
        <p className="text-stone-500">Ce paiement règle vos plats. Les frais de livraison, confirmés par notre équipe selon votre adresse, se règlent au livreur.</p>
      )}

      <button type="button" onClick={payOffline} disabled={busy || waiting} className="text-stone-500 underline hover:text-stone-800 disabled:opacity-50 cursor-pointer">
        Je préfère payer à la livraison / sur place
      </button>
    </div>
  );
};
