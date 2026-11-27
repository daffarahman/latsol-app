<script setup lang="ts">
import { SkipForward } from '@lucide/vue'
import { choiceLetters, getPracticeActionCost, practiceSet, type ActivePractice, type CreditAction, type PracticeAction, type PracticeRequest, type PracticeState } from '#shared/practice'

definePageMeta({ alias: '/latihan' })
useHead({ title: practiceSet.title })

const { data: state, error: loadError, status: loadStatus, refresh } = await useFetch<PracticeState>('/api/practice', { key: 'active-practice' })
const { data: account } = useNuxtData<{ sessionReplaced: boolean }>('current-account')
const route = useRoute()

const starting = ref(false)
const startError = ref(false)
const restarting = ref(false)
const restartError = ref(false)
const pending = ref<{ kind: PracticeAction['kind'], spending: boolean }>()
const message = ref('')
const retrying = ref(false)
const sheetTitle = ref<HTMLElement>()
const noteTitle = ref<HTMLElement>()
const choiceGroup = ref<HTMLFieldSetElement>()
const failedRequest = ref<PracticeRequest>()
const creditDialog = ref<{ show: () => void, dismiss: () => void }>()
const header = ref<{ focusCredits: () => void }>()
const creditIntent = shallowRef<{ kind: CreditAction, cost: number, practice: ActivePractice }>()
const spendError = ref('')
const redeemedBalance = ref<number>()

const active = computed(() => state.value?.stage === 'active' ? state.value : null)
const credits = computed(() => redeemedBalance.value ?? (state.value && state.value.stage !== 'ready' ? state.value.credits : undefined))
const hasNextQuestion = computed(() => !!active.value && active.value.question.position < active.value.questionCount)
const nextCost = computed(() => getPracticeActionCost('next', active.value?.result, hasNextQuestion.value))
const isGuest = computed(() => !state.value || state.value.stage === 'ready' || state.value.isGuest)
const spendTargetChanged = computed(() => !!creditIntent.value && creditIntent.value.practice !== active.value)
const attemptsExhausted = computed(() => active.value?.attemptsRemaining === 0)
const awaitingRetry = computed(() => active.value?.result === 'wrong' && !retrying.value && !attemptsExhausted.value)
const isAnswering = computed(() => active.value !== null && !active.value.solution && !attemptsExhausted.value && !awaitingRetry.value)
const selected = ref<number | null>(active.value?.selectedChoice ?? null)

watch(active, current => {
  selected.value = current?.selectedChoice ?? null
  retrying.value = false
})

watch(state, () => { redeemedBalance.value = undefined }, { flush: 'sync' })

watch(() => account.value?.sessionReplaced, (replaced) => {
  if (replaced && state.value && state.value.stage !== 'ready' && !state.value.isGuest) void reloadPractice()
})

async function showCreditDialog(kind?: CreditAction) {
  if (pending.value) return
  creditIntent.value = kind && active.value
    ? { kind, cost: getPracticeActionCost(kind, active.value.result, hasNextQuestion.value), practice: active.value }
    : undefined
  spendError.value = ''
  await nextTick()
  creditDialog.value?.show()
}

function confirmSpend() {
  const intent = creditIntent.value
  if (intent && (credits.value ?? 0) >= intent.cost && !spendTargetChanged.value) {
    void submit({ kind: intent.kind })
  }
}

function advancePractice() {
  if (nextCost.value) void showCreditDialog('next')
  else void submit({ kind: 'next' })
}

onMounted(async () => {
  await startPractice()
  if (!isGuest.value && (route.query.koin === '1' || route.query.kredit === '1')) await showCreditDialog()
})

async function startPractice() {
  if (state.value?.stage !== 'ready' || starting.value) return
  starting.value = true
  startError.value = false

  try {
    const start = () => $fetch<PracticeState>('/api/practice/start', { method: 'POST' })
    // Keep tabs opened together on the same guest session once its cookie is set.
    state.value = await (navigator.locks ? navigator.locks.request('latsol-practice-start', start) : start())
    startError.value = state.value.stage === 'ready'
  } catch {
    startError.value = true
  } finally {
    starting.value = false
  }
}

