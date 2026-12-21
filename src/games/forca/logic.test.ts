import { describe, expect, it } from 'vitest'
import {
  CATEGORIES,
  LETTER_POINTS,
  WORD_POINTS,
  canHint,
  initialState,
  normalize,
  pickWord,
  reducer,
  revealed,
  type Action,
  type State,
} from './logic'
import words from './words.json'
import frases from './frases.json'

const start = (word: string, state: State = initialState): State =>
  reducer(state, { type: 'START_ROUND', category: 'animais', level: 'normal', word })

const play = (state: State, ...actions: Action[]) => actions.reduce(reducer, state)
const letters = (...ls: string[]): Action[] => ls.map((letter) => ({ type: 'GUESS_LETTER', letter }))

describe('acentos e cedilha', () => {
  it('normaliza acentos e ç', () => {
    expect(normalize('Ação Pêssego Jacaré')).toBe('ACAO PESSEGO JACARE')
  })

  it('tocar A revela Ã, Á e A, mantendo os acentos na palavra mostrada', () => {
    const s = play(start('MAÇÃ'), ...letters('A'))
    expect(revealed(s)).toEqual([null, 'A', null, 'Ã'])
    expect(s.event).toEqual({ kind: 'correct', letter: 'A' })
  })

  it('tocar C revela o Ç', () => {
    const s = play(start('MAÇÃ'), ...letters('C'))
    expect(revealed(s)).toEqual([null, null, 'Ç', null])
  })

  it('espaço e hífen aparecem desde o início e não precisam ser adivinhados', () => {
    const s = start('GUARDA-CHUVA')
    expect(revealed(s)[6]).toBe('-')
    expect(revealed(start('O REI LEÃO'))[1]).toBe(' ')
  })
})

describe('vitória e derrota', () => {
  it('vence quando todas as letras aparecem', () => {
    const s = play(start('LEÃO'), ...letters('L', 'E', 'A', 'O'))
    expect(s.phase).toBe('won')
    expect(s.event).toEqual({ kind: 'win' })
    expect(s.score).toEqual({ wins: 1, losses: 0 })
  })

  it('perde com 6 erros e a palavra é revelada', () => {
    const s = play(start('LEÃO'), ...letters('B', 'C', 'D', 'F', 'G', 'H'))
    expect(s.phase).toBe('lost')
    expect(s.errors).toBe(6)
    expect(s.score).toEqual({ wins: 0, losses: 1 })
    expect(revealed(s).join('')).toBe('LEÃO')
  })

  it('ignora jogadas depois que a rodada acaba', () => {
    const won = play(start('UVA'), ...letters('U', 'V', 'A'))
    expect(reducer(won, { type: 'GUESS_LETTER', letter: 'Z' })).toBe(won)
  })
})

describe('letra repetida', () => {
  it('não conta como erro, nem se a letra for certa nem errada', () => {
    const s = play(start('GATO'), ...letters('G', 'Z', 'G', 'Z'))
    expect(s.errors).toBe(1)
    expect(s.event).toEqual({ kind: 'repeat', letter: 'Z' })
  })

  it('letra com acento conta como repetida da letra sem acento', () => {
    const s = play(start('LEÃO'), ...letters('A', 'Ã'))
    expect(s.event).toEqual({ kind: 'repeat', letter: 'A' })
  })

  it('ignora o que não é letra', () => {
    const s = start('GATO')
    expect(reducer(s, { type: 'GUESS_LETTER', letter: '7' })).toBe(s)
    expect(reducer(s, { type: 'GUESS_LETTER', letter: 'AB' })).toBe(s)
  })
})

