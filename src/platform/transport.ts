// Camada de transporte: o jogo só conhece estas interfaces. Hoje é PeerJS (WebRTC);
// para trocar por Ably ou outro, basta escrever outro createHost/connectToHost.
import Peer, { type DataConnection } from 'peerjs'

export interface Transport {
  send(data: unknown): void
  onMessage(cb: (data: unknown) => void): () => void
  onConnect(cb: () => void): () => void
  onDisconnect(cb: () => void): () => void
  close(): void
}

export interface HostTransport {
  code: string
  /** cada celular que chega vira um Transport próprio */
  onConnection(cb: (t: Transport) => void): () => void
  close(): void
}

export type ConnectError = 'not-found' | 'network'

const PEER_PREFIX = 'jogos-familia-v1-'
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ' // sem I e O, que confundem com 1 e 0

export function randomCode(): string {
  return Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('')
}

export function isValidCode(code: string): boolean {
  return new RegExp(`^[${CODE_LETTERS}]{4}$`).test(code)
}

function emitter<T extends unknown[]>() {
  const subs = new Set<(...args: T) => void>()
  return {
    on(cb: (...args: T) => void) {
      subs.add(cb)
      return () => void subs.delete(cb)
    },
    emit: (...args: T) => subs.forEach((cb) => cb(...args)),
  }
}

function wrap(conn: DataConnection): Transport {
  const message = emitter<[unknown]>()
  const connect = emitter<[]>()
  const disconnect = emitter<[]>()
  conn.on('data', (d) => message.emit(d))
  conn.on('open', () => connect.emit())
  conn.on('close', () => disconnect.emit())
  conn.on('error', () => disconnect.emit())
  return {
    send: (data) => {
      if (conn.open) void conn.send(data)
    },
    onMessage: message.on,
    onConnect: (cb) => {
      if (conn.open) queueMicrotask(cb)
      return connect.on(cb)
    },
    onDisconnect: disconnect.on,
    close: () => conn.close(),
  }
}

/** TV: registra o código no servidor de sinalização. Se o código já existir, sorteia outro. */
export function createHost(tries = 5): Promise<HostTransport> {
  return new Promise((resolve, reject) => {
    const code = randomCode()
    const peer = new Peer(PEER_PREFIX + code)
    const connection = emitter<[Transport]>()
    let opened = false
    // TV recarregou/fechou: libera o código na hora, para o celular saber logo que ele sumiu
    const bye = () => peer.destroy()
    window.addEventListener('pagehide', bye)
    peer.on('open', () => {
      opened = true
      resolve({
        code,
        onConnection: connection.on,
        close: () => {
          window.removeEventListener('pagehide', bye)
          peer.destroy()
        },
      })
    })
    peer.on('connection', (conn) => connection.emit(wrap(conn)))
    // perdeu o servidor de sinalização (Wi-Fi piscou): volta com o mesmo código
    peer.on('disconnected', () => {
      if (!peer.destroyed) setTimeout(() => !peer.destroyed && peer.reconnect(), 1500)
    })
    peer.on('error', (err) => {
      if (opened) return
      window.removeEventListener('pagehide', bye)
      peer.destroy()
      if (err.type === 'unavailable-id' && tries > 1) createHost(tries - 1).then(resolve, reject)
      else reject(err)
    })
  })
}

/** Celular: conecta na TV pelo código. Chama onError se a TV não existir ou a rede falhar. */
export function connectToHost(code: string, onError: (e: ConnectError) => void): Transport {
  const peer = new Peer()
  const message = emitter<[unknown]>()
  const connect = emitter<[]>()
  const disconnect = emitter<[]>()
  let inner: Transport | null = null
  let failed = false
  let open = false
  const fail = (e: ConnectError) => {
    if (failed) return
    failed = true
    onError(e)
  }
  peer.on('open', () => {
    const conn = peer.connect(PEER_PREFIX + code, { reliable: true })
    inner = wrap(conn)
    inner.onMessage(message.emit)
    inner.onConnect(() => {
      open = true
      connect.emit()
    })
    inner.onDisconnect(() => {
      open = false
      disconnect.emit()
    })
  })
  peer.on('error', (err) => fail(err.type === 'peer-unavailable' ? 'not-found' : 'network'))
  // só é falha se ainda não abriu o canal; depois de aberto, o canal WebRTC segue sem o servidor
  peer.on('disconnected', () => !open && fail('network'))
  return {
    send: (d) => inner?.send(d),
    onMessage: message.on,
    onConnect: connect.on,
    onDisconnect: disconnect.on,
    close: () => peer.destroy(),
  }
}
