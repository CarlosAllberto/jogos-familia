import type { RemixiconComponentType } from '@remixicon/react'
import { RiBearSmileLine, RiBriefcaseLine, RiCrossLine, RiFilmLine, RiGlobalLine, RiLeafLine, RiPaletteLine, RiSunLine, RiTv2Line, RiUmbrellaLine } from '@remixicon/react'
import type { Category } from './logic'

export const CATEGORY_LABEL: Record<Category, { name: string; Icon: RemixiconComponentType }> = {
  animais: { name: 'Animais', Icon: RiBearSmileLine },
  frutas: { name: 'Frutas', Icon: RiLeafLine },
  paises: { name: 'Países', Icon: RiGlobalLine },
  profissoes: { name: 'Profissões', Icon: RiBriefcaseLine },
  filmes: { name: 'Filmes', Icon: RiFilmLine },
  objetos: { name: 'Objetos', Icon: RiUmbrellaLine },
  novelas: { name: 'Novelas', Icon: RiTv2Line },
  nordestino: { name: 'Nordestino', Icon: RiSunLine },
  cores: { name: 'Cores', Icon: RiPaletteLine },
  biblico: { name: 'Bíblico', Icon: RiCrossLine },
}
