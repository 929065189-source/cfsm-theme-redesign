<template>
  <div
    v-if="regionNodes.length"
    class="v3-hero-map-block"
    :class="{ mapExpanded: expanded }"
    @keydown.esc.stop="expanded = false"
    data-world-map="pacific-centered"
  >
    <div class="v3-world-map-canvas" @mouseleave="clearHoverPin">
      <div class="mapToolbar" @keydown.esc.stop="expanded = false">
        <span><Globe2 />{{ en ? "Node locations" : "节点分布" }}</span>
        <div class="mapModes">
          <template v-if="hasLatency">
            <button :aria-pressed="mode === 'ping'" @click="mode = 'ping'">
              {{ en ? "Avg latency" : "平均延迟" }}
            </button>
            <button :aria-pressed="mode === 'online'" @click="mode = 'online'">
              {{ en ? "Online" : "在线数" }}
            </button>
          </template>
          <button
            class="mapZoom"
            :aria-pressed="expanded"
            :aria-label="
              expanded
                ? en
                  ? 'Restore map'
                  : '还原地图'
                : en
                  ? 'Enlarge map'
                  : '放大地图'
            "
            @click="expanded = !expanded"
          >
            <component :is="expanded ? Minimize2 : Maximize2" />
          </button>
        </div>
      </div>
      <div class="mapViewport" ref="viewport">
        <svg
          ref="mapSvg"
          shape-rendering="geometricPrecision"
          text-rendering="geometricPrecision"
          :viewBox="`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`"
          class="v3-world-map-svg"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Global Server Geography Map"
        >
          <defs>
            <linearGradient id="shelf" x1="0" y1="0" x2=".2" y2="1">
              <stop stop-color="var(--map-land)" />
              <stop offset="1" stop-color="var(--coast-depth)" />
            </linearGradient>
            <radialGradient id="v3OceanGrad" cx="49%" cy="50%" r="64%">
              <stop offset="0%" stop-color="var(--map-ocean-center)" />
              <stop offset="100%" stop-color="var(--map-ocean-edge)" />
            </radialGradient>
            <pattern
              id="v3LandStipple"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1.32" fill="var(--map-stipple)" />
            </pattern>
            <linearGradient
              id="v3PacificArcGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop
                offset="0%"
                stop-color="var(--status-normal)"
                stop-opacity="0.48"
              />
              <stop
                offset="50%"
                stop-color="var(--accent)"
                stop-opacity="0.92"
              />
              <stop
                offset="100%"
                stop-color="var(--status-good)"
                stop-opacity="0.58"
              />
            </linearGradient>
          </defs>

          <!-- Soft Radial Ocean Bathymetry Base -->
          <rect
            :width="MAP_WIDTH"
            :height="MAP_HEIGHT"
            fill="url(#v3OceanGrad)"
          />

          <!-- Fine 30° Geographic Graticule Grid -->
          <g v-once class="v3-map-graticule" aria-hidden="true">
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
                >
                  {{ g.label }}
                </text>
              </template>
            </g>
          </g>

          <!-- Soft Coastal Relief Halo -->
          <g v-once class="v3-map-land-halo" aria-hidden="true">
            <path
              v-for="land in WORLD_LAND_PATHS"
              :key="`halo-${land.id}`"
              :d="land.d"
              class="v3-land-halo-path"
            />
          </g>

          <!-- Publication-Grade World Landmass Contours (Pacific-Centered 150°E) -->
          <g v-once class="v3-map-land" aria-hidden="true">
            <path
              v-for="land in WORLD_LAND_PATHS"
              :key="land.id"
              :d="land.d"
              class="v3-land-path"
            />
          </g>

          <!-- Editorial Print Halftone Stipple Texture -->
          <g v-once class="v3-map-land-texture" aria-hidden="true">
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
            <circle
              r="24"
              fill="none"
              stroke="var(--accent)"
              stroke-width="1"
              stroke-dasharray="3 4"
              opacity="0.32"
            />
            <circle
              r="44"
              fill="none"
              stroke="var(--status-normal)"
              stroke-width="0.9"
              stroke-dasharray="2 5"
              opacity="0.24"
            />
            <circle
              r="64"
              fill="none"
              stroke="var(--status-good)"
              stroke-width="0.8"
              stroke-dasharray="2 6"
              opacity="0.16"
            />
            <line
              x1="-54"
              y1="0"
              x2="54"
              y2="0"
              stroke="var(--accent)"
              stroke-width="0.7"
              stroke-dasharray="2 4"
              opacity="0.22"
            />
            <line
              x1="0"
              y1="-54"
              x2="0"
              y2="54"
              stroke="var(--accent)"
              stroke-width="0.7"
              stroke-dasharray="2 4"
              opacity="0.22"
            />
            <circle
              v-if="showParticles"
              r="14"
              fill="none"
              stroke="var(--accent)"
              stroke-width="1.4"
              class="v3-single-radar-wave"
            />
          </g>

          <!-- Multi-Directional Bidirectional Mesh Routing Arcs (<= 12) -->
          <g
            v-else
            class="v3-map-arcs"
            :data-arc-count="mapArcs.length"
            aria-hidden="true"
          >
            <g
              v-for="arc in mapArcs"
              :key="arc.code"
              :data-arc-key="arc.code"
              :class="{
                dimArc: focusCode && !arc.code.split('-').includes(focusCode),
              }"
            >
              <path
                :d="arc.d"
                fill="none"
                stroke="url(#v3PacificArcGrad)"
                stroke-width="6"
                stroke-linecap="round"
                opacity="0.14"
              />
              <path
                :d="arc.d"
                fill="none"
                stroke="url(#v3PacificArcGrad)"
                stroke-width="1.95"
                stroke-dasharray="11 4"
                class="v3-orbital-path"
                :class="{ 'is-animated': showParticles }"
              />
              <!-- Forward Flow Particle (A -> B, warm terracotta/accent) -->
              <circle
                v-if="showParticles"
                r="3.4"
                fill="var(--accent)"
                class="v3-orbital-particle is-fwd"
                data-particle-dir="fwd"
              >
                <animateMotion
                  :dur="arc.durFwd"
                  repeatCount="indefinite"
                  :path="arc.d"
                />
              </circle>
              <!-- Reverse Return Particle (B -> A, staggered emerald/cyan) -->
              <circle
                v-if="showParticles"
                r="2.8"
                fill="var(--ocean-teal)"
                class="v3-orbital-particle is-rev"
                data-particle-dir="rev"
              >
                <animateMotion
                  :dur="arc.durRev"
                  :begin="arc.beginRev"
                  repeatCount="indefinite"
                  :path="arc.dRev"
                />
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
            :data-newly-online="
              newlyOnlineRegions.has(pin.code) ? 'true' : undefined
            "
            role="button"
            tabindex="0"
            :aria-label="`${pin.regionName} ${pin.online}/${pin.total}`"
            @mouseenter="setHoverPin(pin.code)"
            @mouseleave="clearHoverPin"
            :aria-pressed="selectedRegion === pin.code"
            @focus="setHoverPin(pin.code)"
            @blur="clearHoverPin"
            @click="
              $emit(
                'select-region',
                selectedRegion === pin.code ? 'ALL' : pin.code,
              )
            "
            @keydown.enter.prevent="
              $emit(
                'select-region',
                selectedRegion === pin.code ? 'ALL' : pin.code,
              )
            "
            @keydown.space.prevent="
              $emit(
                'select-region',
                selectedRegion === pin.code ? 'ALL' : pin.code,
              )
            "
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
            <circle
              r="13"
              class="v3-pin-halo"
              :fill="pin.colorVar"
              fill-opacity="0.14"
            />
            <circle
              r="8.4"
              fill="none"
              :stroke="pin.colorVar"
              stroke-width="0.9"
              stroke-dasharray="2 2"
              opacity="0.56"
            />

            <!-- Multi-Server Micro-Satellite Dots around Pin -->
            <g
              v-if="pin.satellites.length"
              class="v3-pin-satellites"
              aria-hidden="true"
            >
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
              :stroke="
                selectedRegion === pin.code ? 'var(--accent)' : pin.colorVar
              "
              :stroke-width="selectedRegion === pin.code ? 2.1 : 1.5"
            />
            <circle r="2.6" :fill="pin.colorVar" />

            <path
              :d="`M0 0 L${pin.labelDx} ${pin.labelDy}`"
              :stroke="pin.colorVar"
              stroke-width="1.3"
              opacity=".48"
            />
            <g
              class="pinTag"
              :transform="`translate(${pin.labelDx}, ${pin.labelDy}) scale(${tagScale})`"
            >
              <rect
                :x="-pin.pillW / 2"
                y="-12"
                :width="pin.pillW"
                height="32"
                rx="10"
                fill="#103d65"
                opacity=".12"
              />
              <rect
                :x="-pin.pillW / 2"
                y="-16"
                :width="pin.pillW"
                height="32"
                rx="10"
                fill="var(--surface-elevated)"
                :stroke="pin.colorVar"
                :stroke-opacity="selectedRegion === pin.code ? 1 : 0.36"
                vector-effect="non-scaling-stroke"
              />
              <text
                :x="-pin.pillW / 2 + 10"
                y="5.2"
                font-weight="700"
                font-size="15"
                fill="var(--ink)"
              >
                {{ pin.code }}
              </text>
              <path
                :d="`M${-pin.pillW / 2 + 40} -8v16`"
                stroke="var(--line)"
                stroke-width="1.5"
              />
              <text
                :x="pin.pillW / 2 - 10"
                y="5.6"
                text-anchor="end"
                font-weight="700"
                font-size="16"
                :fill="pin.colorVar"
              >
                {{ pin.metric }}
              </text>
              <g
                v-if="pin.hasOffline"
                :transform="`translate(${pin.pillW / 2 - 1},-13)`"
              >
                <circle
                  r="10"
                  fill="#c32742"
                  stroke="var(--panel)"
                  stroke-width="2"
                />
                <text
                  text-anchor="middle"
                  y="4.5"
                  font-size="13"
                  font-weight="700"
                  fill="#fff"
                >
                  {{ pin.total - pin.online }}
                </text>
              </g>
            </g>
          </g>
        </svg>
      </div>
      <div class="mapLegend" v-if="hasLatency && mode === 'ping'">
        <span :style="{ color: pingColor(0) }">&lt;120</span
        ><span :style="{ color: pingColor(120) }">120–&lt;300</span
        ><span :style="{ color: pingColor(300) }">≥300 ms</span>
      </div>
      <div v-else class="mapLegend">
        <span style="color: var(--rtt-low)">{{ en ? "Online" : "在线" }}</span
        ><span style="color: var(--rtt-high)">{{
          en ? "Offline" : "离线"
        }}</span>
      </div>
      <!-- Hover / Focus Region Telemetry Tooltip -->
      <div
        v-if="hoveredPin"
        class="v3-map-tooltip"
        :style="hoveredPinTooltipStyle"
        role="tooltip"
        data-map-tooltip="true"
      >
        <div class="v3-map-tt-head">
          <span>{{ hoveredPin.code }}</span>
          <strong class="v3-map-tt-title">{{ hoveredPin.regionName }}</strong>
          <span class="v3-map-tt-count num" :class="hoveredPin.statusClass">
            {{ hoveredPin.online }}/{{ hoveredPin.total }}
            {{ t("mapTooltipOnline") }}
          </span>
        </div>
        <div v-if="hoveredPin.avgPing !== null" class="v3-map-tt-avg num">
          <span>{{ t("mapTooltipAvgPing") }}</span>
          <strong :style="{ color: pingColor(hoveredPin.avgPing) }">
            {{ pingText(hoveredPin.avgPing) }}
          </strong>
        </div>
        <ul class="v3-map-tt-list">
          <li
            v-for="srv in hoveredPin.previewServers"
            :key="srv.id"
            class="v3-map-tt-item"
          >
            <span
              class="v3-map-tt-dot"
              :class="srv.online ? 'is-online' : 'status-muted'"
            ></span>
            <span class="v3-map-tt-name">{{ srv.name }}</span>
            <span
              v-if="srv.avgPing !== null"
              class="v3-map-tt-ping num"
              :style="{ color: pingColor(srv.avgPing) }"
            >
              {{ pingText(srv.avgPing) }}
            </span>
            <span v-else class="v3-map-tt-ping num status-muted">{{
              srv.online ? "—" : t("offline")
            }}</span>
          </li>
        </ul>
        <div v-if="hoveredPin.extraCount > 0" class="v3-map-tt-more num">
          {{ t("mapTooltipMore", { n: hoveredPin.extraCount }) }}
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
// Adapted from cfsm-theme-redesign / HeroStats.vue, main 79084c7. Original pin placement, routes and timings.
import { computed, ref, watch, onUnmounted, nextTick } from "vue";
const mapSvg = ref(null),
  viewport = ref(null),
  mapWidth = ref(720);
