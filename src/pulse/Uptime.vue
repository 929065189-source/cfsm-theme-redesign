<script setup>
// Time since boot, counted from boot_time. Offline nodes stop at the last sample.
import { computed } from "vue";
import Roll from "./Roll.vue";
import { uptimeMs, uptimeClock } from "./metrics.js";
import { useSecond, useStill } from "./motion.js";
const props = defineProps({ s: Object, now: Number, en: Boolean });
const still = useStill(),
  at = useSecond(() => (still.value ? props.now : undefined));
const text = computed(() =>
  uptimeClock(uptimeMs(props.s, Math.max(at.value, props.now || 0)), props.en),
);
</script>
<template><Roll :text="text" /></template>
