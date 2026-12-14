import { useEffect, useRef, useState } from 'react'
import { sfx, type SoundName } from '../platform/audio'
import { SoundControls } from '../platform/SoundControls'
import { useArrowNav } from '../platform/useArrowNav'
import { SpeechBubble, Stickman, type Mood } from '../games/forca/Stickman'
import frases from '../games/forca/frases.json'

type PhraseKey = keyof typeof frases
const pick = (k: PhraseKey) => frases[k][Math.floor(Math.random() * frases[k].length)]
const vibrate = (ms: number | number[]) => navigator.vibrate?.(ms)

// Tela de teste do estilo: mostra o boneco e todas as reações, com som.
export function StickmanTest() {
  useArrowNav()
  const [started, setStarted] = useState(sfx.unlocked)
  const [errors, setErrors] = useState(0)
  const [mood, setMood] = useState<Mood>('idle')
  const [beat, setBeat] = useState(0)
  const [phrase, setPhrase] = useState<{ text: string; nervous?: boolean } | null>(null)
  const [pageBeat, setPageBeat] = useState(0)
  const timers = useRef<number[]>([])
  const startRef = useRef<HTMLButtonElement>(null)
  const mouthRef = useRef<SVGCircleElement>(null)

  useEffect(() => startRef.current?.focus(), [])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms))

  function react(next: Mood, sound: SoundName, key: PhraseKey, nextErrors = errors) {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setErrors(nextErrors)
    setMood(next)
    setBeat((b) => b + 1)
    setPhrase({ text: pick(key), nervous: key === 'ultimaVida' })
    sfx.play(sound)
    // reações curtas voltam ao repouso (ou ao pânico, se só resta 1 vida)
    if (next !== 'win' && next !== 'lose' && next !== 'panic')
      // no erro o susto dura mais, pra cobrir o pum que vem depois
      later(next === 'scared' ? 2600 : 1700, () => setMood(nextErrors === 5 ? 'panic' : 'idle'))
  }

  function wrong() {
    const e = Math.min(errors + 1, 6)
    vibrate(120)
    if (e === 6) {
      react('lose', 'lose', 'derrota', 6)
      vibrate([80, 60, 160])
    } else if (e === 5) {
      react('scared', 'crack', 'erro', 5)
      later(900, () => {
        setMood('panic')
        setPhrase({ text: pick('ultimaVida'), nervous: true })
        sfx.play('panic')
      })
    } else react('scared', 'crack', 'erro', e)
  }

  const actions: { label: string; run: () => void }[] = [
    { label: 'Acertou', run: () => react('happy', 'correct', 'acerto') },
    { label: 'Errou', run: wrong },
    { label: 'Letra repetida', run: () => react('confused', 'repeat', 'repetida') },
    { label: 'Dica', run: () => react('think', 'hint', 'dica') },
    {
      label: 'Última vida',
      run: () => {
        react('panic', 'panic', 'ultimaVida', 5)
        vibrate(200)
      },
    },
    {
      label: 'Vitória',
      run: () => {
        react('win', 'win', 'vitoria')
        vibrate([60, 40, 60, 40, 200])
      },
    },
    { label: 'Derrota', run: () => react('lose', 'lose', 'derrota', 6) },
    { label: 'Traço de caneta', run: () => sfx.play('pen') },
    { label: 'Pum longo', run: () => sfx.play('fartLong') },
    { label: 'Pum curto', run: () => sfx.play('fartShort') },
    { label: 'Pum fininho', run: () => sfx.play('fartSqueak') },
    {
      label: 'Virar página',
      run: () => {
        setPageBeat((b) => b + 1)
        sfx.play('page')
      },
    },
    {
      label: 'Recomeçar',
      run: () => {
        timers.current.forEach(clearTimeout)
        setErrors(0)
        setMood('idle')
        setPhrase(null)
      },
    },
  ]

  if (!started)
    return (
      <main className="paper flex min-h-full flex-col items-center justify-center gap-8 p-8 text-center">
        <div className="tape -rotate-6" style={{ top: '2rem', left: '45%' }} />
        <h1 className="font-[family-name:var(--font-title)] text-7xl font-bold text-ink">Teste do boneco</h1>
        <p className="max-w-xl text-2xl">Aperte o botão para ligar os sons e ver o boneco em ação.</p>
        <button
          ref={startRef}
          className="sticker !min-h-20 !px-10 !text-4xl"
          onClick={() => {
            sfx.unlock()
            setStarted(true)
          }}
        >
          Começar
        </button>
      </main>
    )

  return (
    <main className="paper grid min-h-full grid-cols-1 gap-6 overflow-hidden px-20 py-6 lg:grid-cols-[1.1fr_1fr] lg:px-28 lg:py-10">
      <div className="coffee-stain" style={{ right: '6%', top: '8%' }} />
      <div className="dog-ear" />
      {pageBeat > 0 && <div key={pageBeat} className="paper page-turn" />}

      <section className="relative flex items-end justify-center">
        <Stickman errors={errors} mood={mood} beat={beat} mouthRef={mouthRef} onKick={() => sfx.play('crack')} onFart={() => sfx.play('fart')} className="h-[min(78vh,640px)] w-auto max-w-full" />
        {phrase && (
          <div className="absolute top-[2%] right-[8%] left-[8%] flex justify-end">
            <SpeechBubble targetRef={mouthRef} text={phrase.text} tone={phrase.nervous ? 'nervous' : 'normal'} />
          </div>
        )}
      </section>

      <section className="relative z-10 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-[family-name:var(--font-title)] text-6xl font-bold text-ink">Teste do boneco</h1>
          <SoundControls />
        </header>
        <p className="text-2xl">
          Erros: <strong className="text-ink-red">{errors}</strong> de 6
        </p>
        <div className="grid grid-cols-2 gap-4">
          {actions.map((a, i) => (
            <button key={a.label} className="sticker" style={{ rotate: `${((i * 7) % 5) - 2}deg` }} onClick={a.run}>
              {a.label}
            </button>
          ))}
        </div>
        <p className="text-lg text-graphite">Dica: use as setas e o OK do controle remoto.</p>
      </section>
    </main>
  )
}
