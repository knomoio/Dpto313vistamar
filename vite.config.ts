import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] || loadEnv(mode, '.', 'VITE_').VITE_REPO
  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/node_modules/@firebase/firestore/')) return 'firestore'
            if (id.includes('/node_modules/@firebase/')) return 'firebase'
          },
        },
      },
    },
    plugins: [react()],
    base: repo ? `/${repo}/` : '/',
  }
})
