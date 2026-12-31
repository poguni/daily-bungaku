import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { App } from './app/App.tsx'
import { AuthGate } from './app/AuthGate.tsx'
import './styles/themes.css'
import './styles/app.css'

// 글꼴 목록이 커서 첫 화면을 막지 않도록 따로 불러온다. 실패하면 기기 글꼴로 보인다.
import('./styles/fonts.ts').catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AuthGate>
        <App />
      </AuthGate>
    </HashRouter>
  </StrictMode>,
)
