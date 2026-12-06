import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// /api is the app backend (platform/src/app_server). Locally: run it on :8000 with a Databricks profile.
export default defineConfig({
  plugins: [react()],
  server: { port: 5273, proxy: { '/api': 'http://localhost:8000' } },
})
