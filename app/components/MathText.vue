<script setup lang="ts">
import katex from 'katex'

const props = defineProps<{ text: string }>()

const parts = computed(() => props.text.split(/(\$[^$\n]+\$[.,!?;:]?)/g).filter(Boolean)
  .map((part) => {
    const formulaEnd = part.lastIndexOf('$')
    if (!part.startsWith('$') || formulaEnd < 1) return { text: part }

    return {
      html: katex.renderToString(part.slice(1, formulaEnd), { throwOnError: false, trust: false }),
      punctuation: part.slice(formulaEnd + 1),
    }
  }))
</script>

<template>
  <span>
    <template v-for="(part, index) in parts" :key="index">
      <span v-if="part.html" class="inline-math"><span v-html="part.html" />{{ part.punctuation }}</span>
      <template v-else>{{ part.text }}</template>
    </template>
  </span>
</template>
