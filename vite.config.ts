import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { site } from './src/data/site.ts'

export default defineConfig({
  plugins: [
    react(),
    // the app name comes from src/data/site.ts, so renaming the app is a one-line change
    {
      name: 'app-name',
      transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', site.appName).replaceAll('%APP_SHORT%', site.shortName).replaceAll('%APP_TAGLINE%', site.tagline).replaceAll('%APP_URL%', site.url).replaceAll('%SHARE_TITLE%', site.shareTitle).replaceAll('%SEARCH_TITLE%', site.searchTitle),
    },
    tailwindcss(),
    // installable on phones: home-screen icon, full screen, works offline
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: site.appName,
        short_name: site.shortName,
        description: site.tagline,
        start_url: '/today',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f7f3ec',
        theme_color: '#f7f3ec',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: 'index.html',
        // reminder notifications (see public/push-sw.js)
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,webmanifest}'],
        // the link-preview picture is for other apps, not for offline use
        globIgnores: ['og.png'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } },
          },
        ],
      },
    }),
  ],
})
