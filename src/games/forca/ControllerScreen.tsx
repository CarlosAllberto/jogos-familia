// Tela do celular na forca: só manda ações e desenha o estado que a TV envia.
import { useEffect, useRef, useState } from 'react'
import {
  RiArrowGoBackLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBack2Line,
  RiEmotionHappyLine,
  RiGroupLine,
  RiLightbulbFlashLine,
  RiPlayFill,
  RiQuillPenLine,
  RiRefreshLine,
  RiSendPlaneFill,
  RiShuffleLine,
  type RemixiconComponentType,
} from '@remixicon/react'
import type { ControllerLink } from '@/platform/connection'
import { ConfirmModal, PaperButton } from '@/platform/ui'
import { vibrate } from '@/platform/prefs'
import { ALPHABET, CATEGORIES, type Level } from './logic'
import { parseTvMsg, type CategoryChoice, type ControllerMsg, type PublicState } from './messages'
import { CATEGORY_LABEL } from './labels'

export function ControllerScreen({ link }: { link: ControllerLink }) {
  const [state, setState] = useState<PublicState | null>(null)
  // null = ainda não escolheu neste aparelho (ex.: recarregou no meio do jogo)
  const [picked, setChoice] = useState<{ level: Level; category: CategoryChoice } | null>(null)
  const choice = picked ?? { level: 'normal' as Level, category: 'aleatoria' as CategoryChoice }
  const [toast, setToast] = useState<string | null>(null)
  const lastSeq = useRef(-1)
  const send = (msg: ControllerMsg) => link.send(msg)

  useEffect(
    () =>
      link.onMessage((data) => {
        const msg = parseTvMsg(data)
        if (msg) setState(msg.state)
      }),
    [link],
  )

  // retorno leve no celular: só vibração; o som sai pela TV
  useEffect(() => {
    if (!state || state.seq === lastSeq.current) return
    const first = lastSeq.current === -1
    lastSeq.current = state.seq
    const ev = state.event
    if (first || !ev) return
    if (ev.kind === 'wrong' || ev.kind === 'wrongWord') vibrate(120)
    else if (ev.kind === 'win') vibrate([60, 40, 60, 40, 200])
    else if (ev.kind === 'lose') {
      vibrate([80, 60, 160])
    } else if (ev.kind === 'repeat') {
      setToast(`A letra ${ev.letter} já foi. Tente outra!`)
      const t = setTimeout(() => setToast(null), 2200)
      return () => clearTimeout(t)
    }
  }, [state])

  if (!state)
    return <p className="p-6 text-center text-2xl">Abrindo o jogo...</p>

  return (
    <>
      {state.phase === 'setup' ? (
        <Setup choice={choice} setChoice={setChoice} onStart={() => send({ type: 'START_ROUND', ...choice })} />
      ) : (
        <Playing state={state} send={send} onNewRound={() =>
            // mesmo tema da rodada anterior; se o celular recarregou, usa o que a TV lembra
            send({ type: 'START_ROUND', level: state.level, category: picked?.category ?? state.category ?? 'aleatoria' })
          } />
      )}
      {toast && (
        <div role="status" className="paper-card fixed inset-x-4 bottom-4 z-40 p-3 text-center text-xl">
          {toast}
        </div>
      )}
    </>
  )
}

const LEVELS: { id: Level; name: string; Icon: RemixiconComponentType; sub: string }[] = [
  { id: 'crianca', name: 'Criança', Icon: RiEmotionHappyLine, sub: 'palavras curtinhas' },
  { id: 'normal', name: 'Normal', Icon: RiGroupLine, sub: 'para todo mundo' },
]

function Setup(props: {
  choice: { level: Level; category: CategoryChoice }
  setChoice: (c: { level: Level; category: CategoryChoice }) => void
  onStart: () => void
}) {
  const { level, category } = props.choice
  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">Quem vai jogar?</h2>
      <div className="grid grid-cols-2 gap-3">
        {LEVELS.map((l) => (
          <button
            key={l.id}
            className="sticker relative !flex-col !py-4"
            aria-pressed={level === l.id}
            onClick={() => props.setChoice({ level: l.id, category: 'aleatoria' })}
          >
            <l.Icon aria-hidden className="size-12" />
            <span className="text-2xl">{l.name}</span>
            <span className="text-base text-graphite">{l.sub}</span>
            {level === l.id && <RiCheckLine aria-hidden className="absolute top-2 right-2 size-6" />}
          </button>
        ))}
      </div>

      <h2 className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">Qual tema?</h2>
      <div className="grid grid-cols-2 gap-3">
        {CATEGORIES[level].map((c) => (
          <button key={c} className="sticker" aria-pressed={category === c} onClick={() => props.setChoice({ level, category: c })}>
            {(() => {
              const Icon = CATEGORY_LABEL[c].Icon
              return <Icon aria-hidden className="size-6" />
            })()}
            {CATEGORY_LABEL[c].name}
          </button>
        ))}
        <button className="sticker" aria-pressed={category === 'aleatoria'} onClick={() => props.setChoice({ level, category: 'aleatoria' })}>
          <RiShuffleLine aria-hidden className="size-6" />
          Surpresa
        </button>
      </div>

      <PaperButton icon={RiPlayFill} tone="primary" className="!min-h-16 !text-3xl" onClick={props.onStart}>
        Começar
      </PaperButton>
    </div>
  )
}

