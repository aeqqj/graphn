import { createRoot } from 'react-dom/client'
import App from './app/App'
import { StartupIntro } from './branding/StartupIntro'
import './index.css'
import './styles/dropdowns.css'

createRoot(document.getElementById('root')!).render(<><App /><StartupIntro /></>)
