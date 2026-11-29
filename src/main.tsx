import { createRoot } from 'react-dom/client'
import App from './app/App'
import { StartupIntro } from './branding/StartupIntro'
import './index.css'

createRoot(document.getElementById('root')!).render(<><App /><StartupIntro /></>)
