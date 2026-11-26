<script setup lang="ts">
import { Plus } from '@lucide/vue'

defineProps<{ credits?: number, creditsBusy?: boolean }>()
const emit = defineEmits<{ openCredits: [] }>()
const wallet = ref<HTMLButtonElement>()
defineExpose({ focusCredits: () => wallet.value?.focus() })

const route = useRoute()
const { data: account, refresh } = await useFetch('/api/account', { key: 'current-account' })
const loginLocation = computed(() => route.path === '/latihan'
  ? { path: '/login', query: { lanjut: '/latihan' } }
  : '/login')

function checkAccount() {
  if (!document.hidden) void refresh({ dedupe: 'defer' })
}

onMounted(() => {
  window.addEventListener('focus', checkAccount)
  document.addEventListener('visibilitychange', checkAccount)
})

onUnmounted(() => {
  window.removeEventListener('focus', checkAccount)
  document.removeEventListener('visibilitychange', checkAccount)
})
</script>

<template>
  <header class="app-header">
    <div class="shell header-inner">
      <a class="skip-link" href="#isi">Langsung ke isi</a>
      <NuxtLink class="wordmark" to="/" aria-label="Latsol, halaman latihan">Latsol</NuxtLink>
      <div v-if="route.path !== '/login'" class="header-actions">
        <button
          v-if="credits !== undefined"
          ref="wallet"
          class="credit-tag wallet"
          type="button"
          aria-haspopup="dialog"
          aria-controls="credit-dialog"
          aria-label="Tukar kode"
          :disabled="creditsBusy"
          @click="emit('openCredits')"
        >
          <span class="wallet-label">Tukar kode</span> <Plus :size="15" aria-hidden="true" />
        </button>
        <span v-if="credits !== undefined" class="credit-balance">{{ credits }} kredit</span>
        <AccountMenu v-if="account && account.name !== null" :name="account.name" :image="account.image" />
        <NuxtLink v-else class="button button--secondary login-link" :to="loginLocation">Login</NuxtLink>
      </div>
    </div>
    <p v-if="account?.sessionReplaced" class="shell session-notice" role="status" lang="id">
      Anda telah login di perangkat lain.
    </p>
  </header>
</template>

<style scoped>
.header-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.625rem;
  min-width: 0;
}

.login-link { min-height: 2.75rem; }
.wallet { min-height: 2.75rem; gap: 0.25rem; }
.wallet svg { flex: none; }
.wallet:disabled { opacity: 0.7; }
.credit-balance { font-size: 0.8125rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
@media (hover: hover) {
  .wallet:hover:not(:disabled) { background: #ffca39; }
}
@media (max-width: 390px) {
  .wallet { min-width: 2.75rem; justify-content: center; padding-inline: 0; }
  .wallet-label { display: none; }
}

.session-notice {
  margin-block: 0 0.5rem;
  padding-inline-start: 0.625rem;
  border-inline-start: 3px solid var(--yellow);
  color: var(--ink);
  font-size: 0.875rem;
}
</style>
