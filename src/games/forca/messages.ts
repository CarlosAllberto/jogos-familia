// Mensagens entre TV e celular na forca. Tudo que chega do celular passa por parseControllerMsg.
import { ALPHABET, CATEGORIES, canHint, revealed, type Category, type GameEvent, type Level, type Phase, type State } from './logic'

export type CategoryChoice = Category | 'aleatoria'

export type ControllerMsg =
  | { type: 'START_ROUND'; category: CategoryChoice; level: Level }
  | { type: 'GUESS_LETTER'; letter: string }
  | { type: 'GUESS_WORD'; word: string }
  | { type: 'HINT' }
  | { type: 'GO_SETUP' }

/** O que o celular precisa para desenhar a tela (sem a palavra secreta). */
export type PublicState = {
  phase: Phase
  category: Category | null
  level: Level
  revealed: (string | null)[]
  hits: string[]
  misses: string[]
  errors: number
  hintAvailable: boolean
  score: State['score']
  event: GameEvent | null
  seq: number
}

export type TvMsg = { type: 'STATE'; state: PublicState }

export function toPublic(s: State): PublicState {
  return {
    phase: s.phase,
    category: s.category,
    level: s.level,
    revealed: revealed(s),
    hits: s.hits,
    misses: s.misses,
    errors: s.errors,
    hintAvailable: canHint(s),
    score: s.score,
    event: s.event,
    seq: s.seq,
  }
}

const MAX_GUESS = 40

/** Nunca confiar no celular: só passa mensagem com formato e valores válidos. */
export function parseControllerMsg(data: unknown): ControllerMsg | null {
  if (typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  switch (d.type) {
    case 'START_ROUND': {
      if (d.level !== 'crianca' && d.level !== 'normal') return null
      const ok = d.category === 'aleatoria' || (CATEGORIES[d.level] as unknown[]).includes(d.category)
      return ok ? { type: 'START_ROUND', level: d.level, category: d.category as CategoryChoice } : null
    }
    case 'GUESS_LETTER':
      return typeof d.letter === 'string' && ALPHABET.includes(d.letter) ? { type: 'GUESS_LETTER', letter: d.letter } : null
    case 'GUESS_WORD':
      return typeof d.word === 'string' && d.word.length <= MAX_GUESS && d.word.trim()
        ? { type: 'GUESS_WORD', word: d.word }
        : null
    case 'HINT':
    case 'GO_SETUP':
      return { type: d.type }
    default:
      return null
  }
}

/** O celular confere o que a TV manda só o básico: a TV é a fonte da verdade. */
export function parseTvMsg(data: unknown): TvMsg | null {
  if (typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  if (d.type !== 'STATE' || typeof d.state !== 'object' || d.state === null) return null
  const s = d.state as PublicState
  return Array.isArray(s.revealed) && Array.isArray(s.hits) && Array.isArray(s.misses) && typeof s.errors === 'number'
    ? { type: 'STATE', state: s }
    : null
}
