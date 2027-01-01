import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { App } from './App.tsx'
import { MemberContext } from './memberContext.ts'

test.each([
  ['/', '오늘의 한 쪽', '홈'],
  ['/library', '<h1>서재</h1>', '서재'],
  ['/review', '<h1>복습</h1>', '복습'],
  ['/settings', '<h1>설정</h1>', '설정'],
])('%s 화면과 현재 메뉴를 보여 준다', (path, content, menu) => {
  const html = renderToString(
    <MemoryRouter initialEntries={[path]}>
      <MemberContext value={{ userId: 'me', email: 'me@example.com', role: 'admin' }}>
        <App />
      </MemberContext>
    </MemoryRouter>,
  )
  expect(html).toContain(content)
  const current = html.match(/<a[^>]*aria-current="page"[^>]*>.*?<\/a>/g)
  expect(current).toHaveLength(1)
  expect(current![0]).toContain(`<span>${menu}</span>`)
})

test.each([
  ['admin', true],
  ['member', false],
] as const)('%s의 설정 화면에 작품 관리가 보이는지', (role, shown) => {
  const html = renderToString(
    <MemoryRouter initialEntries={['/settings']}>
      <MemberContext value={{ userId: 'me', email: 'me@example.com', role }}>
        <App />
      </MemberContext>
    </MemoryRouter>,
  )
  expect(html.includes('href="/admin"')).toBe(shown)
})
