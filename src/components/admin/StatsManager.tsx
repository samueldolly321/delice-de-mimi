import React, { useEffect, useState } from 'react';
import { BarChart3, Eye, ShoppingBag, Star, Trophy, Users, RefreshCw, Sparkles } from 'lucide-react';
import { FeaturedSettings, Product, RestaurantSettings } from '../../types';
import { api } from '../../services/api';
import type { DayStats, StatsReport } from '../../server/stats';
import { FEATURED_BEST, pickFeaturedProduct, resolveFeatured } from '../../data/featured';

interface Props {
  settings: RestaurantSettings;
  products: Product[];
  formatPrice: (val: number) => string;
  onRefresh: () => void | Promise<void>;
}

const PERIODS = [7, 30, 90];

const dayLabel = (day: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...opts });

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Graphique en barres d'une seule série, une barre par jour, info-bulle au survol. */
const DayBars: React.FC<{ title: string; days: DayStats[]; value: (d: DayStats) => number; tip: (d: DayStats) => string; color: string }> = ({ title, days, value, tip, color }) => {
  const max = Math.max(1, ...days.map(value));
  const step = days.length > 31 ? 7 : days.length > 14 ? 3 : 1;
  return (
    <figure className="bg-white rounded-2xl border border-stone-200 p-4 m-0">
      <figcaption className="flex justify-between items-baseline mb-3">
        <span className="text-sm font-bold text-[#1F1F1F]">{title}</span>
        <span className="text-[11px] text-stone-400">max. {max}</span>
      </figcaption>
      <div
        className="h-36 flex items-end gap-[2px] border-b border-stone-300"
        style={{ background: 'repeating-linear-gradient(to top, transparent 0 calc(25% - 1px), #f1f0ee calc(25% - 1px) 25%)' }}
      >
        {days.map((d, i) => {
          const v = value(d);
          const edge = i === 0 ? 'left-0' : i === days.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2';
          return (
            <div key={d.day} tabIndex={0} aria-label={tip(d)} className="group relative flex-1 h-full flex items-end outline-none hover:bg-black/5 focus:bg-black/5">
              <span
                className="block w-full max-w-7 mx-auto rounded-t group-hover:brightness-90"
                style={{ height: v ? `${Math.max(2, (100 * v) / max)}%` : 0, background: color }}
              />
              <span className={`pointer-events-none absolute bottom-full mb-1.5 ${edge} hidden group-hover:block group-focus:block whitespace-nowrap rounded-md bg-[#1F1F1F] text-white text-[11px] px-2 py-1 z-10`}>
                {tip(d)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-[2px] mt-1">
        {days.map((d, i) => (
          <span key={d.day} className="flex-1 w-0 text-center text-[10px] text-stone-400 whitespace-nowrap overflow-visible">
            {(days.length - 1 - i) % step === 0 ? dayLabel(d.day, { day: 'numeric', month: '2-digit' }) : ''}
          </span>
        ))}
      </div>
    </figure>
  );
};

const Card: React.FC<{ label: string; value: React.ReactNode; sub?: React.ReactNode; icon: React.ReactNode }> = ({ label, value, sub, icon }) => (
  <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs">
    <div className="flex items-center justify-between">
      <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">{label}</span>
      <div className="w-8 h-8 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center">{icon}</div>
    </div>
    <div className="font-serif text-2xl font-extrabold text-[#1F1F1F] mt-2 break-words">{value}</div>
    {sub && <div className="text-[11px] text-stone-500 mt-1">{sub}</div>}
  </div>
);

/**
 * Onglet « Statistiques » : visiteurs par jour, ventes par jour, plats les plus vendus,
 * et mise à la une d'un plat dans « Notre coup de cœur » (comme sur le WordPress).
 */
export const StatsManager: React.FC<Props> = ({ settings, products, formatPrice, onRefresh }) => {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<StatsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [notice, setNotice] = useState('');

  const load = () => {
    setLoading(true);
    api
      .getStats(days)
      .then(setReport)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };
  useEffect(load, [days]);

  const featured = resolveFeatured(settings);
  const savedProductId = settings.home?.featured?.productId || '';
  const featuredNow = featured.enabled ? pickFeaturedProduct(products, featured.productId, settings.home?.featured?.bestProductId) : null;

  /** Met un plat (ou « le plus vendu ») dans le bloc « Notre coup de cœur ». */
  const feature = async (productId: string) => {
    setSaving(productId);
    setNotice('');
    try {
      // On part des réglages complets (valeurs d'origine comprises) : le serveur enregistre tous les champs,
      // un champ absent serait enregistré vide (titre de section, phrase, petit titre…).
      const next: FeaturedSettings = { ...resolveFeatured(settings), enabled: true, productId };
      // Un autre plat : les textes, la photo et l'ancien prix prévus pour le plat précédent sont retirés.
      if (productId !== FEATURED_BEST) Object.assign(next, { title: '', text: '', highlights: '', image: '', oldPrice: 0 });
      await api.updateSettings({ home: { ...(settings.home || {}), featured: next } });
      await onRefresh();
      setNotice('Le bloc « Notre coup de cœur » de la page d\'accueil a été mis à jour.');
    } catch {
      // l'erreur est déjà affichée par AdminErrorToast
    } finally {
      setSaving('');
    }
  };

  const FeatureButton: React.FC<{ id: string; primary?: boolean; label?: string }> = ({ id, primary, label = 'Mettre à la une' }) =>
    featuredNow?.id === id && savedProductId !== FEATURED_BEST ? (
      <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">✓ À la une</span>
    ) : (
      <button
        type="button"
        disabled={!!saving}
        onClick={() => feature(id)}
        className={
          primary
            ? 'px-4 py-2 rounded-xl text-xs font-bold bg-[#C62828] text-white hover:bg-[#a51f1f] disabled:opacity-50 cursor-pointer'
            : 'px-2.5 py-1 rounded-lg text-[11px] font-bold border border-stone-300 text-stone-700 hover:bg-stone-100 disabled:opacity-50 cursor-pointer'
        }
      >
        {saving === id ? 'Enregistrement…' : label}
      </button>
    );

  if (!report) {
    return <div className="text-sm text-stone-500 py-10 text-center">{loading ? 'Chargement des statistiques…' : 'Statistiques indisponibles pour le moment.'}</div>;
  }

  const t = report.days[report.days.length - 1];
  const sum = (k: 'visitors' | 'views' | 'orders' | 'revenue' | 'items') => report.days.reduce((a, d) => a + d[k], 0);
  const visitors = sum('visitors');
  const orders = sum('orders');
  const revenue = sum('revenue');
  const items = sum('items');
  // Taux de commande : seulement sur les jours où le compteur de visites existait déjà.
  const convOrders = report.days.filter((d) => !report.since || d.day >= report.since).reduce((a, d) => a + d.orders, 0);
  const advice = report.dishes.find((d) => d.exists && d.available);
  const adviceProduct = advice ? products.find((p) => p.id === advice.productId) : undefined;
  const maxQty = Math.max(1, report.dishes[0]?.qty || 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-bold text-[#1F1F1F] flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#C62828]" /> Statistiques
        </h2>
        <div className="flex items-center gap-2">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setDays(p)}
              aria-pressed={p === days}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${p === days ? 'bg-[#1F1F1F] text-[#F4C542]' : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'}`}
            >
              {p} jours
            </button>
          ))}
          <button type="button" onClick={load} title="Actualiser" className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {notice && <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3">{notice} <a href="/#vedette" target="_blank" rel="noopener" className="underline font-semibold">Voir sur le site</a></div>}

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-stone-700">Aujourd'hui — {dayLabel(t.day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card label="Visiteurs" value={t.visitors} sub={plural(t.views, 'page vue', 'pages vues')} icon={<Users className="w-4 h-4" />} />
          <Card label="Ventes (commandes)" value={t.orders} sub={formatPrice(t.revenue)} icon={<ShoppingBag className="w-4 h-4" />} />
          <Card label="Plats vendus" value={t.items} icon={<Eye className="w-4 h-4" />} />
          <Card label="Plat le plus vendu du jour" value={<span className="text-lg">{t.top ? t.top.name : '—'}</span>} sub={t.top ? plural(t.top.qty, 'vendu', 'vendus') : 'Aucune vente pour le moment'} icon={<Trophy className="w-4 h-4" />} />
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-stone-700">Sur les {days} derniers jours</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card label="Visiteurs" value={visitors} sub={`${plural(sum('views'), 'page vue', 'pages vues')} · ${(visitors / days).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} par jour`} icon={<Users className="w-4 h-4" />} />
          <Card label="Ventes (commandes)" value={orders} sub={formatPrice(revenue)} icon={<ShoppingBag className="w-4 h-4" />} />
          <Card label="Plats vendus" value={items} sub={`Panier moyen : ${formatPrice(orders ? Math.round(revenue / orders) : 0)}`} icon={<Eye className="w-4 h-4" />} />
          <Card
            label="Visiteurs qui commandent"
            value={visitors ? `${Math.min(100, (100 * convOrders) / visitors).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %` : '—'}
            sub="commandes ÷ visiteurs"
            icon={<BarChart3 className="w-4 h-4" />}
          />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <DayBars
            title="Visiteurs par jour"
            days={report.days}
            value={(d) => d.visitors}
            tip={(d) => `${dayLabel(d.day, { weekday: 'short', day: 'numeric', month: 'short' })} : ${plural(d.visitors, 'visiteur', 'visiteurs')}, ${plural(d.views, 'page vue', 'pages vues')}`}
            color="#2563eb"
          />
          <DayBars
            title="Ventes par jour (commandes)"
            days={report.days}
            value={(d) => d.orders}
            tip={(d) => `${dayLabel(d.day, { weekday: 'short', day: 'numeric', month: 'short' })} : ${plural(d.orders, 'commande', 'commandes')}, ${formatPrice(d.revenue)}`}
            color="#C62828"
          />
        </div>
        <p className="text-[11px] text-stone-500">
          {report.since ? `Visiteurs comptés depuis le ${dayLabel(report.since, { day: 'numeric', month: 'long', year: 'numeric' })}. ` : 'Les visiteurs seront comptés à partir de la première visite. '}
          Une personne = un navigateur, comptée une fois par jour ; vos visites avec l'administration ouverte et les robots ne sont pas comptés. Les commandes annulées ne comptent pas dans les ventes.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-stone-700 flex items-center gap-2"><Star className="w-4 h-4 text-[#C62828]" /> À mettre à la une</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 flex gap-4 items-start">
            {advice ? (
              <>
                {adviceProduct?.image && <img src={adviceProduct.image} alt="" className="w-20 h-20 rounded-xl object-cover shrink-0" />}
                <div className="space-y-1">
                  <div className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold">Plat conseillé : le plus vendu sur {days} jours</div>
                  <div className="font-serif text-lg font-bold text-[#1F1F1F]">{advice.name}</div>
                  <div className="text-xs text-stone-600">{plural(advice.qty, 'vendu', 'vendus')} dans {plural(advice.orders, 'commande', 'commandes')} · {formatPrice(advice.revenue)}</div>
                  <div className="pt-2"><FeatureButton id={advice.productId} primary label="Mettre ce plat à la une" /></div>
                </div>
              </>
            ) : (
              <p className="text-sm text-stone-600">Pas encore assez de ventes sur la période pour conseiller un plat.</p>
            )}
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold">À la une en ce moment</div>
            <div className="font-serif text-lg font-bold text-[#1F1F1F]">{featuredNow ? featuredNow.name : 'Bloc désactivé'}</div>
            <div className="text-xs text-stone-600">
              {savedProductId === FEATURED_BEST
                ? 'Choix automatique : le plat le plus vendu des 30 derniers jours (mis à jour tout seul).'
                : savedProductId
                  ? 'Choisi à la main.'
                  : 'Choix automatique : spécialité du chef ou plat populaire.'}
            </div>
            {savedProductId !== FEATURED_BEST && (
              <div className="pt-2">
                <button
                  type="button"
                  disabled={!!saving}
                  onClick={() => feature(FEATURED_BEST)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-stone-300 text-stone-700 hover:bg-stone-100 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {saving === FEATURED_BEST ? 'Enregistrement…' : 'Toujours mettre à la une le plus vendu'}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-stone-700">Plats les plus vendus ({days} jours)</h3>
        {report.dishes.length ? (
          <div className="bg-white rounded-2xl border border-stone-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-stone-500 bg-stone-50">
                <tr>
                  <th className="text-left px-4 py-2.5">#</th>
                  <th className="text-left px-4 py-2.5">Plat</th>
                  <th className="text-right px-4 py-2.5">Quantité</th>
                  <th className="text-left px-4 py-2.5">Part des plats vendus</th>
                  <th className="text-right px-4 py-2.5">Chiffre d'affaires</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {report.dishes.slice(0, 15).map((d, i) => (
                  <tr key={d.productId || d.name} className="border-t border-stone-100">
                    <td className="px-4 py-2.5 text-stone-500">{i + 1}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#1F1F1F]">
                      {d.name}
                      {!d.exists ? <em className="font-normal text-stone-400"> (retiré de la carte)</em> : !d.available ? <em className="font-normal text-stone-400"> (épuisé)</em> : null}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{d.qty}</td>
                    <td className="px-4 py-2.5">
                      <span className="inline-block align-middle w-24 h-2 rounded bg-stone-100 overflow-hidden mr-2">
                        <span className="block h-full rounded bg-[#C62828]" style={{ width: `${(100 * d.qty) / maxQty}%` }} />
                      </span>
                      <span className="text-xs text-stone-600 tabular-nums">{Math.round((100 * d.qty) / Math.max(1, items))} %</span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatPrice(d.revenue)}</td>
                    <td className="px-4 py-2.5 text-right">{d.exists && <FeatureButton id={d.productId} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-stone-500">Aucune vente sur cette période.</p>
        )}
      </section>

      {report.quiet.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-stone-700">Plats à relancer</h3>
          <p className="text-xs text-stone-500">Disponibles à la carte mais pas vendus sur les {days} derniers jours : les mettre à la une peut les faire découvrir.</p>
          <div className="flex flex-wrap gap-2">
            {report.quiet.slice(0, 12).map((q) => (
              <div key={q.id} className="bg-white border border-stone-200 rounded-xl pl-3 pr-2 py-1.5 flex items-center gap-2 text-sm">
                <span>{q.name}</span>
                <FeatureButton id={q.id} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-stone-700">Détail jour par jour</h3>
        <div className="bg-white rounded-2xl border border-stone-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-[11px] uppercase tracking-wider text-stone-500 bg-stone-50">
              <tr>
                <th className="text-left px-4 py-2.5">Jour</th>
                <th className="text-right px-4 py-2.5">Visiteurs</th>
                <th className="text-right px-4 py-2.5">Pages vues</th>
                <th className="text-right px-4 py-2.5">Ventes</th>
                <th className="text-right px-4 py-2.5">Plats vendus</th>
                <th className="text-right px-4 py-2.5">Chiffre d'affaires</th>
                <th className="text-left px-4 py-2.5">Plat le plus vendu</th>
              </tr>
            </thead>
            <tbody>
              {[...report.days].reverse().map((d) => (
                <tr key={d.day} className="border-t border-stone-100">
                  <td className="px-4 py-2 whitespace-nowrap">{dayLabel(d.day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{d.visitors}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{d.views}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{d.orders}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{d.items}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{formatPrice(d.revenue)}</td>
                  <td className="px-4 py-2">{d.top ? `${d.top.name} (${d.top.qty})` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
