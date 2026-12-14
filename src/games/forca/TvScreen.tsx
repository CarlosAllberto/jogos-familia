// Tela da TV na forca: dona do estado. Recebe ações do celular, valida e reage com boneco, som e frase.
import { useEffect, useReducer, useRef, useState } from 'react'
import type { HostLink } from '@/platform/connection'
import { sfx, type SoundName } from '@/platform/audio'
import { PageTurn } from '@/platform/ui'
import { initialState, MAX_ERRORS, normalize, pickWord, randomCategory, reducer, type State } from './logic'
import { parseControllerMsg, toPublic, type TvMsg } from './messages'
import { SpeechBubble, Stickman, type Mood } from './Stickman'
import { CATEGORY_LABEL } from './labels'
import frases from './frases.json'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
type PhraseKey = keyof typeof frases
const pick = (k: PhraseKey) => frases[k][Math.floor(Math.random() * frases[k].length)]

export function TvScreen({ link }: { link: HostLink }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const stateRef = useRef(state)
  stateRef.current = state

  // celular → TV: só entra o que passa na validação
  useEffect(
    () =>
      link.onMessage((data) => {
        const msg = parseControllerMsg(data)
        if (!msg) return
        const s = stateRef.current
        if (msg.type === 'START_ROUND') {
          if (s.phase === 'playing') return
          const category = msg.category === 'aleatoria' ? randomCategory(msg.level, Math.random()) : msg.category
          dispatch({ type: 'START_ROUND', level: msg.level, category, word: pickWord(msg.level, category, s.usedWords, Math.random()) })
        } else if (msg.type === 'HINT') dispatch({ type: 'HINT', rand: Math.random() })
        else dispatch(msg)
      }),
    [link],
  )

  // TV → celular: estado público a cada mudança e sempre que o celular (re)chega
  useEffect(() => {
    link.send({ type: 'STATE', state: toPublic(state) } satisfies TvMsg)
  }, [link, state])
  useEffect(() => link.onJoin(() => link.send({ type: 'STATE', state: toPublic(stateRef.current) } satisfies TvMsg)), [link])

  const r = useReactions(state)
  const playing = state.phase !== 'setup'
  // palavra longa: a coluna da palavra ganha espaço e o boneco encolhe um pouco, para a letra não ficar miúda
  const long = playing && longestWord(state.word) > LONG_WORD

  return (
    <div className={`grid h-full gap-6 ${long ? 'grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'}`}>
      <PageTurn turnKey={`${state.phase === 'playing'}-${state.usedWords.length}`} sound />
      <section className="relative flex items-center justify-center">
        <div className="relative">
          <Stickman
            errors={playing ? state.errors : 0}
            mood={r.mood}
            beat={r.beat}
            mouthRef={r.mouthRef}
            onKick={() => sfx.play('crack')}
            onFart={() => sfx.play('fart')}
            className="h-[min(70vh,640px)] w-auto max-w-full"
          />
          {r.phrase && (
            // preso ao desenho: o balão fica todo acima do topo, e a ponta curta para antes da trave da forca (~8%)
            <div className="absolute right-[-15%] bottom-full left-[-15%] flex justify-center">
              <SpeechBubble targetRef={r.mouthRef} text={r.phrase.text} tone={r.phrase.nervous ? 'nervous' : 'normal'} />
            </div>
          )}
        </div>
      </section>

      <section className="relative z-10 flex flex-col justify-center gap-8 pr-6">
        {playing && state.category ? <RoundInfo state={state} /> : <SetupHint />}
        {playing && <Word state={state} long={long} />}
        {playing && <TriedLetters state={state} />}
        {state.phase === 'won' && <EndNote title="Você acertou!" />}
        {state.phase === 'lost' && <EndNote title="Não foi dessa vez!" />}
        <p className="text-2xl text-graphite">
          Placar: <strong className="text-ink-green">{plural(state.score.wins, 'vitória', 'vitórias')}</strong> ·{' '}
          <strong className="text-ink-red">{plural(state.score.losses, 'derrota', 'derrotas')}</strong>
        </p>
      </section>
    </div>
  )
}

function SetupHint() {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-[family-name:var(--font-title)] text-7xl font-bold text-ink">Escolha o tema</h2>
      <p className="text-3xl">
Pegue o celular e escolha o tema e o nível.
      </p>
    </div>
  )
}

function RoundInfo({ state }: { state: State }) {
  const cat = CATEGORY_LABEL[state.category!]
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h2 className="font-[family-name:var(--font-title)] text-6xl font-bold text-ink">
        <cat.Icon aria-hidden className="mr-3 inline size-[0.8em] align-[-0.05em]" />
        {cat.name}
        {state.level === 'crianca' && <span className="ml-3 text-3xl text-graphite">(criança)</span>}
      </h2>
    </div>
  )
}

