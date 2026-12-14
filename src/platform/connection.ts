// Camada de plataforma: código do jogo, 1 celular por vez, reconexão.
// Fala com o jogo só por HostLink/ControllerLink; o jogo nunca vê PeerJS.
import { useEffect, useMemo, useRef, useState } from 'react'
import { connectToHost, createHost, type Transport } from './transport'

/** Envelope da plataforma. O conteúdo do jogo vai dentro de { t: 'game' }. */
type Envelope = { t: 'hello'; clientId: string } | { t: 'welcome' } | { t: 'busy' } | { t: 'game'; msg: unknown }

function parseEnvelope(data: unknown): Envelope | null {
  if (typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  if (d.t === 'hello' && typeof d.clientId === 'string' && d.clientId.length <= 64) return { t: 'hello', clientId: d.clientId }
  if (d.t === 'welcome' || d.t === 'busy') return { t: d.t }
  if (d.t === 'game') return { t: 'game', msg: d.msg }
  return null
}

function hub<T>() {
  const subs = new Set<(v: T) => void>()
  return {
    on: (cb: (v: T) => void) => {
      subs.add(cb)
      return () => void subs.delete(cb)
    },
    emit: (v: T) => subs.forEach((cb) => cb(v)),
  }
}

export type HostLink = {
  send(msg: unknown): void
  onMessage(cb: (msg: unknown) => void): () => void
  /** celular chegou ou voltou: hora de mandar o estado completo */
  onJoin(cb: () => void): () => void
}

export type HostStatus = 'starting' | 'waiting' | 'connected' | 'dropped' | 'error'

/** TV: cria o código e aceita um celular por vez. */
export function useHost() {
  const [code, setCode] = useState<string | null>(null)
  const [status, setStatus] = useState<HostStatus>('starting')
  const [everConnected, setEverConnected] = useState(false)
  const messages = useMemo(() => hub<unknown>(), [])
  const joins = useMemo(() => hub<void>(), [])
  const current = useRef<{ clientId: string; t: Transport; alive: boolean } | null>(null)

  useEffect(() => {
    let closed = false
    let close = () => {}
    createHost().then(
      (host) => {
        if (closed) return host.close()
        close = host.close
        setCode(host.code)
        setStatus('waiting')
        host.onConnection((t) => {
          // quem não se apresentar em 8s é descartado
          const timeout = setTimeout(() => t.close(), 8000)
          t.onMessage((data) => {
            const env = parseEnvelope(data)
            if (!env) return
            if (env.t === 'hello') {
              clearTimeout(timeout)
              const cur = current.current
              if (cur && cur.alive && cur.clientId !== env.clientId) {
                t.send({ t: 'busy' } satisfies Envelope)
                setTimeout(() => t.close(), 500)
                return
              }
              // mesmo celular voltando (ou vaga livre): este canal passa a ser o oficial
              if (cur && cur.t !== t) cur.t.close()
              current.current = { clientId: env.clientId, t, alive: true }
              t.send({ t: 'welcome' } satisfies Envelope)
              setStatus('connected')
              setEverConnected(true)
              joins.emit()
            } else if (env.t === 'game' && current.current?.t === t) {
              messages.emit(env.msg)
            }
          })
          t.onDisconnect(() => {
            clearTimeout(timeout)
            if (current.current?.t !== t) return
            current.current.alive = false
            setStatus('dropped')
          })
        })
      },
      () => !closed && setStatus('error'),
    )
    return () => {
      closed = true
      close()
    }
  }, [messages, joins])

  const link = useMemo<HostLink>(
    () => ({
      send: (msg) => {
        if (current.current?.alive) current.current.t.send({ t: 'game', msg } satisfies Envelope)
      },
      onMessage: messages.on,
      onJoin: joins.on,
    }),
    [messages, joins],
  )

  return { code, status, everConnected, link }
}

export type ControllerLink = {
  send(msg: unknown): void
  onMessage(cb: (msg: unknown) => void): () => void
}

/** connecting: primeira vez · connected · reconnecting: caiu e está voltando sozinho
 * not-found: código errado · tv-gone: a TV recarregou (código mudou) · busy: já tem outro celular */
export type ControllerStatus = 'connecting' | 'connected' | 'reconnecting' | 'not-found' | 'tv-gone' | 'busy'

function clientId(): string {
  try {
    let id = localStorage.getItem('jf-client-id')
    if (!id) localStorage.setItem('jf-client-id', (id = crypto.randomUUID()))
    return id
  } catch {
    return 'sem-storage-' + Math.random().toString(36).slice(2)
  }
}

/** Celular: conecta na TV e reconecta sozinho (tela bloqueada, troca de app, Wi-Fi piscando). */
export function useController(code: string) {
  const [status, setStatus] = useState<ControllerStatus>('connecting')
  const [attempt, setAttempt] = useState(0)
  const statusRef = useRef(status)
  statusRef.current = status
  const messages = useMemo(() => hub<unknown>(), [])
  const transport = useRef<Transport | null>(null)
  const wasConnected = useRef(false)
  const lastMsg = useRef<{ msg: unknown } | null>(null)

  useEffect(() => {
    let done = false
    // eventos que chegam depois do cleanup (o peer antigo fechando) não podem mexer no status
    let stale = false
    const retry = (ms: number) => {
      if (done) return
      done = true
      setTimeout(() => setAttempt((a) => a + 1), ms)
    }
    const t = connectToHost(code, (err) => {
      if (stale) return
      if (err === 'not-found') {
        // a TV só mostra o código depois de registrá-lo, então "não existe" é definitivo
        setStatus(wasConnected.current ? 'tv-gone' : 'not-found')
        done = true
        return
      }
      setStatus(wasConnected.current ? 'reconnecting' : 'connecting')
      retry(2000)
    })
    transport.current = t
    // conexão que fica pendurada sem resposta: tenta de novo
    const stuck = setTimeout(() => {
      if (done) return
      setStatus(wasConnected.current ? 'reconnecting' : 'connecting')
      retry(0)
    }, 10000)
    t.onConnect(() => t.send({ t: 'hello', clientId: clientId() } satisfies Envelope))
    t.onMessage((data) => {
      const env = parseEnvelope(data)
      if (!env || stale) return
      if (env.t === 'welcome') {
        clearTimeout(stuck)
        wasConnected.current = true
        setStatus('connected')
      } else if (env.t === 'busy') {
        clearTimeout(stuck)
        done = true
        setStatus('busy')
      } else if (env.t === 'game') {
        lastMsg.current = { msg: env.msg }
        messages.emit(env.msg)
      }
    })
    t.onDisconnect(() => {
      if (stale || done) return
      setStatus('reconnecting')
      retry(1000)
    })
    // voltou pro app depois de bloquear a tela: se caiu, reconecta na hora;
    // se parece conectado, se apresenta de novo e a TV reenvia o estado
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || done) return
      if (statusRef.current === 'connected') t.send({ t: 'hello', clientId: clientId() } satisfies Envelope)
      else retry(0)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      done = true
      stale = true
      clearTimeout(stuck)
      document.removeEventListener('visibilitychange', onVisible)
      t.close()
    }
  }, [code, attempt, messages])

  const link = useMemo<ControllerLink>(
    () => ({
      send: (msg) => void transport.current?.send({ t: 'game', msg } satisfies Envelope),
      // a tela do jogo pode montar depois que a TV já mandou o estado: entrega a última mensagem na hora
      onMessage: (cb) => {
        if (lastMsg.current) cb(lastMsg.current.msg)
        return messages.on(cb)
      },
    }),
    [messages],
  )

  const tryAgain = () => {
    setStatus(wasConnected.current ? 'reconnecting' : 'connecting')
    setAttempt((a) => a + 1)
  }

  return { status, link, tryAgain }
}
