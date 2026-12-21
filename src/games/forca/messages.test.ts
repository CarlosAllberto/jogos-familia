import { describe, expect, it } from 'vitest'
import { MAX_PHOTO, parseControllerMsg } from './messages'

const PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='

describe('validação do que chega do celular', () => {
  it('aceita mensagens válidas', () => {
    expect(parseControllerMsg({ type: 'GUESS_LETTER', letter: 'A' })).toEqual({ type: 'GUESS_LETTER', letter: 'A' })
    expect(parseControllerMsg({ type: 'START_ROUND', level: 'crianca', category: 'cores' })).not.toBeNull()
    expect(parseControllerMsg({ type: 'START_ROUND', level: 'normal', category: 'aleatoria' })).not.toBeNull()
    expect(
      parseControllerMsg({
        type: 'START_ROUND',
        level: 'normal',
        category: 'biblico',
        mode: 'competitivo',
        players: [
          { name: 'Ana', photo: PHOTO },
          { name: 'João', photo: PHOTO },
        ],
      }),
    ).not.toBeNull()
    expect(parseControllerMsg({ type: 'FINISH_COMPETITION' })).toEqual({ type: 'FINISH_COMPETITION' })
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
      { type: 'START_ROUND', level: 'normal', category: 'animais', mode: 'solo' },
      { type: 'START_ROUND', level: 'normal', category: 'animais', mode: 'familia', players: [{ name: 'Ana', photo: PHOTO }, { name: 'Bia', photo: PHOTO }] },
      { type: 'START_ROUND', level: 'normal', category: 'animais', mode: 'competitivo', players: [{ name: 'Ana', photo: PHOTO }] },
      { type: 'START_ROUND', level: 'normal', category: 'animais', mode: 'competitivo', players: [{ name: '  ', photo: PHOTO }, { name: 'Bia', photo: PHOTO }] },
      { type: 'START_ROUND', level: 'normal', category: 'animais', mode: 'competitivo', players: [{ name: 'Ana', photo: 'https://x.com/a.jpg' }, { name: 'Bia', photo: PHOTO }] },
      {
        type: 'START_ROUND',
        level: 'normal',
        category: 'animais',
        mode: 'competitivo',
        players: [
          { name: 'Ana', photo: 'data:image/jpeg;base64,' + 'A'.repeat(MAX_PHOTO) },
          { name: 'Bia', photo: PHOTO },
        ],
      },
      { type: 'GUESS_WORD', word: 'x'.repeat(41) },
      { type: 'GUESS_WORD', word: '   ' },
      { type: 'APAGAR_TUDO' },
    ])
      expect(parseControllerMsg(bad)).toBeNull()
  })
})
