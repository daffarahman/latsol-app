<script setup lang="ts">
import { LogOut, Settings } from '@lucide/vue'

defineProps<{ name: string, image: string | null }>()

const menuId = useId()
const open = ref(false)
const accountRoot = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const options = ref<HTMLElement>()
const signingOut = ref(false)
const message = ref('')

function dismissOutside(event: Event) {
  if (open.value && event.target instanceof Node && !accountRoot.value?.contains(event.target)) open.value = false
}

onMounted(() => {
  document.addEventListener('pointerdown', dismissOutside)
  document.addEventListener('focusin', dismissOutside)
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', dismissOutside)
  document.removeEventListener('focusin', dismissOutside)
})

function dismissOnEscape(event: KeyboardEvent) {
  if (!open.value) return
  event.preventDefault()
  event.stopPropagation()
  open.value = false
  trigger.value?.focus()
}

async function focusOption(direction: 1 | -1) {
  open.value = true
  await nextTick()
  const items = Array.from(options.value?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') ?? [])
  const current = items.findIndex(item => item === document.activeElement)
  const next = current < 0 ? (direction === 1 ? 0 : items.length - 1) : (current + direction + items.length) % items.length
  items[next]?.focus()
}

async function signOut() {
  if (signingOut.value) return
  signingOut.value = true
  message.value = ''

  try {
    await $fetch('/api/auth/sign-out', { method: 'POST' })
    window.location.replace('/')
  } catch {
    signingOut.value = false
    message.value = 'Keluar belum berhasil. Coba lagi.'
  }
}
</script>

<template>
  <div
    ref="accountRoot"
    class="account-menu"
    @keydown.esc="dismissOnEscape"
    @keydown.down.prevent="focusOption(1)"
    @keydown.up.prevent="focusOption(-1)"
  >
    <button
      ref="trigger"
      type="button"
      class="button button--secondary account-trigger"
      aria-label="Menu akun"
      :aria-expanded="open"
      :aria-controls="menuId"
      @click="open = !open"
    >
      <ProfileAvatar :name="name" :image="image" />
    </button>

    <Transition name="account-dropdown">
      <nav
        v-show="open"
        :id="menuId"
        ref="options"
        class="account-dropdown"
        aria-label="Akun Latsol"
        :inert="!open"
      >
        <p class="account-name"><span>{{ name }}</span></p>
        <NuxtLink class="button button--secondary account-option" to="/profil" @click="open = false">
          <Settings :size="18" aria-hidden="true" />
          Pengaturan
        </NuxtLink>
        <button class="button account-option account-logout" type="button" :disabled="signingOut" @click="signOut">
          <LogOut :size="18" aria-hidden="true" />
          {{ signingOut ? 'Sedang keluar…' : 'Keluar' }}
        </button>
        <p v-if="message" class="action-error" role="alert">{{ message }}</p>
      </nav>
    </Transition>
  </div>
</template>

<style scoped>
.account-menu { position: relative; flex: none; }

.account-trigger {
  --avatar-size: 2.125rem;
  width: 2.75rem;
  min-height: 2.75rem;
  padding: 0;
  border-radius: 50%;
}

.account-trigger[aria-expanded='true'] {
  --step: 1px;
  background: var(--sheet);
  transform: translateY(1px);
}

.account-trigger:focus-visible,
.account-option:focus-visible {
  outline: 2px solid var(--blue-deep);
  outline-offset: 2px;
}

.account-dropdown {
  --dropdown-in: 160ms cubic-bezier(0.32, 0.72, 0, 1);
  --dropdown-out: 120ms ease-in;
  position: absolute;
  z-index: 3;
  inset: calc(100% + 0.625rem) 0 auto auto;
  display: grid;
  gap: 0.5rem;
  width: min(15rem, calc(100vw - 2 * var(--gutter)));
  padding: 0.625rem;
  border: 1px solid #deded8;
  border-radius: var(--button-radius);
  background: linear-gradient(180deg, var(--sheet), var(--paper));
  box-shadow: inset 0 1px 0 var(--sheet), 0 3px 0 #deded8, 0 10px 20px #1717161a;
  transform-origin: calc(100% - 1.375rem) top;
}

.account-name {
  margin: 0;
  padding: 0.375rem 0.25rem 0.625rem;
  border-block-end: 1px solid #deded8;
  color: var(--ink);
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.375;
  overflow-wrap: anywhere;
}

.account-name span {
  display: block;
  padding-inline-start: 0.625rem;
  border-inline-start: 4px solid var(--yellow);
}

.account-option {
  justify-content: flex-start;
  gap: 0.625rem;
  min-height: 2.75rem;
  padding-inline: 0.75rem;
  border-radius: var(--row-radius);
}

.account-option svg { flex: none; }

.account-logout:not(:disabled) {
  --step: 2px;
  --button-depth: inset 0 1px 0 #fff5, 0 var(--step) 0 #7c2522, 0 5px 10px #a02c2926;
  background: linear-gradient(180deg, #c53b35, #b4322d 58%, var(--red-ink));
  color: var(--sheet);
  box-shadow: var(--button-depth);
}

.account-logout:hover:not(:disabled) {
  background: linear-gradient(180deg, #b8342e, var(--red-ink));
}

.account-dropdown .action-error { margin: 0.375rem; }
.account-dropdown-enter-active { transition: opacity var(--dropdown-in), transform var(--dropdown-in); }
.account-dropdown-leave-active {
  pointer-events: none;
  transition: opacity var(--dropdown-out), transform var(--dropdown-out);
}

.account-dropdown-enter-from,
.account-dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.97);
}

@media (prefers-reduced-motion: reduce) {
  .account-dropdown-enter-active, .account-dropdown-leave-active { transition: none; }
  .account-trigger[aria-expanded='true'] { transform: none; }
}
</style>
