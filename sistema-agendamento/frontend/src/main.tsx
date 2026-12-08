import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { fixPwaViewport } from './lib/fixPwaViewport'
import { registerAppServiceWorker } from './lib/registerPwa'
import './index.css'

fixPwaViewport()
registerAppServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
