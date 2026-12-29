import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const rawBase = process.env.VITE_BASE_PATH?.trim() || '/';
const basePath = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.svg', 'icon-512.svg'],
      manifest: {
        name: 'Founder Life OS',
        short_name: 'Founder OS',
        description: 'Daily habit discipline, skills roadmap, life planner & 3-founder read-only squad.',
        theme_color: '#f6f2e8',
        background_color: '#f6f2e8',
        display: 'standalone',
        start_url: basePath,
        scope: basePath,
        icons: [
          { src: `${basePath}icon-192.svg`, sizes: '192x192', type: 'image/svg+xml' },
          { src: `${basePath}icon-512.svg`, sizes: '512x512', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: `${basePath}index.html`,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
