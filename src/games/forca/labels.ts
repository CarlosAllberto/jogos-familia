import type { RemixiconComponentType } from '@remixicon/react'
import { RiBearSmileLine, RiBriefcaseLine, RiFilmLine, RiGlobalLine, RiLeafLine, RiPaletteLine, RiUmbrellaLine } from '@remixicon/react'
import type { Category } from './logic'

export const CATEGORY_LABEL: Record<Category, { name: string; Icon: RemixiconComponentType }> = {
  animais: { name: 'Animais', Icon: RiBearSmileLine },
  frutas: { name: 'Frutas', Icon: RiLeafLine },
  paises: { name: 'Países', Icon: RiGlobalLine },
  profissoes: { name: 'Profissões', Icon: RiBriefcaseLine },
  filmes: { name: 'Filmes', Icon: RiFilmLine },
  objetos: { name: 'Objetos', Icon: RiUmbrellaLine },
  cores: { name: 'Cores', Icon: RiPaletteLine },
}
