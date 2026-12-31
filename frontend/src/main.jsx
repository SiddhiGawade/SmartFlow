import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BACKEND_URL } from './config.js'

// The free server sleeps when nobody is using it, and takes a while to wake up.
// Wake it now, so it is ready by the time the visitor opens a simulation.
fetch(`${BACKEND_URL}/health`).catch(() => {})

// After an update of the site, a tab that was already open asks for files that no longer
// exist. Reloading gets the new version. Only once, in case something else is wrong.
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('reloaded-at'))
  if (Date.now() - last < 30_000) return
  sessionStorage.setItem('reloaded-at', Date.now())
  event.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
