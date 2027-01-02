<script setup>
// One row per region beside the count. With more than five, the same rows run
// along the foot of the display in as many columns as fit. It never scrolls.
import Roll from "./Roll.vue";
import { pingColor, pingText } from "./metrics.js";
defineProps({
  list: Array,
  selected: String,
  lead: String,
  strip: Boolean,
  latencyLabel: String,
  regionName: Function,
});
const emit = defineEmits(["select", "lead"]);
</script>
<template>
  <div class="regionList" :class="{ strip }">
    <button
      v-for="r in list"
      :key="r.k"
      :aria-pressed="selected === r.k"
      :class="{ lead: lead === r.k }"
      @click="emit('select', selected === r.k ? '' : r.k)"
      @pointerenter="emit('lead', r.k)"
      @pointerleave="emit('lead', '')"
    >
      <b>{{ regionName(r.k) }}</b
      ><Roll
        class="regionCount"
        :class="{ short: r.on < r.n }"
        :text="r.on + '/' + r.n"
      /><small
        v-if="r.avg !== null"
        :style="{ color: pingColor(r.avg) }"
        :title="latencyLabel"
        ><Roll :text="pingText(r.avg)" :value="r.avg" /></small
      ><small v-else>—</small>
    </button>
  </div>
</template>
<style>
.regionList {
  display: grid;
  margin-top: auto;
  padding-top: 14px;
}
.regionList button {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 58px;
  gap: 10px;
  min-height: 32px;
  border-radius: 7px;
  text-align: left;
}
.regionList b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
  transition: translate 0.4s var(--ease);
}
.regionList button:is(:hover, .lead) b {
  translate: 5px;
}
.regionList button[aria-pressed="true"] b {
  color: var(--accent);
}
.regionCount {
  color: var(--soft);
}
.regionCount.short {
  color: var(--rtt-high);
}
.regionList small {
  text-align: right;
  font-size: 14px;
}
.regionList:not(.strip) button + button {
  box-shadow: 0 -1px 0 #ffffff0f;
  border-radius: 0;
}
.regionList.strip {
  grid-column: 1 / -1;
  order: 5;
  grid-template-columns: repeat(auto-fit, minmax(176px, 1fr));
  gap: 0 30px;
  margin-top: 18px;
  padding-top: 12px;
  box-shadow: 0 -1px 0 #ffffff12;
}
@media (max-width: 720px) {
  .regionList.strip {
    grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
    gap: 0 22px;
    margin-top: 0;
  }
  .strip button {
    grid-template-columns: minmax(0, 1fr) auto 46px;
    gap: 6px;
  }
}
</style>
