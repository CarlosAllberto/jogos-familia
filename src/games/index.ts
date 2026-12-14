import { forca } from './forca'

// Para adicionar um jogo: crie src/games/<id>/index.ts exportando um GameModule e coloque aqui.
// shortcut: sem tela de escolha de jogo; a plataforma abre sempre GAMES[0]. Criar o menu quando houver o 2º jogo.
export const GAMES = [forca]
