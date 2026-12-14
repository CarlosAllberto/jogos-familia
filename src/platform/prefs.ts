import { useEffect, useState } from 'react'

function load(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key)
    return v === null ? fallback : v === '1'
  } catch {
    return fallback
  }
}

/** Preferência liga/desliga lembrada no aparelho. */
export function useToggle(key: string, fallback = false) {
  const [on, setOn] = useState(() => load(key, fallback))
  useEffect(() => {
    try {
      localStorage.setItem(key, on ? '1' : '0')
    } catch {
      /* modo privado */
    }
  }, [key, on])
  return [on, setOn] as const
}

/** "Letras maiores": aumenta tudo que é medido em rem. */
export function useBigText() {
  const [on, setOn] = useToggle('jf-big-text')
  useEffect(() => {
    document.documentElement.classList.toggle('big-text', on)
  }, [on])
  return [on, setOn] as const
}

/** Mantém a tela do celular acesa durante o jogo (quando o navegador deixa). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    const take = () => {
      if (document.visibilityState === 'visible')
        navigator.wakeLock.request('screen').then((l) => (lock = l), () => {})
    }
    take()
    // o navegador solta a trava quando a aba some; pega de novo ao voltar
    document.addEventListener('visibilitychange', take)
    return () => {
      document.removeEventListener('visibilitychange', take)
      void lock?.release()
    }
  }, [active])
}

export const vibrate = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* sem suporte */
  }
}