describe('dica', () => {
  it('revela uma letra oculta e custa 1 erro', () => {
    const s = play(start('GATO'), { type: 'HINT', rand: 0 })
    expect(s.hits).toEqual(['G'])
    expect(s.errors).toBe(1)
    expect(s.event).toEqual({ kind: 'hint', letter: 'G' })
  })

  it('só uma dica por rodada', () => {
    const s = play(start('GATO'), { type: 'HINT', rand: 0 }, { type: 'HINT', rand: 0 })
    expect(s.errors).toBe(1)
    expect(canHint(s)).toBe(false)
  })

  it('não revela letra já descoberta', () => {
    const s = play(start('GATO'), ...letters('G', 'A', 'T'), { type: 'HINT', rand: 0 })
    expect(s.phase).toBe('won')
    expect(s.hits).toContain('O')
  })

  it('fica bloqueada com 5 erros, para a dica não fazer perder', () => {
    const s = play(start('GATO'), ...letters('B', 'C', 'D', 'E', 'F'))
    expect(canHint(s)).toBe(false)
    expect(reducer(s, { type: 'HINT', rand: 0 })).toBe(s)
  })

  it('a dica volta na rodada seguinte', () => {
    const s = start('PATO', play(start('GATO'), { type: 'HINT', rand: 0 }))
    expect(canHint(s)).toBe(true)
  })
})

describe('chute da palavra', () => {
  it('acertar vence, aceitando sem acento e em minúsculas', () => {
    const s = play(start('JACARÉ'), { type: 'GUESS_WORD', word: 'jacare' })
    expect(s.phase).toBe('won')
    expect(revealed(s).join('')).toBe('JACARÉ')
  })

  it('ignora espaços e hífen no chute', () => {
    expect(play(start('GUARDA-CHUVA'), { type: 'GUESS_WORD', word: 'guarda chuva' }).phase).toBe('won')
  })

  it('errar perde 1 vida e a rodada continua', () => {
    const s = play(start('JACARÉ'), { type: 'GUESS_WORD', word: 'TUCANO' })
    expect(s.errors).toBe(1)
    expect(s.phase).toBe('playing')
    expect(s.event).toEqual({ kind: 'wrongWord' })
  })

  it('errar o chute no último erro perde a rodada', () => {
    const s = play(start('GATO'), ...letters('B', 'C', 'D', 'E', 'F'), { type: 'GUESS_WORD', word: 'PATO' })
    expect(s.phase).toBe('lost')
  })

  it('chute vazio é ignorado', () => {
    const s = start('GATO')
    expect(reducer(s, { type: 'GUESS_WORD', word: '  ' })).toBe(s)
  })
})

describe('rodadas e sorteio', () => {
  it('nova rodada zera erros e guarda o placar', () => {
    const lost = play(start('UVA'), ...letters('B', 'C', 'D', 'E', 'F', 'G'))
    const next = start('PERA', lost)
    expect(next.errors).toBe(0)
    expect(next.misses).toEqual([])
    expect(next.score).toEqual({ wins: 0, losses: 1 })
    expect(next.usedWords).toEqual(['UVA', 'PERA'])
  })

  it('não repete palavras já usadas na sessão', () => {
    const list = words.crianca.cores
    const used = list.slice(0, -1)
    for (const r of [0, 0.5, 0.99]) expect(pickWord('crianca', 'cores', used, r)).toBe(list[list.length - 1])
  })

  it('quando todas as palavras foram usadas, volta a sortear da lista inteira', () => {
    expect(words.crianca.cores).toContain(pickWord('crianca', 'cores', words.crianca.cores, 0.3))
  })
})

describe('conteúdo', () => {
  it('cada categoria tem pelo menos 50 palavras, sem repetidas e só com letras, espaço e hífen', () => {
    for (const level of ['normal', 'crianca'] as const)
      for (const c of CATEGORIES[level]) {
        const list = (words[level] as Record<string, string[]>)[c]
        expect(list.length).toBeGreaterThanOrEqual(50)
        expect(new Set(list.map(normalize)).size).toBe(list.length)
        for (const w of list) expect(normalize(w)).toMatch(/^[A-Z -]+$/)
      }
  })

  it('modo criança só tem palavras curtas (até 6 letras)', () => {
    for (const list of Object.values(words.crianca)) for (const w of list) expect(w.length).toBeLessThanOrEqual(6)
  })

  it('frases do boneco cabem em 1 linha (até 22 caracteres)', () => {
    for (const list of Object.values(frases)) for (const f of list) expect(f.length).toBeLessThanOrEqual(22)
  })
})

