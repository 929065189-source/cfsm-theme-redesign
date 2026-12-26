<template>
  <span class="os-badge" :title="os || 'Linux'">
    <img
      v-if="src && !failed"
      class="os-img"
      :src="src"
      :alt="os || 'OS'"
      loading="lazy"
      @error="failed = true"
    />
    <span v-else>{{ fallbackLetter }}</span>
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { resolveStaticIconUrl } from '../services/apiBase.js';
import { osIconFilename } from '../utils/format.js';

const props = defineProps({
  os: { type: String, default: '' },
  sourceBase: { type: String, default: '' }
});

const failed = ref(false);
const src = computed(() => resolveStaticIconUrl(`/os-icons/${osIconFilename(props.os)}`, props.sourceBase));
const fallbackLetter = computed(() => {
  const s = String(props.os || 'L').trim();
  return s ? s[0].toUpperCase() : 'L';
});

watch(src, () => {
  failed.value = false;
});
</script>
