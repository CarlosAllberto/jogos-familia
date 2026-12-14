import type { GameModule } from '@/platform/game'
import { TvScreen } from './TvScreen'
import { ControllerScreen } from './ControllerScreen'

export const forca: GameModule = { id: 'forca', title: 'Jogo da Forca', Tv: TvScreen, Controller: ControllerScreen }
