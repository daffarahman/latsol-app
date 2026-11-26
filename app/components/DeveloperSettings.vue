<script setup lang="ts">
import { ArrowUpRight, ChevronDown } from '@lucide/vue'
import { maxDeveloperCreditGrant, type DeveloperPractice } from '#shared/account'

defineProps<{ practice: DeveloperPractice }>()
const emit = defineEmits<{ update: [practice: DeveloperPractice], unauthorized: [], refresh: [] }>()
const options = [
  { id: 'credits', title: 'Tambah kredit' },
  { id: 'reset', title: 'Reset progres latihan' },
  { id: 'codes', title: 'Kode redeem' },
] as const
type Option = typeof options[number]['id']

const expanded = ref<Option>()
const amount = ref<number | ''>(10)
const pending = ref<'credits' | 'reset'>()
const resetDialog = ref<HTMLDialogElement>()
const creditError = ref('')
const resetError = ref('')
const message = ref('')
const validAmount = computed(() => typeof amount.value === 'number' && Number.isInteger(amount.value) &&
  amount.value >= 1 && amount.value <= maxDeveloperCreditGrant)

function toggle(option: Option) {
  expanded.value = expanded.value === option ? undefined : option
}

function showResetConfirmation() {
  if (pending.value || !resetDialog.value || resetDialog.value.open) return
  resetError.value = ''
  resetDialog.value.showModal()
}

function closeResetConfirmation() {
  if (!pending.value) resetDialog.value?.close()
}

async function run(kind: 'credits' | 'reset') {
  if (pending.value || (kind === 'credits' && !validAmount.value)) return
  pending.value = kind
  creditError.value = ''
  resetError.value = ''
  message.value = ''
  const creditAmount = amount.value

  try {
    const updated = await $fetch('/api/account/practice', {
      method: 'POST',
      body: kind === 'credits' ? { kind, amount: creditAmount } : { kind },
      timeout: 10_000,
    })
    emit('update', updated)
    if (kind === 'reset') {
      pending.value = undefined
      await nextTick()
      resetDialog.value?.close()
    }
    message.value = kind === 'credits' ? `${creditAmount} kredit ditambahkan.` : 'Progres latihan direset.'
  } catch (failure) {
    const status = (failure as { statusCode?: number }).statusCode
    if (status === 401) emit('unauthorized')
    else {
      emit('refresh')
      if (kind === 'credits') creditError.value = 'Penambahan kredit belum terkonfirmasi. Cek saldo sebelum mencoba lagi.'
      else resetError.value = 'Reset progres belum terkonfirmasi. Cek progres sebelum mencoba lagi.'
    }
  } finally {
    pending.value = undefined
  }
}
</script>

