<script setup lang="ts">
import { X } from '@lucide/vue'
import { normalizeCreditCode } from '#shared/credits'
import type { CreditAction } from '#shared/practice'

const props = defineProps<{
  credits?: number
  isGuest: boolean
  action?: CreditAction
  cost: number
  spending: boolean
  spendTargetChanged: boolean
  spendError: string
}>()
const emit = defineEmits<{ close: [], redeemed: [balance: number], confirmSpend: [], openWallet: [] }>()
const route = useRoute()
const dialog = ref<HTMLDialogElement>()
const closeButton = ref<HTMLButtonElement>()
const spendButton = ref<HTMLButtonElement>()
const input = ref<HTMLInputElement>()
const doneButton = ref<HTMLButtonElement>()
const code = ref('')
const pending = ref(false)
const error = ref('')
const invalid = ref(false)
const sessionExpired = ref(false)
const result = ref<number>()
const spendCopy = {
  next: { title: 'Lanjut ke soal berikutnya?', confirm: 'Ya, lanjut' },
  skip: { title: 'Lewati soal ini?', confirm: 'Ya, lewati' },
  reveal: { title: 'Buka pembahasan?', confirm: 'Ya, buka pembahasan' },
}
const confirmation = computed(() => props.action ? spendCopy[props.action] : undefined)
const insufficient = computed(() => (props.credits ?? 0) < props.cost)
const busy = computed(() => pending.value || props.spending)
const needsLogin = computed(() => props.isGuest || sessionExpired.value)
const loginLocation = computed(() => ({
  path: '/login', query: { lanjut: route.path === '/latihan' ? '/latihan' : '/', kredit: '1' },
}))

