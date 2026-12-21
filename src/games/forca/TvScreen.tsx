// Tela da TV na forca: dona do estado. Recebe ações do celular, valida e reage com boneco, som e frase.
import { useEffect, useReducer, useRef, useState } from 'react'
import { RiTrophyLine } from '@remixicon/react'
import type { HostLink } from '@/platform/connection'
import { sfx, type SoundName } from '@/platform/audio'
import { PageTurn } from '@/platform/ui'
import { initialState, MAX_ERRORS, normalize, pickWord, randomCategory, reducer, type Player, type State } from './logic'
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
          if (msg.mode === 'competitivo' && !msg.players?.length && s.players.length < 2) return
          const category = msg.category === 'aleatoria' ? randomCategory(msg.level, Math.random()) : msg.category
          dispatch({
            type: 'START_ROUND',
            level: msg.level,
            category,
            word: pickWord(msg.level, category, s.usedWords, Math.random()),
            mode: msg.mode,
            players: msg.players,
            resetScores: msg.resetScores,
          })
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
  const spotlight = useTurnSpotlight(state)
  const competitive = state.mode === 'competitivo'
  const currentPlayer = competitive ? state.players[state.turn] : undefined

  if (state.phase === 'finished') {
    return <CompetitivePodium players={state.players} />
  }

  const playing = state.phase !== 'setup'
  // palavra longa: a coluna da palavra ganha espaço e o boneco encolhe um pouco, para a letra não ficar miúda
  const long = playing && longestWord(state.word) > LONG_WORD

  return (
    <div className={`grid h-full gap-6 ${long ? 'grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'}`}>
      <PageTurn turnKey={`${state.phase === 'playing'}-${state.usedWords.length}`} sound />

      {/* canto fixo com quem está na vez, caso ninguém tenha visto a troca grande */}
      {state.phase === 'playing' && competitive && currentPlayer && <TurnCornerBadge player={currentPlayer} />}

      {/* destaque grande por alguns segundos na troca de vez */}
      {spotlight && <TurnSpotlight player={spotlight} />}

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
        {state.phase === 'won' && <EndNote title="Você acertou!" competitive={competitive} />}
        {state.phase === 'lost' && <EndNote title="Não foi dessa vez!" competitive={competitive} />}
        {competitive && state.players.length > 0 ? (
          <CompetitiveScoreboard players={state.players} activeTurn={state.phase === 'playing' ? state.turn : -1} />
        ) : (
          <p className="text-2xl text-graphite">
            Placar: <strong className="text-ink-green">{plural(state.score.wins, 'vitória', 'vitórias')}</strong> ·{' '}
            <strong className="text-ink-red">{plural(state.score.losses, 'derrota', 'derrotas')}</strong>
          </p>
        )}
      </section>
    </div>
  )
}

function TurnCornerBadge({ player }: { player: Player }) {
  return (
    <div
      className="paper-card absolute top-6 left-20 z-20 flex items-center gap-3 bg-postit px-4 py-2 lg:top-8 lg:left-28"
      aria-live="polite"
    >
      <img src={player.photo} alt={player.name} className="size-14 rounded-full border-2 border-ink-dark object-cover" />
      <div className="leading-tight">
        <p className="text-lg text-graphite">Vez de</p>
        <p className="font-[family-name:var(--font-title)] text-3xl font-bold text-ink">{player.name}</p>
      </div>
      <span className="marker ml-2 px-2 text-2xl font-bold text-ink-dark">{player.score} pts</span>
    </div>
  )
}

function TurnSpotlight({ player }: { player: Player }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-overlay p-8">
      <div className="paper-card relative flex min-w-[360px] rotate-[-1.5deg] flex-col items-center gap-4 bg-postit px-12 py-10 text-center">
        <div className="tape -rotate-2" style={{ top: '-1rem', left: 'calc(50% - 3.5rem)' }} />
        <p className="text-3xl text-graphite">Agora é a vez de</p>
        <img
          src={player.photo}
          alt={player.name}
          className="size-48 rounded-full border-4 border-ink-dark object-cover shadow-[var(--shadow-sticker)]"
        />
        <h2 className="font-[family-name:var(--font-title)] text-7xl font-bold text-ink">{player.name}</h2>
        <span className="marker px-4 py-1 text-4xl font-bold text-ink-dark">{plural(player.score, 'ponto', 'pontos')}</span>
      </div>
    </div>
  )
}

