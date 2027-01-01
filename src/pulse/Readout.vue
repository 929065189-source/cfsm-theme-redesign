<script setup>
import { computed } from "vue";
const props = defineProps({ text: String });
const parts = computed(() =>
  props.text.split("").map((val, i) => ({ val, place: props.text.length - i })),
);
</script>
<template>
  <b class="readout" :aria-label="text"
    ><span v-for="part in parts" :key="part.place" aria-hidden="true"
      ><Transition name="digit"
        ><span :key="part.val">{{ part.val }}</span></Transition
      ></span
    ></b
  >
</template>
<style scoped>
.readout {
  display: inline-flex;
  line-height: 1.25;
}
.readout > span {
  position: relative;
  overflow: hidden;
  display: inline-block;
  white-space: pre;
}
.readout > span > span {
  display: block;
}
.digit-enter-active,
.digit-leave-active {
  transition:
    opacity 0.32s,
    transform 0.44s cubic-bezier(0.16, 0.78, 0.18, 1);
}
.digit-leave-active {
  position: absolute;
  inset: 0;
}
.digit-enter-from {
  transform: translateY(75%);
  opacity: 0;
}
.digit-leave-to {
  transform: translateY(-82%);
  opacity: 0;
}
</style>
