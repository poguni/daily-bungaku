import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { EmptyState } from '../components/EmptyState.tsx'
import { NavRail } from '../components/NavRail.tsx'
import { HomePage } from '../features/home/HomePage.tsx'
import { LibraryPage } from '../features/library/LibraryPage.tsx'
import { DonePage } from '../features/reader/DonePage.tsx'
import { ReaderPage } from '../features/reader/ReaderPage.tsx'
import { ReviewPage } from '../features/review/ReviewPage.tsx'
import { SettingsPage } from '../features/settings/SettingsPage.tsx'
import { useMember } from './memberContext.ts'

// 읽는 사람의 기기가 관리 화면을 내려받지 않게 따로 불러온다
const AdminPage = lazy(() =>
  import('../features/admin/AdminPage.tsx').catch(() => ({
    default: () => (
      <div className="pg">
        <EmptyState message="관리 화면을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로 고쳐 주세요." to="/settings" action="설정으로" />
      </div>
    ),
  })),
)

function Admin() {
  if (useMember().role !== 'admin') return <Navigate to="/" replace />
  return (
    <Suspense
      fallback={
        <div className="wait">
          <p role="status">불러오는 중입니다.</p>
        </div>
      }
    >
      <AdminPage />
    </Suspense>
  )
}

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
        <Route path="admin/:workId?" element={<Admin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
