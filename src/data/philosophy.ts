import { ChefInfo, PhilosophySettings, Product, RestaurantSettings } from '../types';
import { DEFAULT_CHEF_INFO, DEFAULT_HERO_SLIDES } from './seedData';
import { resolveHomeContent } from './homeContent';

/** Réglages par défaut du bloc « Notre philosophie » (section Notre maison). */
export const DEFAULT_PHILOSOPHY: Required<PhilosophySettings> = {
  mode: 'quote',
  productId: '',
  image: '',
  label: '',
  title: '',
  text: '',
  author: '',
  showPrice: true,
  button: '',
};

export interface ResolvedPhilosophy {
  mode: 'quote' | 'dish';
  image: string;
  label: string;
  title: string;
  text: string;
  author: string;
  /** Plat présenté (mode « dish » uniquement). */
  product: Product | null;
  showPrice: boolean;
  button: string;
}

/**
 * Contenu prêt à afficher du bloc philosophie : la citation de la maison
 * ou la présentation d'un plat. Un champ vide reprend l'ancien réglage (citation)
 * ou l'information du plat — comme sur le thème WordPress.
 */
export function resolvePhilosophy(settings: Partial<RestaurantSettings> | null | undefined, products: Product[]): ResolvedPhilosophy {
  const p = { ...DEFAULT_PHILOSOPHY, ...(settings?.home?.philosophy || {}) };
  const home = resolveHomeContent(settings);
  const chef: Partial<ChefInfo> = settings?.chef || DEFAULT_CHEF_INFO;
  const product = p.mode === 'dish' && p.productId ? products.find((x) => x.id === p.productId) || null : null;
  const label = p.label.trim() || home.philosophyLabel;
  const image =
    p.image ||
    (product?.image ?? '') ||
    home.philosophyImage ||
    (settings?.slides && settings.slides[1]?.image) ||
    DEFAULT_HERO_SLIDES[1].image;

  if (product) {
    return {
      mode: 'dish',
      image,
      label,
      title: p.title.trim() || product.name,
      text: p.text.trim() || product.description,
      author: p.author.trim(),
      product,
      showPrice: p.showPrice !== false,
      button: p.button.trim() || (product.isCustomizable ? 'Composer ma soupe' : 'Commander'),
    };
  }
  return {
    mode: 'quote',
    image,
    label,
    title: p.title.trim(),
    text: p.text.trim() || chef.philosophyQuote || DEFAULT_CHEF_INFO.philosophyQuote,
    author: p.author.trim() || chef.philosophyAuthor || DEFAULT_CHEF_INFO.philosophyAuthor,
    product: null,
    showPrice: false,
    button: '',
  };
}
