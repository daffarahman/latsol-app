<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { getQuestionHistoryPage, getQuestionHistorySearch, questionHistorySearchLimit } from '#shared/question-history'

const emit = defineEmits<{ unauthorized: [] }>()
const route = useRoute()
const router = useRouter()
const page = computed(() => getQuestionHistoryPage(route.query.halaman))
const keywords = computed(() => getQuestionHistorySearch(route.query.cari))
const searchInput = ref(keywords.value)
const expanded = ref<number>()

const { data: history, status, error, refresh } = await useFetch('/api/account/question-history', {
  query: computed(() => ({ halaman: page.value, cari: keywords.value })),
  lazy: true,
})

function historyLocation(page: number, search = keywords.value) {
  return { path: '/profil', query: { bagian: 'riwayat', halaman: String(page), cari: search || undefined } }
}

function searchHistory() {
  searchInput.value = getQuestionHistorySearch(searchInput.value)
  void router.push(historyLocation(1, searchInput.value))
}

watch([page, keywords], () => {
  searchInput.value = keywords.value
  expanded.value = undefined
})

watch(() => error.value?.statusCode, (code) => {
  if (code === 401) emit('unauthorized')
}, { immediate: true })

onMounted(() => {
  watch([history, status], ([result, currentStatus]) => {
    if (route.query.bagian === 'riwayat' && currentStatus === 'success' && result && route.query.halaman !== String(result.page)) {
      void router.replace(historyLocation(result.page))
    }
  }, { immediate: true, flush: 'post' })
})

const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' })
</script>

<template>
  <section aria-labelledby="settings-panel-title">
    <h2 id="settings-panel-title" tabindex="-1">Riwayat jawaban benar</h2>

    <form class="history-search" role="search" aria-label="Riwayat soal" @submit.prevent="searchHistory">
      <label class="sr-only" for="history-search">Kata kunci soal</label>
      <input
        id="history-search"
        v-model="searchInput"
        class="settings-input"
        type="search"
        placeholder="Topik atau isi soal"
        :maxlength="questionHistorySearchLimit"
      >
      <button class="button button--dark settings-button" type="submit">Cari</button>
    </form>

    <div class="history-results" :aria-busy="status === 'pending'">
      <p v-if="status === 'pending' || status === 'idle'" class="settings-muted" role="status">Memuat riwayat…</p>
      <div v-else-if="error" class="history-message">
        <p class="action-error" role="alert">Riwayat belum bisa dimuat.</p>
        <button class="button settings-button" type="button" @click="refresh()">Coba lagi</button>
      </div>
      <div v-else-if="history && !history.items.length" class="history-message">
        <p class="settings-muted" role="status">{{ keywords ? 'Tidak ada soal yang cocok dengan kata kunci ini.' : 'Belum ada jawaban benar.' }}</p>
        <NuxtLink v-if="keywords" class="button settings-button" :to="historyLocation(1, '')">Hapus pencarian</NuxtLink>
      </div>
      <template v-else-if="history">
        <ul class="history-list">
          <li v-for="item in history.items" :key="item.id">
            <SettingsAccordion
              :item-id="`history-${item.id}`"
              :expanded="expanded === item.id"
              @toggle="expanded = expanded === item.id ? undefined : item.id"
            >
              <template #title>
                <span class="history-heading">
                  <span class="history-meta">
                    <span>{{ item.topic }}</span>
                    <time v-if="item.answeredAt" class="history-date" :datetime="item.answeredAt">
                      {{ dateFormatter.format(new Date(item.answeredAt)) }}
                    </time>
                  </span>
                  <span class="history-preview"><MathText :text="item.prompt" /></span>
                </span>
              </template>

              <div class="history-detail">
                <p><MathText :text="item.prompt" /></p>
                <p><strong>Jawaban benar</strong> <MathText :text="item.answer" /></p>
                <template v-if="item.steps.length">
                  <h4>Pembahasan</h4>
                  <ol>
                    <li v-for="(step, index) in item.steps" :key="index"><MathText :text="step" /></li>
                  </ol>
                </template>
              </div>
            </SettingsAccordion>
          </li>
        </ul>

        <nav v-if="history.totalPages > 1" class="history-pagination" aria-label="Halaman riwayat soal">
          <NuxtLink
            v-if="history.page > 1"
            class="button history-page-previous"
            :to="historyLocation(history.page - 1)"
            aria-label="Halaman sebelumnya"
          >
            <ChevronLeft :size="18" aria-hidden="true" />
          </NuxtLink>
          <span class="history-page-status" role="status">Halaman {{ history.page }} dari {{ history.totalPages }}</span>
          <NuxtLink
            v-if="history.page < history.totalPages"
            class="button history-page-next"
            :to="historyLocation(history.page + 1)"
            aria-label="Halaman berikutnya"
          >
            <ChevronRight :size="18" aria-hidden="true" />
          </NuxtLink>
        </nav>
      </template>
    </div>
  </section>
</template>

<style scoped>
.history-search {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.625rem;
  margin-block-start: 1rem;
}

.history-results { margin-block-start: 1.25rem; }
.history-list { display: grid; gap: 0.625rem; margin: 0; padding: 0; list-style: none; }
.history-message { display: grid; gap: 0.625rem; justify-items: start; }
.history-message p { margin: 0; }
.history-heading { display: grid; grid-template-columns: minmax(0, 1fr); flex: 1; gap: 0.125rem; min-width: 0; }
.history-meta { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.125rem 0.625rem; }
.history-date, .history-preview { color: var(--muted-ink); font-size: 0.75rem; font-weight: 400; }
.history-preview { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.history-detail { display: grid; gap: 0.625rem; padding-inline: 0.375rem; overflow-wrap: anywhere; font-size: 0.875rem; }
.history-detail :is(p, h4, ol) { margin: 0; }
.history-detail ol { display: grid; gap: 0.375rem; padding-inline-start: 1.25rem; list-style: decimal; }
.history-detail strong { margin-inline-end: 0.25rem; }

.history-pagination {
  display: grid;
  grid-template-columns: 2.75rem auto 2.75rem;
  justify-content: center;
  align-items: center;
  gap: 0.75rem;
  margin-block-start: 1.25rem;
}

.history-pagination .button { min-height: 2.75rem; padding: 0; }
.history-page-previous { grid-area: 1 / 1; }
.history-page-next { grid-area: 1 / 3; }
.history-page-status { grid-area: 1 / 2; color: var(--muted-ink); font-size: 0.8125rem; }
</style>
