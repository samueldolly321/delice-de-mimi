import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Product } from '../types';
import { api } from '../services/api';
import { useCart } from '../context/CartContext';
import { DEFAULT_CHEF_INFO } from '../data/seedData';
import { FadeIn } from './common/FadeIn';
import { CountUp } from './common/CountUp';
import { resolveHomeContent } from '../data/homeContent';
import { resolvePhilosophy } from '../data/philosophy';

/**
 * Section « Notre maison » (visuel 2) : titre encadré de traits fins,
 * colonne de texte à gauche et deux cartes photo à droite
 * (le chef, puis le bloc philosophie), chacune avec un petit trait sous le texte.
 * Le bloc philosophie affiche la citation de la maison ou présente un plat
 * (Administration → Réglages → Bloc philosophie).
 */
export const ChefSection: React.FC<{ onOpenCustomizer?: () => void }> = ({ onOpenCustomizer }) => {
  const { settings, addToCart, formatPrice } = useCart();
  const chef = settings?.chef || DEFAULT_CHEF_INFO;
  const [products, setProducts] = useState<Product[]>([]);
  const [justAdded, setJustAdded] = useState(false);
  const wantsDish = settings?.home?.philosophy?.mode === 'dish';

  useEffect(() => {
    if (!wantsDish) return;
    const load = () => api.getProducts().then(setProducts).catch(() => undefined);
    load();
    window.addEventListener('saveurs_products_updated', load);
    return () => window.removeEventListener('saveurs_products_updated', load);
  }, [wantsDish]);

  const home = resolveHomeContent(settings);
  const ph = resolvePhilosophy(settings, products);
  const dish = ph.product;

  const handleAdd = () => {
    if (!dish) return;
    if (dish.isCustomizable) {
      onOpenCustomizer?.();
      return;
    }
    addToCart(dish, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  const stats = [
    { value: chef.stat1Value || DEFAULT_CHEF_INFO.stat1Value, label: chef.stat1Label || DEFAULT_CHEF_INFO.stat1Label },
    { value: chef.stat2Value || DEFAULT_CHEF_INFO.stat2Value, label: chef.stat2Label || DEFAULT_CHEF_INFO.stat2Label },
    { value: chef.stat3Value || DEFAULT_CHEF_INFO.stat3Value, label: chef.stat3Label || DEFAULT_CHEF_INFO.stat3Label },
  ];

  return (
    <section id="le-chef" className="bg-white py-24 md:py-28 scroll-mt-24">
      <div className="max-w-[1180px] mx-auto px-6 sm:px-10">
        <h2 className="section-title text-xl sm:text-2xl">{home.aboutTitle}</h2>

        <div className="mt-16 md:mt-20 grid grid-cols-1 lg:grid-cols-3 gap-12 lg:gap-8">
          {/* Texte */}
          <FadeIn>
            <span className="label-caps !font-normal text-[12px] text-stone-500">{home.aboutLabel}</span>
            <h3 className="mt-3 text-3xl sm:text-[34px] font-extrabold uppercase tracking-[0.04em] leading-[1.15] text-ink">
              {chef.storyTitle || DEFAULT_CHEF_INFO.storyTitle}
            </h3>
            <p className="mt-6 text-[15px] text-stone-500 leading-[1.8] whitespace-pre-line">
              {chef.storyText || DEFAULT_CHEF_INFO.storyText}
            </p>
            <button
              type="button"
              onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}
              className="btn-outline mt-8 text-ink hover:bg-ink hover:text-white hover:border-ink"
            >
              {home.aboutButton}
            </button>
          </FadeIn>

          {/* Carte : le chef */}
          <FadeIn delay={0.1}>
            <div className="aspect-[3/2] overflow-hidden">
              <img
                src={chef.imageUrl || DEFAULT_CHEF_INFO.imageUrl}
                alt={chef.name || DEFAULT_CHEF_INFO.name}
                className="w-full h-full object-cover object-[center_30%] hover:scale-105 transition-transform duration-700"
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = DEFAULT_CHEF_INFO.imageUrl;
                }}
              />
            </div>
            <h4 className="mt-8 label-caps text-[13px] text-ink">
              {chef.name || DEFAULT_CHEF_INFO.name} · {chef.title || DEFAULT_CHEF_INFO.title}
            </h4>
            <p className="mt-3 text-[15px] text-stone-500 leading-[1.7]">{chef.subtitle || DEFAULT_CHEF_INFO.subtitle}</p>
            <span className="dash mt-6" />
          </FadeIn>

          {/* Carte : la philosophie (citation ou plat présenté) */}
          <FadeIn delay={0.2}>
            <div className="relative aspect-[3/2] overflow-hidden">
              <img
                src={ph.image}
                alt={ph.title || ph.label}
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
              {dish && !dish.isAvailable && <span className="soldout-ribbon">Épuisé</span>}
            </div>
            <h4 className="mt-8 label-caps text-[13px] text-ink">{ph.label}</h4>
            {ph.title && <p className="mt-3 text-xl font-bold text-ink leading-snug">{ph.title}</p>}
            <p className={`mt-3 text-[15px] text-stone-500 leading-[1.7] whitespace-pre-line ${dish ? '' : 'italic'}`}>
              {ph.text}
              {ph.author && <span className="not-italic block mt-1 text-[12px] text-stone-400">— {ph.author}</span>}
            </p>
            {dish && (
              <div className="mt-5 flex flex-wrap items-center gap-4">
                {ph.showPrice && <span className="text-[17px] font-extrabold text-ink">{formatPrice(dish.price)}</span>}
                {dish.isAvailable ? (
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="inline-flex items-center gap-2 bg-accent hover:bg-[#8E1B1B] text-white label-caps text-[10px] px-4 py-2.5 rounded-[3px] transition-colors cursor-pointer"
                  >
                    {justAdded && <Check className="w-3.5 h-3.5" />}
                    {justAdded ? 'Ajouté' : ph.button}
                  </button>
                ) : (
                  <span className="label-caps text-[10px] px-4 py-2.5 rounded-[3px] bg-stone-200 text-stone-500">Épuisé</span>
                )}
              </div>
            )}
            <span className="dash mt-6" />
          </FadeIn>
        </div>

        {/* Chiffres clés */}
        <div className="mt-20 grid grid-cols-3 gap-6 text-center">
          {stats.map((s, i) => (
            <FadeIn key={i} delay={i * 0.15}>
              <div className="font-display text-4xl sm:text-5xl text-ink">
                <CountUp value={s.value || ''} delay={i * 150} />
              </div>
              <div className="mt-2 label-caps text-[10px] sm:text-[11px] text-stone-500">{s.label}</div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  );
};
