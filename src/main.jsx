import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ClerkProvider } from '@clerk/clerk-react'
import ClerkBridge from './components/auth/ClerkBridge.jsx'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ui/ErrorBoundary.jsx'
import ServerGate from './components/ServerGate.jsx'
import EngineStatus from './components/EngineStatus.jsx'
import TaskProgress from './components/TaskProgress.jsx'
import { keepAwake, wake } from './lib/engine'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
if (!PUBLISHABLE_KEY) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in your .env file')

const CLERK_LOOK = {
  variables: {
    colorPrimary: '#e3a72e', colorTextOnPrimaryBackground: '#14171c', colorBackground: '#1d2129',
    colorText: '#edeff3', colorTextSecondary: '#8b92a0', colorNeutral: '#edeff3',
    colorInputBackground: '#262b35', colorInputText: '#edeff3', borderRadius: '10px',
  },
}

// Start waking the assistant the moment the page opens, alongside the server.
wake().catch(() => {})
keepAwake()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} appearance={CLERK_LOOK} afterSignOutUrl="/">
      <ClerkBridge />
      <BrowserRouter>
        <ServerGate>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
          <EngineStatus />
          <TaskProgress />
        </ServerGate>
      </BrowserRouter>
    </ClerkProvider>
  </StrictMode>,
)