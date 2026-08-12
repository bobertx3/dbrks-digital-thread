import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5273,
    // The mock JSON fixtures live in ../mock, outside the app root. Allow Vite
    // to serve from the repo root so the loader can import them directly in dev.
    fs: { allow: ['..'] },
  },
})
