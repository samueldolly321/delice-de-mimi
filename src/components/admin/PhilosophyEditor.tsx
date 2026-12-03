import React, { useEffect, useState } from 'react';
import { Quote } from 'lucide-react';
import { ChefInfo, HomeContent, PhilosophySettings, Product } from '../../types';
import { api } from '../../services/api';
import { ImageUploadInput } from '../common/ImageUploadInput';
import { DEFAULT_PHILOSOPHY } from '../../data/philosophy';
import { DEFAULT_HOME_CONTENT } from '../../data/homeContent';
import { DEFAULT_CHEF_INFO } from '../../data/seedData';

interface Props {
  value: PhilosophySettings;
  onChange: (next: PhilosophySettings) => void;
  /** Anciens réglages, repris quand un champ est vide. */
  home: HomeContent;
  chef?: Partial<ChefInfo>;
}

const inputCls = 'w-full p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#C62828] bg-white text-sm';
const labelCls = 'font-semibold text-stone-700 block mb-1 text-xs';
const hintCls = 'text-[11px] text-stone-400 mt-1';

const formatAr = (n: number) => `${Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ')} Ar`;

/**
 * Administration du bloc « Notre philosophie » (section Notre maison, à côté du chef) :
 * citation de la maison ou présentation d'un plat de la carte.
 */
export const PhilosophyEditor: React.FC<Props> = ({ value, onChange, home, chef }) => {
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    api.getProducts().then(setProducts).catch(() => undefined);
  }, []);

  const v = { ...DEFAULT_PHILOSOPHY, ...value };
  const set = (patch: Partial<PhilosophySettings>) => onChange({ ...v, ...patch });
  const isDish = v.mode === 'dish';
  const product = products.find((p) => p.id === v.productId) || null;
  const quote = chef?.philosophyQuote || DEFAULT_CHEF_INFO.philosophyQuote;
  const author = chef?.philosophyAuthor || DEFAULT_CHEF_INFO.philosophyAuthor;
  const label = (home.philosophyLabel || '').trim() || DEFAULT_HOME_CONTENT.philosophyLabel;

  return (
    <div className="space-y-5">
      <div className="border-b border-stone-100 pb-3">
        <h4 className="font-serif text-base font-bold text-[#1F1F1F] flex items-center gap-2">
          <Quote className="w-4 h-4 text-[#C62828]" />
          <span>Bloc « Notre philosophie »</span>
        </h4>
        <p className="text-xs text-stone-500 mt-0.5">
          La carte avec photo de la section « Notre maison », à côté du chef. Elle peut afficher la citation de la maison ou présenter un plat de la carte, avec son prix et un bouton « Commander ». Les champs vides reprennent le texte d'origine ou les informations du plat (affichés en gris). Pensez à cliquer sur « Enregistrer ».
        </p>
      </div>

      <div className="p-4 sm:p-5 rounded-2xl border border-stone-200 bg-stone-50/50 space-y-4">
        <div>
          <span className={labelCls}>Contenu du bloc</span>
          <div className="flex flex-wrap gap-5 text-xs text-stone-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={!isDish} onChange={() => set({ mode: 'quote' })} className="accent-[#C62828]" />
              Citation (notre philosophie)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={isDish} onChange={() => set({ mode: 'dish' })} className="accent-[#C62828]" />
              Présentation d'un plat
            </label>
          </div>
        </div>

        {isDish && (
          <div>
            <label className={labelCls}>Plat présenté</label>
            <select className={inputCls} value={v.productId} onChange={(e) => set({ productId: e.target.value })}>
              <option value="">— Choisir un plat —</option>
              {[...products]
                .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatAr(p.price)}
                    {p.isAvailable ? '' : ' (épuisé)'}
                  </option>
                ))}
            </select>
            <p className={hintCls}>
              Le prix et la disponibilité viennent toujours de la fiche du plat.
              {!v.productId && ' Tant qu’aucun plat n’est choisi, le bloc affiche la citation.'}
            </p>
          </div>
        )}

        <ImageUploadInput
          label="Photo"
          value={v.image}
          onChange={(image) => set({ image })}
          placeholder={isDish ? 'Vide = photo du plat' : 'Vide = photo d’origine'}
          helperText="Format paysage recommandé. Laissez vide pour utiliser la photo du plat présenté (ou, pour la citation, la photo d’origine)."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Petit titre</label>
            <input className={inputCls} value={v.label} onChange={(e) => set({ label: e.target.value })} placeholder={label} />
            <p className={hintCls}>Ex. « Notre philosophie », « Le plat signature ».</p>
          </div>
          <div>
            <label className={labelCls}>Nom affiché</label>
            <input className={inputCls} value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder={isDish ? product?.name || 'Nom du plat' : '(facultatif)'} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Texte</label>
          <textarea rows={4} className={inputCls} value={v.text} onChange={(e) => set({ text: e.target.value })} placeholder={isDish ? product?.description || 'Description du plat' : quote} />
          <p className={hintCls}>{isDish ? 'Vide = description du plat.' : 'Vide = citation d’origine.'} Les retours à la ligne sont conservés.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Signature</label>
            <input className={inputCls} value={v.author} onChange={(e) => set({ author: e.target.value })} placeholder={isDish ? 'Ex. Recommandé par Mimi' : author} />
            <p className={hintCls}>Petite ligne en dessous. Facultative pour un plat.</p>
          </div>
          {isDish && (
            <div>
              <label className={labelCls}>Texte du bouton</label>
              <input className={inputCls} value={v.button} onChange={(e) => set({ button: e.target.value })} placeholder={product?.isCustomizable ? 'Composer ma soupe' : 'Commander'} />
              <p className={hintCls}>Le bouton ajoute le plat au panier.</p>
            </div>
          )}
        </div>
        {isDish && (
          <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
            <input type="checkbox" checked={v.showPrice} onChange={(e) => set({ showPrice: e.target.checked })} className="w-4 h-4 accent-[#C62828]" />
            Afficher le prix du plat
          </label>
        )}
      </div>
    </div>
  );
};
