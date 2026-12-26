<template>
  <section v-if="regions.length > 0" class="topo-panel v2-topo-deck glass" data-depth-layer="1">
    <div class="topo-svg-wrap">
      <svg class="topo-svg" viewBox="0 0 540 132" role="img" :aria-label="t('topoTitle')">
        <defs>
          <linearGradient id="cfsmArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.32" />
            <stop offset="50%" stop-color="var(--accent)" stop-opacity="0.95" />
            <stop offset="100%" stop-color="var(--ok)" stop-opacity="0.72" />
          </linearGradient>
          <linearGradient id="cfsmAlertArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="var(--warn)" stop-opacity="0.55" />
            <stop offset="50%" stop-color="var(--danger)" stop-opacity="0.98" />
            <stop offset="100%" stop-color="var(--warn)" stop-opacity="0.6" />
          </linearGradient>
          <filter id="cfsmGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <!-- Perspective latitude / longitude deck grid -->
        <g stroke="var(--border-hairline)" stroke-width="0.75" opacity="0.75">
          <line x1="16" y1="28" x2="524" y2="28" stroke-dasharray="3 6" />
          <line x1="12" y1="66" x2="528" y2="66" stroke-dasharray="3 6" />
          <line x1="8" y1="104" x2="532" y2="104" stroke-dasharray="3 6" />
          <line x1="110" y1="12" x2="90" y2="120" stroke-dasharray="2 7" opacity="0.55" />
          <line x1="270" y1="12" x2="270" y2="120" stroke-dasharray="2 7" opacity="0.55" />
          <line x1="430" y1="12" x2="450" y2="120" stroke-dasharray="2 7" opacity="0.55" />
        </g>

        <!-- Stylized continents -->
        <path d="M55,48 Q95,30 148,40 Q182,47 196,70 Q170,86 128,84 Q82,80 55,48 Z" fill="var(--border-hairline)" opacity="0.48" />
        <path d="M168,88 Q192,82 212,94 Q198,107 174,102 Z" fill="var(--border-hairline)" opacity="0.48" />
        <path d="M232,34 Q278,26 316,40 Q322,62 288,70 Q244,66 232,34 Z" fill="var(--border-hairline)" opacity="0.42" />
        <path d="M352,34 Q415,22 478,40 Q496,58 465,80 Q422,88 382,74 Q350,62 352,34 Z" fill="var(--border-hairline)" opacity="0.48" />

        <!-- Bezier transmission arcs + glowing packet streams -->
        <g v-for="arc in arcs" :key="arc.id">
          <path
            :id="`arc-path-${arc.id}`"
            class="topo-arc"
            :class="{ 'topo-arc-alert': arc.hasAlert }"
            :d="arc.d"
            :stroke="arc.hasAlert ? 'url(#cfsmAlertArcGrad)' : 'url(#cfsmArcGrad)'"
          />
          <template v-if="enableMotion">
            <circle
              v-for="p in packetIndices"
              :key="`${arc.id}-p-${p}`"
              class="topo-packet"
              :r="arc.hasAlert ? 2.6 : 2.2"
              :fill="arc.hasAlert ? 'var(--danger)' : 'var(--accent)'"
              filter="url(#cfsmGlow)"
            >
              <animateMotion
                :dur="`${arc.dur}s`"
                :begin="`${(p * arc.dur) / packetIndices.length}s`"
                repeatCount="indefinite"
              >
                <mpath :href="`#arc-path-${arc.id}`" />
              </animateMotion>
            </circle>
          </template>
        </g>

        <!-- Region beacons with multi-layer sonar ripples -->
        <g
          v-for="node in regions"
          :key="node.code"
          class="topo-node"
          :class="{ 'is-selected': node.selected, 'has-alert': node.criticalCount > 0 || node.offlineCount > 0 }"
          :data-region-click="node.code"
          :transform="`translate(${node.x}, ${node.y})`"
          @click="$emit('select-region', node.code)"
        >
          <circle
            v-if="enableMotion"
            class="sonar-ring sonar-ring-1"
            r="10"
            fill="none"
            :stroke="node.color"
            stroke-width="1.3"
          />
          <circle
            v-if="enableMotion"
            class="sonar-ring sonar-ring-2"
            r="10"
            fill="none"
            :stroke="node.color"
            stroke-width="1"
          />
          <circle class="outer" :r="node.selected ? 21 : 16" :fill="node.color" :opacity="node.selected ? 0.28 : 0.16" />
          <circle :r="node.count >= 5 ? 7.5 : 6" :fill="node.color" stroke="var(--surface-elevated)" stroke-width="2" />
          <text
            x="0"
            :y="node.y > 78 ? 22 : -15"
            text-anchor="middle"
            fill="var(--text-primary)"
            font-size="10.5"
            font-weight="750"
          >
            {{ node.code }} · {{ node.count }}{{ node.criticalCount > 0 ? ` (!${node.criticalCount})` : '' }}
          </text>
        </g>
      </svg>
    </div>

    <div class="topo-side">
      <div class="topo-title-row">
        <div class="topo-title">{{ t('topoTitle') }}</div>
        <div class="topo-hint">{{ t('topoHint') }}</div>
      </div>
      <div class="topo-capsules">
        <button
          v-for="node in regions"
          :key="node.code"
          class="topo-cap"
          :class="{ active: selectedRegion === node.code, 'cap-alert': node.criticalCount > 0 || node.offlineCount > 0 }"
          :data-region-click="node.code"
          type="button"
          @click="$emit('select-region', node.code)"
        >
          <div class="topo-cap-top">
            <span class="topo-cap-code">
              <RegionFlag :code="node.code" />
              {{ node.code }}
            </span>
            <span class="topo-cap-count num">{{ node.count }}</span>
          </div>
          <div class="topo-cap-meta" :style="{ color: node.metaColor }">{{ node.metaText }}</div>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from '../composables/useI18n.js';
