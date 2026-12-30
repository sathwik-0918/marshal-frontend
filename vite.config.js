import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // While developing, /api goes to the local server, so the sign-in cookie works as it does online.
  server: { proxy: { '/api': 'http://localhost:5000' } },
})