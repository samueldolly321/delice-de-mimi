/**
 * Statistiques de l'administration : visiteurs par jour, ventes par jour,
 * plats les plus vendus et plat conseillé pour « Notre coup de cœur ».
 * Même fonctionnement que la page Statistiques du thème WordPress (inc/stats.php).
 */
import * as store from '../db/store';
import { Order, Product } from '../types';

/** Madagascar : UTC+3 toute l'année (pas d'heure d'été). */
const MG_OFFSET_MS = 3 * 3600 * 1000;

/** Jour 'AAAA-MM-JJ' à Antananarivo pour une date donnée. */
export function mgDay(date: Date | string | number = Date.now()): string {
  return new Date(new Date(date).getTime() + MG_OFFSET_MS).toISOString().slice(0, 10);
}

/** Jour situé $back jours avant aujourd'hui (heure de Madagascar). */
export function mgDayBack(back: number): string {
  return mgDay(Date.now() - back * 86400000);
}

/** Robots (moteurs de recherche, aperçus de liens, outils) : pas comptés. */
export function isBot(userAgent: string | undefined): boolean {
  const ua = userAgent || '';
  return !ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|facebookexternalhit|curl|wget|python|java\//i.test(ua);
}

export interface DishSales {
  productId: string;
  name: string;
  qty: number;
  revenue: number;
  orders: number;
  exists: boolean;
  available: boolean;
}

export interface DayStats {
  day: string;
  visitors: number;
  views: number;
  orders: number;
  revenue: number;
  items: number;
  top: { name: string; qty: number } | null;
}

export interface StatsReport {
  today: string;
  since: string | null;
  days: DayStats[]; // du plus ancien au plus récent
  dishes: DishSales[]; // du plus vendu au moins vendu
  quiet: { id: string; name: string }[]; // disponibles mais pas vendus sur la période
  bestProductId: string;
}

/** Ventes regroupées par jour et par plat (commandes annulées exclues). */
function salesBetween(orders: Order[], products: Product[], from: string, to: string) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const days = new Map<string, { orders: number; revenue: number; items: number; dishes: Map<string, number> }>();
  const dishes = new Map<string, DishSales>();
  for (const o of orders) {
    if (o.status === 'Annulée') continue;
    const day = mgDay(o.createdAt);
    if (day < from || day > to) continue;
    let d = days.get(day);
    if (!d) {
      d = { orders: 0, revenue: 0, items: 0, dishes: new Map() };
      days.set(day, d);
    }
    d.orders++;
    d.revenue += Number(o.total) || 0;
    const seen = new Set<string>();
    for (const it of o.items || []) {
      if (!it?.name) continue;
      const key = it.productId || `nom:${it.name}`;
      const qty = Math.max(1, Number(it.quantity) || 1);
      d.items += qty;
      d.dishes.set(key, (d.dishes.get(key) || 0) + qty);
      const p = it.productId ? byId.get(it.productId) : undefined;
      let s = dishes.get(key);
      if (!s) {
        s = { productId: p ? p.id : '', name: p ? p.name : it.name, qty: 0, revenue: 0, orders: 0, exists: !!p, available: !!p && p.isAvailable };
        dishes.set(key, s);
      }
      s.qty += qty;
      s.revenue += (Number(it.price) || 0) * qty;
      if (!seen.has(key)) {
        s.orders++;
        seen.add(key);
      }
    }
  }
  const sorted = [...dishes.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue);
  return { days, dishes: sorted };
}

/** Plat le plus vendu encore disponible dans une liste triée. */
function bestOf(dishes: DishSales[]): string {
  return dishes.find((d) => d.exists && d.available)?.productId || '';
}

export async function buildStats(nbDays: number): Promise<StatsReport> {
  const today = mgDay();
  const from = mgDayBack(nbDays - 1);
  const [orders, products, visits] = await Promise.all([store.getOrders({}), store.getProducts({}), store.getVisits(from, today)]);
  const sales = salesBetween(orders, products, from, today);
  const names = new Map(sales.dishes.map((d) => [d.productId || `nom:${d.name}`, d.name]));

  const days: DayStats[] = [];
  for (let i = nbDays - 1; i >= 0; i--) {
    const day = mgDayBack(i);
    const v = visits.days[day];
    const s = sales.days.get(day);
    let top: DayStats['top'] = null;
    if (s) {
      for (const [k, q] of s.dishes) {
        if (!top || q > top.qty) top = { name: names.get(k) || k, qty: q };
      }
    }
    days.push({
      day,
      visitors: v?.visitors || 0,
      views: v?.views || 0,
      orders: s?.orders || 0,
      revenue: s?.revenue || 0,
      items: s?.items || 0,
      top,
    });
  }

  const sold = new Set(sales.dishes.map((d) => d.productId).filter(Boolean));
  const quiet = products
    .filter((p) => p.isAvailable && !sold.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    .map((p) => ({ id: p.id, name: p.name }));

  return { today, since: visits.since, days, dishes: sales.dishes, quiet, bestProductId: bestOf(sales.dishes) };
}

/** Plat le plus vendu des 30 derniers jours, encore disponible (gardé 10 minutes). */
let bestCache: { at: number; id: string } | null = null;
export async function bestSellerId(): Promise<string> {
  if (bestCache && Date.now() - bestCache.at < 10 * 60 * 1000) return bestCache.id;
  const today = mgDay();
  const [orders, products] = await Promise.all([store.getOrders({}), store.getProducts({})]);
  const id = bestOf(salesBetween(orders, products, mgDayBack(29), today).dishes);
  bestCache = { at: Date.now(), id };
  return id;
}

/** À appeler quand une commande est créée ou change de statut. */
export function forgetBestSeller() {
  bestCache = null;
}
