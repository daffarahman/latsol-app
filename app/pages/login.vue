<script setup lang="ts">
import { loginProvider } from '~/utils/login-providers'

useHead({ title: 'Login' })

const route = useRoute()
const returnPath = computed(() => {
  const path = route.query.lanjut
  return path === '/latihan' || path === '/profil' ? path : '/'
})
const returnToCredits = computed(() => route.query.kredit === '1' && returnPath.value !== '/profil')
const returnURL = computed(() => returnToCredits.value ? `${returnPath.value}?kredit=1` : returnPath.value)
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
  if (returnToCredits.value) query.set('kredit', '1')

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
          class="provider-button"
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
        <button class="button button--secondary" type="button" :disabled="status === 'pending'" @click="refresh()">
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

.provider-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
  min-height: 3rem;
  padding: 0.625rem 1rem;
  border-radius: 0.5rem;
  background: var(--provider-color, var(--ink));
  color: var(--sheet);
  font-size: 0.9375rem;
  font-weight: 600;
  transition: background-color 140ms ease-out;
}

.provider-button img { flex: none; filter: invert(1); }
.provider-button:hover:not(:disabled) { background: color-mix(in srgb, var(--provider-color, var(--ink)), black 12%); }
.provider-button:disabled { opacity: 0.7; }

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

.provider-button:focus-visible,
.login-back:focus-visible {
  outline: 2px solid var(--blue);
  outline-offset: 3px;
}

@media (max-width: 640px) {
  .login-page { padding-block-start: 2rem; }
  .login-sheet h1 { font-size: 1.5rem; }
}

@media (prefers-reduced-motion: reduce) {
  .provider-button { transition: none; }
}
</style>
