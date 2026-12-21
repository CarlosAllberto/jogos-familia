// Mensagens entre TV e celular na forca. Tudo que chega do celular passa por parseControllerMsg.
import {
  ALPHABET,
  CATEGORIES,
  canHint,
  revealed,
  type Category,
  type GameEvent,
  type Level,
  type Mode,
  type Phase,
  type Player,
  type State,
} from './logic'

export type CategoryChoice = Category | 'aleatoria'
export type PlayerInput = { name: string; photo: string }

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 8
export const MAX_NAME = 24
export const MAX_PHOTO = 40_000

export type ControllerMsg =
  | { type: 'START_ROUND'; category: CategoryChoice; level: Level; mode?: Mode; players?: PlayerInput[]; resetScores?: boolean }
  | { type: 'GUESS_LETTER'; letter: string }
  | { type: 'GUESS_WORD'; word: string }
  | { type: 'HINT' }
  | { type: 'FINISH_COMPETITION' }
  | { type: 'GO_SETUP' }

/** O que o celular precisa para desenhar a tela (sem a palavra secreta). */
export type PublicState = {
  phase: Phase
  mode: Mode
  category: Category | null
  level: Level
  revealed: (string | null)[]
  hits: string[]
  misses: string[]
  errors: number
  hintAvailable: boolean
  score: State['score']
  players: Player[]
  turn: number
  turnLocked: boolean
  event: GameEvent | null
  seq: number
}

export type TvMsg = { type: 'STATE'; state: PublicState }

export function toPublic(s: State): PublicState {
  return {
    phase: s.phase,
    mode: s.mode,
    category: s.category,
    level: s.level,
    revealed: revealed(s),
    hits: s.hits,
    misses: s.misses,
    errors: s.errors,
    hintAvailable: canHint(s),
    score: s.score,
    players: s.players,
    turn: s.turn,
    turnLocked: s.turnLocked,
    event: s.event,
    seq: s.seq,
  }
}

const MAX_GUESS = 40

function parsePlayers(raw: unknown): PlayerInput[] | null {
  if (!Array.isArray(raw) || raw.length < MIN_PLAYERS || raw.length > MAX_PLAYERS) return null
  const out: PlayerInput[] = []
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) return null
    const p = item as Record<string, unknown>
    if (typeof p.name !== 'string' || typeof p.photo !== 'string') return null
    const name = p.name.trim()
    if (!name || name.length > MAX_NAME) return null
    const okPhoto =
      p.photo.length <= MAX_PHOTO &&
      (p.photo.startsWith('data:image/jpeg;base64,') || p.photo.startsWith('data:image/webp;base64,'))
    if (!okPhoto) return null
    out.push({ name, photo: p.photo })
  }
  return out
}

/** Nunca confiar no celular: só passa mensagem com formato e valores válidos. */
export function parseControllerMsg(data: unknown): ControllerMsg | null {
  if (typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  switch (d.type) {
    case 'START_ROUND': {
      if (d.level !== 'crianca' && d.level !== 'normal') return null
      const okCat = d.category === 'aleatoria' || (CATEGORIES[d.level] as unknown[]).includes(d.category)
      if (!okCat) return null
      if (d.mode !== undefined && d.mode !== 'familia' && d.mode !== 'competitivo') return null
      if (d.resetScores !== undefined && typeof d.resetScores !== 'boolean') return null
      let players: PlayerInput[] | undefined
      if (d.players !== undefined) {
        if (d.mode !== 'competitivo') return null
        const parsed = parsePlayers(d.players)
        if (!parsed) return null
        players = parsed
      }
      return {
        type: 'START_ROUND',
        level: d.level,
        category: d.category as CategoryChoice,
        ...(d.mode ? { mode: d.mode } : {}),
        ...(players ? { players } : {}),
        ...(d.resetScores !== undefined ? { resetScores: d.resetScores } : {}),
      }
    }
    case 'GUESS_LETTER':
      return typeof d.letter === 'string' && ALPHABET.includes(d.letter) ? { type: 'GUESS_LETTER', letter: d.letter } : null
    case 'GUESS_WORD':
      return typeof d.word === 'string' && d.word.length <= MAX_GUESS && d.word.trim()
        ? { type: 'GUESS_WORD', word: d.word }
        : null
    case 'HINT':
    case 'FINISH_COMPETITION':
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
