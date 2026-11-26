<script setup lang="ts">
import { practiceSet, type PracticeState } from '#shared/practice'

useHead({ title: 'Latihan soal UTBK' })

const { data: state } = await useFetch<PracticeState>('/api/practice', { key: 'cover-practice' })
const starting = ref(false)
const message = ref('')
const credits = computed(() => state.value && state.value.stage !== 'ready'
  ? state.value.credits
  : practiceSet.startingCredits)

const actionLabel = computed(() => {
  if (starting.value) return 'Menyiapkan soal…'
  if (state.value?.stage === 'active') return 'Lanjutkan latihan'
  if (state.value?.stage === 'complete') return 'Lihat ringkasan'
  return 'Mulai latihan'
})

async function openPractice() {
  if (starting.value) return
  starting.value = true
  message.value = ''

  try {
    if (!state.value || state.value.stage === 'ready') {
      state.value = await $fetch<PracticeState>('/api/practice/start', { method: 'POST' })
    }
    await navigateTo('/latihan')
  } catch {
    message.value = 'Latihan belum bisa dibuka. Coba lagi.'
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <AppHeader :credits="credits" />
  <main id="isi" class="shell cover-page" tabindex="-1">
    <section class="set-cover" aria-labelledby="cover-title">
      <div class="cover-intro">
        <p class="cover-category">Latihan soal UTBK</p>
        <h1 id="cover-title" class="display-title">{{ practiceSet.title }}</h1>
        <p class="cover-description">
          {{ practiceSet.questionCount }} soal tentang persamaan, perbandingan, peluang, dan materi kuantitatif lainnya.
        </p>
        <button class="button button--primary cover-action" :disabled="starting" @click="openPractice">
          {{ actionLabel }}
        </button>
        <p v-if="message" class="action-error" role="alert">{{ message }}</p>
      </div>
      <div class="cover-guide">
        <h2>Kredit latihan</h2>
        <p>Kerjakan satu soal setiap giliran. Jawaban benar langsung membuka pembahasan.</p>
        <dl class="credit-rules">
          <div>
            <dt>Jawab dan coba lagi</dt>
            <dd>Gratis</dd>
          </div>
          <div>
            <dt>Lewati soal</dt>
            <dd><span class="credit-tag">{{ practiceSet.creditCost }} kredit</span></dd>
          </div>
          <div>
            <dt>Pembahasan setelah salah</dt>
            <dd><span class="credit-tag">{{ practiceSet.creditCost }} kredit</span></dd>
          </div>
        </dl>
      </div>
    </section>
  </main>
</template>