describe('modo competitivo', () => {
  const players = [
    { name: 'Ana', photo: 'data:image/jpeg;base64,AAA' },
    { name: 'Beto', photo: 'data:image/jpeg;base64,BBB' },
  ]
  const startComp = (word: string, state: State = initialState): State =>
    reducer(state, { type: 'START_ROUND', category: 'animais', level: 'normal', word, mode: 'competitivo', players })

  it('proíbe dicas e só passa a vez após ADVANCE_TURN (exceto letra repetida)', () => {
    let s = startComp('GATO')
    expect(canHint(s)).toBe(false)
    expect(reducer(s, { type: 'HINT', rand: 0 })).toBe(s)
    expect(s.turn).toBe(0)
    expect(s.turnLocked).toBe(false)

    // Ana acerta G -> +10 pts, trava o turno enquanto anima e ignora jogada antecipada
    s = reducer(s, { type: 'GUESS_LETTER', letter: 'G' })
    expect(s.players[0].score).toBe(LETTER_POINTS)
    expect(s.turn).toBe(0)
    expect(s.turnLocked).toBe(true)
    expect(reducer(s, { type: 'GUESS_LETTER', letter: 'A' })).toBe(s)

    // ao terminar a animação, ADVANCE_TURN libera para Beto
    s = reducer(s, { type: 'ADVANCE_TURN' })
    expect(s.turn).toBe(1)
    expect(s.turnLocked).toBe(false)
    expect(s.event).toEqual({ kind: 'turn' })

    // letra repetida não trava nem passa a vez nem pontua
    s = reducer(s, { type: 'GUESS_LETTER', letter: 'G' })
    expect(s.event).toEqual({ kind: 'repeat', letter: 'G' })
    expect(s.turn).toBe(1)
    expect(s.turnLocked).toBe(false)

    // Beto erra Z -> 0 pts, trava e volta a vez para Ana após ADVANCE_TURN
    s = reducer(s, { type: 'GUESS_LETTER', letter: 'Z' })
    expect(s.players[1].score).toBe(0)
    expect(s.turnLocked).toBe(true)
    s = reducer(s, { type: 'ADVANCE_TURN' })
    expect(s.turn).toBe(0)
    expect(s.turnLocked).toBe(false)
  })

  it('chutar a palavra certa dá mais pontos e mantém placar entre rodadas até encerrar', () => {
    let s = startComp('GATO')
    s = reducer(s, { type: 'GUESS_LETTER', letter: 'G' }) // Ana +10
    s = reducer(s, { type: 'ADVANCE_TURN' }) // turn -> 1
    s = reducer(s, { type: 'GUESS_WORD', word: 'GATO' }) // Beto +50 e vence
    expect(s.phase).toBe('won')
    expect(s.turnLocked).toBe(false)
    expect(s.players.map((p) => p.score)).toEqual([LETTER_POINTS, WORD_POINTS])

    // nova rodada preserva pontos e roda quem começa
    s = reducer(s, { type: 'START_ROUND', category: 'animais', level: 'normal', word: 'PATO', mode: 'competitivo' })
    expect(s.players.map((p) => p.score)).toEqual([LETTER_POINTS, WORD_POINTS])
    expect(s.turn).toBe(0)

    // encerrar mostra placar final; jogar de novo zera pontos
    s = reducer(s, { type: 'FINISH_COMPETITION' })
    expect(s.phase).toBe('finished')
    s = reducer(s, { type: 'START_ROUND', category: 'animais', level: 'normal', word: 'SAPO', mode: 'competitivo', resetScores: true })
    expect(s.players.map((p) => p.score)).toEqual([0, 0])
    expect(s.turn).toBe(0)
  })
})
