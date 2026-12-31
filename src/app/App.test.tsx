import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from './App.tsx'

test('앱 이름을 보여 준다', () => {
  expect(renderToString(<App />)).toContain('하루한쪽 일본문학')
})
