// Lógica pura da forca: sem React, sem transporte. A TV é a dona deste estado.
import words from './words.json'

export const MAX_ERRORS = 6
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
export const LETTER_POINTS = 10
export const WORD_POINTS = 50

export type Level = 'crianca' | 'normal'
export type Mode = 'familia' | 'competitivo'
export type Category = keyof (typeof words)['normal'] | keyof (typeof words)['crianca']
export type Phase = 'setup' | 'playing' | 'won' | 'lost' | 'finished'

export type Player = {
  id: string
  name: string
  photo: string
  score: number
}

export const CATEGORIES: Record<Level, Category[]> = {
  normal: Object.keys(words.normal) as Category[],
  crianca: Object.keys(words.crianca) as Category[],
}

export type GameEvent =
  | { kind: 'start' }
  | { kind: 'turn' }
  | { kind: 'correct'; letter: string }
  | { kind: 'wrong'; letter: string }
  | { kind: 'repeat'; letter: string }
  | { kind: 'hint'; letter: string }
  | { kind: 'wrongWord' }
  | { kind: 'win' }
  | { kind: 'lose' }

export type State = {
  phase: Phase
  mode: Mode
  word: string
  category: Category | null
  level: Level
  /** letras normalizadas (A-Z) já tentadas que existem na palavra */
  hits: string[]
  /** letras normalizadas tentadas que não existem */
  misses: string[]
  errors: number
  hintUsed: boolean
  usedWords: string[]
  score: { wins: number; losses: number }
  players: Player[]
  /** índice em `players` de quem está na vez no modo competitivo */
  turn: number
  /** enquanto true (animação do boneco rodando), aguarda ADVANCE_TURN antes de passar a vez */
  turnLocked: boolean
  /** último acontecimento, com número de sequência para a tela reagir uma vez só */
  event: GameEvent | null
  seq: number
}

export type Action =
  | {
      type: 'START_ROUND'
      category: Category
      level: Level
      word: string
      mode?: Mode
      players?: { name: string; photo: string }[]
      resetScores?: boolean
    }
  | { type: 'GUESS_LETTER'; letter: string }
  | { type: 'GUESS_WORD'; word: string }
  /** rand (0 ≤ rand < 1) escolhe qual letra oculta revelar; vem de fora para o reducer ser puro */
  | { type: 'HINT'; rand: number }
  | { type: 'ADVANCE_TURN' }
  | { type: 'FINISH_COMPETITION' }
  | { type: 'GO_SETUP' }

export const initialState: State = {
  phase: 'setup',
  mode: 'familia',
  word: '',
  category: null,
  level: 'normal',
  hits: [],
  misses: [],
  errors: 0,
  hintUsed: false,
  usedWords: [],
  score: { wins: 0, losses: 0 },
  players: [],
  turn: 0,
  turnLocked: false,
  event: null,
  seq: 0,
}

/** "Ç" → "C", "Ã" → "A"; tudo em maiúscula. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
}

const isLetter = (ch: string) => /^[A-Z]$/.test(normalize(ch))

/** Letras (normalizadas, sem repetição) que precisam ser descobertas. */
export function lettersOf(word: string): string[] {
  return [...new Set([...word].filter(isLetter).map(normalize))]
}

/** Como a palavra aparece agora: letra original (com acento) ou null se ainda oculta. Espaço e hífen aparecem sempre. */
export function revealed(state: Pick<State, 'word' | 'hits' | 'phase'>): (string | null)[] {
  const showAll = state.phase === 'lost' || state.phase === 'won' || state.phase === 'finished'
  return [...state.word].map((ch) => (!isLetter(ch) || showAll || state.hits.includes(normalize(ch)) ? ch : null))
}

export function canHint(state: State): boolean {
  // modo competitivo não tem dicas; no modo família a dica custa 1 erro e fica bloqueada com 5 erros
  return state.mode === 'familia' && state.phase === 'playing' && !state.hintUsed && state.errors < MAX_ERRORS - 1
}

/** Sorteia a palavra da rodada sem repetir as já usadas (se acabarem, recomeça a lista). */
export function pickWord(level: Level, category: Category, used: string[], rand: number): string {
  const list: string[] = (words[level] as Record<string, string[]>)[category] ?? []
  const fresh = list.filter((w) => !used.includes(w))
  const pool = fresh.length ? fresh : list
  return pool[Math.floor(rand * pool.length)]
}

