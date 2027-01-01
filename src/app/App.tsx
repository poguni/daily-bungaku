import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { NavRail } from '../components/NavRail.tsx'
import { HomePage } from '../features/home/HomePage.tsx'
import { LibraryPage } from '../features/library/LibraryPage.tsx'
import { DonePage } from '../features/reader/DonePage.tsx'
import { ReaderPage } from '../features/reader/ReaderPage.tsx'
import { ReviewPage } from '../features/review/ReviewPage.tsx'
import { SettingsPage } from '../features/settings/SettingsPage.tsx'

function Layout() {
  const { pathname } = useLocation()
  return (
    <div className={pathname.startsWith('/reader') ? 'app reading' : 'app'}>
      <NavRail />
      {/* 화면을 옮기면 스크롤이 맨 위에서 시작하도록 key를 준다 */}
      <main className="main" key={pathname}>
        <Outlet />
      </main>
    </div>
  )
}

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="library" element={<LibraryPage />} />
        <Route path="reader/:workId/:episodeNo?" element={<ReaderPage />} />
        <Route path="reader/:workId/:episodeNo/done" element={<DonePage />} />
        <Route path="review" element={<ReviewPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