<template>
  <section aria-labelledby="settings-panel-title">
    <div class="developer-heading">
      <h2 id="settings-panel-title" tabindex="-1">Developer</h2>
      <NuxtLink class="developer-link" to="/">
        Buka latihan <ArrowUpRight :size="15" aria-hidden="true" />
      </NuxtLink>
    </div>
    <p class="settings-description">Uji kredit dan progres latihan di akunmu.</p>

    <dl class="developer-stats">
      <div><dt>Saldo kredit</dt><dd>{{ practice.credits }}</dd></div>
      <div>
        <dt>Soal aktif</dt>
        <dd v-if="practice.position <= practice.questionCount">{{ practice.position }} <small>/ {{ practice.questionCount }}</small></dd>
        <dd v-else class="developer-complete">Selesai</dd>
      </div>
      <div><dt>Soal dicoba</dt><dd>{{ practice.attempted }} <small>/ {{ practice.questionCount }}</small></dd></div>
    </dl>

    <div class="developer-options">
      <div v-for="option in options" :key="option.id" class="developer-option">
        <h3>
          <button
            :id="`developer-option-${option.id}`"
            class="developer-toggle"
            type="button"
            :aria-expanded="expanded === option.id"
            :aria-controls="`developer-panel-${option.id}`"
            @click="toggle(option.id)"
          >
            {{ option.title }}
            <ChevronDown :size="18" aria-hidden="true" />
          </button>
        </h3>
        <div
          :id="`developer-panel-${option.id}`"
          class="developer-panel"
          :data-expanded="expanded === option.id"
          role="region"
          :aria-labelledby="`developer-option-${option.id}`"
          :inert="expanded !== option.id"
        >
          <div class="developer-panel-clip">
            <div class="developer-panel-content">
              <template v-if="option.id === 'credits'">
                <div class="developer-action">
                  <p id="developer-credit-hint" class="settings-muted">Tambahkan 1–1.000 kredit ke saldo latihanmu.</p>
                  <form class="developer-credit-form" @submit.prevent="run('credits')">
                    <label class="sr-only" for="developer-credit-amount">Jumlah kredit</label>
                    <input
                      id="developer-credit-amount"
                      v-model.number="amount"
                      class="settings-input"
                      type="number"
                      inputmode="numeric"
                      min="1"
                      :max="maxDeveloperCreditGrant"
                      step="1"
                      required
                      aria-describedby="developer-credit-hint"
                      :disabled="!!pending"
                    >
                    <button class="button settings-button settings-button--primary" type="submit" :disabled="!!pending || !validAmount">
                      {{ pending === 'credits' ? 'Menambah…' : 'Tambahkan kredit' }}
                    </button>
                  </form>
                </div>
                <p v-if="creditError" class="action-error" role="alert">{{ creditError }}</p>
              </template>
              <div v-else-if="option.id === 'reset'" class="developer-action">
                <p class="settings-muted">Mulai lagi dari soal pertama.</p>
                <button
                  class="button settings-button settings-button--danger"
                  type="button"
                  aria-haspopup="dialog"
                  aria-controls="developer-reset-confirmation"
                  :disabled="!!pending"
                  @click="showResetConfirmation"
                >
                  Reset progres
                </button>
              </div>
              <CreditCodeSettings v-else @unauthorized="emit('unauthorized')" />
            </div>
          </div>
        </div>
      </div>
    </div>
    <p class="settings-feedback" role="status">{{ message }}</p>

    <dialog
      id="developer-reset-confirmation"
      ref="resetDialog"
      class="developer-confirmation"
      aria-labelledby="developer-confirmation-title"
      aria-describedby="developer-confirmation-description"
      @click.self="closeResetConfirmation"
      @cancel="pending && $event.preventDefault()"
    >
      <div class="developer-confirmation-body">
        <h2 id="developer-confirmation-title">Reset progres latihan?</h2>
        <p id="developer-confirmation-description">
          Riwayat jawaban dan pembahasan akan dihapus. Kamu akan mulai dari soal pertama dengan saldo kredit saat ini.
        </p>
        <p v-if="resetError" class="action-error" role="alert">{{ resetError }}</p>
        <div class="developer-confirmation-actions">
          <button type="button" class="button settings-button" :disabled="!!pending" autofocus @click="closeResetConfirmation">
            Batal
          </button>
          <button
            type="button"
            class="button settings-button developer-confirm-reset"
            :disabled="!!pending"
            @click="run('reset')"
          >
            {{ pending === 'reset' ? 'Mereset…' : 'Ya, reset' }}
          </button>
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.developer-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; column-gap: 0.75rem; }
.developer-link { display: inline-flex; min-height: 2.75rem; align-items: center; gap: 0.25rem; font-size: 0.8125rem; font-weight: 600; }
.developer-link:hover { color: var(--blue-deep); }

.developer-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 1.5rem 0;
  padding-block: 0.875rem;
  border: 1px solid var(--settings-line);
  border-radius: var(--row-radius);
  background: var(--paper);
}

