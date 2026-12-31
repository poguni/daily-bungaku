import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages 주소: https://poguni.github.io/daily-bungaku/
  base: '/daily-bungaku/',
  plugins: [react()],
})
