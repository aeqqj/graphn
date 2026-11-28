import { createRoot } from 'react-dom/client'
import App from './App'
import { StartupIntro } from './StartupIntro'
import './index.css'
import './dropdowns.css'

createRoot(document.getElementById('root')!).render(<><App /><StartupIntro /></>)
