import { defineConfig } from '@playwright/test'

// The browser test: the built site, served as Vercel would serve it, opened
// in Chrome as a first visit. The CI runners have no GPU, so WebGL runs in
// software (SwiftShader) — slow, which is why the timeouts are long, and why
// nothing here measures time. See docs/pipeline.md.
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.js',
  timeout: 240_000,
  expect: { timeout: 30_000 },
  retries: 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'chrome',
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  // SITE_DIR is the folder to serve: dist locally, and in CI the static files
  // of .vercel/output, the ones staging and production get.
  webServer: {
    command: `npx vite preview --port 4173 --strictPort --outDir ${process.env.SITE_DIR ?? 'dist'}`,
    url: 'http://localhost:4173/classic.html',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
