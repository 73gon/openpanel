import { defineConfig } from 'vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { lichtIcons } from './vite/licht-icons'
import { openpanelTheme } from './vite/openpanel-theme'

// The OpenPanel server the dev server proxies /api to.
const apiTarget = process.env.OPENPANEL_API_TARGET ?? 'http://localhost:3001'

const config = defineConfig({
  plugins: [
    TanStackRouterVite({ target: 'react', autoCodeSplitting: true }),
    viteTsConfigPaths({
      projects: ['./tsconfig.json'],
    }),
    tailwindcss(),
    viteReact(),
    // zon/ui's components draw Licht Icons, as the app's own code does.
    lichtIcons(),
    // OpenPanel's colours and design (src/theme), as virtual:openpanel-theme.css.
    openpanelTheme(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo-dark.png', 'favicon.svg', 'theme.js'],
      manifest: {
        short_name: 'OpenPanel',
        name: 'OpenPanel — Manga Reader',
        icons: [
          {
            src: 'logo-dark.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
        start_url: '.',
        display: 'standalone',
        // OpenPanel's warm dark ground (src/theme), oklch(0.07 0.022 75).
        theme_color: '#030100',
        background_color: '#030100',
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        // The Licht faces are left out: the build lists all 52 cuts, and a page uses four or five,
        // which the runtime cache below keeps as they are first used.
        globPatterns: ['**/*.{js,css,html,ico,svg}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Pages at a versioned address never change, so the last few hundred read are kept
            // for reading again, also without a connection. (A RegExp is tested against the
            // whole URL, scheme and host included, so this matches on the path.)
            urlPattern: ({ url }) =>
              /^\/api\/books\/[^/]+\/pages\//.test(url.pathname) &&
              url.searchParams.has('v'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'page-images',
              expiration: { maxEntries: 300, maxAgeSeconds: 86400 * 30 },
            },
          },
          {
            // Covers with a version, likewise: one per book or series and version.
            urlPattern: ({ url }) =>
              /^\/api\/(books|series)\/[^/]+\/thumbnail$/.test(url.pathname) &&
              url.searchParams.has('v'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'covers',
              expiration: { maxEntries: 1000, maxAgeSeconds: 86400 * 30 },
            },
          },
          {
            // The faces carry a hash in their name, so a cached one never goes stale.
            urlPattern: ({ url }) => /^\/assets\/.+\.woff2$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'licht-fonts',
              expiration: { maxEntries: 30, maxAgeSeconds: 86400 * 365 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: ['es2020', 'chrome87', 'safari14', 'firefox78', 'edge88'],
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@tanstack/react-router/'))
            return 'router'
          // The chart kit stays out: with it would come Recharts, which only the stats page needs.
          if (
            (id.includes('/node_modules/@zonsh/ui/') &&
              !id.includes('/components/chart')) ||
            id.includes('/node_modules/@base-ui/')
          )
            return 'ui-vendor'
        },
      },
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: [],
  },
})

export default config
