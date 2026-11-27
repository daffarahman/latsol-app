<script setup lang="ts">
import { Coins } from '@lucide/vue'
import brandLogo from '~/assets/images/latsol.svg?url'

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
      <NuxtLink class="brand-link" to="/" aria-label="Latsol, halaman latihan">
        <img :src="brandLogo" alt="" width="56" height="56">
      </NuxtLink>
      <div v-if="route.path !== '/login'" class="header-actions">
        <button
          v-if="credits !== undefined"
          ref="wallet"
          class="button button--coin wallet"
          type="button"
          aria-haspopup="dialog"
          aria-controls="credit-dialog"
          :aria-label="`Saldo ${credits} koin, tukar kode`"
          :disabled="creditsBusy"
          @click="emit('openCredits')"
        >
          <Coins :size="16" aria-hidden="true" />
          <span>{{ credits }} koin</span>
        </button>
        <AccountMenu v-if="account && account.name !== null" :name="account.name" :image="account.image" />
        <NuxtLink v-else class="button login-link" :to="loginLocation">Login</NuxtLink>
      </div>
    </div>
    <p v-if="account?.sessionReplaced" class="shell session-notice" role="status" lang="id">
      Anda telah login di perangkat lain.
    </p>
  </header>
</template>

<style scoped>
.brand-link { flex: none; border-radius: 0.5rem; }
.brand-link img { display: block; width: clamp(3rem, 6vw, 3.5rem); height: auto; }

.header-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.625rem;
  min-width: 0;
}

.login-link { min-height: 2.75rem; }
.wallet {
  gap: 0.375rem;
  min-height: 2.75rem;
  padding-inline: 0.75rem;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.wallet svg { flex: none; }

.session-notice {
  margin-block: 0 0.5rem;
  padding-inline-start: 0.625rem;
  border-inline-start: 3px solid var(--yellow);
  color: var(--ink);
  font-size: 0.875rem;
}
</style>
