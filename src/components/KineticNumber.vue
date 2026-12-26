<template>
  <span
    class="kinetic-num num"
    :class="[`kn-size-${size}`, `kn-slot-${slotStyle}`, flashClass]"
    :data-kinetic-value="displayText"
    :aria-label="displayText"
  >
    <span class="kn-int-group" aria-hidden="true">
      <template v-for="(tok, idx) in intTokens" :key="`i-${idx}`">
        <span v-if="tok.isDigit" class="kn-digit-window">
          <span class="kn-digit-strip" :style="{ transform: `translate3d(0, -${tok.digit * 10}%, 0)` }">
            <span v-for="d in 10" :key="d" class="kn-digit-cell">{{ d - 1 }}</span>
          </span>
        </span>
        <span v-else class="kn-static-char">{{ tok.char }}</span>
      </template>
    </span>

    <span v-if="decTokens.length" class="kn-dec-group" aria-hidden="true">
      <template v-for="(tok, idx) in decTokens" :key="`d-${idx}`">
        <span v-if="tok.isDigit" class="kn-digit-window">
          <span class="kn-digit-strip" :style="{ transform: `translate3d(0, -${tok.digit * 10}%, 0)` }">
            <span v-for="d in 10" :key="d" class="kn-digit-cell">{{ d - 1 }}</span>
          </span>
        </span>
        <span v-else class="kn-static-char">{{ tok.char }}</span>
      </template>
    </span>

    <span v-if="suffixText" class="kn-unit" aria-hidden="true">{{ suffixText }}</span>
  </span>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';

const props = defineProps({
  value: { type: [Number, String], default: 0 },
  decimals: { type: Number, default: -1 },
  unit: { type: String, default: '' },
  formatted: { type: String, default: '' },
  size: { type: String, default: 'card' }, // hero | card | compact | inline
  slotStyle: { type: String, default: 'plain' } // plain | turbine-ring | conduit-bar | caliper-slot | reactor-hex
});

const flashClass = ref('');
let flashTimer = null;

function extractNumeric(val, formattedStr) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const s = String(formattedStr || val || '');
  const m = s.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : NaN;
}

const parsedParts = computed(() => {
  if (props.formatted) {
    const raw = String(props.formatted).trim();
    const m = raw.match(/^([^0-9-]*-?\d[\d,]*)(\.\d+)?(.*)$/);
    if (m) {
      return {
        intPart: m[1] || '',
        decPart: m[2] || '',
        suffix: `${m[3] || ''}${props.unit ? (m[3] ? '' : props.unit) : ''}`
      };
    }
    return { intPart: raw, decPart: '', suffix: props.unit || '' };
  }

  const n = Number(props.value);
  if (!Number.isFinite(n)) {
    return { intPart: String(props.value ?? '--'), decPart: '', suffix: props.unit || '' };
  }
  const str = props.decimals >= 0 ? n.toFixed(props.decimals) : String(n);
  const dotIdx = str.indexOf('.');
  if (dotIdx >= 0) {
    return {
      intPart: str.slice(0, dotIdx),
      decPart: str.slice(dotIdx),
      suffix: props.unit || ''
    };
  }
  return { intPart: str, decPart: '', suffix: props.unit || '' };
});

function toTokens(str) {
  return Array.from(String(str || '')).map((ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      return { isDigit: true, digit: code - 48, char: ch };
    }
    return { isDigit: false, digit: 0, char: ch };
  });
}

const intTokens = computed(() => toTokens(parsedParts.value.intPart));
const decTokens = computed(() => toTokens(parsedParts.value.decPart));
const suffixText = computed(() => parsedParts.value.suffix);
const displayText = computed(
  () => `${parsedParts.value.intPart}${parsedParts.value.decPart}${parsedParts.value.suffix}`
);

const numericTrack = computed(() => extractNumeric(props.value, props.formatted));

watch(numericTrack, (next, prev) => {
  if (!Number.isFinite(next) || !Number.isFinite(prev) || next === prev) return;
  flashClass.value = next > prev ? 'kn-flash-up' : 'kn-flash-down';
  if (flashTimer) clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    flashClass.value = '';
    flashTimer = null;
  }, 560);
});

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer);
});
</script>
