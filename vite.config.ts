import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  // 开发时保持根路径，避免破坏 HMR；打包产物改成相对路径，
  // 这样 dist 放在任意目录、用任意静态服务器打开都不会 404。
  base: command === 'build' ? './' : '/',
  plugins: [react()],
}))
