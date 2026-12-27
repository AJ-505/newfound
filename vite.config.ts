import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

const DAY_OF_CACHE = 'public, max-age=86400'

export default defineConfig(({ command }) => ({
  resolve: { tsconfigPaths: true },
  plugins: [
    tanstackStart(),
    command === 'build'
      ? nitro({
          routeRules: {
            '/**': { headers: { 'x-robots-tag': 'noindex, nofollow' } },
            '/img/**': { headers: { 'cache-control': DAY_OF_CACHE } },
            '/audio/**': { headers: { 'cache-control': DAY_OF_CACHE } },
            '/fonts/**': { headers: { 'cache-control': DAY_OF_CACHE } },
          },
        })
      : undefined,
    tailwindcss(),
    viteReact(),
  ],
}))
