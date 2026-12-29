import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ClerkProvider } from '@clerk/clerk-react'
import './index.css'
import App from './App.jsx'
import ServerGate from './components/ServerGate.jsx'
import EngineStatus from './components/EngineStatus.jsx'
import TaskProgress from './components/TaskProgress.jsx'
import { keepAwake, wake } from './lib/engine'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in your .env file')
}

// Start waking the assistant the moment the page opens, alongside the server.
wake().catch(() => {})
keepAwake()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY}>
      <BrowserRouter>
        <ServerGate>
          <App />
          <EngineStatus />
          <TaskProgress />
        </ServerGate>
      </BrowserRouter>
    </ClerkProvider>
  </StrictMode>,
)