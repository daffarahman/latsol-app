<script setup lang="ts">
import { CircleUserRound, Link2, Terminal } from '@lucide/vue'
import type { DeveloperPractice } from '#shared/account'

useHead({ title: 'Pengaturan' })

const route = useRoute()
const loginRoute = { path: '/login', query: { lanjut: '/profil' } }
const { data: settings, error: loadError, status, refresh } = await useFetch('/api/account/settings')
const { data: account } = useNuxtData<{ name: string | null }>('current-account')

function returnToLogin() {
  return navigateTo(loginRoute, { replace: true })
}

if (loadError.value?.statusCode === 401) await returnToLogin()
watch(() => loadError.value?.statusCode, (code) => {
  if (code === 401) void returnToLogin()
})
watch(() => account.value?.name, (name) => {
  if (name === null) void returnToLogin()
})

const sections = [
  { id: 'profil', title: 'Profil', icon: CircleUserRound },
  { id: 'login', title: 'Metode login', icon: Link2 },
  { id: 'developer', title: 'Developer', icon: Terminal },
] as const
const isDeveloper = computed(() => settings.value?.role === 'developer')
const visibleSections = computed(() => sections.filter(section => section.id !== 'developer' || isDeveloper.value))
const activeSection = computed(() => visibleSections.value.find(section => section.id === route.query.bagian)?.id ?? 'profil')
const panel = ref<HTMLElement>()

watch(activeSection, () => panel.value?.querySelector('h2')?.focus(), { flush: 'post' })

const name = ref(settings.value?.name ?? '')
const saving = ref(false)
const saved = ref(false)
const saveError = ref('')
const canSave = computed(() => !!name.value.trim() && name.value.trim() !== settings.value?.name)

watch(() => settings.value?.name, (value) => { name.value = value ?? '' })

async function saveProfile() {
  if (!settings.value || !canSave.value || saving.value) return
  const updatedName = name.value.trim()
  saving.value = true
  saved.value = false
  saveError.value = ''

  try {
    await $fetch('/api/auth/update-user', { method: 'POST', body: { name: updatedName } })
    if (settings.value) settings.value = { ...settings.value, name: updatedName }
    void refreshNuxtData('current-account')
    saved.value = true
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) await returnToLogin()
    else saveError.value = 'Perubahan belum tersimpan. Coba lagi.'
  } finally {
    saving.value = false
  }
}

function updatePractice(practice: DeveloperPractice) {
  if (settings.value) settings.value = { ...settings.value, practice }
  clearNuxtData('active-practice')
}
</script>

<template>
  <AppHeader />
  <main id="isi" class="shell settings-page" tabindex="-1">
    <h1>Pengaturan</h1>

    <div v-if="settings" class="settings-layout">
      <nav class="settings-nav" aria-label="Bagian pengaturan">
        <NuxtLink
          v-for="section in visibleSections"
          :key="section.id"
          class="settings-nav-link"
          :to="{ path: '/profil', query: section.id === 'profil' ? {} : { bagian: section.id } }"
          :aria-current="activeSection === section.id ? 'page' : undefined"
        >
          <component :is="section.icon" :size="17" aria-hidden="true" />
          {{ section.title }}
        </NuxtLink>
      </nav>

      <div ref="panel" class="settings-sheet">
        <AccountConnections
          v-if="activeSection === 'login'"
          :providers="settings.providers"
          @unauthorized="returnToLogin"
        />
        <DeveloperSettings
          v-else-if="activeSection === 'developer' && settings.practice"
          :practice="settings.practice"
          @update="updatePractice"
          @unauthorized="returnToLogin"
          @refresh="refresh()"
        />
        <section v-else aria-labelledby="settings-panel-title">
          <h2 id="settings-panel-title" tabindex="-1">Profil</h2>
          <div class="profile-identity">
            <ProfileAvatar :name="settings.name" :image="settings.image" />
            <div class="profile-account">
              <p>{{ settings.email }}</p>
              <p class="settings-muted">{{ isDeveloper ? 'Developer' : 'Pengguna' }}</p>
            </div>
          </div>

          <form class="profile-form" @submit.prevent="saveProfile">
            <div class="profile-field">
              <label for="profile-name">Nama tampilan</label>
              <input
                id="profile-name"
                v-model="name"
                class="settings-input"
                type="text"
                autocomplete="nickname"
                maxlength="80"
                required
                :disabled="saving"
                @input="saved = false; saveError = ''"
              >
            </div>

            <button class="button settings-button settings-button--primary" type="submit" :disabled="saving || !canSave">
              {{ saving ? 'Menyimpan…' : 'Simpan perubahan' }}
            </button>
            <p v-if="saveError" class="action-error" role="alert">{{ saveError }}</p>
            <p v-show="!saveError" class="settings-feedback" role="status">{{ saved ? 'Nama profil tersimpan.' : '' }}</p>
          </form>
        </section>
      </div>
    </div>
    <div v-else class="settings-sheet">
      <p v-if="status === 'pending'" role="status">Memuat pengaturan…</p>
      <template v-else>
        <p role="alert">Pengaturan belum bisa dimuat.</p>
        <button class="button settings-button" type="button" @click="refresh()">Coba lagi</button>
      </template>
    </div>
  </main>
