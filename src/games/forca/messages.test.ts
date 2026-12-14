import { describe, expect, it } from 'vitest'
import { parseControllerMsg } from './messages'

describe('validação do que chega do celular', () => {
  it('aceita mensagens válidas', () => {
    expect(parseControllerMsg({ type: 'GUESS_LETTER', letter: 'A' })).toEqual({ type: 'GUESS_LETTER', letter: 'A' })
    expect(parseControllerMsg({ type: 'START_ROUND', level: 'crianca', category: 'cores' })).not.toBeNull()
    expect(parseControllerMsg({ type: 'START_ROUND', level: 'normal', category: 'aleatoria' })).not.toBeNull()
    expect(parseControllerMsg({ type: 'HINT', extra: 'ignorado' })).toEqual({ type: 'HINT' })
  })

  it('recusa lixo, tipos errados e valores fora da lista', () => {
    for (const bad of [
      null,
      'GUESS_LETTER',
      { type: 'GUESS_LETTER', letter: 'a' },
      { type: 'GUESS_LETTER', letter: 'AB' },
      { type: 'GUESS_LETTER', letter: 1 },
      { type: 'START_ROUND', level: 'crianca', category: 'filmes' },
      { type: 'START_ROUND', level: 'facil', category: 'animais' },
      { type: 'START_ROUND', level: 'normal', category: '__proto__' },
      { type: 'GUESS_WORD', word: 'x'.repeat(41) },
      { type: 'GUESS_WORD', word: '   ' },
      { type: 'APAGAR_TUDO' },
    ])
      expect(parseControllerMsg(bad)).toBeNull()
  })
})
