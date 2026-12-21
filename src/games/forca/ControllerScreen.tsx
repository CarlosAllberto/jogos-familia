// Tela do celular na forca: só manda ações e desenha o estado que a TV envia.
import { useEffect, useRef, useState } from 'react'
import {
  RiArrowGoBackLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBack2Line,
  RiEmotionHappyLine,
  RiFlagLine,
  RiGroupLine,
  RiLightbulbFlashLine,
  RiPlayFill,
  RiQuillPenLine,
  RiRefreshLine,
  RiSendPlaneFill,
  RiShuffleLine,
  RiTrophyLine,
  RiUserAddLine,
  type RemixiconComponentType,
} from '@remixicon/react'
import type { ControllerLink } from '@/platform/connection'
import { ConfirmModal, PaperButton } from '@/platform/ui'
import { vibrate } from '@/platform/prefs'
import { ALPHABET, CATEGORIES, type Level, type Mode, type Player } from './logic'
import { parseTvMsg, type CategoryChoice, type ControllerMsg, type PlayerInput, type PublicState } from './messages'
import { CATEGORY_LABEL } from './labels'
import { PlayerSetup } from './PlayerSetup'

export function ControllerScreen({ link }: { link: ControllerLink }) {
  const [state, setState] = useState<PublicState | null>(null)
  // null = ainda não escolheu neste aparelho (ex.: recarregou no meio do jogo)
  const [picked, setChoice] = useState<{ level: Level; category: CategoryChoice; mode: Mode } | null>(null)
  const choice = picked ?? { level: 'normal' as Level, category: 'aleatoria' as CategoryChoice, mode: 'familia' as Mode }
  const [setupStep, setSetupStep] = useState<'config' | 'players'>('config')
  const [players, setPlayers] = useState<PlayerInput[]>([])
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

  const activeCategory = picked?.category ?? state.category ?? 'aleatoria'

  return (
    <>
      {state.phase === 'setup' ? (
        setupStep === 'players' ? (
          <PlayerSetup
            players={players}
            setPlayers={setPlayers}
            onBack={() => setSetupStep('config')}
            onStart={() => {
              setSetupStep('config')
              send({ type: 'START_ROUND', level: choice.level, category: choice.category, mode: 'competitivo', players })
            }}
          />
        ) : (
          <Setup
            choice={choice}
            setChoice={setChoice}
            onStart={() => {
              if (choice.mode === 'competitivo') setSetupStep('players')
              else send({ type: 'START_ROUND', level: choice.level, category: choice.category, mode: 'familia' })
            }}
          />
        )
      ) : (
        <Playing
          state={state}
          send={send}
          onNewRound={() =>
            // mesmo tema e modo da rodada anterior; se o celular recarregou, usa o que a TV lembra
            send({
              type: 'START_ROUND',
              level: state.level,
              category: activeCategory,
              mode: state.mode,
            })
          }
          onRematch={() =>
            send({
              type: 'START_ROUND',
              level: state.level,
              category: activeCategory,
              mode: 'competitivo',
              resetScores: true,
            })
          }
        />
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

const MODES: { id: Mode; name: string; Icon: RemixiconComponentType; sub: string }[] = [
  { id: 'familia', name: 'Em família', Icon: RiGroupLine, sub: 'todos juntos' },
  { id: 'competitivo', name: 'Competitivo', Icon: RiTrophyLine, sub: 'pontos por jogador' },
]

function Setup(props: {
  choice: { level: Level; category: CategoryChoice; mode: Mode }
  setChoice: (c: { level: Level; category: CategoryChoice; mode: Mode }) => void
  onStart: () => void
}) {
  const { level, category, mode } = props.choice
  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">Quem vai jogar?</h2>
      <div className="grid grid-cols-2 gap-3">
        {LEVELS.map((l) => (
          <button
            key={l.id}
            className="sticker relative !flex-col !py-4"
            aria-pressed={level === l.id}
            onClick={() => props.setChoice({ level: l.id, category: 'aleatoria', mode })}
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
          <button key={c} className="sticker" aria-pressed={category === c} onClick={() => props.setChoice({ level, category: c, mode })}>
            {(() => {
              const Icon = CATEGORY_LABEL[c].Icon
              return <Icon aria-hidden className="size-6" />
            })()}
            {CATEGORY_LABEL[c].name}
          </button>
        ))}
        <button className="sticker" aria-pressed={category === 'aleatoria'} onClick={() => props.setChoice({ level, category: 'aleatoria', mode })}>
          <RiShuffleLine aria-hidden className="size-6" />
          Surpresa
        </button>
      </div>

      <h2 className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">Qual modo?</h2>
      <div className="grid grid-cols-2 gap-3">
        {MODES.map((m) => (
          <button
            key={m.id}
            className="sticker relative !flex-col !py-4"
            aria-pressed={mode === m.id}
            onClick={() => props.setChoice({ level, category, mode: m.id })}
          >
            <m.Icon aria-hidden className="size-10" />
            <span className="text-2xl">{m.name}</span>
            <span className="text-base text-graphite">{m.sub}</span>
            {mode === m.id && <RiCheckLine aria-hidden className="absolute top-2 right-2 size-6" />}
          </button>
        ))}
      </div>

      <PaperButton
        icon={mode === 'competitivo' ? RiUserAddLine : RiPlayFill}
        tone="primary"
        className="!min-h-16 !text-3xl"
        onClick={props.onStart}
      >
        {mode === 'competitivo' ? 'Adicionar jogadores' : 'Começar'}
      </PaperButton>
    </div>
  )
}

function Leaderboard({ players }: { players: Player[] }) {
  const sorted = [...players].sort((a, b) => b.score - a.score)
  const topScore = sorted[0]?.score ?? 0
  return (
    <ul className="flex flex-col gap-2" aria-label="Placar da competição">
      {sorted.map((p, i) => (
        <li
          key={p.id}
          className={`paper-card flex items-center gap-3 p-2.5 ${p.score === topScore && topScore > 0 ? 'bg-postit' : ''}`}
        >
          <span className="w-7 text-center font-[family-name:var(--font-title)] text-2xl font-bold text-ink">{i + 1}º</span>
          <img src={p.photo} alt={p.name} className="size-12 shrink-0 rounded-full border-2 border-ink-dark object-cover" />
          <span className="min-w-0 flex-1 truncate font-[family-name:var(--font-title)] text-2xl font-bold text-ink">{p.name}</span>
          <strong className="text-xl text-ink-dark">{p.score} pts</strong>
        </li>
      ))}
    </ul>
  )
}

function Playing({
  state,
  send,
  onNewRound,
  onRematch,
}: {
  state: PublicState
  send: (m: ControllerMsg) => void
  onNewRound: () => void
  onRematch: () => void
}) {
  const [guess, setGuess] = useState<string | null>(null) // null = digitando letras; string = montando o chute
  const [confirm, setConfirm] = useState<'word' | 'setup' | 'finish' | null>(null)
  const playing = state.phase === 'playing'
  const finished = state.phase === 'finished'
  const competitive = state.mode === 'competitivo'
  const turnLocked = playing && competitive && state.turnLocked
  const current = competitive ? state.players[state.turn] : undefined

  useEffect(() => {
    if (!playing) setGuess(null)
  }, [playing])

  const press = (letter: string) => (guess === null ? send({ type: 'GUESS_LETTER', letter }) : setGuess((g) => (g ?? '') + letter))
  const goSetup = () => {
    setConfirm(null)
    send({ type: 'GO_SETUP' })
  }
  const finishComp = () => {
    setConfirm(null)
    send({ type: 'FINISH_COMPETITION' })
  }

  return (
    <div className="flex flex-col gap-4">
      {state.category && !finished && (
        <h1 className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">
          {(() => {
            const Icon = CATEGORY_LABEL[state.category].Icon
            return <Icon aria-hidden className="mr-2 inline size-[0.8em] align-[-0.05em]" />
          })()}
          {CATEGORY_LABEL[state.category].name}
        </h1>
      )}

      {playing && competitive && current && (
        <div className="paper-card flex items-center gap-3 bg-postit p-3" role="status">
          <img src={current.photo} alt={current.name} className="size-14 shrink-0 rounded-full border-2 border-ink-dark object-cover" />
          <div className="min-w-0 flex-1">
            <p className="text-base text-graphite">{turnLocked ? 'Veja a reação na TV...' : 'Vez de'}</p>
            <p className="truncate font-[family-name:var(--font-title)] text-3xl leading-none font-bold text-ink">{current.name}</p>
          </div>
          <span className="marker px-2 text-2xl font-bold text-ink-dark">{current.score} pts</span>
        </div>
      )}

      {/* palavra compacta, igual à da TV */}
      {!finished && (
        <p className="flex flex-wrap justify-center gap-x-1 font-[family-name:var(--font-title)] text-4xl font-bold tracking-wide" aria-label="Palavra">
          {state.revealed.map((ch, i) => (
            <span key={i} className={ch === ' ' ? 'w-4' : 'min-w-[0.7em] border-b-2 border-ink-dark text-center'}>
              {ch === ' ' ? '' : (ch ?? ' ')}
            </span>
          ))}
        </p>
      )}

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
                disabled={turnLocked}
                className={`sticker relative !min-h-14 !px-0 !text-3xl ${hit ? '!bg-marker' : ''} ${miss ? '!bg-ink-red !text-white' : ''}`}
                aria-label={hit ? `${l}, tem na palavra` : miss ? `${l}, não tem` : l}
                onClick={() => press(l)}
              >
                {l}
                {hit && <RiCheckLine aria-hidden className="absolute top-0.5 right-0.5 size-4 text-ink-green" />}
              </button>
            )
          })}
        </div>
      )}

      {playing && guess === null && (
        <div className="grid grid-cols-2 gap-3">
          {!competitive && (
            <PaperButton icon={RiLightbulbFlashLine} disabled={!state.hintAvailable} onClick={() => send({ type: 'HINT' })}>
              {state.hintAvailable ? 'Dica' : 'Sem dica'}
            </PaperButton>
          )}
          <PaperButton icon={RiQuillPenLine} disabled={turnLocked} className={competitive ? 'col-span-2' : ''} onClick={() => setGuess('')}>
            Chutar palavra
          </PaperButton>
          <PaperButton
            icon={competitive ? RiFlagLine : RiArrowGoBackLine}
            className="col-span-2"
            onClick={() => setConfirm(competitive ? 'finish' : 'setup')}
          >
            {competitive ? 'Encerrar competição' : 'Trocar tema'}
          </PaperButton>
        </div>
      )}

      {!playing && !finished && (
        <>
          {competitive && <Leaderboard players={state.players} />}
          <div className="grid gap-3">
            <PaperButton icon={RiRefreshLine} tone="primary" className="!min-h-16 !text-3xl" onClick={onNewRound}>
              Nova rodada
            </PaperButton>
            <PaperButton
              icon={competitive ? RiFlagLine : RiArrowGoBackLine}
              onClick={() => (competitive ? finishComp() : goSetup())}
            >
              {competitive ? 'Encerrar competição' : 'Trocar tema'}
            </PaperButton>
          </div>
        </>
      )}

      {finished && (
        <div className="flex flex-col gap-4">
          <h1 className="text-center font-[family-name:var(--font-title)] text-5xl font-bold text-ink">
            <RiTrophyLine aria-hidden className="mr-2 inline size-[0.8em] align-[-0.08em]" />
            Placar final
          </h1>
          <Leaderboard players={state.players} />
          <div className="grid gap-3">
            <PaperButton icon={RiRefreshLine} tone="primary" className="!min-h-16 !text-3xl" onClick={onRematch}>
              Jogar de novo
            </PaperButton>
            <PaperButton icon={RiArrowGoBackLine} onClick={goSetup}>
              Voltar ao início
            </PaperButton>
          </div>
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
        {competitive ? 'Se acertar, ganha 50 pontos e a rodada. Se errar, conta 1 erro e passa a vez.' : 'Se acertar, ganha a rodada. Se errar, conta 1 erro.'}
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
      <ConfirmModal
        open={confirm === 'finish'}
        title="Encerrar competição?"
        confirmLabel="Encerrar"
        confirmIcon={RiFlagLine}
        cancelLabel="Continuar jogando"
        cancelIcon={RiArrowGoBackLine}
        onCancel={() => setConfirm(null)}
        onConfirm={finishComp}
      >
        O jogo mostra o placar final com quem fez mais pontos até agora.
      </ConfirmModal>
    </div>
  )
}