function syncViewport() {
  const viewport = window.visualViewport
  const target = dialog.value
  if (!target || !viewport) return
  target.style.setProperty('--credit-viewport', `${viewport.height}px`)
  target.style.setProperty('--credit-keyboard-inset', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`)
}

function removeViewportListeners() {
  window.visualViewport?.removeEventListener('resize', syncViewport)
  window.visualViewport?.removeEventListener('scroll', syncViewport)
}

function clearError() {
  error.value = ''
  invalid.value = false
}

function show() {
  if (!dialog.value) return
  clearError()
  code.value = ''
  result.value = undefined
  if (dialog.value.open) {
    closeButton.value?.focus()
    return
  }
  syncViewport()
  dialog.value.showModal()
  window.visualViewport?.addEventListener('resize', syncViewport)
  window.visualViewport?.addEventListener('scroll', syncViewport)
}

function dismiss() {
  dialog.value?.close()
}

function close() {
  if (!busy.value) dismiss()
}

function onClose() {
  removeViewportListeners()
  emit('close')
}

watch(() => props.spending, (spending) => {
  if (spending || !dialog.value?.open) return
  if (props.spendTargetChanged && !insufficient.value) closeButton.value?.focus()
  else spendButton.value?.focus()
}, { flush: 'post' })

onBeforeUnmount(removeViewportListeners)
defineExpose({ show, dismiss })

async function redeem() {
  if (pending.value || needsLogin.value) return
  clearError()
  const normalized = normalizeCreditCode(code.value)
  if (!normalized) {
    error.value = 'Masukkan 12 huruf sesuai contoh.'
    invalid.value = true
    input.value?.focus()
    return
  }

  code.value = normalized
  pending.value = true
  try {
    const redemption = await $fetch('/api/account/credits/redeem', {
      method: 'POST', body: { code: normalized }, timeout: 10_000,
    })
    emit('redeemed', redemption.credits)
    result.value = redemption.added
    await nextTick()
    doneButton.value?.focus()
  } catch (failure) {
    const status = (failure as { statusCode?: number }).statusCode
    if (status === 401) {
      sessionExpired.value = true
      return
    }
    invalid.value = status === 400 || status === 404 || status === 409
    error.value = status === 409 ? 'Kode ini sudah digunakan.'
      : status === 400 || status === 404 ? 'Kode tidak ditemukan. Periksa kembali hurufnya.'
        : 'Penukaran belum terkonfirmasi. Coba lagi dengan kode yang sama.'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <dialog
    id="credit-dialog"
    ref="dialog"
    class="credit-dialog"
    aria-labelledby="credit-dialog-title"
    :aria-describedby="confirmation ? 'credit-dialog-balance credit-spend-cost' : undefined"
    @click.self="close"
    @cancel="busy && $event.preventDefault()"
    @close="onClose"
  >
    <div class="credit-dialog-body">
      <header class="credit-dialog-heading">
        <div>
          <h2 id="credit-dialog-title">{{ confirmation?.title ?? 'Tambah kredit' }}</h2>
          <p v-if="credits !== undefined" id="credit-dialog-balance" class="credit-dialog-balance">Saldo <strong>{{ credits }} kredit</strong></p>
        </div>
        <button
          ref="closeButton"
          type="button"
          class="credit-dialog-close"
          :aria-label="confirmation ? 'Tutup konfirmasi kredit' : 'Tutup tambah kredit'"
          :disabled="busy"
          :autofocus="!confirmation"
          @click="close"
        >
          <X :size="22" aria-hidden="true" />
        </button>
      </header>

      <div v-if="confirmation" class="credit-dialog-content">
        <p id="credit-spend-cost">Aksi ini memakai <strong>{{ cost }} kredit</strong>.</p>
        <p v-if="insufficient" class="credit-dialog-shortage" role="status">Saldo kredit tidak cukup.</p>
        <p v-else-if="spendTargetChanged" class="action-error" role="alert">Soal sudah berubah. Tutup konfirmasi ini dan pilih lagi.</p>
        <p v-else-if="spendError" class="action-error" role="alert">{{ spendError }}</p>
        <div class="credit-dialog-spend-actions">
          <button class="button credit-dialog-secondary" type="button" :disabled="busy" autofocus @click="close">Batal</button>
          <button v-if="insufficient" ref="spendButton" class="button credit-dialog-primary" type="button" :disabled="busy" @click="emit('openWallet')">
            Tambah kredit
          </button>
          <button
            v-else
            ref="spendButton"
            class="button credit-dialog-primary"
            :class="{ 'credit-dialog-skip': action === 'skip' }"
            type="button"
            :disabled="busy || spendTargetChanged"
            @click="emit('confirmSpend')"
          >
            {{ spending ? 'Memproses…' : confirmation.confirm }}
          </button>
        </div>
      </div>
      <div v-else-if="needsLogin" class="credit-dialog-content">
        <p>Masuk untuk menukar kode dan menyimpan kredit ke akunmu.</p>
        <NuxtLink class="button credit-dialog-primary" :to="loginLocation">Masuk untuk tukar kode</NuxtLink>
      </div>
      <div v-else-if="result !== undefined" class="credit-dialog-content">
        <p id="redeem-result" class="credit-dialog-success" role="status">
          {{ result ? `${result} kredit berhasil ditambahkan.` : 'Kode ini sudah kamu tukar.' }}
        </p>
        <button ref="doneButton" class="button credit-dialog-primary" type="button" aria-describedby="redeem-result" @click="close">Kembali ke latihan</button>
      </div>
      <form v-else class="credit-dialog-content" @submit.prevent="redeem">
        <label for="redeem-code">Kode redeem</label>
        <input
          id="redeem-code"
          ref="input"
          v-model="code"
          type="text"
          placeholder="ABCD-EFGH-IJKL"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          enterkeyhint="go"
          maxlength="64"
          :readonly="pending"
          :aria-invalid="invalid || undefined"
          :aria-describedby="error ? 'redeem-code-error' : undefined"
          @input="clearError"
        >
        <p v-if="error" id="redeem-code-error" class="action-error" role="alert">{{ error }}</p>
        <button class="button credit-dialog-primary" type="submit" :disabled="pending || !code.trim()">
          {{ pending ? 'Menukar…' : 'Tukar kode' }}
        </button>
      </form>

      <p v-if="!confirmation" class="credit-dialog-purchase">Pembelian kredit belum tersedia.</p>
    </div>
  </dialog>
</template>

<style scoped>
.credit-dialog {
  --credit-dialog-in: 220ms cubic-bezier(0.32, 0.72, 0, 1);
  --credit-dialog-out: 160ms cubic-bezier(0.55, 0, 1, 0.45);
  --credit-dialog-closed: scale(0.97);
  position: fixed;
  width: min(26rem, calc(100% - 2rem));
  max-height: calc(var(--credit-viewport, 100dvh) - 1rem);
  margin: auto;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid #deded8;
  border-radius: 1rem;
  background: var(--sheet);
  color: var(--ink);
  box-shadow: 0 16px 40px #17171625;
  pointer-events: none;
  opacity: 0;
  transform: var(--credit-dialog-closed);
  transition: opacity var(--credit-dialog-out), transform var(--credit-dialog-out), display var(--credit-dialog-out) allow-discrete, overlay var(--credit-dialog-out) allow-discrete;
}

.credit-dialog[open] {
  pointer-events: auto;
  opacity: 1;
  transform: none;
  transition: opacity var(--credit-dialog-in), transform var(--credit-dialog-in);
}

.credit-dialog::backdrop { background: #17171675; opacity: 0; transition: opacity var(--credit-dialog-out), display var(--credit-dialog-out) allow-discrete, overlay var(--credit-dialog-out) allow-discrete; }
.credit-dialog[open]::backdrop { opacity: 1; transition: opacity var(--credit-dialog-in); }
:global(html:has(.credit-dialog[open])) { overflow: hidden; }

@starting-style {
  .credit-dialog[open] { opacity: 0; transform: var(--credit-dialog-closed); }
  .credit-dialog[open]::backdrop { opacity: 0; }
}

.credit-dialog-body { padding: 1.25rem; }
.credit-dialog-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; }
.credit-dialog h2 { margin: 0; font: 600 1.75rem/1.1 var(--display); }
.credit-dialog-balance { margin: 0.3125rem 0 0; font-size: 0.875rem; color: var(--muted-ink); }
.credit-dialog-balance strong { color: var(--ink); font-variant-numeric: tabular-nums; }
.credit-dialog-close { display: grid; place-items: center; width: 2.75rem; min-height: 2.75rem; border-radius: 0.5rem; background: var(--paper); }
.credit-dialog-close:hover { background: #edede9; }
.credit-dialog-close:disabled { color: var(--muted-ink); }
.credit-dialog :is(a, button, input):focus-visible { outline: 2px solid var(--blue-deep); outline-offset: 2px; }

.credit-dialog-content { display: grid; gap: 0.625rem; margin-top: 1.125rem; }
.credit-dialog-content p { margin: 0; font-size: 0.875rem; }
.credit-dialog-content label { font-size: 0.875rem; font-weight: 600; }
.credit-dialog-content input { width: 100%; min-height: 3rem; padding-inline: 0.75rem; border: 1px solid #a8a9a1; border-radius: 0.5rem; font-size: 1rem; text-transform: uppercase; }
.credit-dialog-content input::placeholder { color: var(--muted-ink); }
.credit-dialog-content input[aria-invalid='true'] { border-color: var(--red-ink); }
.credit-dialog-content .credit-dialog-primary { margin-top: 0.25rem; border-radius: 0.5rem; background: var(--ink); color: var(--sheet); }
.credit-dialog-content .credit-dialog-primary:hover:not(:disabled) { background: #30302e; }
.credit-dialog-content .credit-dialog-primary:disabled { background: #e9e9e5; color: var(--muted-ink); }
.credit-dialog-content .credit-dialog-skip:not(:disabled) { background: var(--red-ink); }
.credit-dialog-content .credit-dialog-skip:hover:not(:disabled) { background: #842724; }
.credit-dialog-spend-actions { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.65fr); gap: 0.625rem; margin-top: 0.375rem; }
.credit-dialog-spend-actions .button { margin: 0; }
.credit-dialog-secondary { border: 1px solid #deded8; border-radius: 0.5rem; }
.credit-dialog-secondary:hover:not(:disabled) { background: var(--paper); }
.credit-dialog-shortage { color: var(--red-ink); font-weight: 600; }
.credit-dialog-success { color: var(--blue-deep); font-weight: 600; }
.credit-dialog-purchase { margin: 1rem 0 0; padding-block-start: 0.75rem; border-block-start: 1px solid #e8e8e3; color: var(--muted-ink); font-size: 0.8125rem; }

@media (max-width: 40rem) {
  .credit-dialog {
    --credit-dialog-closed: translateY(1.5rem);
    inset: auto 0 var(--credit-keyboard-inset, 0px);
    width: 100%;
    max-width: none;
    margin: 0;
    border-inline: 0;
    border-block-end: 0;
    border-radius: 1rem 1rem 0 0;
  }
  .credit-dialog-body { padding-bottom: max(1.25rem, env(safe-area-inset-bottom)); }
}

@media (prefers-reduced-motion: reduce) {
  .credit-dialog, .credit-dialog[open], .credit-dialog::backdrop, .credit-dialog[open]::backdrop { transition: none; }
}
</style>
