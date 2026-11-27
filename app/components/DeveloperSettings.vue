<script setup lang="ts">
import { ArrowUpRight } from '@lucide/vue'
import { maxDeveloperCreditGrant, type DeveloperPractice } from '#shared/account'

defineProps<{ practice: DeveloperPractice }>()
const emit = defineEmits<{ update: [practice: DeveloperPractice], unauthorized: [], refresh: [] }>()
const options = [
  { id: 'credits', title: 'Tambah koin' },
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
    message.value = kind === 'credits' ? `${creditAmount} koin ditambahkan.` : 'Progres latihan direset.'
  } catch (failure) {
    const status = (failure as { statusCode?: number }).statusCode
    if (status === 401) emit('unauthorized')
    else {
      emit('refresh')
      if (kind === 'credits') creditError.value = 'Penambahan koin belum terkonfirmasi. Cek saldo sebelum mencoba lagi.'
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
    <p class="settings-description">Uji koin dan progres latihan di akunmu.</p>

    <dl class="developer-stats">
      <div><dt>Saldo koin</dt><dd>{{ practice.credits }}</dd></div>
      <div>
        <dt>Soal aktif</dt>
        <dd v-if="practice.position <= practice.questionCount">{{ practice.position }} <small>/ {{ practice.questionCount }}</small></dd>
        <dd v-else class="developer-complete">Selesai</dd>
      </div>
      <div><dt>Soal dicoba</dt><dd>{{ practice.attempted }} <small>/ {{ practice.questionCount }}</small></dd></div>
    </dl>

    <div class="developer-options">
      <SettingsAccordion
        v-for="option in options"
        :key="option.id"
        :item-id="`developer-${option.id}`"
        :expanded="expanded === option.id"
        @toggle="toggle(option.id)"
      >
        <template #title>{{ option.title }}</template>
        <template v-if="option.id === 'credits'">
          <div class="developer-action">
            <p id="developer-credit-hint" class="settings-muted">Tambahkan 1–1.000 koin ke saldo latihanmu.</p>
            <form class="developer-credit-form" @submit.prevent="run('credits')">
              <label class="sr-only" for="developer-credit-amount">Jumlah koin</label>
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
              <button class="button button--dark settings-button" type="submit" :disabled="!!pending || !validAmount">
                {{ pending === 'credits' ? 'Menambah…' : 'Tambahkan koin' }}
              </button>
            </form>
          </div>
          <p v-if="creditError" class="action-error" role="alert">{{ creditError }}</p>
        </template>
        <div v-else-if="option.id === 'reset'" class="developer-action">
          <p class="settings-muted">Mulai lagi dari soal pertama.</p>
          <button
            class="button button--caution settings-button"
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
      </SettingsAccordion>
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
          Progres putaran ini akan direset. Kamu akan mulai dari soal pertama dengan saldo koin saat ini.
        </p>
        <p v-if="resetError" class="action-error" role="alert">{{ resetError }}</p>
        <div class="developer-confirmation-actions">
          <button type="button" class="button settings-button" :disabled="!!pending" autofocus @click="closeResetConfirmation">
            Batal
          </button>
          <button
            type="button"
            class="button button--danger settings-button developer-confirm-reset"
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

.developer-options { display: grid; gap: 0.625rem; }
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
.developer-confirm-reset { min-width: 6.25rem; }

@media (min-width: 43rem) {
  .developer-action { grid-template-columns: minmax(0, 1fr) auto; gap: 1rem; }
}

@media (prefers-reduced-motion: reduce) {
  .developer-confirmation, .developer-confirmation[open],
  .developer-confirmation::backdrop, .developer-confirmation[open]::backdrop { transition: none; }
}
</style>
