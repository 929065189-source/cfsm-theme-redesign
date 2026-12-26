<template>
  <section class="v3-hero-stage" aria-label="Cluster Overview">
    <!-- Left 62%: Online Display + SVG Online Ring + Pacific-Centered Real World Map -->
    <div class="v3-hero-primary">
      <div class="v3-hero-head">
        <div class="v3-hero-copy">
          <div class="v3-hero-eyebrow">
            <span>{{ t('heroOnlineSummary') }}</span>
            <span class="v3-hero-status-pill" :class="healthBadgeClass">
              <span class="v3-status-dot"></span>
              {{ healthBadgeText }}
            </span>
          </div>

          <div class="v3-hero-figure-row">
            <KineticNumber
              class="v3-hero-display-num"
              :class="onlineStatusClass"
              :value="summary.onlineCount"
              :decimals="0"
            />
            <span class="v3-hero-slash">/</span>
            <span class="v3-hero-total-num num">{{ summary.totalCount }}</span>
            <span class="v3-hero-rate-pill num" :class="onlineStatusClass">{{ onlineRate }}%</span>
          </div>

          <p class="v3-hero-subtitle">{{ t('heroTelemetrySub') }}</p>
        </div>

        <!-- Precision SVG Online Rate Circular Gauge -->
        <div class="v3-hero-ring-wrap" :title="`${t('heroOnlineSummary')} ${onlineRate}%`">
          <svg viewBox="0 0 84 84" class="v3-hero-ring-svg" aria-hidden="true">
            <circle
              cx="42"
              cy="42"
              r="34"
              fill="none"
              stroke="var(--border-subtle)"
              stroke-width="4"
            />
            <circle
              cx="42"
              cy="42"
              r="34"
              fill="none"
              :stroke="statusColorVar(onlineStatusClass)"
              stroke-width="4.5"
              stroke-linecap="round"
              :stroke-dasharray="onlineRingDash"
              transform="rotate(-90 42 42)"
            />
            <circle
              cx="42"
              cy="42"
              r="26"
              fill="none"
              stroke="var(--border-hairline)"
              stroke-width="1"
              stroke-dasharray="2 3"
            />
          </svg>
          <div class="v3-hero-ring-center num" :class="onlineStatusClass">
            <span class="v3-hero-ring-pct">{{ onlineRateShort }}%</span>
          </div>
        </div>
      </div>

      <!-- Real Pacific-Centered World Map (Center 150°E, Zero External CDN, M10 Bidirectional Mesh) -->
      <div v-if="regionNodes.length" class="v3-hero-map-block" data-world-map="pacific-centered">
        <div class="v3-world-map-canvas" @mouseleave="clearHoverPin">
          <svg
            :viewBox="`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`"
            class="v3-world-map-svg"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Global Server Geography Map"
          >
            <defs>
              <radialGradient id="v3OceanGrad" cx="50%" cy="46%" r="68%">
                <stop offset="0%" stop-color="var(--map-ocean-center)" />
                <stop offset="100%" stop-color="var(--map-ocean-edge)" />
              </radialGradient>
              <pattern id="v3LandStipple" width="6" height="6" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="0.65" fill="var(--map-stipple)" />
              </pattern>
              <linearGradient id="v3PacificArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="var(--status-normal)" stop-opacity="0.48" />
                <stop offset="50%" stop-color="var(--accent)" stop-opacity="0.92" />
                <stop offset="100%" stop-color="var(--status-good)" stop-opacity="0.58" />
              </linearGradient>
            </defs>

            <!-- Soft Radial Ocean Bathymetry Base -->
            <rect :width="MAP_WIDTH" :height="MAP_HEIGHT" fill="url(#v3OceanGrad)" />

            <!-- Fine 30° Geographic Graticule Grid -->
            <g class="v3-map-graticule" aria-hidden="true">
              <line
                v-for="g in MAP_GRATICULE_LATS"
                :key="`lat-${g.lat}`"
                x1="0"
                :y1="g.y"
                :x2="MAP_WIDTH"
                :y2="g.y"
                stroke="var(--map-grid)"
                :stroke-width="g.isEquator ? 0.85 : 0.55"
                :stroke-dasharray="g.isEquator ? '4 4' : '2 6'"
              />
              <line
                v-for="g in MAP_GRATICULE_LONS"
                :key="`lon-${g.lon}`"
                :x1="g.x"
                y1="10"
                :x2="g.x"
                y2="296"
                stroke="var(--map-grid)"
                :stroke-width="g.isCenter ? 0.8 : 0.5"
                :stroke-dasharray="g.isCenter ? '3 4' : '2 6'"
              />
              <g class="v3-map-ruler">
                <template v-for="g in MAP_GRATICULE_LONS" :key="`tick-${g.lon}`">
                  <line
                    v-if="g.major"
                    :x1="g.x"
                    y1="296"
                    :x2="g.x"
                    y2="300"
                    stroke="var(--map-grid)"
                    stroke-width="0.9"
                  />
                  <text
                    v-if="g.major"
                    :x="g.x"
                    y="313"
                    text-anchor="middle"
                    font-size="12"
                    class="v3-map-ruler-text mono"
                  >{{ g.label }}</text>
                </template>
              </g>
            </g>

            <!-- Soft Coastal Relief Halo -->
            <g class="v3-map-land-halo" aria-hidden="true">
              <path
                v-for="land in WORLD_LAND_PATHS"
                :key="`halo-${land.id}`"
                :d="land.d"
                class="v3-land-halo-path"
              />
            </g>

            <!-- Publication-Grade World Landmass Contours (Pacific-Centered 150°E) -->
            <g class="v3-map-land" aria-hidden="true">
              <path
                v-for="land in WORLD_LAND_PATHS"
                :key="land.id"
                :d="land.d"
                class="v3-land-path"
              />
            </g>

            <!-- Editorial Print Halftone Stipple Texture -->
            <g class="v3-map-land-texture" aria-hidden="true">
              <path
                v-for="land in WORLD_LAND_PATHS"
                :key="`tex-${land.id}`"
                :d="land.d"
                fill="url(#v3LandStipple)"
                stroke="none"
              />
            </g>

            <!-- Single-Region Outward Star Radar Probe Waves -->
            <g
              v-if="mapPins.length === 1"
              class="v3-single-region-radar"
              data-single-region-radar="true"
              :transform="`translate(${mapPins[0].x}, ${mapPins[0].y})`"
              aria-hidden="true"
            >
              <circle r="24" fill="none" stroke="var(--accent)" stroke-width="1" stroke-dasharray="3 4" opacity="0.32" />
              <circle r="44" fill="none" stroke="var(--status-normal)" stroke-width="0.9" stroke-dasharray="2 5" opacity="0.24" />
              <circle r="64" fill="none" stroke="var(--status-good)" stroke-width="0.8" stroke-dasharray="2 6" opacity="0.16" />
              <line x1="-54" y1="0" x2="54" y2="0" stroke="var(--accent)" stroke-width="0.7" stroke-dasharray="2 4" opacity="0.22" />
              <line x1="0" y1="-54" x2="0" y2="54" stroke="var(--accent)" stroke-width="0.7" stroke-dasharray="2 4" opacity="0.22" />
              <circle v-if="showParticles" r="14" fill="none" stroke="var(--accent)" stroke-width="1.4" class="v3-single-radar-wave" />
            </g>

            <!-- Multi-Directional Bidirectional Mesh Routing Arcs (<= 12) -->
            <g v-else class="v3-map-arcs" :data-arc-count="mapArcs.length" aria-hidden="true">
              <g v-for="arc in mapArcs" :key="arc.code" :data-arc-key="arc.code">
                <path
                  :d="arc.d"
                  fill="none"
                  stroke="url(#v3PacificArcGrad)"
                  stroke-width="3.6"
                  stroke-linecap="round"
                  opacity="0.14"
                />
                <path
                  :d="arc.d"
                  fill="none"
                  stroke="url(#v3PacificArcGrad)"
                  stroke-width="1.35"
                  stroke-dasharray="4 4"
                  class="v3-orbital-path"
                  :class="{ 'is-animated': showParticles }"
                />
                <!-- Forward Flow Particle (A -> B, warm terracotta/accent) -->
                <circle
                  v-if="showParticles"
                  r="2.6"
                  fill="var(--accent)"
                  class="v3-orbital-particle is-fwd"
                  data-particle-dir="fwd"
                >
                  <animateMotion :dur="arc.durFwd" repeatCount="indefinite" :path="arc.d" />
                </circle>
                <!-- Reverse Return Particle (B -> A, staggered emerald/cyan) -->
                <circle
                  v-if="showParticles"
                  r="2.1"
                  fill="var(--status-good)"
                  class="v3-orbital-particle is-rev"
                  data-particle-dir="rev"
                >
                  <animateMotion :dur="arc.durRev" :begin="arc.beginRev" repeatCount="indefinite" :path="arc.dRev" />
                </circle>
              </g>
            </g>

            <!-- Uncapped Geographic Region Pins, Micro-Satellites & Frosted Pill Badges -->
            <g
              v-for="pin in mapPins"
              :key="pin.code"
              :transform="`translate(${pin.x}, ${pin.y})`"
              class="v3-map-pin"
              :class="[
                pin.statusClass,
                {
                  active: selectedRegion === pin.code,
                  'is-hovered': hoveredPinCode === pin.code,
                  'is-newly-online': newlyOnlineRegions.has(pin.code),
                },
              ]"
              :data-map-region="pin.code"
              :data-newly-online="newlyOnlineRegions.has(pin.code) ? 'true' : undefined"
              role="button"
              tabindex="0"
              :aria-label="`${pin.regionName} ${pin.online}/${pin.total}`"
              @mouseenter="setHoverPin(pin.code)"
              @focus="setHoverPin(pin.code)"
              @blur="clearHoverPin"
              @click="$emit('select-region', selectedRegion === pin.code ? 'ALL' : pin.code)"
              @keydown.enter.prevent="$emit('select-region', selectedRegion === pin.code ? 'ALL' : pin.code)"
              @keydown.space.prevent="$emit('select-region', selectedRegion === pin.code ? 'ALL' : pin.code)"
            >
              <!-- Soft Breathing Pulse Ripple for Active Online Pins -->
              <circle
                v-if="pin.online > 0 && showParticles"
                r="11"
                fill="none"
                :stroke="pin.colorVar"
                stroke-width="1.2"
                class="v3-pin-breath-ring"
              />
              <!-- Dynamic Radar Online Expansion Ripple when New Server/Region Joins -->
              <circle
                v-if="newlyOnlineRegions.has(pin.code)"
                r="10"
                fill="none"
                stroke="var(--accent)"
                stroke-width="2"
                class="v3-pin-radar-burst"
                data-radar-burst="true"
              />
              <circle r="13" class="v3-pin-halo" :fill="pin.colorVar" fill-opacity="0.14" />
              <circle
                r="8.4"
                fill="none"
                :stroke="pin.colorVar"
                stroke-width="0.9"
                stroke-dasharray="2 2"
                opacity="0.56"
              />

              <!-- Multi-Server Micro-Satellite Dots around Pin -->
              <g v-if="pin.satellites.length" class="v3-pin-satellites" aria-hidden="true">
                <circle
                  v-for="(sat, sIdx) in pin.satellites"
                  :key="sIdx"
                  :cx="sat.x"
                  :cy="sat.y"
                  r="1.75"
                  :fill="sat.online ? pin.colorVar : 'var(--status-muted)'"
                  stroke="var(--surface-card)"
                  stroke-width="0.6"
                />
              </g>

              <circle
                r="5.4"
                fill="var(--surface-card)"
                :stroke="selectedRegion === pin.code ? 'var(--accent)' : pin.colorVar"
                :stroke-width="selectedRegion === pin.code ? 2.1 : 1.5"
              />
              <circle r="2.6" :fill="pin.colorVar" />

              <g :transform="`translate(${pin.labelDx}, ${pin.labelDy})`">
                <rect
                  :x="-pin.pillW / 2"
                  y="-11"
                  :width="pin.pillW"
                  height="21"
                  rx="10.5"
                  fill="var(--surface-elevated)"
                  :stroke="selectedRegion === pin.code ? 'var(--accent)' : 'var(--border-subtle)'"
                  :stroke-width="selectedRegion === pin.code ? 1.3 : 1"
                  opacity="0.94"
                />
                <text
                  y="3.5"
                  text-anchor="middle"
                  font-size="12"
                  font-weight="650"
                  :fill="pin.colorVar"
                  class="mono"
                >
                  {{ pin.badgeText }}
                </text>
              </g>
            </g>
          </svg>

          <!-- Hover / Focus Region Telemetry Tooltip -->
          <div
            v-if="hoveredPin"
            class="v3-map-tooltip"
            :style="hoveredPinTooltipStyle"
            role="tooltip"
            data-map-tooltip="true"
          >
            <div class="v3-map-tt-head">
              <RegionFlag :code="hoveredPin.code" />
              <strong class="v3-map-tt-title">{{ hoveredPin.regionName }}</strong>
              <span class="v3-map-tt-count num" :class="hoveredPin.statusClass">
                {{ hoveredPin.online }}/{{ hoveredPin.total }} {{ t('mapTooltipOnline') }}
              </span>
            </div>
            <div v-if="hoveredPin.avgPing !== null" class="v3-map-tt-avg num">
              <span>{{ t('mapTooltipAvgPing') }}</span>
              <strong :class="statusClassPingValue(hoveredPin.avgPing, hoveredPin.online > 0)">
                {{ Math.round(hoveredPin.avgPing) }}ms
              </strong>
            </div>
            <ul class="v3-map-tt-list">
              <li
                v-for="srv in hoveredPin.previewServers"
                :key="srv.id"
                class="v3-map-tt-item"
              >
                <span class="v3-map-tt-dot" :class="srv.online ? 'is-online' : 'status-muted'"></span>
                <span class="v3-map-tt-name">{{ srv.name }}</span>
                <span
                  v-if="srv.avgPing !== null"
                  class="v3-map-tt-ping num"
                  :class="statusClassPingValue(srv.avgPing, srv.online)"
                >
                  {{ Math.round(srv.avgPing) }}ms
                </span>
                <span v-else class="v3-map-tt-ping num status-muted">{{ srv.online ? '—' : t('offline') }}</span>
              </li>
            </ul>
            <div v-if="hoveredPin.extraCount > 0" class="v3-map-tt-more num">
              {{ t('mapTooltipMore', { n: hoveredPin.extraCount }) }}
            </div>
          </div>
        </div>

        <div class="v3-map-footer">
          <div class="v3-region-pills">
            <button
              type="button"
              class="v3-region-pill"
              :class="{ active: selectedRegion === 'ALL' }"
              @click="$emit('select-region', 'ALL')"
            >
              {{ t('all') }}
              <span class="num">{{ summary.totalCount }}</span>
            </button>
            <button
              v-for="reg in regionNodes"
              :key="reg.code"
              type="button"
              class="v3-region-pill"
              :class="{ active: selectedRegion === reg.code, 'has-alert': reg.hasAlert }"
              @click="$emit('select-region', selectedRegion === reg.code ? 'ALL' : reg.code)"
            >
              <RegionFlag :code="reg.code" />
              <span>{{ reg.code }}</span>
              <span class="num">{{ reg.online }}/{{ reg.total }}</span>
              <span
                v-if="reg.avgPing !== null"
                class="v3-region-ping num"
                :class="selectedRegion === reg.code ? '' : statusClassPingValue(reg.avgPing, reg.online > 0)"
              >
                {{ Math.round(reg.avgPing) }}ms
              </span>
            </button>
          </div>

          <!-- Unified 3-Tier Semantic Status Legend -->
          <div class="v3-status-legend" aria-label="Status Color Legend">
            <span class="v3-legend-item status-good"><i class="v3-legend-dot"></i>{{ t('legendGood') }}</span>
            <span class="v3-legend-item status-warn"><i class="v3-legend-dot"></i>{{ t('legendWarn') }}</span>
            <span class="v3-legend-item status-danger"><i class="v3-legend-dot"></i>{{ t('legendDanger') }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Right 38%: 2 Stacked Vector Telemetry Pods -->
    <div class="v3-hero-stack">
      <!-- Pod 1: Enlarged Global Live Download / Upload Bandwidth + SVG Waveform -->
      <div class="v3-hero-pod">
        <div class="v3-pod-head">
          <span class="v3-pod-label">{{ t('heroLiveBandwidth') }}</span>
          <span class="v3-pod-total num" :class="totalBwClass">
            {{ fmtSpeed(summary.totalNetIn + summary.totalNetOut) }}
          </span>
        </div>

        <div class="v3-bw-grid v3-hero-speed-duo">
          <div class="v3-bw-item v3-hero-speed-card is-down" data-hero-speed="down">
            <span class="v3-bw-dir status-good">
              <span class="v3-speed-dir-badge is-down" aria-hidden="true">↓</span>
              {{ t('speedDownload') }}
            </span>
            <div class="v3-hero-speed-val num" :class="downSpeedClass">
              <KineticNumber :formatted="fmtSpeed(summary.totalNetIn)" size="inline" />
            </div>
          </div>
          <div class="v3-bw-item v3-hero-speed-card is-up" data-hero-speed="up">
            <span class="v3-bw-dir status-normal">
              <span class="v3-speed-dir-badge is-up" aria-hidden="true">↑</span>
              {{ t('speedUpload') }}
            </span>
            <div class="v3-hero-speed-val num" :class="upSpeedClass">
              <KineticNumber :formatted="fmtSpeed(summary.totalNetOut)" size="inline" />
            </div>
          </div>
        </div>

        <!-- Lightweight SVG Bidirectional Bandwidth Pulse Waveform -->
        <svg viewBox="0 0 280 28" class="v3-bw-wave-svg" aria-hidden="true">
          <line x1="0" y1="14" x2="280" y2="14" stroke="var(--border-hairline)" stroke-width="1" />
          <g v-for="(bar, idx) in bwWaveBars" :key="idx">
            <rect
              :x="bar.x"
              :y="14 - bar.upH"
              width="7"
              :height="bar.upH"
              rx="2"
              fill="var(--status-normal)"
              opacity="0.72"
            />
            <rect
              :x="bar.x"
              y="14.5"
              width="7"
              :height="bar.downH"
              rx="2"
              fill="var(--status-good)"
              opacity="0.72"
            />
          </g>
        </svg>
      </div>

      <!-- Pod 2: Global Total Traffic + SVG TX/RX Proportion Vector Bar & Ring + Assets/Pool -->
      <div class="v3-hero-pod">
        <div class="v3-pod-head">
          <span class="v3-pod-label">{{ t('heroTrafficAndAssets') }}</span>
          <span class="v3-pod-total num status-normal">
            {{ fmtBytes(summary.totalTrafficIn + summary.totalTrafficOut) }}
          </span>
        </div>

        <div class="v3-txrx-vector-row">
          <!-- Mini SVG TX/RX Donut -->
          <svg viewBox="0 0 40 40" class="v3-txrx-ring-svg" aria-hidden="true">
            <circle cx="20" cy="20" r="15" fill="none" stroke="var(--status-good)" stroke-width="4.5" opacity="0.82" />
            <circle
              cx="20"
              cy="20"
              r="15"
              fill="none"
              stroke="var(--status-normal)"
              stroke-width="4.5"
              :stroke-dasharray="txRingDash"
              transform="rotate(-90 20 20)"
            />
          </svg>

          <div class="v3-txrx-detail">
            <div class="v3-traffic-split num">
              <span class="status-normal">↑ {{ fmtBytes(summary.totalTrafficOut) }} ({{ txSharePct }}%)</span>
              <span class="v3-sep">·</span>
              <span class="status-good">↓ {{ fmtBytes(summary.totalTrafficIn) }} ({{ rxSharePct }}%)</span>
            </div>
            <!-- SVG Split Proportion Bar -->
            <svg viewBox="0 0 220 8" class="v3-txrx-bar-svg" preserveAspectRatio="none" aria-hidden="true">
              <rect x="0" y="1" width="220" height="6" rx="3" fill="var(--surface-subtle)" />
              <rect x="0" y="1" :width="txBarW" height="6" rx="3" fill="var(--status-normal)" opacity="0.85" />
              <rect
                :x="txBarW + 2"
                y="1"
                :width="Math.max(0, 218 - txBarW)"
                height="6"
                rx="3"
                fill="var(--status-good)"
                opacity="0.85"
              />
            </svg>
          </div>
        </div>

        <div class="v3-pod-divider"></div>

        <div class="v3-pool-row">
          <template v-if="showAssets">
            <span class="v3-pool-label">{{ t('totalAssets') }}</span>
            <span class="v3-pool-val num">{{ formattedAssets }}</span>
          </template>
          <template v-else>
            <span class="v3-pool-label">{{ t('heroComputePool') }}</span>
            <span class="v3-pool-val num">
              {{ summary.totalCores }} vCPU · {{ fmtMB(summary.totalRamMb) }} · {{ fmtMB(summary.totalDiskMb) }}
            </span>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import KineticNumber from './KineticNumber.vue';
import RegionFlag from './RegionFlag.vue';
import { configState } from '../stores/configStore.js';
import { serversState } from '../stores/serversStore.js';
import {
  fmtBytes,
  fmtMB,
  fmtSpeed,
  getAvgPing,
  getMaxLoss,
  isFlagOn,
  isServerOnline,
} from '../utils/format.js';
import {
  statusClassPingValue,
  statusClassSpeed,
  statusColorVar,
} from '../utils/statusColor.js';
import {
  getRegionPoint,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAP_GRATICULE_LATS,
  MAP_GRATICULE_LONS,
  WORLD_LAND_PATHS,
} from '../utils/worldMapData.js';
import { useI18n } from '../composables/useI18n.js';

defineProps({
  selectedRegion: { type: String, default: 'ALL' },
});

defineEmits(['select-region']);

const { lang, t } = useI18n();

// Reduced motion detection
const prefersReducedMotion = ref(false);
let motionMql = null;
function onMotionChange(e) {
  prefersReducedMotion.value = Boolean(e?.matches);
}
onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    motionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
    prefersReducedMotion.value = Boolean(motionMql.matches);
    motionMql.addEventListener?.('change', onMotionChange);
  }
});

