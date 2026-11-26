<script setup lang="ts">
const props = defineProps<{ name: string, image: string | null }>()
const photo = ref<HTMLImageElement>()
const imageFailed = ref(false)
const imageUrl = computed(() => props.image?.startsWith('https://') ? props.image : undefined)
const initials = computed(() => props.name.trim().split(/\s+/).slice(0, 2)
  .map(word => Array.from(word)[0]?.toUpperCase()).join('') || '?')

watch(imageUrl, () => { imageFailed.value = false })

onMounted(() => {
  if (photo.value?.complete && !photo.value.naturalWidth) imageFailed.value = true
})
</script>

<template>
  <span class="profile-avatar" aria-hidden="true">
    {{ initials }}
    <img
      v-if="imageUrl && !imageFailed"
      ref="photo"
      :src="imageUrl"
      alt=""
      referrerpolicy="no-referrer"
      @error="imageFailed = true"
    >
  </span>
</template>

<style scoped>
.profile-avatar {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: var(--avatar-size, 2rem);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 50%;
  background: var(--yellow);
  color: var(--ink);
  font: 600 calc(var(--avatar-size, 2rem) * 0.43)/1 var(--display);
}

.profile-avatar img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