const tagScale = computed(() =>
  Math.max(0.76, Math.min(1.48, 560 / mapWidth.value)),
);
watch(mapSvg, (svg, old, cleanup) => {
  if (!svg) return;
  const resize = new ResizeObserver(([e]) => {
    if (e.contentRect.width) mapWidth.value = e.contentRect.width;
  });
  resize.observe(svg);
  cleanup(() => resize.disconnect());
});
const expanded = ref(false);
watch(expanded, async () => {
  await nextTick();
  const v = viewport.value;
  if (v) v.scrollLeft = Math.max(0, (v.scrollWidth - v.clientWidth) / 2);
});
import { Globe2, Maximize2, Minimize2 } from "lucide-vue-next";
import { pingColor, pingText, numeric } from "./metrics.js";
import {
  getRegionPoint,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAP_GRATICULE_LATS,
  MAP_GRATICULE_LONS,
  WORLD_LAND_PATHS,
} from "../utils/worldMapData.js";
const props = defineProps({
  rows: Array,
  selectedRegion: String,
  en: Boolean,
  quiet: Boolean,
});
defineEmits(["select-region"]);
const lang = computed(() => (props.en ? "en" : "zh")),
  showParticles = computed(() => !props.quiet);
const hoveredPinCode = ref(""),
  setHoverPin = (c) => (hoveredPinCode.value = c),
  clearHoverPin = () => (hoveredPinCode.value = "");