async function restartPractice() {
  const completed = state.value
  if (completed?.stage !== 'complete' || restarting.value) return
  restarting.value = true
  restartError.value = false

  try {
    state.value = await $fetch<PracticeState>('/api/practice/restart', {
      method: 'POST', body: { runId: completed.runId, isGuest: completed.isGuest }, timeout: 10_000,
    })
    failedRequest.value = undefined
    message.value = ''
    await nextTick()
    sheetTitle.value?.focus()
  } catch {
    restartError.value = true
  } finally {
    restarting.value = false
  }
}

function restorePracticeFocus() {
  if (document.activeElement === document.body) header.value?.focusCredits()
}

function choiceStatus(index: number) {
  if (active.value?.solution?.correctChoice === index) return 'Benar'
  if (active.value?.result && active.value.selectedChoice === index && !retrying.value && !isAnswering.value) {
    return 'Belum tepat'
  }
  return ''
}

async function retry() {
  retrying.value = true
  selected.value = null
  message.value = ''
  await nextTick()
  choiceGroup.value?.querySelector('input')?.focus()
}

async function submit(action: PracticeAction) {
  if (!active.value || pending.value) return

  const { question: { position }, isGuest, runId } = active.value
  const spending = getPracticeActionCost(action.kind, active.value.result, hasNextQuestion.value) > 0
  const prior = failedRequest.value
  const sameChoice = action.kind !== 'answer' || (prior?.kind === 'answer' && action.choice === prior.choice)
  const requestId = prior?.position === position && prior.runId === runId && prior.kind === action.kind && sameChoice
    ? prior.requestId
    : crypto.randomUUID()
  const request = { ...action, position, requestId, isGuest, runId } satisfies PracticeRequest
  pending.value = { kind: action.kind, spending }
  message.value = ''
  spendError.value = ''

  try {
    const updated = await $fetch<PracticeState>('/api/practice/action', { method: 'POST', body: request, timeout: 10_000 })
    state.value = updated
    failedRequest.value = undefined
    if (spending) creditDialog.value?.dismiss()
    await nextTick()
    if (updated.stage === 'complete') {
      const title = document.getElementById('result-title')
      title?.setAttribute('tabindex', '-1')
      title?.focus()
    } else if (updated.stage === 'active') {
      const nextTarget = updated.question.position === position ? noteTitle.value : sheetTitle.value
      nextTarget?.focus()
    }
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 401 || status === 409) {
      failedRequest.value = undefined
      await refresh()
      if (status === 401) await refreshNuxtData('current-account')
      if (state.value?.stage === 'ready') await startPractice()
      else if (state.value && !spending) message.value = 'Status latihan sudah diperbarui.'
    } else {
      failedRequest.value = request
      if (spending) spendError.value = 'Pemakaian koin belum terkonfirmasi. Coba lagi.'
      else message.value = 'Perubahan belum terkonfirmasi. Coba lagi.'
    }
  } finally {
    pending.value = undefined
  }
}

function checkAnswer() {
  if (isAnswering.value && selected.value !== null) {
    void submit({ kind: 'answer', choice: selected.value })
  }
}

async function reloadPractice() {
  startError.value = false
  await refresh()
  await startPractice()
}
</script>

