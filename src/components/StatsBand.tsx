import React from 'react';
import { useCart } from '../context/CartContext';
import { DEFAULT_CHEF_INFO } from '../data/seedData';
import { FadeIn } from './common/FadeIn';
import { CountUp } from './common/CountUp';
import { ServiceIcon, SERVICE_ICONS } from './common/ServiceIcon';
import { ServiceIconName } from '../types';

/** Photo de fond par défaut du bandeau des chiffres clés. */
export const STATS_BACKGROUND_DEFAULT = '/slides/slide-wok.jpg';

/**
 * Bandeau des chiffres clés (accueil, juste avant « Nos engagements ») : photo de fond fixe
 * (effet parallax) assombrie, une icône au-dessus de chaque chiffre.
 * Réglages : Administration → Réglages → Le Chef.
 */
export const StatsBand: React.FC = () => {
  const { settings } = useCart();
  const chef = settings?.chef || DEFAULT_CHEF_INFO;
  const iconOf = (v: string | undefined, def: string | undefined): ServiceIconName | null => {
    const k = v || def || '';
    return k in SERVICE_ICONS ? (k as ServiceIconName) : null;
  };
  const stats = [
    { value: chef.stat1Value || DEFAULT_CHEF_INFO.stat1Value, label: chef.stat1Label || DEFAULT_CHEF_INFO.stat1Label, icon: iconOf(chef.stat1Icon, DEFAULT_CHEF_INFO.stat1Icon) },
    { value: chef.stat2Value || DEFAULT_CHEF_INFO.stat2Value, label: chef.stat2Label || DEFAULT_CHEF_INFO.stat2Label, icon: iconOf(chef.stat2Icon, DEFAULT_CHEF_INFO.stat2Icon) },
    { value: chef.stat3Value || DEFAULT_CHEF_INFO.stat3Value, label: chef.stat3Label || DEFAULT_CHEF_INFO.stat3Label, icon: iconOf(chef.stat3Icon, DEFAULT_CHEF_INFO.stat3Icon) },
  ];
  const statsBg = chef.statsBackground || STATS_BACKGROUND_DEFAULT;

  // Bandeau pleine largeur, photo de fond fixe (parallax), icône au-dessus de chaque chiffre
  return (
    <div className="stats-band" style={{ backgroundImage: `url("${statsBg}")` }}>
      <div className="max-w-[1180px] mx-auto px-6 sm:px-10 grid grid-cols-3 gap-3 sm:gap-6 text-center">
        {stats.map((s, i) => (
          <FadeIn key={i} delay={i * 0.15}>
            {s.icon && (
              <span className="stats-band__icon">
                <ServiceIcon name={s.icon} strokeWidth={1.6} />
              </span>
            )}
            <div className="font-display text-4xl sm:text-5xl md:text-[54px] leading-tight text-white stats-band__value">
              <CountUp value={s.value || ''} delay={i * 150} />
            </div>
            <div className="mt-2 label-caps text-[9.5px] sm:text-[11px] text-white/80">{s.label}</div>
          </FadeIn>
        ))}
      </div>
    </div>
  );
};
