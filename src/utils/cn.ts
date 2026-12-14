// AlignUI cn (docs v1.2, Tailwind v4): os tamanhos de texto do AlignUI viram um grupo
// para o tailwind-merge saber que `text-label-sm` é tamanho de fonte, não cor.
import clsx, { type ClassValue } from 'clsx';
export { type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const ALIGNUI_TEXT = /^(title-h[1-6]|label-(xl|lg|md|sm|xs|2xs)|paragraph-(xl|lg|md|sm|xs)|subheading-(md|sm|xs|2xs)|doc-(label|paragraph))$/;

export const twMergeConfig = {
  extend: {
    classGroups: {
      'font-size': [{ text: [(v: string) => ALIGNUI_TEXT.test(v)] }],
    },
  },
};

const customTwMerge = extendTailwindMerge(twMergeConfig);

/**
 * Utilizes `clsx` with `tailwind-merge`, use in cases of possible class conflicts.
 */
export function cn(...classes: ClassValue[]) {
  return customTwMerge(clsx(...classes));
}
