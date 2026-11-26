<script setup lang="ts">
import { choiceLetters, practiceSet, type PracticeAction, type PracticeRequest, type PracticeState } from '#shared/practice'

useHead({ title: practiceSet.title })

const { data: state, error: loadError, refresh } = await useFetch<PracticeState>('/api/practice', { key: 'active-practice' })
if (state.value?.stage === 'ready') await navigateTo('/', { replace: true })

const pending = ref<PracticeAction['kind'] | null>(null)
const message = ref('')
const retrying = ref(false)
const sheetTitle = ref<HTMLElement>()
const noteTitle = ref<HTMLElement>()
const choiceGroup = ref<HTMLFieldSetElement>()
const failedRequest = ref<PracticeRequest>()

const active = computed(() => state.value?.stage === 'active' ? state.value : null)
const credits = computed(() => state.value && state.value.stage !== 'ready' ? state.value.credits : undefined)
const canSpend = computed(() => (credits.value ?? 0) >= practiceSet.creditCost)
const awaitingRetry = computed(() => active.value?.result === 'wrong' && !retrying.value)
const isAnswering = computed(() => active.value !== null && !active.value.solution && !awaitingRetry.value)
const selected = ref<number | null>(active.value?.selectedChoice ?? null)

watch(active, current => {
  selected.value = current?.selectedChoice ?? null
  retrying.value = false
})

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

  const position = active.value.question.position
  const prior = failedRequest.value
  const sameChoice = action.kind !== 'answer' || (prior?.kind === 'answer' && action.choice === prior.choice)
  const requestId = prior?.position === position && prior.kind === action.kind && sameChoice
    ? prior.requestId
    : crypto.randomUUID()
  const request = { ...action, position, requestId } satisfies PracticeRequest
  pending.value = action.kind
  message.value = ''

  try {
    const updated = await $fetch<PracticeState>('/api/practice/action', { method: 'POST', body: request })
    state.value = updated
    failedRequest.value = undefined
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
      if (state.value?.stage === 'ready') await navigateTo('/', { replace: true })
      else message.value = 'Status latihan sudah diperbarui.'
    } else {
      failedRequest.value = request
      message.value = 'Perubahan belum terkonfirmasi. Coba lagi.'
    }
  } finally {
    pending.value = null
  }
}

function checkAnswer() {
  if (isAnswering.value && selected.value !== null) {
    void submit({ kind: 'answer', choice: selected.value })
  }
}

async function reloadPractice() {
  await refresh()
  if (state.value?.stage === 'ready') await navigateTo('/', { replace: true })
}
</script>

<template>
  <AppHeader :credits="credits" />
  <main id="isi" class="shell practice-page" tabindex="-1">
    <template v-if="active">
      <div class="practice-heading">
        <p>{{ practiceSet.title }}</p>
        <h1 ref="sheetTitle" tabindex="-1">Soal {{ active.question.position }} dari {{ practiceSet.questionCount }}</h1>
      </div>

      <form class="practice-grid" @submit.prevent="checkAnswer">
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

        <aside class="practice-note" :class="{ 'note-open': !!active.solution || !!active.hint }" aria-labelledby="note-title">
          <div class="note-header">
            <h2 id="note-title" ref="noteTitle" tabindex="-1">
              {{ active.hint ? 'Petunjuk' : 'Pembahasan' }}
            </h2>
            <span v-if="active.result === 'correct'" class="note-tag">Gratis</span>
            <span v-else-if="active.result === 'revealed'" class="credit-tag">1 kredit terpakai</span>
          </div>
          <ol v-if="active.solution" class="solution-steps">
            <li v-for="step in active.solution.steps" :key="step"><MathText :text="step" /></li>
          </ol>
          <template v-else-if="active.hint">
            <p><MathText :text="active.hint" /></p>
            <p v-if="!canSpend" class="note-small">Kredit habis. Kamu masih bisa mencoba lagi.</p>
          </template>
          <p v-else>Pembahasan terbuka setelah jawaban benar.</p>
        </aside>

        <div class="practice-actions">
          <p v-if="message" class="action-error" role="alert">{{ message }}</p>
          <div class="button-row">
            <button
              v-if="active.solution"
              class="button button--primary"
              type="button"
              :disabled="!!pending"
              @click="submit({ kind: 'next' })"
            >
              {{ active.question.position === practiceSet.questionCount ? 'Lihat hasil latihan' : 'Soal berikutnya' }}
            </button>
            <template v-else-if="awaitingRetry">
              <button class="button button--primary" type="button" :disabled="!!pending" @click="retry">Coba lagi</button>
              <button
                class="button button--secondary"
                type="button"
                :disabled="!!pending || !canSpend"
                @click="submit({ kind: 'reveal' })"
              >
                Buka pembahasan <span class="credit-tag">{{ practiceSet.creditCost }} kredit</span>
              </button>
            </template>
            <template v-else>
              <button class="button button--primary" type="submit" :disabled="!!pending || selected === null">
                {{ pending === 'answer' ? 'Memeriksa…' : 'Periksa jawaban' }}
              </button>
              <button
                class="button button--secondary"
                type="button"
                :disabled="!!pending || !canSpend"
                @click="submit({ kind: 'skip' })"
              >
                Lewati <span class="credit-tag">{{ practiceSet.creditCost }} kredit</span>
              </button>
            </template>
          </div>
        </div>
      </form>
    </template>

    <PracticeSummary v-else-if="state?.stage === 'complete'" :results="state.results" />

    <section v-else-if="loadError" class="error-sheet">
      <h1>Latihan belum bisa dimuat</h1>
      <button class="button button--primary" @click="reloadPractice">Muat ulang latihan</button>
    </section>
  </main>
</template>