/** Palavra em tracinhos. Mostra acentos; no fim, letras que faltaram aparecem em vermelho. */
const LONG_WORD = 10
const longestWord = (word: string) => Math.max(...word.split(' ').map((w) => w.length))

function Word({ state, long }: { state: State; long: boolean }) {
  const hidden = state.phase === 'playing'
  const words = state.word.split(' ')
  // palavra longa (até 14 letras, ex.: LIQUIDIFICADOR) encolhe a letra para caber numa linha da coluna
  const longest = longestWord(state.word)
  // cada letra ocupa ~1,07em; k é quanto da largura da tela (em vw) a palavra pode usar na coluna dela
  const k = long ? 46 : 38
  let i = 0
  return (
    <div className="flex flex-wrap gap-x-[0.6em] gap-y-[0.3em]" style={{ fontSize: `min(5rem, 5.5vw, ${(k / longest).toFixed(2)}vw)` }} aria-label={hidden ? 'Palavra secreta' : `A palavra era ${state.word}`}>
      {words.map((w, wi) => (
        <div key={wi} className="flex gap-[0.12em]">
          {[...w].map((ch, ci) => {
            const n = i++
            const sym = ch === '-'
            const got = sym || state.hits.includes(normalize(ch))
            const show = got || !hidden
            return (
              <span
                key={ci}
                className={`flex h-[1.3em] w-[0.95em] items-end justify-center font-[family-name:var(--font-title)] leading-none font-bold ${sym ? '' : 'border-b-4 border-ink-dark'}`}
                style={{ rotate: `${((n * 5) % 7) - 3}deg` }}
              >
                {show && <span className={got ? 'marker px-1 text-ink' : 'text-ink-red'}>{ch}</span>}
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Letras já tentadas: acerto com marca-texto amarelo, erro com marca-texto vermelho. */
function TriedLetters({ state }: { state: State }) {
  const all = [...state.hits.map((l) => ({ l, ok: true })), ...state.misses.map((l) => ({ l, ok: false }))]
  if (!all.length) return <p className="text-2xl text-graphite">Nenhuma letra ainda.</p>
  return (
    <ul className="flex flex-wrap gap-3 text-4xl" aria-label="Letras tentadas">
      {all.map(({ l, ok }) => (
        <li key={l} className="relative px-1" aria-label={`${l}: ${ok ? 'tem' : 'não tem'}`}>
          <span className={ok ? 'marker px-1' : 'marker marker-red px-1'}>{l}</span>
        </li>
      ))}
    </ul>
  )
}

function EndNote({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-[family-name:var(--font-title)] text-6xl font-bold text-ink">
        {title}
      </h3>
      <p className="text-2xl">
No celular: “Nova rodada” ou “Trocar tema”.
      </p>
    </div>
  )
}

/** Transforma o último evento do jogo em humor do boneco, som e frase do balão. */
function useReactions(state: State) {
  const [mood, setMood] = useState<Mood>('idle')
  const [beat, setBeat] = useState(0)
  const [phrase, setPhrase] = useState<{ text: string; nervous?: boolean } | null>(null)
  const mouthRef = useRef<SVGCircleElement>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms))
    const ev = state.event
    const react = (next: Mood, sound: SoundName, key: PhraseKey) => {
      setMood(next)
      setBeat((b) => b + 1)
      setPhrase({ text: pick(key), nervous: key === 'ultimaVida' })
      sfx.play(sound)
      if (next === 'win' || next === 'lose') return
      // reações curtas voltam ao repouso, ou ao pânico se só resta 1 vida
      const lastLife = state.errors === MAX_ERRORS - 1
      later(next === 'scared' ? 2600 : 1700, () => setMood(lastLife ? 'panic' : 'idle'))
      if (lastLife && next === 'scared')
        later(900, () => {
          setMood('panic')
          setPhrase({ text: pick('ultimaVida'), nervous: true })
          sfx.play('panic')
        })
    }
    if (!ev || ev.kind === 'start') {
      setMood('idle')
      setPhrase(null)
    } else if (ev.kind === 'correct') react('happy', 'correct', 'acerto')
    else if (ev.kind === 'wrong' || ev.kind === 'wrongWord') react('scared', 'crack', 'erro')
    else if (ev.kind === 'repeat') react('confused', 'repeat', 'repetida')
    else if (ev.kind === 'hint') react('think', 'hint', 'dica')
    else if (ev.kind === 'win') react('win', 'win', 'vitoria')
    else if (ev.kind === 'lose') react('lose', 'lose', 'derrota')
    // só reage quando chega um evento novo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.seq])

  return { mood, beat, phrase, mouthRef }
}
