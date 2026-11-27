<script setup lang="ts">
import type { PracticeState } from '#shared/practice'

type Result = Extract<PracticeState, { stage: 'complete' }>['results'][number]
const props = defineProps<{ results: Result[], restarting: boolean, restartError: boolean }>()
const emit = defineEmits<{ restart: [] }>()

const labels = {
  first: 'Benar di percobaan pertama',
  retry: 'Benar setelah mencoba lagi',
  revealed: 'Dibuka dengan koin',
  skipped: 'Dilewati',
} as const

function outcome(result: Result): keyof typeof labels {
  if (result.result === 'correct') return result.wrongCount ? 'retry' : 'first'
  return result.result
}

const tally = computed(() => {
  const counts = { first: 0, retry: 0, revealed: 0, skipped: 0 }
  for (const result of props.results) counts[outcome(result)] += 1
  return counts
})
</script>

<template>
  <section class="result-layout" aria-labelledby="result-title">
    <div class="result-cover">
      <h1 id="result-title" class="display-title">Latihan selesai</h1>
      <dl class="result-tally">
        <div v-for="(label, key) in labels" :key="key">
          <dt>{{ label }}</dt>
          <dd>{{ tally[key] }}</dd>
        </div>
      </dl>
      <button class="button button--primary result-restart" type="button" :disabled="restarting" @click="emit('restart')">
        {{ restarting ? 'Memulai…' : 'Latihan lagi' }}
      </button>
      <p v-if="restartError" class="action-error" role="alert">Latihan baru belum bisa dimulai. Coba lagi.</p>
    </div>
    <div class="result-sheet">
      <h2>Hasil per soal</h2>
      <ol class="result-list">
        <li v-for="result in results" :key="result.position">
          <span class="result-number">{{ result.position }}.</span>
          <span>{{ result.topic }}</span>
          <span class="result-status">{{ labels[outcome(result)] }}</span>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.result-restart { margin-top: 1.25rem; }
</style>
