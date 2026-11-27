<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'

defineProps<{ itemId: string, expanded: boolean }>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <div class="settings-accordion">
    <h3>
      <button
        :id="`${itemId}-toggle`"
        class="button accordion-toggle"
        type="button"
        :aria-expanded="expanded"
        :aria-controls="`${itemId}-panel`"
        @click="emit('toggle')"
      >
        <slot name="title" />
        <ChevronDown class="accordion-chevron" :size="18" aria-hidden="true" />
      </button>
    </h3>
    <div
      :id="`${itemId}-panel`"
      class="accordion-panel"
      :data-expanded="expanded"
      role="region"
      :aria-labelledby="`${itemId}-toggle`"
      :inert="!expanded"
    >
      <div class="accordion-clip">
        <div class="accordion-content"><slot /></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-accordion {
  --panel-open: 250ms;
  --panel-close: 190ms;
  --panel-easing: cubic-bezier(0.77, 0, 0.175, 1);
  min-width: 0;
}

.accordion-toggle {
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0.5rem 1rem;
  text-align: start;
}

.accordion-chevron { flex: none; color: var(--muted-ink); transition: transform var(--panel-close) var(--panel-easing); }
.accordion-toggle[aria-expanded='true'] .accordion-chevron { transform: rotate(180deg); transition-duration: var(--panel-open); }
.accordion-panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--panel-close) var(--panel-easing); }
.accordion-panel[data-expanded='true'] { grid-template-rows: 1fr; transition-duration: var(--panel-open); }
.accordion-clip { min-height: 0; min-width: 0; overflow: hidden; }
.accordion-content { padding: 0.875rem 0.375rem 0.75rem; }

@media (prefers-reduced-motion: reduce) {
  .accordion-chevron, .accordion-toggle[aria-expanded='true'] .accordion-chevron,
  .accordion-panel, .accordion-panel[data-expanded='true'] { transition: none; }
}
</style>
