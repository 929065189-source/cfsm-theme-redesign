<template>
  <span class="flag-img-wrap" :title="upperCode">
    <img
      v-if="src && !failed"
      class="flag-img"
      :src="src"
      :alt="upperCode"
      loading="lazy"
      @error="failed = true"
    />
    <span v-else class="flag-fallback mono">{{ upperCode.slice(0, 2) || '--' }}</span>
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { resolveStaticIconUrl } from '../services/apiBase.js';

const props = defineProps({
  code: { type: String, default: '' },
  sourceBase: { type: String, default: '' }
});

const failed = ref(false);
const upperCode = computed(() => String(props.code || '').trim().toUpperCase());
const src = computed(() => {
  const c = upperCode.value.toLowerCase();
  if (!c) return '';
  return resolveStaticIconUrl(`/flags/${c}.svg`, props.sourceBase);
});

watch(src, () => {
  failed.value = false;
});
</script>