function Playing({ state, send, onNewRound }: { state: PublicState; send: (m: ControllerMsg) => void; onNewRound: () => void }) {
  const [guess, setGuess] = useState<string | null>(null) // null = digitando letras; string = montando o chute
  const [confirm, setConfirm] = useState<'word' | 'setup' | null>(null)
  const playing = state.phase === 'playing'
  useEffect(() => {
    if (!playing) setGuess(null)
  }, [playing])

  const press = (letter: string) => (guess === null ? send({ type: 'GUESS_LETTER', letter }) : setGuess((g) => (g ?? '') + letter))
  const goSetup = () => {
    setConfirm(null)
    send({ type: 'GO_SETUP' })
  }

  return (
    <div className="flex flex-col gap-4">
      {state.category && (
        <h1 className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">
          {(() => {
            const Icon = CATEGORY_LABEL[state.category].Icon
            return <Icon aria-hidden className="mr-2 inline size-[0.8em] align-[-0.05em]" />
          })()}
          {CATEGORY_LABEL[state.category].name}
        </h1>
      )}

      {/* palavra compacta, igual à da TV */}
      <p className="flex flex-wrap justify-center gap-x-1 font-[family-name:var(--font-title)] text-4xl font-bold tracking-wide" aria-label="Palavra">
        {state.revealed.map((ch, i) => (
          <span key={i} className={ch === ' ' ? 'w-4' : 'min-w-[0.7em] border-b-2 border-ink-dark text-center'}>
            {ch === ' ' ? '' : (ch ?? ' ')}
          </span>
        ))}
      </p>

      {state.phase === 'won' && <p className="text-center text-3xl text-ink-green">Você acertou!</p>}
      {state.phase === 'lost' && <p className="text-center text-3xl text-ink-red">Não foi dessa vez!</p>}

      {playing && guess !== null && (
        <div className="paper-card flex flex-col gap-2 p-3">
          <p className="text-lg">Escreva a palavra inteira:</p>
          <p className="min-h-12 font-[family-name:var(--font-title)] text-4xl font-bold break-all text-ink" aria-live="polite">
            {guess || <span className="text-graphite-light">...</span>}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <PaperButton icon={RiCloseLine} onClick={() => setGuess(null)}>
              Cancelar
            </PaperButton>
            <PaperButton icon={RiDeleteBack2Line} disabled={!guess} onClick={() => setGuess((g) => (g ?? '').slice(0, -1))}>
              Apagar
            </PaperButton>
            <PaperButton icon={RiSendPlaneFill} tone="primary" disabled={!guess} onClick={() => setConfirm('word')}>
              Chutar
            </PaperButton>
          </div>
        </div>
      )}

      {playing && (
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-7" aria-label="Teclado">
          {ALPHABET.map((l) => {
            const hit = guess === null && state.hits.includes(l)
            const miss = guess === null && state.misses.includes(l)
            return (
              <button
                key={l}
                className={`sticker relative !min-h-14 !px-0 !text-3xl ${hit ? '!bg-marker' : ''} ${miss ? '!bg-paper-dark text-graphite' : ''}`}
                aria-label={hit ? `${l}, tem na palavra` : miss ? `${l}, não tem` : l}
                onClick={() => press(l)}
              >
                {l}
                {hit && <RiCheckLine aria-hidden className="absolute top-0.5 right-0.5 size-4 text-ink-green" />}
                {miss && (
                  <svg viewBox="0 0 10 10" className="absolute inset-2" aria-hidden>
                    <path d="M1 1 L9 9 M9 1 L1 9" stroke="var(--color-ink-red)" strokeWidth={1.2} strokeLinecap="round" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      )}

      {playing && guess === null && (
        <div className="grid grid-cols-2 gap-3">
          <PaperButton icon={RiLightbulbFlashLine} disabled={!state.hintAvailable} onClick={() => send({ type: 'HINT' })}>
            {state.hintAvailable ? 'Dica' : 'Sem dica'}
          </PaperButton>
          <PaperButton icon={RiQuillPenLine} onClick={() => setGuess('')}>
            Chutar palavra
          </PaperButton>
          <PaperButton icon={RiArrowGoBackLine} className="col-span-2" onClick={() => setConfirm('setup')}>
            Trocar tema
          </PaperButton>
        </div>
      )}

      {!playing && (
        <div className="grid gap-3">
          <PaperButton icon={RiRefreshLine} tone="primary" className="!min-h-16 !text-3xl" onClick={onNewRound}>
            Nova rodada
          </PaperButton>
          <PaperButton icon={RiArrowGoBackLine} onClick={goSetup}>
            Trocar tema
          </PaperButton>
        </div>
      )}

      <ConfirmModal
        open={confirm === 'word'}
        title={`Chutar “${guess ?? ''}”?`}
        confirmLabel="Chutar"
        confirmIcon={RiSendPlaneFill}
        cancelIcon={RiArrowGoBackLine}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null)
          if (guess) send({ type: 'GUESS_WORD', word: guess })
          setGuess(null)
        }}
      >
        Se acertar, ganha a rodada. Se errar, conta 1 erro.
      </ConfirmModal>
      <ConfirmModal
        open={confirm === 'setup'}
        title="Trocar de tema?"
        confirmLabel="Trocar"
        confirmIcon={RiCheckLine}
        cancelLabel="Continuar jogando"
        cancelIcon={RiArrowGoBackLine}
        onCancel={() => setConfirm(null)}
        onConfirm={goSetup}
      >
        Esta palavra fica para depois. Não conta como derrota.
      </ConfirmModal>
    </div>
  )
}
