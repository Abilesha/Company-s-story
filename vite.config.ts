import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'

// `npm run build` makes the published site. `npm run build:preview` makes one self-contained HTML file.
// The published site lives under the repository name, so its files must be asked for from there.
const SITE_PATH = '/Company-s-story/'

export default defineConfig(({ mode, command, isPreview }) => ({
  base: mode === 'preview-file' ? './' : command === 'build' || isPreview ? SITE_PATH : '/',
  plugins: [react(), ...(mode === 'preview-file' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'preview-file' ? 'dist-preview' : 'dist' },
  test: { environment: 'jsdom', setupFiles: './tests/setup.ts', include: ['tests/**/*.test.{ts,tsx}'] },
}))
