// Tela do celular para cadastrar jogadores (nome + foto da câmera) antes de começar o modo competitivo.
import { useState } from 'react'
import { RiArrowGoBackLine, RiDeleteBinLine, RiPlayFill, RiTrophyLine, RiUserAddLine } from '@remixicon/react'
import { PaperButton } from '@/platform/ui'
import { LETTER_POINTS, WORD_POINTS } from './logic'
import { MAX_NAME, MAX_PLAYERS, MIN_PLAYERS, type PlayerInput } from './messages'
import { CameraPhotoInput } from './CameraPhotoInput'

export function PlayerSetup({
  players,
  setPlayers,
  onBack,
  onStart,
}: {
  players: PlayerInput[]
  setPlayers: React.Dispatch<React.SetStateAction<PlayerInput[]>>
  onBack: () => void
  onStart: () => void
}) {
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const trimmed = name.trim()
  const full = players.length >= MAX_PLAYERS
  const canAdd = !full && Boolean(trimmed) && Boolean(photo)

  const addPlayer = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canAdd || !photo) return
    setPlayers((list) => [...list, { name: trimmed, photo }])
    setName('')
    setPhoto(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">
          <RiTrophyLine aria-hidden className="mr-2 inline size-[0.8em] align-[-0.08em]" />
          Quem vai competir?
        </h2>
        <span className="text-lg text-graphite">
          {players.length}/{MAX_PLAYERS}
        </span>
      </div>

      <p className="paper-card p-3 text-lg text-graphite">
        1 jogada por vez · Sem dicas · <strong className="text-ink">+{LETTER_POINTS} pts</strong> por letra ·{' '}
        <strong className="text-ink">+{WORD_POINTS} pts</strong> por palavra
      </p>

      {!full && (
        <form onSubmit={addPlayer} className="paper-card flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="player-name" className="text-xl text-ink">
              Nome da pessoa:
            </label>
            <input
              id="player-name"
              value={name}
              maxLength={MAX_NAME}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Maria"
              autoComplete="off"
              className="min-h-14 rounded-lg border-[2.5px] border-ink-dark bg-white px-3 font-[family-name:var(--font-hand)] text-2xl text-ink-dark"
            />
          </div>

          <CameraPhotoInput photo={photo} onChange={setPhoto} />

          <PaperButton type="submit" icon={RiUserAddLine} disabled={!canAdd}>
            Adicionar jogador
          </PaperButton>
        </form>
      )}

      {players.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Jogadores adicionados">
          {players.map((p, i) => (
            <li key={i} className="paper-card flex items-center gap-3 p-2.5">
              <img src={p.photo} alt={p.name} className="size-14 shrink-0 rounded-full border-2 border-ink-dark object-cover" />
              <span className="min-w-0 flex-1 truncate font-[family-name:var(--font-title)] text-3xl font-bold text-ink">
                {i + 1}. {p.name}
              </span>
              <button
                type="button"
                aria-label={`Remover ${p.name}`}
                onClick={() => setPlayers((list) => list.filter((_, idx) => idx !== i))}
                className="sticker tone-danger !min-h-11 !px-3"
              >
                <RiDeleteBinLine aria-hidden className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {players.length < MIN_PLAYERS && (
        <p className="text-center text-lg text-graphite">Adicione pelo menos {MIN_PLAYERS} pessoas com foto da câmera.</p>
      )}

      <div className="grid gap-3">
        <PaperButton icon={RiPlayFill} tone="primary" className="!min-h-16 !text-3xl" disabled={players.length < MIN_PLAYERS} onClick={onStart}>
          Começar competição
        </PaperButton>
        <PaperButton icon={RiArrowGoBackLine} onClick={onBack}>
          Voltar
        </PaperButton>
      </div>
    </div>
  )
}
