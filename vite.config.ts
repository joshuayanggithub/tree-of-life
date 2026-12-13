import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// The port is fixed. The browser keeps the saved trees for one address and one
// port, thus a different port would hide them.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  test: { include: ['src/**/*.test.ts'] },
})
