<script setup>
// A segmented control. The key cap slides to the chosen option.
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";
const props = defineProps({
  modelValue: [String, Number],
  // [{ k, label, title }]
  options: Array,
  label: String,
});
const emit = defineEmits(["update:modelValue"]);
const root = ref(null),
  cap = ref(null),
  ready = ref(false);
let observer;
function place() {
  const b = root.value?.querySelector('[aria-pressed="true"]');
  cap.value = b
    ? { transform: `translateX(${b.offsetLeft}px)`, width: b.offsetWidth + "px" }
    : null;
}
onMounted(() => {
  place();
  observer = new ResizeObserver(place);
  observer.observe(root.value);
  for (const b of root.value.querySelectorAll("button")) observer.observe(b);
  // Do not slide in from the left edge on the first paint.
  requestAnimationFrame(() => (ready.value = true));
});
watch(
  () => props.modelValue,
  () => nextTick(place),
);
onUnmounted(() => observer?.disconnect());
</script>
<template>
  <div ref="root" class="seg" role="group" :aria-label="label">
    <i v-if="cap" class="cap" :class="{ ready }" :style="cap"></i>
    <button
      v-for="o in options"
      :key="o.k"
      type="button"
      :title="o.title"
      :aria-label="o.title"
      :aria-pressed="modelValue === o.k"
      :data-option="o.k"
      @click="modelValue !== o.k && emit('update:modelValue', o.k)"
    >
      <slot :o="o">{{ o.label }}</slot>
    </button>
  </div>
</template>
<style>
.seg {
  display: inline-flex;
  position: relative;
  padding: 3px;
  border-radius: 11px;
  background: var(--slot);
  box-shadow: var(--sunk);
}
.seg button {
  position: relative;
  min-height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  color: var(--soft);
  white-space: nowrap;
}
.seg button:hover {
  color: var(--ink);
}
.seg button[aria-pressed="true"] {
  color: var(--ink);
}
.cap {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 0;
  border-radius: 8px;
  background: var(--key);
  box-shadow: var(--raised);
}
.cap.ready {
  transition:
    transform 0.42s var(--spring),
    width 0.42s var(--spring);
}
.quiet .cap {
  transition: none;
}
</style>
