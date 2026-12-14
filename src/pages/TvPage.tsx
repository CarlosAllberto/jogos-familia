// Tela da TV: ligar o som → bilhete com QR → jogo. Tudo no controle remoto (setas + OK).
import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  RiCameraLine,
  RiCheckboxCircleFill,
  RiFontSize,
  RiKeyboardLine,
  RiLoader4Line,
  RiPaletteLine,
  RiPlayFill,
  RiRefreshLine,
  RiSmartphoneLine,
  RiWifiOffLine,
  type RemixiconComponentType,
} from '@remixicon/react'
import { sfx } from '@/platform/audio'
import { useHost, type HostStatus } from '@/platform/connection'
import { useBigText } from '@/platform/prefs'
import { PaperButton, PaperDecor } from '@/platform/ui'
import { SoundControls } from '@/platform/SoundControls'
import { useArrowNav } from '@/platform/useArrowNav'
import { GAMES } from '@/games'

const game = GAMES[0]
const controllerUrl = (code: string) => `${location.origin}/controle?sala=${code}`

export function TvPage() {
  useArrowNav()
  const host = useHost()
  const [started, setStarted] = useState(sfx.unlocked)

  if (!started) return <StartScreen onStart={() => (sfx.unlock(), setStarted(true))} />

  return (
    <main className="paper relative flex min-h-full flex-col overflow-hidden px-20 py-6 lg:px-28 lg:py-8">
      <PaperDecor />
      <TvHeader code={host.code} status={host.status} />
      <div className="grid min-h-0 flex-1 py-16">
        {host.everConnected ? <game.Tv link={host.link} /> : <Lobby code={host.code} status={host.status} />}
      </div>
      <TvFooter />
    </main>
  )
}

function StartScreen({ onStart }: { onStart: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <main className="paper flex min-h-full flex-col items-center justify-center gap-8 p-8 text-center">
      <div className="tape -rotate-6" style={{ top: '2rem', left: '45%' }} />
      <h1 className="font-[family-name:var(--font-title)] text-8xl font-bold text-ink">{game.title}</h1>
      <p className="max-w-xl text-3xl">Aperte OK para começar. O som do jogo sai pela TV.</p>
      <PaperButton ref={ref} icon={RiPlayFill} tone="primary" className="!min-h-20 !px-10 !text-4xl" onClick={onStart}>
        Começar
      </PaperButton>
    </main>
  )
}

const STEPS = [
  { Icon: RiCameraLine, text: 'Aponte a câmera do celular para o quadradinho' },
  { Icon: RiPaletteLine, text: 'Escolha o tema no celular' },
  { Icon: RiKeyboardLine, text: 'Toque nas letras e descubra a palavra!' },
]

function Lobby({ code, status }: { code: string | null; status: HostStatus }) {
  return (
    <div className="grid h-full grid-cols-[auto_1fr] items-center gap-16">
      <div className="paper-card relative flex rotate-[-2deg] flex-col items-center gap-4 p-8">
        <div className="tape -rotate-3" style={{ top: '-1rem', left: 'calc(50% - 3.5rem)' }} />
        <p className="font-[family-name:var(--font-title)] text-5xl font-bold text-ink">Escaneie para jogar</p>
        {code ? (
          <QRCodeSVG value={controllerUrl(code)} size={300} fgColor="#1d2340" bgColor="#fffdf4" marginSize={1} title="Código para abrir o controle no celular" />
        ) : (
          <div className="grid size-[300px] place-items-center text-3xl text-graphite">{status === 'error' ? <RiWifiOffLine aria-label="Sem internet" className="size-20" /> : 'Preparando...'}</div>
        )}
        <p className="text-2xl">
          Ou digite o código: <strong className="font-[family-name:var(--font-title)] text-5xl tracking-[0.2em] text-ink">{code ?? '····'}</strong>
        </p>
      </div>
      <ol className="flex flex-col gap-8">
        {STEPS.map((s, i) => (
          <li key={i} className="flex items-center gap-5 text-4xl" style={{ rotate: `${i % 2 ? 1 : -1}deg` }}>
            <span className="grid size-24 shrink-0 place-items-center rounded-full border-4 border-ink-dark bg-postit" aria-hidden>
              <s.Icon className="size-12 text-ink" />
            </span>
            <span>
              <strong className="font-[family-name:var(--font-title)] text-ink">{i + 1}.</strong> {s.text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

const STATUS: Record<HostStatus, { Icon: RemixiconComponentType; text: string }> = {
  starting: { Icon: RiLoader4Line, text: 'Preparando o jogo' },
  waiting: { Icon: RiSmartphoneLine, text: 'Esperando o celular' },
  connected: { Icon: RiCheckboxCircleFill, text: 'Celular pronto' },
  dropped: { Icon: RiRefreshLine, text: 'O celular saiu. Esperando ele voltar' },
  error: { Icon: RiWifiOffLine, text: 'Sem internet para o jogo' },
}

/** Cabeçalho no canto superior direito: situação do celular e código do jogo. */
function TvHeader({ code, status }: { code: string | null; status: HostStatus }) {
  const s = STATUS[status]
  return (
    <header className="absolute top-6 right-20 z-10 lg:top-8 lg:right-28">
      <div className="flex items-center gap-4 text-2xl">
        <span className={`paper-card px-4 py-2 ${status === 'dropped' || status === 'error' ? 'text-ink-red' : ''}`} role="status">
          <s.Icon aria-hidden className="mr-2 inline size-6 align-[-0.2em]" />
          {s.text}
        </span>
        {code && (
          <span className="text-graphite">
            Código: <strong className="tracking-widest text-ink">{code}</strong>
          </span>
        )}
        {status === 'dropped' && code && <QRCodeSVG value={controllerUrl(code)} size={96} bgColor="#fffdf4" marginSize={1} />}
        {status === 'error' && (
          <PaperButton icon={RiRefreshLine} onClick={() => location.reload()}>
            Tentar de novo
          </PaperButton>
        )}
      </div>
    </header>
  )
}

function TvFooter() {
  const [big, setBig] = useBigText()
  return (
    <footer className="absolute right-20 bottom-6 left-20 z-10 flex flex-wrap items-center justify-end gap-4 lg:right-28 lg:bottom-8 lg:left-28">
      <div className="flex flex-wrap items-center gap-3">
        <SoundControls />
        <PaperButton icon={RiFontSize} aria-pressed={big} onClick={() => setBig(!big)}>
          Letras maiores
        </PaperButton>
      </div>
    </footer>
  )
}
