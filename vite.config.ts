import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/expense-tracker-icon.svg',
        'icons/expense-tracker-icon-1024.png'
      ],
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallbackDenylist: [/^\/api/]
      },
      manifest: {
        name: 'Room Expense Tracker',
        short_name: 'Expense Tracker',
        description: 'Offline-first multi-device shared room & hostel expense manager',
        theme_color: '#14284B',
        background_color: '#14284B',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/icons/expense-tracker-icon-1024.png?v=2',
            sizes: '1024x1024',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/icons/expense-tracker-icon-1024.png?v=2',
            sizes: '1024x1024',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/icons/expense-tracker-icon.svg?v=2',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ]
      }
    })
  ]
});
