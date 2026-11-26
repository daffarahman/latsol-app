<script setup lang="ts">
import { Check } from '@lucide/vue'
import { loginProvider } from '~/utils/login-providers'

const props = defineProps<{ providers: { id: string, enabled: boolean, linked: boolean }[] }>()
const emit = defineEmits<{ unauthorized: [] }>()
const route = useRoute()
const pending = ref<string>()
const error = ref('')
const providers = computed(() => props.providers.map(provider => ({ ...provider, ...loginProvider(provider.id) })))
const connectionMessage = computed(() => {
  if (pending.value || error.value) return ''
  const provider = providers.value.find(item => item.id === route.query.terhubung && item.linked)
  return provider ? `${provider.title} berhasil dihubungkan.` : ''
})
const connectionError = computed(() => {
  if (error.value) return error.value
  if (pending.value || route.query.koneksi !== 'gagal') return ''
  return route.query.error === 'account_already_linked_to_different_user'
    ? 'Metode login ini sudah terhubung ke akun Latsol lain.'
    : 'Metode login belum terhubung. Coba lagi.'
})

function clearPending() {
  pending.value = undefined
}

onMounted(() => window.addEventListener('pageshow', clearPending))
onUnmounted(() => window.removeEventListener('pageshow', clearPending))

async function connect(id: string) {
  if (pending.value) return
  pending.value = id
  error.value = ''

  try {
    const query = new URLSearchParams({ bagian: 'login', terhubung: id })
    const { url } = await $fetch<{ url: string }>('/api/auth/link-social', {
      method: 'POST',
      body: {
        provider: id,
        callbackURL: `/profil?${query}`,
        errorCallbackURL: '/profil?bagian=login&koneksi=gagal',
        disableRedirect: true,
      },
    })
    window.location.assign(url)
  } catch (failure) {
    clearPending()
    if ((failure as { statusCode?: number }).statusCode === 401) emit('unauthorized')
    else error.value = 'Metode login belum terhubung. Coba lagi.'
  }
}
</script>

<template>
  <section aria-labelledby="settings-panel-title">
    <h2 id="settings-panel-title" tabindex="-1">Metode login</h2>
    <p class="settings-description">Hubungkan metode lain untuk masuk ke akun dan melanjutkan latihan yang sama.</p>

    <ul v-if="providers.length" class="settings-providers">
      <li v-for="provider in providers" :key="provider.id" class="settings-provider">
        <img v-if="provider.logo" :src="provider.logo" alt="" width="20" height="20">
        <div class="provider-details">
          <span>{{ provider.title }}</span>
          <p class="settings-muted">
            {{ provider.linked ? (provider.enabled ? 'Terhubung' : 'Terhubung · Login nonaktif') : 'Belum terhubung' }}
          </p>
        </div>
        <Check v-if="provider.linked && provider.enabled" class="provider-check" :size="19" aria-hidden="true" />
        <button
          v-else-if="provider.enabled && !provider.linked"
          class="button settings-button"
          type="button"
          :aria-label="`Hubungkan ${provider.title}`"
          :aria-busy="pending === provider.id"
          :disabled="!!pending"
          @click="connect(provider.id)"
        >
          {{ pending === provider.id ? 'Membuka…' : 'Hubungkan' }}
        </button>
      </li>
    </ul>
    <p v-else class="settings-muted">Belum ada metode login yang tersedia.</p>
    <p v-if="connectionError" class="action-error" role="alert">{{ connectionError }}</p>
    <p v-else-if="connectionMessage" class="settings-feedback" role="status">{{ connectionMessage }}</p>
  </section>
</template>

<style scoped>
.settings-providers { margin: 1.5rem 0 0; padding: 0; list-style: none; }

.settings-provider {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 4.75rem;
  padding-block: 0.75rem;
  border-block-start: 1px solid var(--settings-line);
}

.settings-provider img { flex: none; }
.provider-details { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.provider-details span { font-size: 0.9375rem; font-weight: 600; }
.provider-details p { margin: 0.125rem 0 0; }
.provider-check { flex: none; margin-inline: 0.75rem; color: var(--blue-deep); }
</style>
