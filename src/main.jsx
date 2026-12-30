import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ui/ErrorBoundary.jsx'
import ServerGate from './components/ServerGate.jsx'
import EngineStatus from './components/EngineStatus.jsx'
import TaskProgress from './components/TaskProgress.jsx'
import { keepAwake, wake } from './lib/engine'

// Start waking the assistant the moment the page opens, alongside the server.
wake().catch(() => {})
keepAwake()

createRoot(document.getElementById('root')).render(
  <StrictMode>
      <BrowserRouter>
        <ServerGate>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
          <EngineStatus />
          <TaskProgress />
        </ServerGate>
      </BrowserRouter>
  </StrictMode>,
)