const t = (key, args = {}) =>
  ({
    mapTooltipOnline: ["在线", "Online"],
    mapTooltipAvgPing: ["平均延迟", "Avg latency"],
    offline: ["离线", "Offline"],
    mapTooltipMore: [`另有 ${args.n} 台`, `+${args.n} more`],
  })[key][props.en ? 1 : 0];
const mode = ref("ping");
const hasLatency = computed(() => props.rows.some((s) => s.lines.length));
const focusCode = computed(
  () =>
    hoveredPinCode.value ||
    (props.selectedRegion === "ALL" ? "" : props.selectedRegion),
);
const newlyOnlineRegions = ref(new Set());
let timer;
watch(
  () => props.rows,
  (rows, prev) => {
    const online = new Set(prev.filter((r) => r.online).map((r) => r.id));
    const fresh = rows.filter((r) => r.online && !online.has(r.id));
    if (!fresh.length || props.quiet) return;
    newlyOnlineRegions.value = new Set(fresh.map((r) => r.region));
    clearTimeout(timer);
    timer = setTimeout(() => (newlyOnlineRegions.value = new Set()), 1800);
  },
);
onUnmounted(() => clearTimeout(timer));
const regionNodes = computed(() => {
  const map = new Map();
  for (const s of props.rows || []) {
    const code =
      String(s.region || s.country_code || "OTHER")
        .trim()
        .toUpperCase() || "OTHER";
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
    const on = s.online;
    const avg = on ? s.delay : null;
    const validPing =
      typeof avg === "number" && Number.isFinite(avg) && avg >= 0 ? avg : null;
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
      if (s.lines.some((l) => l.level >= 3)) g.hasAlert = true;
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
        ? "status-muted"
        : item.hasAlert
          ? "status-danger"
          : item.hasOffline
            ? "status-warn"
            : "status-good";
    const latency = mode.value === "ping" && hasLatency.value;
    const metric = !item.online
      ? props.en
        ? "Offline"
        : "离线"
      : latency
        ? pingText(item.avgPing)
        : `${item.online}/${item.total}`;
    const pillW = Math.max(94, 58 + (latency ? 62 : metric.length * 10));
    const boxWidth = pillW * tagScale.value;
    const shade = !item.online
      ? "var(--rtt-high)"
      : latency
        ? numeric(item.avgPing)
          ? pingColor(item.avgPing)
          : "var(--soft)"
        : item.hasOffline
          ? "var(--rtt-high)"
          : "var(--rtt-low)";

    // Preferred label anchor by region cluster, then collision-avoidance nudge
    let labelDx = 0;
    let labelDy = -38;
    if (
      item.code === "SG" ||
      item.code === "MY" ||
      item.code === "ID" ||
      item.code === "AU"
    ) {
      labelDx = -56;
      labelDy = 45;
    } else if (item.code === "HK" || item.code === "MO" || item.code === "TW") {
      labelDx = -73;
      labelDy = -37;
    } else if (item.code === "JP" || item.code === "KR") {
      labelDx = 32;
      labelDy = -19;
    } else if (item.code === "US" || item.code === "CA") {
      labelDx = 76;
      labelDy = 23;
    } else if (
      item.code === "GB" ||
      item.code === "UK" ||
      item.code === "IE" ||
      item.code === "FR"
    ) {
      labelDx = -24;
      labelDy = -21;
    } else if (item.code === "DE" || item.code === "NL" || item.code === "CH") {
      labelDx = 26;
      labelDy = 22;
    }

    // Clamp pill center inside map canvas and nudge if overlapping a placed label
    const clampX = (cx) =>
      Math.max(boxWidth / 2 + 12, Math.min(MAP_WIDTH - boxWidth / 2 - 12, cx));
    const clampY = (cy) => Math.max(44, Math.min(254, cy));
    if (labelDx)
      labelDx =
        Math.sign(labelDx) * Math.max(Math.abs(labelDx), boxWidth / 2 + 17);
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
        (b) =>
          Math.abs(tx - b.cx) < (boxWidth + b.w) / 2 + 6 &&
          Math.abs(ty - b.cy) < 39 * tagScale.value,
      );
      if (!hit) {
        cx = tx;
        cy = ty;
        break;
      }
    }
    placedLabels.push({ cx, cy, w: boxWidth });
    labelDx = Math.round((cx - pt.x) * 10) / 10;
    labelDy = Math.round((cy - pt.y) * 10) / 10;

    // Micro-satellite dots when region hosts multiple servers
    const satCount = item.total > 1 ? item.total : 0;
    const satellites = [];
    for (let i = 0; i < satCount; i += 1) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / satCount;
      satellites.push({
        x: Math.round(Math.cos(ang) * 11.4 * 10) / 10,
        y: Math.round(Math.sin(ang) * 11.4 * 10) / 10,
        online: item.servers[i].online,
      });
    }

    const regionName =
      lang.value === "en"
        ? `${pt.code} (${pt.labelEn})`
        : `${pt.labelZh} · ${pt.code}`;
    const sortedServers = [...item.servers].sort(
      (a, b) => Number(b.online) - Number(a.online),
    );
    const previewServers = sortedServers.slice(0, 5);
    const extraCount = Math.max(
      0,
      sortedServers.length - previewServers.length,
    );

    return {
      ...item,
      x: pt.x,
      y: pt.y,
      regionName,
      statusClass,
      colorVar: shade,
      metric,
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
  hoveredPinCode.value
    ? mapPins.value.find((p) => p.code === hoveredPinCode.value) || null
    : null,
);