<template>
  <AppHeader ref="header" :credits="credits" :credits-busy="!!pending || restarting" @open-credits="showCreditDialog" />
  <main id="isi" class="shell practice-page" :class="{ 'practice-page--summary': state?.stage === 'complete' }" tabindex="-1">
    <template v-if="active">
      <div class="practice-heading">
        <h1 ref="sheetTitle" tabindex="-1">{{ active.question.topic }}</h1>
        <p v-if="!active.solution" class="practice-attempts" role="status">
          {{ attemptsExhausted ? 'Percobaan habis.' : `${active.attemptsRemaining} percobaan tersisa` }}
        </p>
      </div>

      <form class="practice-form" @submit.prevent="checkAnswer">
        <div class="worksheet">
          <p class="question"><MathText :text="active.question.prompt" /></p>

          <fieldset ref="choiceGroup" class="choice-group" :disabled="!!pending || !isAnswering">
            <legend class="sr-only">Pilihan jawaban</legend>
            <label
              v-for="(choice, index) in active.question.choices"
              :key="index"
              class="answer-row"
              :class="{
                'is-selected': selected === index && isAnswering,
                'is-correct': choiceStatus(index) === 'Benar',
                'is-incorrect': choiceStatus(index) === 'Belum tepat',
              }"
            >
              <input v-model="selected" class="sr-only" name="choice" type="radio" :value="index">
              <span class="answer-letter">{{ choiceLetters[index] }}</span>
              <span class="answer-text"><MathText :text="choice" /></span>
              <span v-if="choiceStatus(index)" class="answer-status">{{ choiceStatus(index) }}</span>
            </label>
          </fieldset>
        </div>

        <div class="practice-actions">
          <p v-if="message" class="action-error" role="alert">{{ message }}</p>
          <div class="practice-buttons">
            <button
              v-if="active.solution"
              class="button button--primary"
              type="button"
              :aria-haspopup="nextCost ? 'dialog' : undefined"
              :aria-controls="nextCost ? 'credit-dialog' : undefined"
              :disabled="!!pending"
              @click="advancePractice"
            >
              {{ hasNextQuestion ? 'Lanjut' : 'Lihat hasil latihan' }}
            </button>
            <template v-else>
              <button
                v-if="attemptsExhausted"
                class="button button--primary"
                type="button"
                aria-haspopup="dialog"
                aria-controls="credit-dialog"
                :disabled="!!pending"
                @click="showCreditDialog('reveal')"
              >
                Buka pembahasan
              </button>
              <button v-else-if="awaitingRetry" class="button button--primary" type="button" :disabled="!!pending" @click="retry">
                Coba lagi
              </button>
              <button v-else class="button button--primary" type="submit" :disabled="!!pending || selected === null">
                {{ pending?.kind === 'answer' ? 'Memeriksa…' : 'Periksa jawaban' }}
              </button>
              <button
                class="button button--caution practice-skip"
                type="button"
                aria-haspopup="dialog"
                aria-controls="credit-dialog"
                :disabled="!!pending"
                @click="showCreditDialog('skip')"
              >
                Lewati <SkipForward :size="17" aria-hidden="true" />
              </button>
            </template>
          </div>
        </div>
      </form>
    </template>

    <PracticeSummary
      v-else-if="state?.stage === 'complete'"
      :results="state.results"
      :restarting="restarting"
      :restart-error="restartError"
      @restart="restartPractice"
    />

    <section v-else-if="loadError || startError" class="error-sheet">
      <h1>Latihan belum bisa dimuat</h1>
      <button class="button button--primary" :disabled="loadStatus === 'pending' || starting" @click="reloadPractice">Muat ulang latihan</button>
    </section>
    <p v-else class="practice-loading" role="status">Menyiapkan soal…</p>

    <section v-if="active && (active.solution || active.hint)" class="practice-note" aria-labelledby="note-title">
      <div class="note-header">
        <h2 id="note-title" ref="noteTitle" tabindex="-1">
          {{ active.solution ? 'Pembahasan' : 'Petunjuk' }}
        </h2>
      </div>
      <ol v-if="active.solution" class="solution-steps">
        <li v-for="step in active.solution.steps" :key="step"><MathText :text="step" /></li>
      </ol>
      <p v-else-if="active.hint"><MathText :text="active.hint" /></p>
    </section>
    <CreditsDialog
      ref="creditDialog"
      :credits="credits"
      :is-guest="isGuest"
      :action="creditIntent?.kind"
      :cost="creditIntent?.cost ?? 0"
      :spending="!!pending?.spending"
      :spend-target-changed="spendTargetChanged"
      :spend-error="spendError"
      @close="restorePracticeFocus"
      @confirm-spend="confirmSpend"
      @open-wallet="showCreditDialog()"
      @redeemed="redeemedBalance = $event"
    />
  </main>
</template>

<style scoped>
.practice-loading { color: var(--muted-ink); }
.practice-attempts { margin: 0.375rem 0 0; color: var(--muted-ink); font-size: 0.875rem; }

.practice-buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.625rem;
}

.practice-skip {
  margin-inline-start: auto;
  white-space: nowrap;
}

.practice-skip svg { flex: none; }

@media (max-width: 390px) {
  .practice-buttons .button { padding-inline: 0.625rem; font-size: 0.875rem; }
}
</style>