function CompetitiveScoreboard({ players, activeTurn }: { players: Player[]; activeTurn: number }) {
  return (
    <ul className="flex flex-wrap gap-3" aria-label="Placar dos jogadores">
      {players.map((p, i) => {
        const active = i === activeTurn
        return (
          <li
            key={p.id}
            className={`paper-card flex items-center gap-2.5 px-3 py-1.5 ${active ? 'bg-postit ring-4 ring-marker' : ''}`}
          >
            <img src={p.photo} alt={p.name} className="size-10 rounded-full border-2 border-ink-dark object-cover" />
            <span className="font-[family-name:var(--font-title)] text-2xl font-bold text-ink">{p.name}</span>
            <strong className="text-xl text-ink-dark">{p.score}</strong>
          </li>
        )
      })}
    </ul>
  )
}

function CompetitivePodium({ players }: { players: Player[] }) {
  const sorted = [...players].sort((a, b) => b.score - a.score)
  const topScore = sorted[0]?.score ?? 0
  const winners = sorted.filter((p) => p.score === topScore)
  const tie = winners.length > 1

  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 text-center">
      <div className="flex items-center gap-4 text-ink">
        <RiTrophyLine aria-hidden className="size-16 text-ink" />
        <h2 className="font-[family-name:var(--font-title)] text-7xl font-bold">
          {tie ? 'Empate no topo!' : `Campeão: ${winners[0]?.name ?? ''}!`}
        </h2>
      </div>

      <div className="flex flex-wrap items-end justify-center gap-6">
        {sorted.map((p, i) => {
          const isWinner = p.score === topScore
          return (
            <div
              key={p.id}
              className={`paper-card relative flex flex-col items-center gap-3 px-8 py-6 ${isWinner ? 'scale-105 bg-postit' : ''}`}
              style={{ rotate: `${i % 2 ? 1.5 : -1.5}deg` }}
            >
              <span className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">{i + 1}º</span>
              <img
                src={p.photo}
                alt={p.name}
                className={`${isWinner ? 'size-36' : 'size-24'} rounded-full border-4 border-ink-dark object-cover`}
              />
              <span className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">{p.name}</span>
              <span className="marker px-3 text-3xl font-bold text-ink-dark">{plural(p.score, 'ponto', 'pontos')}</span>
            </div>
          )
        })}
      </div>

      <p className="text-2xl text-graphite">No celular: “Jogar de novo” ou “Voltar ao início”.</p>
    </div>
  )
}

function SetupHint() {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-[family-name:var(--font-title)] text-7xl font-bold text-ink">Escolha o tema</h2>
      <p className="text-3xl">
        Pegue o celular e escolha o tema, o nível e o modo.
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

function EndNote({ title, competitive }: { title: string; competitive: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-[family-name:var(--font-title)] text-6xl font-bold text-ink">
        {title}
      </h3>
      <p className="text-2xl">
        {competitive ? 'No celular: “Nova rodada” ou “Encerrar competição”.' : 'No celular: “Nova rodada” ou “Trocar tema”.'}
      </p>
    </div>
  )
}

/** Mostra o jogador da vez bem grande por alguns segundos na troca de turno. */
function useTurnSpotlight(state: State) {
  const [shown, setShown] = useState<{ seq: number; player: Player } | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []

    if (state.mode !== 'competitivo' || state.phase !== 'playing') return
    const ev = state.event
    if (!ev || ev.kind === 'repeat') return
    const player = state.players[state.turn]
    if (!player) return

    // no meio da rodada, espera um instante para todo mundo ver o resultado da jogada anterior antes de trocar
    const delay = ev.kind === 'start' ? 0 : 950
    const duration = ev.kind === 'start' ? 2800 : 2500
    const seq = state.seq

    const open = window.setTimeout(() => {
      setShown({ seq, player })
      const close = window.setTimeout(() => setShown(null), duration)
      timers.current.push(close)
    }, delay)
    timers.current.push(open)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.seq])

  if (state.mode !== 'competitivo' || state.phase !== 'playing' || !shown) return null
  // mantém visível durante `repeat`, pois `repeat` não muda o turno nem agenda novo destaque
  return state.event?.kind === 'repeat' || shown.seq === state.seq ? shown.player : null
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
