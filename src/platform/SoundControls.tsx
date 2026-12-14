import { useSyncExternalStore } from 'react'
import { RiSubtractLine, RiAddLine, RiVolumeMuteLine, RiVolumeUpLine } from '@remixicon/react'
import { sfx } from './audio'
import { PaperButton } from './ui'

const getPrefs = () => sfx.prefs

/** Som e volume sempre visíveis; botões −/+ para funcionar com o controle remoto. */
export function SoundControls() {
  const prefs = useSyncExternalStore((fn) => sfx.subscribe(fn), getPrefs)
  const pct = Math.round(prefs.volume * 100)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PaperButton icon={prefs.muted ? RiVolumeMuteLine : RiVolumeUpLine} aria-pressed={prefs.muted} onClick={() => sfx.setMuted(!prefs.muted)}>
        {prefs.muted ? 'Sem som' : 'Som ligado'}
      </PaperButton>
      <PaperButton icon={RiSubtractLine} disabled={prefs.muted || pct <= 0} onClick={() => sfx.setVolume(prefs.volume - 0.1)}>
        Mais baixo
      </PaperButton>
      <span className="min-w-[3.5ch] text-center text-xl" aria-live="polite">
        {pct}%
      </span>
      <PaperButton icon={RiAddLine} disabled={prefs.muted || pct >= 100} onClick={() => sfx.setVolume(prefs.volume + 0.1)}>
        Mais alto
      </PaperButton>
    </div>
  )
}
