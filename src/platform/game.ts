import type { ComponentType } from 'react'
import type { ControllerLink, HostLink } from './connection'

/** Tudo que a plataforma precisa saber de um jogo. A conexão chega pronta pelo link. */
export type GameModule = {
  id: string
  title: string
  /** tela da TV: dona do estado do jogo */
  Tv: ComponentType<{ link: HostLink }>
  /** tela do celular: manda ações e desenha o estado que a TV envia */
  Controller: ComponentType<{ link: ControllerLink }>
}
