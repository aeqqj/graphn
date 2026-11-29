import { createRoot } from 'react-dom/client'
import App from './app/App'
import { shouldPlayStartupIntro, StartupIntro } from './branding/StartupIntro'
import './index.css'

const playIntro = shouldPlayStartupIntro()
createRoot(document.getElementById('root')!).render(<><App />{playIntro && <StartupIntro />}</>)
