import { useEffect } from 'react'

// Navegação por setas para o controle remoto da TV: move o foco entre botões na ordem da tela.
// shortcut: ordem linear do DOM, não espacial; trocar por navegação espacial se as telas ficarem em grade.
export function useArrowNav() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (!dir || (e.target as HTMLElement).tagName === 'INPUT') return
      const items = [...document.querySelectorAll<HTMLElement>('button:not([disabled]), [data-nav]')]
      if (!items.length) return
      e.preventDefault()
      const i = items.indexOf(document.activeElement as HTMLElement)
      items[(i + dir + items.length) % items.length].focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
