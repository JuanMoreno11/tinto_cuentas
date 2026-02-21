import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The proxy sends all /api/... requests to the FastAPI backend at port 8000.
// This avoids CORS issues in dev and means the frontend never hardcodes the backend URL.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