.developer-stats > div { min-width: 0; padding-inline: clamp(0.5rem, 2vw, 1rem); }
.developer-stats > div + div { border-inline-start: 1px solid var(--settings-line); }
.developer-stats dt { color: var(--muted-ink); font-size: 0.75rem; }
.developer-stats dd { margin: 0.125rem 0 0; font: 600 1.75rem/1.15 var(--display); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.developer-stats > div:first-child dd { color: var(--blue-deep); }
.developer-stats small { color: var(--muted-ink); font: 500 0.6875rem/1.5 'Inter Variable', Inter, sans-serif; }
.developer-stats .developer-complete { font-size: 1.25rem; }

.developer-options {
  --panel-open: 250ms;
  --panel-close: 190ms;
  --panel-easing: cubic-bezier(0.77, 0, 0.175, 1);
  border-block-end: 1px solid var(--settings-line);
}

.developer-option { border-block-start: 1px solid var(--settings-line); }
.developer-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0.5rem 0.375rem;
  border-radius: 0.375rem;
  text-align: start;
}

.developer-toggle svg { flex: none; color: var(--muted-ink); transition: transform var(--panel-close) var(--panel-easing); }
.developer-toggle[aria-expanded='true'] svg { transform: rotate(180deg); transition-duration: var(--panel-open); }
@media (hover: hover) { .developer-toggle:hover { background: var(--paper); } }

.developer-panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--panel-close) var(--panel-easing); }
.developer-panel[data-expanded='true'] { grid-template-rows: 1fr; transition-duration: var(--panel-open); }
.developer-panel-clip { min-height: 0; min-width: 0; overflow: hidden; }
.developer-panel-content { padding: 0.25rem 0.375rem 1rem; }
.developer-action { display: grid; justify-items: start; align-items: center; gap: 0.75rem; }
.developer-action p { margin: 0; }
.developer-credit-form { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.developer-credit-form input { width: 4.5rem; font-variant-numeric: tabular-nums; }

.developer-confirmation {
  --confirm-open: 220ms cubic-bezier(0.32, 0.72, 0, 1);
  --confirm-close: 160ms cubic-bezier(0.55, 0, 1, 0.45);
  position: fixed;
  width: min(24rem, calc(100% - 2rem));
  max-width: none;
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 0;
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--settings-line);
  border-radius: 1rem;
  background: var(--sheet);
  color: var(--ink);
  pointer-events: none;
  opacity: 0;
  transform: scale(0.97);
  transition: opacity var(--confirm-close), transform var(--confirm-close), display var(--confirm-close) allow-discrete, overlay var(--confirm-close) allow-discrete;
}

.developer-confirmation[open] { pointer-events: auto; opacity: 1; transform: none; transition: opacity var(--confirm-open), transform var(--confirm-open); }
.developer-confirmation::backdrop { background: #17171675; opacity: 0; transition: opacity var(--confirm-close), display var(--confirm-close) allow-discrete, overlay var(--confirm-close) allow-discrete; }
.developer-confirmation[open]::backdrop { opacity: 1; transition: opacity var(--confirm-open); }
:global(html:has(.developer-confirmation[open])) { overflow: hidden; }

@starting-style {
  .developer-confirmation[open] { opacity: 0; transform: scale(0.97); }
  .developer-confirmation[open]::backdrop { opacity: 0; }
}

.developer-confirmation-body { padding: 1.25rem; }
.developer-confirmation p { margin: 0.5rem 0 0; font-size: 0.875rem; }
.developer-confirmation-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; margin-top: 1.125rem; }
.developer-confirmation-actions .developer-confirm-reset { min-width: 6.25rem; border-color: var(--red-ink); background: var(--red-ink); color: var(--sheet); }
.developer-confirmation-actions .developer-confirm-reset:hover:not(:disabled) { background: #842724; }
.developer-confirmation-actions .developer-confirm-reset:disabled { border-color: var(--settings-line); background: var(--paper); color: var(--muted-ink); }

@media (min-width: 43rem) {
  .developer-action { grid-template-columns: minmax(0, 1fr) auto; gap: 1rem; }
}

@media (prefers-reduced-motion: reduce) {
  .developer-panel, .developer-panel[data-expanded='true'],
  .developer-toggle svg, .developer-toggle[aria-expanded='true'] svg,
  .developer-confirmation, .developer-confirmation[open],
  .developer-confirmation::backdrop, .developer-confirmation[open]::backdrop { transition: none; }
}
</style>
