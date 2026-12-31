import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  plugins: [
    tanstackStart({
      pages: [{ path: '/' }, { path: '/cv' }, { path: '/404' }],
      prerender: { enabled: true, crawlLinks: false, failOnError: true },
    }),
    react(),
  ],
  build: { chunkSizeWarningLimit: 1200 },
  fmt: {
    semi: false,
    singleQuote: true,
    printWidth: 100,
    ignorePatterns: ['src/routeTree.gen.ts', 'verify/**', 'pnpm-lock.yaml'],
  },
  lint: {
    ignorePatterns: ['src/routeTree.gen.ts', 'verify/**', 'dist/**'],
    options: { typeAware: true, typeCheck: true },
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
})