import { configState } from '../stores/configStore.js';
import { getMaxLoss, getTrafficRatio, isServerOnline } from '../utils/format.js';
import RegionFlag from './RegionFlag.vue';

const props = defineProps({
  servers: { type: Array, default: () => [] },
  regionStats: { type: Object, default: () => ({}) },
  selectedRegion: { type: String, default: 'ALL' },
  showTf: { type: Boolean, default: false },
  globalLiveSpeed: { type: Number, default: 0 }
});

defineEmits(['select-region']);

const { t } = useI18n();

const REGION_COORDS = {
  CN: [130, 52],
  HK: [152, 62],
  TW: [172, 58],
  JP: [204, 46],
  KR: [186, 44],
  SG: [194, 94],
  AU: [218, 108],
  GB: [258, 38],
  DE: [280, 42],
  NL: [270, 38],
  FR: [266, 46],
  RU: [312, 32],
  US: [428, 54],
  CA: [414, 36]
};

const enableMotion = computed(() => configState.themeOptions.fxIntensity !== 'minimal');

const packetIndices = computed(() => {
  if (configState.themeOptions.fxIntensity === 'balanced') return [0];
  const mbps = Number(props.globalLiveSpeed || 0) / 1048576;
  if (mbps >= 20) return [0, 1, 2];
  if (mbps >= 2) return [0, 1];
  return [0, 1];
});

const speedFactor = computed(() => {
  const mbps = Number(props.globalLiveSpeed || 0) / 1048576;
  // Higher live bandwidth -> faster glowing packet stream (range 1.6s .. 4.4s)
  return Math.max(1.6, Math.min(4.4, 4.0 - Math.log10(1 + mbps) * 1.1));
});

const regions = computed(() => {
  const counts = { ...(props.regionStats || {}) };
  if (Object.keys(counts).length === 0) {
    for (const s of props.servers) {
      const code = String(s.region || '').trim().toUpperCase();
      if (!code) continue;
      counts[code] = (counts[code] || 0) + 1;
    }
  }

  let fallbackIdx = 0;
  return Object.entries(counts)
    .filter(([, count]) => Number(count) > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([rawCode, count]) => {
      const code = rawCode.toUpperCase();
      const matching = props.servers.filter((s) => String(s.region || '').toUpperCase() === code);
      const offlineCount = matching.filter((s) => !isServerOnline(s)).length;
      const criticalCount = matching.filter((s) => getMaxLoss(s) > 15).length;
      const warnCount = matching.filter(
        (s) => (getMaxLoss(s) > 5 && getMaxLoss(s) <= 15) || (props.showTf && getTrafficRatio(s) > 75)
      ).length;

      let color = 'var(--ok)';
      let metaText = t('allHealthy');
      let metaColor = 'var(--text-muted)';
      if (offlineCount > 0) {
        color = 'var(--danger)';
        metaText = `${offlineCount} ${t('offline')}`;
        metaColor = 'var(--danger)';
      } else if (criticalCount > 0) {
        color = 'var(--danger)';
        metaText = t('alertSummary', { n: criticalCount });
        metaColor = 'var(--danger)';
      } else if (warnCount > 0) {
        color = 'var(--warn)';
        metaText = t('alertSummary', { n: warnCount });
        metaColor = 'var(--warn)';
      }

      const coord = REGION_COORDS[code] || [100 + ((fallbackIdx++ * 75) % 360), 68];
      return {
        code,
        count: Number(count),
        x: coord[0],
        y: coord[1],
        color,
        offlineCount,
        criticalCount,
        metaText,
        metaColor,
        selected: props.selectedRegion === code
      };
    });
});

const arcs = computed(() => {
  const list = regions.value;
  const out = [];
  for (let i = 0; i < list.length && i < 6; i++) {
    for (let j = i + 1; j < list.length && j < 6; j++) {
      const a = list[i];
      const b = list[j];
      const mx = (a.x + b.x) / 2;
      const my = Math.max(12, Math.min(a.y, b.y) - 26);
      const hasAlert = a.criticalCount > 0 || b.criticalCount > 0 || a.offlineCount > 0 || b.offlineCount > 0;
      const dur = Number((speedFactor.value + ((i + j) % 3) * 0.45).toFixed(2));
      out.push({
        id: `${a.code}-${b.code}`,
        d: `M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`,
        hasAlert,
        dur
      });
    }
  }
  return out;
});
</script>
