import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages 주소: https://poguni.github.io/daily-bungaku/
  base: '/daily-bungaku/',
  plugins: [react()],
  // 작은 글꼴 조각이 CSS 안에 섞여 들어가지 않게 모두 파일로 둔다
  build: { assetsInlineLimit: 0 },
})
