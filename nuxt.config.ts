import { createRequire } from 'node:module'
import tailwindcss from '@tailwindcss/vite'

// libSQL loads the platform binding dynamically, so Nitro cannot trace it from the import.
const requireProject = createRequire(import.meta.url)
const requireClient = createRequire(requireProject.resolve('@libsql/client/node'))
const requireLibsql = createRequire(requireClient.resolve('libsql'))
const { optionalDependencies } = requireLibsql('./package.json') as {
  optionalDependencies: Record<string, string>
}
const installedBindings = Object.keys(optionalDependencies).flatMap((name) => {
  try {
    return [requireLibsql.resolve(name)]
  } catch {
    return []
  }
})

export default defineNuxtConfig({
  compatibilityDate: '2026-11-26',
  devtools: { enabled: false },
  css: [
    '@fontsource-variable/inter',
    '@fontsource/barlow-condensed/600.css',
    'katex/dist/katex.min.css',
    '~/assets/css/main.css',
  ],
  app: {
    head: {
      htmlAttrs: { lang: 'id' },
      titleTemplate: '%s · Latsol',
      meta: [
        { name: 'theme-color', content: '#f7f7f5' },
        { name: 'description', content: 'Latihan soal UTBK Pengetahuan Kuantitatif dengan petunjuk dan pembahasan langkah demi langkah.' },
      ],
    },
  },
  runtimeConfig: {
    databaseUrl: 'file:.data/latsol.db',
    databaseAuthToken: '',
    authBaseUrl: '',
    authSecret: '',
    discordClientId: '',
    discordClientSecret: '',
    googleClientId: '',
    googleClientSecret: '',
  },
  routeRules: {
    '/': { headers: { 'cache-control': 'private, no-store' } },
    '/latihan': { headers: { 'cache-control': 'private, no-store' } },
    '/login': { headers: { 'cache-control': 'private, no-store' } },
    '/profil': { headers: { 'cache-control': 'private, no-store' } },
    '/api/account': { headers: { 'cache-control': 'private, no-store' } },
    '/api/account/**': { headers: { 'cache-control': 'private, no-store' } },
    '/api/auth/**': { headers: { 'cache-control': 'private, no-store' } },
    '/api/practice/**': { headers: { 'cache-control': 'private, no-store' } },
  },
  nitro: { externals: { traceInclude: installedBindings } },
  vite: { plugins: [tailwindcss()] },
})
