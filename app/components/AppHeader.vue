<script setup lang="ts">
defineProps<{ credits?: number }>()
</script>

<template>
  <header class="app-header">
    <div class="shell header-inner">
      <a class="skip-link" href="#isi">Langsung ke isi</a>
      <NuxtLink class="wordmark" to="/" aria-label="Latsol, halaman set latihan">Latsol</NuxtLink>
      <span v-if="credits !== undefined" class="credit-tag wallet">{{ credits }} kredit</span>
    </div>
  </header>
</template>
