import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      buffer: "buffer",
      stream: "stream-browserify",
      util: "util",
    },
  },
  define: {
    global: 'window',
    'process.env': {},
  },
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      clientPort: 5173,
    },
  },
  optimizeDeps: {
    include: ['util', 'simple-peer', 'readable-stream', 'process', 'buffer'],
  },
})
