import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the demo under /DocuAssist-AI/; local dev stays at /
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  server: {
    port: 3000,
    open: true,
  },
})
