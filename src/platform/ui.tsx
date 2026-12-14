// Peças de interface da plataforma, em cima do AlignUI, com cara de caderno.
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import type { RemixiconComponentType } from '@remixicon/react'
import * as Button from '@/components/ui/button'
import * as Modal from '@/components/ui/modal'
import { sfx } from './audio'

type PaperButtonProps = ComponentProps<typeof Button.Root> & { icon: RemixiconComponentType; tone?: 'normal' | 'primary' | 'danger' }

/** Botão "adesivo": sempre ícone + texto (nunca só cor). */
export function PaperButton({ icon: Icon, tone = 'normal', className = '', children, ...rest }: PaperButtonProps) {
  return (
    <Button.Root variant="neutral" mode="stroke" className={`sticker tone-${tone} ${className}`} {...rest}>
      <Button.Icon as={Icon} className="size-[1.3em]" aria-hidden />
      {children}
    </Button.Root>
  )
}

/** Confirmação antes de ação irreversível. */
export function ConfirmModal(props: {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  confirmIcon: RemixiconComponentType
  cancelLabel?: string
  cancelIcon: RemixiconComponentType
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal.Root open={props.open} onOpenChange={(o) => !o && props.onCancel()}>
      <Modal.Content showClose={false} className="paper-card max-w-[min(92vw,440px)]">
        <div className="flex flex-col gap-5 p-6 text-center">
          <Modal.Title className="font-[family-name:var(--font-title)] text-4xl font-bold text-ink">{props.title}</Modal.Title>
          {props.children && <Modal.Description className="text-2xl text-ink-dark">{props.children}</Modal.Description>}
          <div className="grid grid-cols-2 gap-4">
            <PaperButton icon={props.cancelIcon} onClick={props.onCancel}>
              {props.cancelLabel ?? 'Voltar'}
            </PaperButton>
            <PaperButton icon={props.confirmIcon} tone="primary" onClick={props.onConfirm}>
              {props.confirmLabel}
            </PaperButton>
          </div>
        </div>
      </Modal.Content>
    </Modal.Root>
  )
}

/** Transição de virar a página do caderno sempre que `turnKey` muda (não na primeira vez). */
export function PageTurn({ turnKey, sound = false }: { turnKey: string; sound?: boolean }) {
  const [n, setN] = useState(0)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setN((x) => x + 1)
    if (sound) sfx.play('page')
  }, [turnKey, sound])
  return n > 0 ? <div key={n} className="paper page-turn" aria-hidden /> : null
}

/** Decoração da folha: furos já vêm do .paper; aqui mancha de café e canto dobrado. */
export function PaperDecor() {
  return (
    <>
      <div className="coffee-stain" style={{ right: '5%', bottom: '8%' }} aria-hidden />
      <div className="dog-ear" aria-hidden />
    </>
  )
}
