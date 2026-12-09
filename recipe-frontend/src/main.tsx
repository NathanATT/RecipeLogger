import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorProvider } from './context/ErrorProvider'; 
import { isDemoMode, enableDemoMode } from './demo/demoAdapter';
import './index.css'
import './App.css'
import './styles/forms.css'

if (isDemoMode) {
  enableDemoMode();
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorProvider> 
      <App />
    </ErrorProvider>
  </React.StrictMode>,
)