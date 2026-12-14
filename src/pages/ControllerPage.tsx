// Tela do celular: entra pelo QR (/controle?sala=XXXX), reconecta sozinho e mostra avisos simples.
import { useEffect, useState } from 'react'
import {
  RiLoader4Line,
  RiLoginBoxLine,
  RiRefreshLine,
  RiSearchLine,
  RiTimeLine,
  RiTvLine,
  type RemixiconComponentType,
} from '@remixicon/react'
import { useController } from '@/platform/connection'
import { isValidCode } from '@/platform/transport'
import { useWakeLock } from '@/platform/prefs'
import { PaperButton } from '@/platform/ui'
import { GAMES } from '@/games'

const game = GAMES[0]
const codeFromUrl = () => new URLSearchParams(location.search).get('sala')?.toUpperCase() ?? ''

export function ControllerPage() {
  const [code, setCode] = useState(codeFromUrl)
  const go = (c: string) => {
    history.replaceState(null, '', `/controle?sala=${c}`)
    setCode(c)
  }
  return (
    <main className="paper min-h-full p-4 sm:px-14">
      {isValidCode(code) ? <Connected key={code} code={code} onNewCode={go} /> : <CodeEntry onSubmit={go} />}
    </main>
  )
}

function Connected({ code, onNewCode }: { code: string; onNewCode: (c: string) => void }) {
  const { status, link, tryAgain } = useController(code)
  const [ever, setEver] = useState(false)
  useEffect(() => {
    if (status === 'connected') setEver(true)
  }, [status])
  useWakeLock(true)

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      {status === 'reconnecting' && (
        <p role="status" className="paper-card p-3 text-xl">
          <RiRefreshLine aria-hidden className="mr-2 inline size-6 align-[-0.2em]" />
          Voltando para o jogo...
        </p>
      )}

      {(status === 'connected' || status === 'reconnecting') && ever && <game.Controller link={link} />}

      {(status === 'connecting' || (status === 'reconnecting' && !ever)) && <Notice Icon={RiLoader4Line} title="Entrando no jogo..." />}

      {status === 'not-found' && (
        <>
          <Notice Icon={RiSearchLine} title="Não achamos esse jogo">
            Confira as 4 letras que aparecem na TV e digite aqui.
          </Notice>
          <CodeEntry onSubmit={(c) => (c === code ? tryAgain() : onNewCode(c))} />
        </>
      )}

      {status === 'tv-gone' && (
        <>
          <Notice Icon={RiTvLine} title="O jogo na TV foi reiniciado">
            A TV mostra um código novo agora. Digite as 4 letras para voltar.
          </Notice>
          <CodeEntry onSubmit={(c) => (c === code ? tryAgain() : onNewCode(c))} />
        </>
      )}

      {status === 'busy' && (
        <Notice Icon={RiTimeLine} title="Já tem alguém jogando">
          Só dá para jogar com um celular por vez. Quando a pessoa terminar, toque em “Tentar de novo”.
          <PaperButton icon={RiRefreshLine} className="mt-4 w-full" onClick={tryAgain}>
            Tentar de novo
          </PaperButton>
        </Notice>
      )}
    </div>
  )
}

function Notice({ Icon, title, children }: { Icon: RemixiconComponentType; title: string; children?: React.ReactNode }) {
  return (
    <div className="paper-card flex flex-col gap-2 p-5 text-center text-xl" role="status">
      <Icon aria-hidden className="mx-auto size-14 text-ink" />
      <h2 className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">{title}</h2>
      {children}
    </div>
  )
}

function CodeEntry({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [value, setValue] = useState('')
  const ok = isValidCode(value)
  return (
    <form
      className="paper-card mx-auto flex w-full max-w-xl flex-col gap-3 p-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) onSubmit(value)
      }}
    >
      <label htmlFor="code" className="text-2xl">
        Código que aparece na TV:
      </label>
      <input
        id="code"
        value={value}
        onChange={(e) => setValue(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        placeholder="ABCD"
        className="min-h-16 rounded-lg border-[2.5px] border-ink-dark bg-white px-4 text-center font-[family-name:var(--font-title)] text-5xl tracking-[0.3em] text-ink"
      />
      <PaperButton type="submit" icon={RiLoginBoxLine} tone="primary" disabled={!ok}>
        Entrar no jogo
      </PaperButton>
    </form>
  )
}