const hoveredPinTooltipStyle = computed(() => {
  const pin = hoveredPin.value;
  if (!pin) return {};
  const xPct = (pin.x / MAP_WIDTH) * 100;
  const yPct = Math.max(8, Math.min(92, (pin.y / MAP_HEIGHT) * 100));
  const showAbove = pin.y >= MAP_HEIGHT * 0.46;
  const ty = showAbove ? "calc(-100% - 14px)" : "14px";
  if (xPct < 45 || xPct > 55)
    return {
      top: "50%",
      [xPct < 45 ? "right" : "left"]: "8px",
      transform: "translateY(-50%)",
    };
  if (xPct < 24) {
    return {
      left: "8px",
      top: `${yPct.toFixed(1)}%`,
      transform: `translate(0, ${ty})`,
    };
  }
  if (xPct > 76) {
    return {
      right: "8px",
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
    const key =
      a.code < b.code ? `${a.code}::${b.code}` : `${b.code}::${a.code}`;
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
        const key =
          cur.code < cand.code
            ? `${cur.code}::${cand.code}`
            : `${cand.code}::${cur.code}`;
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
    const my = Math.max(
      18,
      Math.min(282, Math.min(a.y, b.y) + lift * curveSign),
    );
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
</script>
<style>
.v3-hero-map-block {
  --accent: var(--ocean-blue);
  --status-good: var(--ocean-teal);
  --status-normal: var(--ocean-blue);
  --status-muted: var(--rtt-high);
  --surface-card: var(--panel);
  --surface-elevated: var(--panel);
  --border-hairline: var(--line);
  --border-subtle: var(--line);
  --r-inner: 15px;
  --text-primary: var(--ink);
  --text-muted: var(--soft);
  --text-secondary: var(--soft);
  --map-ocean: #e6f0fa;
  --map-land: #f9fdff;
  --coast-depth: #b8d5ee;
  --map-coast: #a3bdd8;
  --map-grid: #457db337;
  --map-ocean-center: #f4fbff;
  --map-ocean-edge: #d6e8f6;
  --map-coast-glow: #507fba35;
  --map-stipple: #5784ae59;
  --map-ruler: #46647f;
}
.app[data-scheme="dark"] .v3-hero-map-block {
  --map-ocean: #101e30;
  --map-land: #36577a;
  --coast-depth: #1e3850;
  --map-coast: #527da1;
  --map-grid: #90d2ff29;
  --map-ocean-center: #18304a;
  --map-ocean-edge: #0e1c30;
  --map-coast-glow: #4e9cda32;
  --map-stipple: #81caff5c;
  --map-ruler: #9ebddb;
}
.v3-hero-map-block {
  container-type: inline-size;
}
.geoSurface .v3-world-map-canvas {
  box-shadow:
    inset 0 1px 2px #3c66892b,
    0 1px 0 #ffffff20;
  isolation: isolate;
}
.v3-hero-map-block .v3-land-path {
  fill: url(#shelf);
}
.v3-map-land-halo {
  transform: translateY(2px);
}
.v3-map-arcs > g {
  transition: opacity 0.25s;
}
.dimArc {
  opacity: 0.18;
}
.pinTag text {
  font-family: "Segoe UI", "Microsoft YaHei", sans-serif;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}
.mapModes .mapZoom {
  display: grid;
  place-items: center;
  padding: 5px;
  margin-left: 3px;
}
.mapToolbar .mapZoom svg {
  width: 13px;
  height: 13px;
}
.geoSurface .v3-hero-map-block .v3-world-map-canvas {
  aspect-ratio: auto;
  overflow: hidden;
  background: linear-gradient(
    175deg,
    var(--map-ocean-edge),
    var(--map-ocean-center) 55%,
    var(--map-ocean-edge)
  );
  box-shadow:
    inset 0 0 0 1px #ffffff22,
    0 1px 2px #13395b18;
}
.mapViewport {
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
  overscroll-behavior-x: contain;
}
.mapViewport .v3-world-map-svg {
  height: auto;
  border-radius: 0;
}
.mapViewport .v3-land-path {
  vector-effect: non-scaling-stroke;
  stroke-width: 0.8;
}
.mapViewport .v3-land-halo-path {
  fill: var(--map-coast-glow);
  stroke-width: 3.4;
}
.mapViewport .v3-map-land-halo {
  transform: translateY(1.6px);
}
.mapViewport .v3-map-land-texture {
  opacity: 0.38;
}
.mapViewport .v3-orbital-path {
  stroke-width: 1.45;
  vector-effect: non-scaling-stroke;
  stroke-linecap: round;
  stroke-dasharray: 8 3;
}
.mapViewport .v3-orbital-particle {
  stroke-width: 1.2;
  filter: drop-shadow(0 0 2px var(--ocean-blue));
}
.mapViewport .is-rev {
  filter: drop-shadow(0 0 2px var(--ocean-teal));
}
.mapViewport .v3-map-pin:is(:hover, :focus-visible) .pinTag rect {
  stroke-opacity: 1;
}
.mast:has(.mapExpanded) .geoSurface {
  grid-column: 1/-1;
}
.mast:has(.mapExpanded) .networkOverview {
  grid-column: 1/-1;
}
.mapExpanded .mapViewport .v3-world-map-svg {
  min-width: 760px;
}
.mapExpanded .mapViewport {
  scrollbar-color: var(--map-coast) transparent;
}
.v3-hero-map-block .mapToolbar {
  position: relative;
  inset: auto;
  padding: 7px 10px 0;
}
.v3-hero-map-block .mapLegend {
  bottom: 8%;
}
.mapViewport > svg > rect:first-of-type {
  opacity: 0.25;
}
@container (max-width:560px) {
  .v3-hero-map-block .mapLegend {
    position: relative;
    bottom: auto;
    margin: 0 0 7px;
  }
  .mapViewport .v3-map-ruler {
    visibility: hidden;
  }
  .mapViewport .pinTag text {
    font-size: 16px;
  }
}
.v3-map-pin.active .pinTag rect {
  stroke-width: 2.5;
}
.v3-map-ruler {
  transform: translateY(-4px);
}
.mapToolbar,
.mapModes,
.mapToolbar span,
.mapLegend,
.mapLegend span {
  display: flex;
  align-items: center;
}
.mapToolbar,
.mapLegend {
  position: absolute;
  z-index: 1;
  gap: 10px;
  left: 11px;
  right: 11px;
  font-size: 11px;
  font-weight: 650;
}
.mapToolbar {
  justify-content: space-between;
  top: 9px;
  pointer-events: none;
}
.mapToolbar span {
  gap: 5px;
  color: var(--soft);
  letter-spacing: 0.035em;
}
.mapToolbar svg.lucide {
  width: 14px;
  height: 14px;
}
.mapModes {
  pointer-events: auto;
  border-radius: 9px;
  background: color-mix(in srgb, var(--panel) 65%, transparent);
  padding: 2px;
  box-shadow: 0 1px 5px #17486f14;
  backdrop-filter: blur(8px);
}
.mapModes button {
  font-size: 11px;
  padding: 4px 9px;
  color: var(--soft);
  border-radius: 7px;
  transition:
    background 0.25s,
    color 0.25s;
}
.mapModes button[aria-pressed="true"] {
  background: var(--panel);
  box-shadow: 0 1px 4px #18496722;
  color: var(--ocean-blue);
  font-weight: 650;
}
.mapLegend {
  pointer-events: none;
  bottom: 10%;
  justify-content: center;
  left: 50%;
  right: auto;
  transform: translateX(-50%);
  width: max-content;
  border-radius: 14px;
  background: color-mix(in srgb, var(--panel) 82%, transparent);
  backdrop-filter: blur(6px);
  padding: 4px 11px;
  font-size: 10.5px;
  box-shadow: 0 1px 6px #18496711;
}
.mapLegend span {
  gap: 4px;
}
.mapLegend span:before {
  content: "";
  width: 6px;
  height: 6px;
  background: currentColor;
  border-radius: 50%;
}
.v3-map-tt-dot.status-muted {
  background: var(--rtt-high);
}
@container (max-width:480px) {
  .mapToolbar {
    top: 5px;
    left: 8px;
    right: 6px;
    font-size: 10px;
  }
  .mapModes button {
    font-size: 10px;
    padding: 3px 6px;
  }
  .mapLegend {
    bottom: 5px;
    font-size: 10px;
    gap: 8px;
    padding: 3px 8px;
  }
  .v3-map-ruler {
    visibility: hidden;
  }
  .v3-world-map-canvas .v3-map-tooltip {
    min-width: 156px;
    max-width: 60%;
    font-size: 10px;
    padding: 7px;
  }
  .pinTag text {
    font-size: 18px;
  }
  .v3-world-map-canvas .v3-map-tt-item {
    font-size: 10px;
  }
}
.v3-world-map-canvas {
  position: relative;
  z-index: 2;
  width: 100%;
  aspect-ratio: 720 / 320;
  border-radius: var(--r-inner);
  border: 1px solid var(--border-hairline);
  background: var(--map-ocean);
  overflow: visible;
  margin-top: 8px;
}
.v3-world-map-svg {
  width: 100%;
  height: 100%;
  aspect-ratio: 720 / 320;
  display: block;
  border-radius: calc(var(--r-inner) - 1px);
  overflow: hidden;
}
.v3-land-path {
  fill: var(--map-land);
  stroke: var(--map-coast);
  stroke-width: 0.9;
  stroke-linejoin: round;
  transition:
    fill 0.25s ease,
    stroke 0.25s ease;
}
.v3-map-pin {
  cursor: pointer;
  outline: none;
}
.v3-map-pin:focus-visible circle {
  stroke: var(--accent);
  stroke-width: 2;
}
.v3-pin-halo {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.v3-map-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.v3-map-footer {
  flex-direction: column;
  align-items: flex-start;
}
.v3-land-halo-path {
  fill: none;
  stroke: var(--map-coast-glow);
  stroke-width: 2.8;
  stroke-linejoin: round;
}
.v3-map-land-texture {
  pointer-events: none;
}
.v3-map-ruler-text {
  fill: var(--map-ruler);
  font-weight: 500;
  letter-spacing: 0.02em;
}
.v3-map-land,
.v3-map-land-halo,
.v3-map-land-texture,
.v3-map-graticule,
.v3-map-arcs,
.v3-pin-breath-ring,
.v3-pin-radar-burst {
  pointer-events: none;
}
.v3-orbital-path {
  animation: v3ArcDashFlow 14s linear infinite;
}
.v3-orbital-particle {
  filter: drop-shadow(0 0 4px var(--ocean-blue));
  stroke: var(--panel);
  stroke-width: 1;
}
.v3-pin-breath-ring {
  transform-box: fill-box;
  transform-origin: center;
  animation: v3PinBreath 3.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;
}
.v3-pin-radar-burst {
  transform-box: fill-box;
  transform-origin: center;
  animation: v3RadarBurst 1.8s cubic-bezier(0.16, 1, 0.3, 1) infinite;
}
.v3-pin-satellites,
.v3-single-region-radar {
  pointer-events: none;
}
.v3-single-radar-wave {
  transform-box: fill-box;
  transform-origin: center;
  animation: v3SingleRadarWave 3.6s ease-out infinite;
}
.v3-single-radar-wave:nth-of-type(2) {
  animation-delay: 1.2s;
}
.v3-single-radar-wave:nth-of-type(3) {
  animation-delay: 2.4s;
}
.v3-map-tt-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.v3-map-tt-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--status-offline);
  flex-shrink: 0;
}
.v3-map-tt-dot.is-online {
  background: var(--status-good);
}
.v3-map-tt-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-primary);
}
.v3-map-tt-ping {
  font-size: 12px;
  font-weight: 650;
  color: var(--text-secondary);
  flex-shrink: 0;
}
.v3-map-tt-more {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-muted);
}
.v3-map-tooltip {
  position: absolute;
  z-index: 40;
  background: var(--v3-surface-elevated, var(--surface-solid, #ffffff));
  border: 1px solid
    var(--v3-border-strong, var(--border-strong, rgba(128, 128, 128, 0.28)));
  box-shadow:
    0 10px 28px #0000002e,
    0 2px 6px #00000014;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  pointer-events: none;
  color: var(--text-primary);
  font-size: 12px;
  line-height: 1.35;
  min-width: 196px;
  max-width: 248px;
  padding: 10px 12px;
  border-radius: var(--r-inner);
}
.v3-map-tt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.v3-map-tt-title {
  font-weight: 700;
  font-size: 12.5px;
  color: var(--text-primary);
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.v3-map-tt-count {
  font-size: 12px;
  font-weight: 700;
  color: var(--accent);
  flex-shrink: 0;
  white-space: nowrap;
}
.v3-map-tt-avg {
  font-size: 12px;
  color: var(--text-secondary);
  border-bottom: 1px solid var(--v3-border-soft, var(--border-subtle));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 7px;
  padding-bottom: 6px;
}
.v3-map-tt-item {
  display: flex;
  align-items: center;
  font-size: 12px;
  gap: 7px;
}
.v3-map-tt-dot.is-online,
.v3-map-tt-dot.status-good {
  background: var(--status-good);
}
@keyframes v3ArcDashFlow {
  0% {
    stroke-dashoffset: 0;
  }
  to {
    stroke-dashoffset: -44;
  }
}
@keyframes v3PinBreath {
  0% {
    transform: scale(0.75);
    opacity: 0.72;
  }
  70% {
    transform: scale(2.15);
    opacity: 0;
  }
  to {
    transform: scale(2.15);
    opacity: 0;
  }
}
@keyframes v3RadarBurst {
  0% {
    transform: scale(0.5);
    opacity: 0.92;
    stroke-width: 2;
  }
  to {
    transform: scale(3.4);
    opacity: 0;
    stroke-width: 0.4;
  }
}
@keyframes v3SingleRadarWave {
  0% {
    transform: scale(0.45);
    opacity: 0.65;
  }
  to {
    transform: scale(1.25);
    opacity: 0;
  }
}
</style>