// Dynamic newly-online server / region radar ripple detection (event-driven, no polling timers)
const knownServerIds = new Set();
const knownOnlineIds = new Set();
const knownRegionCodes = new Set();
let hasSeededTopology = false;
const newlyOnlineRegions = ref(new Set());
const rippleTimers = new Map();

function triggerRegionRipple(code) {
  const next = new Set(newlyOnlineRegions.value);
  next.add(code);
  newlyOnlineRegions.value = next;
  if (rippleTimers.has(code)) {
    clearTimeout(rippleTimers.get(code));
  }
  const timer = setTimeout(() => {
    const cleaned = new Set(newlyOnlineRegions.value);
    cleaned.delete(code);
    newlyOnlineRegions.value = cleaned;
    rippleTimers.delete(code);
  }, 3200);
  rippleTimers.set(code, timer);
}

watch(
  () => (serversState.servers || []).map((s) => `${s.id}:${String(s.region || s.country_code || 'OTHER').trim().toUpperCase()}:${isServerOnline(s, serversState.nowTs) ? 1 : 0}`),
  () => {
    const list = serversState.servers || [];
    if (!list.length) return;
    if (!hasSeededTopology) {
      for (const s of list) {
        const sid = String(s.id);
        knownServerIds.add(sid);
        if (isServerOnline(s, serversState.nowTs)) knownOnlineIds.add(sid);
        const code = String(s.region || s.country_code || 'OTHER').trim().toUpperCase() || 'OTHER';
        knownRegionCodes.add(code);
      }
      hasSeededTopology = true;
      return;
    }
    for (const s of list) {
      const sid = String(s.id);
      const online = isServerOnline(s, serversState.nowTs);
      const code = String(s.region || s.country_code || 'OTHER').trim().toUpperCase() || 'OTHER';
      const becameOnline = online && !knownOnlineIds.has(sid);
      if (!knownServerIds.has(sid) || !knownRegionCodes.has(code) || becameOnline) {
        knownServerIds.add(sid);
        knownRegionCodes.add(code);
        if (online) knownOnlineIds.add(sid);
        triggerRegionRipple(code);
      } else if (!online) {
        knownOnlineIds.delete(sid);
      }
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  motionMql?.removeEventListener?.('change', onMotionChange);
  for (const timer of rippleTimers.values()) clearTimeout(timer);
  rippleTimers.clear();
});

// Pin hover / focus tooltip state
const hoveredPinCode = ref(null);
function setHoverPin(code) {
  hoveredPinCode.value = code;
}
function clearHoverPin() {
  hoveredPinCode.value = null;
}

const summary = computed(() => {
  const list = serversState.servers || [];
  let onlineCount = 0;
  let highLossCount = 0;
  let totalNetIn = 0;
  let totalNetOut = 0;
  let totalTrafficIn = 0;
  let totalTrafficOut = 0;
  let totalCores = 0;
  let totalRamMb = 0;
  let totalDiskMb = 0;
  const priceTotals = new Map();

  for (const s of list) {
    const on = isServerOnline(s, serversState.nowTs);
    if (on) {
      onlineCount += 1;
      totalNetIn += Number(s.net_in_speed || 0);
      totalNetOut += Number(s.net_out_speed || 0);
      if (getMaxLoss(s) > 15) highLossCount += 1;
    }
    totalTrafficIn += Number(s.net_rx ?? s.net_in_total ?? s.rx_total ?? 0);
    totalTrafficOut += Number(s.net_tx ?? s.net_out_total ?? s.tx_total ?? 0);
    totalCores += Number(s.cpu_cores || 0);
    totalRamMb += Number(s.ram_total || 0);
    totalDiskMb += Number(s.disk_total || 0);

    const price = Number(s.price_amount ?? s.price ?? 0);
    if (Number.isFinite(price) && price > 0 && !isFlagOn(s.is_free)) {
      const cur = String(s.price_currency || s.currency || '$');
      priceTotals.set(cur, (priceTotals.get(cur) || 0) + price);
    }
  }

  return {
    totalCount: list.length,
    onlineCount,
    offlineCount: Math.max(0, list.length - onlineCount),
    highLossCount,
    totalNetIn,
    totalNetOut,
    totalTrafficIn: totalTrafficIn || Number(serversState.stats?.globalNetRx || 0),
    totalTrafficOut: totalTrafficOut || Number(serversState.stats?.globalNetTx || 0),
    totalCores,
    totalRamMb,
    totalDiskMb,
    priceTotals,
  };
});

const onlinePctNum = computed(() =>
  summary.value.totalCount ? (summary.value.onlineCount / summary.value.totalCount) * 100 : 0
);
const onlineRate = computed(() => onlinePctNum.value.toFixed(1));
const onlineRateShort = computed(() => Math.round(onlinePctNum.value));

const onlineStatusClass = computed(() => {
  if (!summary.value.totalCount) return 'status-muted';
  if (summary.value.offlineCount > 0 && onlinePctNum.value < 80) return 'status-danger';
  if (summary.value.offlineCount > 0 || summary.value.highLossCount > 0) return 'status-warn';
  return 'status-good';
});

const onlineRingDash = computed(() => {
  const c = 2 * Math.PI * 34;
  const filled = (Math.max(0, Math.min(100, onlinePctNum.value)) / 100) * c;
  return `${filled.toFixed(1)} ${c.toFixed(1)}`;
});

const healthBadgeClass = computed(() =>
  summary.value.offlineCount > 0 || summary.value.highLossCount > 0 ? 'is-warn' : 'is-ok'
);

const healthBadgeText = computed(() => {
  const parts = [];
  if (summary.value.offlineCount > 0) parts.push(`${summary.value.offlineCount} ${t('heroOfflineAlert')}`);
  if (summary.value.highLossCount > 0) parts.push(`${summary.value.highLossCount} ${t('heroHighLossAlert')}`);
  return parts.length ? parts.join(' · ') : t('heroAllHealthy');
});

const upSpeedClass = computed(() => statusClassSpeed(summary.value.totalNetOut, 'up', summary.value.onlineCount > 0));
const downSpeedClass = computed(() => statusClassSpeed(summary.value.totalNetIn, 'down', summary.value.onlineCount > 0));
const totalBwClass = computed(() =>
  summary.value.totalNetIn + summary.value.totalNetOut > 0 ? 'status-good' : 'status-muted'
);

const bwWaveBars = computed(() => {
  const hist = serversState.bwHistory || [];
  const count = 20;
  let maxSpd = 1024;
  for (const pt of hist) {
    maxSpd = Math.max(maxSpd, Number(pt?.in || 0), Number(pt?.out || 0));
  }
  const pad = Math.max(0, count - hist.length);
  const bars = [];
  for (let i = 0; i < count; i += 1) {
    const pt = i >= pad ? hist[i - pad] : null;
    const up = pt ? Number(pt.out || 0) : 0;
    const down = pt ? Number(pt.in || 0) : 0;
    const upH = pt ? Math.max(2, Math.min(13, Math.round((up / maxSpd) * 11 + 2))) : 2;
    const downH = pt ? Math.max(2, Math.min(13, Math.round((down / maxSpd) * 11 + 2))) : 2;
    bars.push({ x: 4 + i * 13.8, upH, downH });
  }
  return bars;
});

const txShare = computed(() => {
  const tot = summary.value.totalTrafficIn + summary.value.totalTrafficOut;
  if (tot <= 0) return 0.5;
  return Math.max(0.05, Math.min(0.95, summary.value.totalTrafficOut / tot));
});
const txSharePct = computed(() => Math.round(txShare.value * 100));
const rxSharePct = computed(() => 100 - txSharePct.value);
const txRingDash = computed(() => {
  const c = 2 * Math.PI * 15;
  return `${(txShare.value * c).toFixed(1)} ${c.toFixed(1)}`;
});
const txBarW = computed(() => Math.round(txShare.value * 218));

const showAssets = computed(
  () => isFlagOn(serversState.sysConfig?.show_price) && summary.value.priceTotals.size > 0
);

const formattedAssets = computed(() => {
  const parts = [];
  for (const [currency, amount] of summary.value.priceTotals.entries()) {
    parts.push(`${currency}${amount.toFixed(2)}`);
  }
  return parts.join(' + ');
});

const regionNodes = computed(() => {
  const map = new Map();
  for (const s of serversState.servers || []) {
    const code = String(s.region || s.country_code || 'OTHER').trim().toUpperCase() || 'OTHER';
    if (!map.has(code)) {
      map.set(code, {
        code,
        total: 0,
        online: 0,
        pingSum: 0,
        pingCount: 0,
        hasAlert: false,
        hasOffline: false,
        servers: [],
      });
    }
    const g = map.get(code);
    g.total += 1;
    const on = isServerOnline(s, serversState.nowTs);
    const avg = on ? getAvgPing(s) : null;
    const validPing = typeof avg === 'number' && Number.isFinite(avg) && avg > 0 ? avg : null;
    g.servers.push({
      id: s.id,
      name: s.name || s.id,
      online: on,
      avgPing: validPing,
    });
    if (on) {
      g.online += 1;
      if (validPing !== null) {
        g.pingSum += validPing;
        g.pingCount += 1;
      }
      if (getMaxLoss(s) > 15) g.hasAlert = true;
    } else {
      g.hasAlert = true;
      g.hasOffline = true;
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.total - a.total || a.code.localeCompare(b.code))
    .map((g) => ({
      ...g,
      avgPing: g.pingCount ? g.pingSum / g.pingCount : null,
    }));
});

// Uncapped mapPins: every region in regionNodes renders on its true projected coordinates
const mapPins = computed(() => {
  const list = regionNodes.value;
  const placedLabels = [];

  return list.map((item) => {
    const pt = getRegionPoint(item.code);
    const statusClass =
      item.online === 0
        ? 'status-muted'
        : item.hasAlert
          ? 'status-danger'
          : item.hasOffline
            ? 'status-warn'
            : 'status-good';
    const badgeText =
      item.online === item.total
        ? `${item.code} · ${item.total}`
        : `${item.code} · ${item.online}/${item.total}`;
    const pillW = Math.max(54, Math.round(badgeText.length * 7.6 + 15));

    // Preferred label anchor by region cluster, then collision-avoidance nudge
    let labelDx = 0;
    let labelDy = -21;
    if (item.code === 'SG' || item.code === 'MY' || item.code === 'ID' || item.code === 'AU') {
      labelDx = -18;
      labelDy = 23;
    } else if (item.code === 'HK' || item.code === 'MO' || item.code === 'TW') {
      labelDx = -34;
      labelDy = -19;
    } else if (item.code === 'JP' || item.code === 'KR') {
      labelDx = 32;
      labelDy = -19;
    } else if (item.code === 'US' || item.code === 'CA') {
      labelDx = 24;
      labelDy = -21;
    } else if (item.code === 'GB' || item.code === 'UK' || item.code === 'IE' || item.code === 'FR') {
      labelDx = -24;
      labelDy = -21;
    } else if (item.code === 'DE' || item.code === 'NL' || item.code === 'CH') {
      labelDx = 26;
      labelDy = 22;
    }

    // Clamp pill center inside map canvas and nudge if overlapping a placed label
    const clampX = (cx) => Math.max(pillW / 2 + 4, Math.min(MAP_WIDTH - pillW / 2 - 4, cx));
    const clampY = (cy) => Math.max(16, Math.min(286, cy));
    let cx = clampX(pt.x + labelDx);
    let cy = clampY(pt.y + labelDy);

    const offsets = [
      [0, 0],
      [0, 42],
      [34, -20],
      [-34, -20],
      [34, 22],
      [-34, 22],
      [0, -40],
    ];
    for (const [ox, oy] of offsets) {
      const tx = clampX(pt.x + labelDx + ox);
      const ty = clampY(pt.y + labelDy + oy);
      const hit = placedLabels.some(
        (b) => Math.abs(tx - b.cx) < (pillW + b.w) / 2 + 4 && Math.abs(ty - b.cy) < 22
      );
      if (!hit) {
        cx = tx;
        cy = ty;
        break;
      }
    }
    placedLabels.push({ cx, cy, w: pillW });
    labelDx = Math.round((cx - pt.x) * 10) / 10;
    labelDy = Math.round((cy - pt.y) * 10) / 10;

    // Micro-satellite dots when region hosts multiple servers
    const satCount = item.total > 1 ? Math.min(item.total, 6) : 0;
    const satellites = [];
    for (let i = 0; i < satCount; i += 1) {
      const ang = (-Math.PI / 2) + (i * Math.PI * 2) / satCount;
      satellites.push({
        x: Math.round(Math.cos(ang) * 11.4 * 10) / 10,
        y: Math.round(Math.sin(ang) * 11.4 * 10) / 10,
        online: i < item.online,
      });
    }

    const regionName = lang.value === 'en' ? `${pt.code} (${pt.labelEn})` : `${pt.labelZh} · ${pt.code}`;
    const sortedServers = [...item.servers].sort((a, b) => Number(b.online) - Number(a.online));
    const previewServers = sortedServers.slice(0, 5);
    const extraCount = Math.max(0, sortedServers.length - previewServers.length);

    return {
      ...item,
      x: pt.x,
      y: pt.y,
      regionName,
      statusClass,
      colorVar: statusColorVar(statusClass),
      badgeText,
      pillW,
      labelDx,
      labelDy,
      satellites,
      previewServers,
      extraCount,
    };
  });
});

const hoveredPin = computed(() =>
  hoveredPinCode.value ? mapPins.value.find((p) => p.code === hoveredPinCode.value) || null : null
);

const hoveredPinTooltipStyle = computed(() => {
  const pin = hoveredPin.value;
  if (!pin) return {};
  const xPct = (pin.x / MAP_WIDTH) * 100;
  const yPct = Math.max(8, Math.min(92, (pin.y / MAP_HEIGHT) * 100));
  const showAbove = pin.y >= MAP_HEIGHT * 0.46;
  const ty = showAbove ? 'calc(-100% - 14px)' : '14px';
  if (xPct < 24) {
    return {
      left: '8px',
      top: `${yPct.toFixed(1)}%`,
      transform: `translate(0, ${ty})`,
    };
  }
  if (xPct > 76) {
    return {
      right: '8px',
      top: `${yPct.toFixed(1)}%`,
      transform: `translate(0, ${ty})`,
    };
  }
  return {
    left: `${xPct.toFixed(1)}%`,
    top: `${yPct.toFixed(1)}%`,
    transform: `translate(-50%, ${ty})`,
  };
});

// Multi-Directional Bidirectional Mesh Topology (2-5 regions full mesh; >5 hub + neighbor <= 12)
const mapArcs = computed(() => {
  const pins = mapPins.value;
  if (pins.length < 2) return [];

  const pairs = [];
  const seen = new Set();
  const addPair = (a, b) => {
    if (!a || !b || a.code === b.code) return;
    const key = a.code < b.code ? `${a.code}::${b.code}` : `${b.code}::${a.code}`;
    if (seen.has(key) || pairs.length >= 12) return;
    seen.add(key);
    pairs.push([a, b]);
  };

  if (pins.length <= 5) {
    // Full mesh for 2..5 regions (max 10 arcs)
    for (let i = 0; i < pins.length; i += 1) {
      for (let j = i + 1; j < pins.length; j += 1) {
        addPair(pins[i], pins[j]);
      }
    }
  } else {
    // >5 regions: backbone hub (top 2) + nearest-neighbor geographic chain, capped at 12
    const hub = pins[0];
    for (let i = 1; i < Math.min(pins.length, 6); i += 1) {
      addPair(hub, pins[i]);
    }
    // Ensure every remaining region connects to its nearest hub/neighbor
    for (let i = 1; i < pins.length && pairs.length < 12; i += 1) {
      const cur = pins[i];
      let nearest = null;
      let bestDist = Infinity;
      for (let j = 0; j < pins.length; j += 1) {
        if (i === j) continue;
        const cand = pins[j];
        const key = cur.code < cand.code ? `${cur.code}::${cand.code}` : `${cand.code}::${cur.code}`;
        if (seen.has(key)) continue;
        const d = Math.hypot(cur.x - cand.x, cur.y - cand.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = cand;
        }
      }
      if (nearest) addPair(cur, nearest);
    }
  }

  return pairs.map(([a, b], idx) => {
    const mx = (a.x + b.x) / 2;
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const lift = Math.min(68, Math.max(18, dist * 0.22));
    const curveSign = idx % 2 === 0 ? -1 : -0.65;
    const my = Math.max(18, Math.min(282, Math.min(a.y, b.y) + lift * curveSign));
    const cx = (mx + ((idx % 3) - 1) * 8).toFixed(1);
    const cy = my.toFixed(1);
    return {
      code: `${a.code}-${b.code}`,
      d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`,
      dRev: `M ${b.x} ${b.y} Q ${cx} ${cy} ${a.x} ${a.y}`,
      durFwd: `${(2.5 + (idx % 5) * 0.38).toFixed(2)}s`,
      durRev: `${(3.05 + ((idx + 2) % 5) * 0.42).toFixed(2)}s`,
      beginRev: `-${(0.65 + (idx % 4) * 0.45).toFixed(2)}s`,
    };
  });
});

const showParticles = computed(
  () => !prefersReducedMotion.value && configState.themeOptions.fxIntensity !== 'minimal'
);
</script>
