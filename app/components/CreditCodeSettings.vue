<script setup lang="ts">
import { maxDeveloperCreditGrant } from '#shared/account'
import { creditCodeListLimit, defaultCodeCredits } from '#shared/credits'

const emit = defineEmits<{ unauthorized: [] }>()
const { data: codes, status, error: loadError, refresh } = await useFetch('/api/account/credit-codes')
const amount = ref<number | ''>(defaultCodeCredits)
const generating = ref(false)
const error = ref('')
const message = ref('')
const copiedCode = ref('')
const validAmount = computed(() => typeof amount.value === 'number' && Number.isInteger(amount.value) &&
  amount.value >= 1 && amount.value <= maxDeveloperCreditGrant)

watch(() => loadError.value?.statusCode, code => { if (code === 401) emit('unauthorized') })

async function generate() {
  if (!validAmount.value || generating.value || status.value === 'pending') return
  generating.value = true
  copiedCode.value = ''
  message.value = ''
  error.value = ''

  try {
    const created = await $fetch('/api/account/credit-codes', {
      method: 'POST', body: { credits: amount.value }, timeout: 10_000,
    })
    codes.value = [created, ...(codes.value ?? [])].slice(0, creditCodeListLimit)
    message.value = `Kode baru untuk ${created.credits} kredit siap dibagikan.`
  } catch (failure) {
    if ((failure as { statusCode?: number }).statusCode === 401) emit('unauthorized')
    else {
      error.value = 'Pembuatan kode belum terkonfirmasi. Periksa daftar kode terbaru.'
      await refresh()
    }
  } finally {
    generating.value = false
  }
}

async function copy(code: string) {
  message.value = ''
  copiedCode.value = ''
  try {
    await navigator.clipboard.writeText(code)
    copiedCode.value = code
    message.value = 'Kode disalin.'
  } catch {
    message.value = 'Pilih teks kode untuk menyalinnya.'
  }
}
</script>

<template>
  <div class="code-settings">
    <p class="settings-muted">Buat kode unik sekali pakai untuk dibagikan.</p>
    <form class="code-settings-form" @submit.prevent="generate">
      <div>
        <label for="code-credit-amount">Kredit per kode</label>
        <input
          id="code-credit-amount"
          v-model.number="amount"
          class="settings-input"
          type="number"
          inputmode="numeric"
          min="1"
          :max="maxDeveloperCreditGrant"
          step="1"
          required
          :disabled="generating"
        >
      </div>
      <button class="button settings-button settings-button--primary" type="submit" :disabled="generating || !validAmount || status === 'pending'">
        {{ generating ? 'Membuat…' : 'Buat kode' }}
      </button>
    </form>
    <p v-if="error" class="action-error" role="alert">{{ error }}</p>
    <p class="settings-feedback" role="status">{{ message }}</p>

    <div class="code-list-heading">
      <h4>Kode terbaru</h4>
      <button class="code-list-refresh" type="button" :disabled="generating || status === 'pending'" @click="refresh()">Muat ulang daftar</button>
    </div>
    <p v-if="loadError" class="action-error" role="alert">Daftar kode belum bisa dimuat.</p>
    <ul v-else-if="codes?.length" class="code-list">
      <li v-for="item in codes" :key="item.code" class="code-list-row">
        <div>
          <code>{{ item.code }}</code>
          <p class="settings-muted">{{ item.credits }} kredit · {{ item.redeemed ? 'Sudah ditukar' : 'Siap dibagikan' }}</p>
        </div>
        <button
          v-if="!item.redeemed"
          class="button settings-button"
          type="button"
          :aria-label="`Salin kode ${item.code}`"
          @click="copy(item.code)"
        >
          {{ copiedCode === item.code ? 'Disalin' : 'Salin' }}
        </button>
      </li>
    </ul>
    <p v-else class="settings-muted">{{ status === 'pending' ? 'Memuat daftar kode…' : 'Belum ada kode yang dibuat.' }}</p>
    <p v-if="codes?.length === creditCodeListLimit" class="settings-muted">Menampilkan {{ creditCodeListLimit }} kode terakhir.</p>
  </div>
</template>

<style scoped>
.code-settings h4 { margin: 0; font-size: 0.875rem; font-weight: 600; }
.code-settings p { margin-block: 0.25rem 0; }
.code-settings .settings-feedback:empty { margin: 0; }
.code-settings-form { display: flex; flex-wrap: wrap; align-items: end; gap: 0.5rem; margin-top: 0.875rem; }
.code-settings-form > div { display: grid; gap: 0.25rem; justify-items: start; }
.code-settings-form label { font-size: 0.8125rem; font-weight: 600; }
.code-settings-form input { width: 6.25rem; font-variant-numeric: tabular-nums; }
.code-list-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; margin-top: 0.75rem; }
.code-list-refresh { min-height: 2.75rem; padding-inline: 0.375rem; border-radius: 0.5rem; color: var(--blue-deep); font-size: 0.8125rem; }
.code-list-refresh:hover:not(:disabled) { background: var(--paper); }
.code-list-refresh:disabled { color: var(--muted-ink); }
.code-list { margin: 0; padding: 0; list-style: none; }
.code-list-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; padding-block: 0.625rem; border-block-start: 1px solid var(--settings-line); }
.code-list-row code { font-size: 0.875rem; font-weight: 600; user-select: all; }
</style>
