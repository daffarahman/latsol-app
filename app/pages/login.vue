<script setup lang="ts">
import { loginProvider } from '~/utils/login-providers'

useHead({ title: 'Login' })

const route = useRoute()
const returnPath = computed(() => {
  const path = route.query.lanjut
  return path === '/latihan' || path === '/profil' ? path : '/'
})
const returnToCoins = computed(() => (route.query.koin === '1' || route.query.kredit === '1') && returnPath.value !== '/profil')
const returnURL = computed(() => returnToCoins.value ? `${returnPath.value}?koin=1` : returnPath.value)
const { data: account, error, status, refresh } = await useFetch('/api/account', { key: 'current-account' })
if (account.value && account.value.name !== null) await navigateTo(returnURL.value, { replace: true })

const providers = computed(() => (account.value?.providers ?? []).map(loginProvider))
const pending = ref<string>()
const message = ref('')
const errorMessage = computed(() => {
  if (message.value) return message.value
  if (route.query.masuk !== 'gagal' || pending.value) return ''
  return route.query.error === 'account_not_linked'
    ? 'Masuk dengan metode yang sudah terhubung, lalu tambahkan metode ini di Pengaturan.'
    : 'Login belum berhasil. Coba lagi.'
})

function resetPending() {
  pending.value = undefined
}

onMounted(() => window.addEventListener('pageshow', resetPending))
onUnmounted(() => window.removeEventListener('pageshow', resetPending))

async function signIn(provider: string) {
  if (pending.value) return
  pending.value = provider
  message.value = ''
  const callbackURL = returnURL.value
  const query = new URLSearchParams({ masuk: 'gagal', lanjut: returnPath.value })
  if (returnToCoins.value) query.set('koin', '1')

  try {
    const { url } = await $fetch<{ url: string }>('/api/auth/sign-in/social', {
      method: 'POST',
      body: { provider, callbackURL, errorCallbackURL: `/login?${query}`, disableRedirect: true },
    })
    window.location.assign(url)
  } catch {
    resetPending()
    message.value = 'Login belum berhasil. Coba lagi.'
  }
}
</script>

<template>
  <AppHeader />
  <main id="isi" class="shell login-page" tabindex="-1">
    <section class="login-sheet" aria-labelledby="login-title">
      <h1 id="login-title">Login</h1>

      <div v-if="providers.length" class="login-options">
        <p>Pilih cara masuk ke akun Latsol.</p>
        <button
          v-for="provider in providers"
          :key="provider.id"
          class="button provider-button"
          :style="provider.color && { '--provider-color': provider.color }"
          type="button"
          :disabled="!!pending"
          :aria-busy="pending === provider.id"
          @click="signIn(provider.id)"
        >
          <img v-if="provider.logo" :src="provider.logo" alt="" width="20" height="20">
          Login dengan {{ provider.title }}
        </button>
      </div>
      <div v-else-if="error" class="login-options">
        <p role="alert">Opsi login belum bisa dimuat.</p>
        <button class="button" type="button" :disabled="status === 'pending'" @click="refresh()">
          Coba lagi
        </button>
      </div>
      <p v-else>Login sedang tidak tersedia.</p>
      <p v-if="errorMessage" class="action-error" role="alert">{{ errorMessage }}</p>

      <NuxtLink class="login-back" :to="returnPath === '/latihan' ? '/latihan' : '/'">
        {{ returnPath === '/latihan' ? 'Kembali ke latihan' : 'Kembali ke beranda' }}
      </NuxtLink>
    </section>
  </main>
</template>

<style scoped>
.login-page { padding-block: clamp(2rem, 10vh, 6rem) 2rem; }

.login-sheet {
  display: grid;
  gap: 1rem;
  max-width: 27rem;
  margin-inline: auto;
  padding: clamp(1.25rem, 5vw, 2rem);
  border: 1px solid #eaeaea;
  border-radius: 1rem;
  background: var(--sheet);
}

.login-sheet h1 {
  margin: 0;
  font: 600 2rem/1 var(--display);
  letter-spacing: -0.02em;
}

.login-sheet p { margin: 0; }
.login-options { display: grid; gap: 0.75rem; }

.provider-button:not(:disabled) {
  --button-top: color-mix(in srgb, var(--provider-color, #3c3b38) 90%, black);
  --button-bottom: color-mix(in srgb, var(--provider-color, var(--ink)) 75%, black);
  --button-edge: color-mix(in srgb, var(--provider-color, var(--ink)) 55%, black);
  --button-color: var(--sheet);
}

.provider-button img { flex: none; filter: invert(1); }
.provider-button:disabled img { filter: none; opacity: 0.55; }

.login-back {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  min-height: 2.75rem;
  color: var(--muted-ink);
  font-size: 0.875rem;
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

.login-back:hover { color: var(--blue-deep); }

.login-back:focus-visible {
  outline: 2px solid var(--blue);
  outline-offset: 3px;
}

@media (max-width: 640px) {
  .login-page { padding-block-start: 2rem; }
  .login-sheet h1 { font-size: 1.5rem; }
}
</style>