export function randomCategory(level: Level, rand: number): Category {
  const list = CATEGORIES[level]
  return list[Math.floor(rand * list.length)]
}

function awardCurrent(players: Player[], turn: number, points: number): Player[] {
  return players.map((p, i) => (i === turn ? { ...p, score: p.score + points } : p))
}

function finish(state: State, extra: Partial<State>): State {
  const next = { ...state, ...extra }
  if (next.errors >= MAX_ERRORS)
    return { ...next, phase: 'lost', turnLocked: false, event: { kind: 'lose' }, score: { ...next.score, losses: next.score.losses + 1 } }
  if (lettersOf(next.word).every((l) => next.hits.includes(l)))
    return { ...next, phase: 'won', turnLocked: false, event: { kind: 'win' }, score: { ...next.score, wins: next.score.wins + 1 } }
  return {
    ...next,
    turnLocked: next.mode === 'competitivo' && next.players.length > 0,
  }
}

export function reducer(state: State, action: Action): State {
  const s = { ...state, seq: state.seq + 1 }
  switch (action.type) {
    case 'START_ROUND': {
      const mode: Mode = action.mode ?? 'familia'
      let players: Player[] = []
      let turn = 0
      if (mode === 'competitivo') {
        if (action.players?.length) {
          players = action.players.map((p, i) => ({ id: `${i}`, name: p.name, photo: p.photo, score: 0 }))
          turn = 0
        } else if (action.resetScores) {
          players = state.players.map((p) => ({ ...p, score: 0 }))
          turn = 0
        } else {
          players = state.players
          turn = players.length ? (state.turn + 1) % players.length : 0
        }
      }
      return {
        ...s,
        phase: 'playing',
        mode,
        word: action.word,
        category: action.category,
        level: action.level,
        hits: [],
        misses: [],
        errors: 0,
        hintUsed: false,
        usedWords: [...state.usedWords, action.word],
        players,
        turn,
        turnLocked: false,
        event: { kind: 'start' },
      }
    }

    case 'GUESS_LETTER': {
      if (state.phase !== 'playing' || state.turnLocked) return state
      const letter = normalize(action.letter)
      if (!isLetter(letter)) return state
      if (state.hits.includes(letter) || state.misses.includes(letter))
        return { ...s, event: { kind: 'repeat', letter } }
      if (lettersOf(state.word).includes(letter)) {
        const players = state.mode === 'competitivo' ? awardCurrent(state.players, state.turn, LETTER_POINTS) : state.players
        return finish(s, { hits: [...state.hits, letter], players, event: { kind: 'correct', letter } })
      }
      return finish(s, { misses: [...state.misses, letter], errors: state.errors + 1, event: { kind: 'wrong', letter } })
    }

    case 'GUESS_WORD': {
      if (state.phase !== 'playing' || state.turnLocked) return state
      const clean = (t: string) => [...normalize(t)].filter((c) => /[A-Z]/.test(c)).join('')
      if (!clean(action.word)) return state
      if (clean(action.word) === clean(state.word)) {
        const players = state.mode === 'competitivo' ? awardCurrent(state.players, state.turn, WORD_POINTS) : state.players
        return finish(s, { hits: lettersOf(state.word), players })
      }
      return finish(s, { errors: state.errors + 1, event: { kind: 'wrongWord' } })
    }

    case 'HINT': {
      if (!canHint(state)) return state
      const hidden = lettersOf(state.word).filter((l) => !state.hits.includes(l))
      const letter = hidden[Math.min(hidden.length - 1, Math.floor(action.rand * hidden.length))]
      return finish(s, { hits: [...state.hits, letter], errors: state.errors + 1, hintUsed: true, event: { kind: 'hint', letter } })
    }

    case 'ADVANCE_TURN': {
      if (state.mode !== 'competitivo' || state.phase !== 'playing' || !state.turnLocked || !state.players.length) return state
      return {
        ...s,
        turn: (state.turn + 1) % state.players.length,
        turnLocked: false,
        event: { kind: 'turn' },
      }
    }

    case 'FINISH_COMPETITION':
      if (state.mode !== 'competitivo' || state.phase === 'setup') return state
      return { ...s, phase: 'finished', turnLocked: false, event: null }

    case 'GO_SETUP':
      return { ...s, phase: 'setup', mode: 'familia', players: [], turn: 0, turnLocked: false, event: null }
  }
}
