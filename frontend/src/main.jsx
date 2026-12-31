import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BACKEND_URL } from './config.js'

// The free server sleeps when nobody is using it, and takes a while to wake up.
// Wake it now, so it is ready by the time the visitor opens a simulation.
fetch(`${BACKEND_URL}/health`).catch(() => {})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