</template>

<style>
.settings-page {
  --settings-line: #e8e8e3;
  --settings-control: #d5d5cf;
  --settings-padding: clamp(1rem, 3vw, 1.75rem);
  max-width: 59rem;
  padding-block: clamp(1.25rem, 4vw, 2.75rem) 2rem;
}

.settings-page h1 { margin: 0 0 1rem; font: 600 1.5rem/1.1 var(--display); letter-spacing: -0.015em; }
.settings-page h2 { margin: 0; font: 600 1.375rem/1.25 var(--display); }
.settings-page h3 { margin: 0; font-size: 0.9375rem; font-weight: 600; }
.settings-description { margin: 0.375rem 0 0; color: var(--muted-ink); font-size: 0.875rem; }
.settings-muted { color: var(--muted-ink); font-size: 0.8125rem; }
.settings-feedback { margin: 0.75rem 0 0; color: var(--blue-deep); font-size: 0.875rem; }
.settings-feedback:empty { margin: 0; }

.settings-layout { display: grid; gap: 0.875rem; align-items: start; }
.settings-nav { display: flex; gap: 0.125rem; border-block-end: 1px solid var(--settings-line); }
.settings-nav-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: clamp(0.25rem, 1vw, 0.5rem);
  min-height: 2.75rem;
  padding-inline: clamp(0.375rem, 2vw, 0.75rem);
  border-block-end: 2px solid transparent;
  color: var(--muted-ink);
  font-size: 0.8125rem;
  font-weight: 550;
  text-decoration: none;
  white-space: nowrap;
}

.settings-nav-link svg { flex: none; }
.settings-nav-link:hover { color: var(--ink); background: #edede9; }
.settings-nav-link[aria-current='page'] { border-block-end-color: var(--ink); color: var(--ink); }

.settings-sheet {
  min-width: 0;
  padding: var(--settings-padding);
  border: 1px solid var(--settings-line);
  border-radius: 1rem;
  background: var(--sheet);
}

.settings-sheet > p { margin: 0 0 0.75rem; }
.settings-page :is(a, button, input):focus-visible { outline: 2px solid var(--blue-deep); outline-offset: 2px; }

.settings-input { min-height: 2.75rem; min-width: 0; padding-inline: 0.625rem; border: 1px solid var(--settings-control); border-radius: 0.5rem; color: var(--ink); font-size: 1rem; }
.settings-page .settings-button { min-height: 2.75rem; padding-inline: 0.75rem; border: 1px solid var(--settings-control); border-radius: 0.5rem; background: var(--sheet); color: var(--ink); font-size: 0.8125rem; }
.settings-page .settings-button:hover:not(:disabled) { background: var(--paper); }
.settings-page .settings-button--primary { border-color: var(--ink); background: var(--ink); color: var(--sheet); }
.settings-page .settings-button--primary:hover:not(:disabled) { background: #30302e; }
.settings-page .settings-button--danger { color: var(--red-ink); }
.settings-page .settings-button--danger:hover:not(:disabled) { background: var(--red-paper); }
.settings-page .settings-button:disabled { border-color: var(--settings-line); background: var(--paper); color: var(--muted-ink); }

.profile-identity {
  --avatar-size: 2.75rem;
  display: flex;
  align-items: center;
  gap: 0.875rem;
  margin-block: 1rem;
  padding-block-end: 1rem;
  border-block-end: 1px solid var(--settings-line);
}

.profile-account { min-width: 0; overflow-wrap: anywhere; }
.profile-account p { margin: 0; }
.profile-account p:first-child { font-size: 0.9375rem; font-weight: 550; }
.profile-form { display: grid; justify-items: start; gap: 1rem; }
.profile-field { display: grid; gap: 0.375rem; width: min(100%, 26rem); }
.profile-field label { font-size: 0.875rem; font-weight: 600; }
.profile-form .settings-feedback { margin: 0; }

@media (min-width: 56rem) {
  .settings-page h1 { font-size: 2rem; }
  .settings-layout { grid-template-columns: 12rem minmax(0, 1fr); gap: 1.5rem; }
  .settings-nav { flex-direction: column; gap: 0.25rem; border: 0; }
  .settings-nav-link { justify-content: flex-start; padding-inline: 0.75rem; border: 0; border-radius: 0.5rem; font-size: 0.875rem; }
  .settings-nav-link[aria-current='page'] { background: #eaeae5; }
}

@media (max-width: 22rem) {
  .settings-nav-link svg { display: none; }
}
</style>
