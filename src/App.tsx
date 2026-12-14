import { StickmanTest } from './pages/StickmanTest'
import { TvPage } from './pages/TvPage'
import { ControllerPage } from './pages/ControllerPage'

// Três telas, sem biblioteca de rotas: / é a TV, /controle é o celular, /teste-boneco é o laboratório do boneco.
export default function App() {
  const path = location.pathname.replace(/\/+$/, '')
  if (path === '/controle') return <ControllerPage />
  if (path === '/teste-boneco') return <StickmanTest />
  return <TvPage />
}
