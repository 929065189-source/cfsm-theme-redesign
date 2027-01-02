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
        <span>{{ en ? "Node locations" : "节点分布" }}</span>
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
        <div class="mapStage">
        <!-- Land, contours and dots, drawn on the screen's own pixels. -->
        <canvas ref="world" class="mapWorld" aria-hidden="true"></canvas>
        <!-- Routes move every frame, so they have a layer of their own. -->
        <canvas
          ref="routes"
          class="mapRoutes"
          :data-arc-count="mapArcs.length"
          aria-hidden="true"
        ></canvas>
        <svg
          ref="mapSvg"
          :viewBox="`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`"
          class="v3-world-map-svg mapPins"
          preserveAspectRatio="xMidYMid meet"
          role="group"
          :aria-label="en ? 'Node locations' : '节点分布'"
        >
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
              stroke-width="0.6"
            />
            <line
              v-for="g in MAP_GRATICULE_LONS"
              :key="`lon-${g.lon}`"
              :x1="g.x"
              y1="6"
              :x2="g.x"
              y2="296"
              stroke="var(--map-grid)"
              stroke-width="0.6"
            />
            <g class="v3-map-ruler">
              <path :d="ticks" stroke="var(--map-ruler)" stroke-width="0.6" />
              <template v-for="g in MAP_GRATICULE_LONS" :key="`tick-${g.lon}`">
                <text
                  v-if="g.major"
                  :x="g.x"
                  y="313"
                  text-anchor="middle"
                  font-size="11"
                  class="v3-map-ruler-text mono"
                >
                  {{ g.label }}
                </text>
              </template>
            </g>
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
                'is-hovered': focusCode === pin.code,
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
              r="11"
              class="v3-pin-halo"
              :fill="pin.colorVar"
              fill-opacity="0.14"
            />
            <circle
              r="8.2"
              fill="none"
              :stroke="pin.colorVar"
              stroke-width="0.6"
              opacity="0.45"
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
                r="1.3"
                :fill="sat.online ? pin.colorVar : 'var(--status-muted)'"
              />
            </g>

            <circle
              r="4.4"
              fill="var(--surface-card)"
              :stroke="
                selectedRegion === pin.code ? 'var(--ink)' : pin.colorVar
              "
              :stroke-width="selectedRegion === pin.code ? 1.7 : 1.1"
            />
            <circle r="1.9" :fill="pin.colorVar" />

            <path
              :d="pin.leader"
              fill="none"
              :stroke="pin.colorVar"
              stroke-width="0.9"
              stroke-linejoin="round"
              opacity=".7"
            />
            <g
              class="pinTag"
              :transform="`translate(${pin.labelDx}, ${pin.labelDy}) scale(${tagScale})`"
            >
              <rect
                :x="-pin.pillW / 2"
                y="-13"
                :width="pin.pillW"
                height="26"
                rx="7"
                fill="var(--surface-elevated)"
                :stroke="pin.colorVar"
                :stroke-opacity="selectedRegion === pin.code ? 1 : 0.42"
                vector-effect="non-scaling-stroke"
              />
              <text
                :x="-pin.pillW / 2 + 9"
                y="4.8"
                font-weight="600"
                font-size="13.5"
                fill="var(--ink)"
              >
                {{ pin.code }}
              </text>
              <text
                :x="pin.pillW / 2 - 9"
                y="4.8"
                text-anchor="end"
                font-weight="500"
                font-size="14.5"
                :fill="pin.colorVar"
              >
                {{ pin.metric }}
              </text>
              <g
                v-if="pin.hasOffline"
                :transform="`translate(${pin.pillW / 2 - 2},-12)`"
              >
                <circle
                  r="7.6"
                  fill="var(--v-offline)"
                  stroke="var(--surface-card)"
                  stroke-width="1.6"
                />
                <text
                  text-anchor="middle"
                  y="3.7"
                  font-size="10.5"
                  font-weight="600"
                  fill="#fff"
                >
                  {{ pin.total - pin.online }}
                </text>
              </g>
            </g>
          </g>
        </svg>
        </div>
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
  mapWidth = ref(0);
const tagScale = computed(() =>
  Math.max(0.76, Math.min(1.48, 560 / (mapWidth.value || 720))),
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
import { Maximize2, Minimize2 } from "lucide-vue-next";
import { pingColor, pingText, numeric } from "./metrics.js";
import { halt, onVisible, play, useSkin } from "./motion.js";
import { daylight, outline, sun } from "./world.js";
import {
  getRegionPoint,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAP_GRATICULE_LATS,
  MAP_GRATICULE_LONS,
} from "../utils/worldMapData.js";
const props = defineProps({
  rows: Array,
  selectedRegion: String,
  en: Boolean,
  quiet: Boolean,
  // Region under the pointer elsewhere on the page.
  lead: String,
});
const emit = defineEmits(["select-region", "hover-region"]);
const lang = computed(() => (props.en ? "en" : "zh")),
  showParticles = computed(() => !props.quiet);
const hoveredPinCode = ref(""),
  setHoverPin = (c) => {
    hoveredPinCode.value = c;
    emit("hover-region", c);
  },
  clearHoverPin = () => setHoverPin("");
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
    (mapPins.value.some((p) => p.code === props.lead) ? props.lead : "") ||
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
    const pillW = Math.max(74, 46 + (latency ? 44 : metric.length * 9));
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
      [0, 64],
      [64, -46],
      [-64, -46],
      [70, 44],
      [-70, 44],
      [0, -72],
      [0, 92],
    ];
    for (const [ox, oy] of offsets) {
      const tx = clampX(pt.x + labelDx + ox);
      const ty = clampY(pt.y + labelDy + oy);
      const hit = placedLabels.some(
        (b) =>
          Math.abs(tx - b.cx) < (boxWidth + b.w) / 2 + 6 &&
          Math.abs(ty - b.cy) < 32 * tagScale.value,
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

    // The leader leaves the site at an angle and runs level into its tag.
    const side = Math.sign(labelDx) || 1,
      reach = Math.abs(labelDx) - boxWidth / 2;
    const leader =
      reach > 8
        ? `M0 0L${side * (reach - 6)} ${labelDy}H${side * reach}`
        : `M0 0L0 ${labelDy - Math.sign(labelDy) * 13 * tagScale.value}`;

    // Micro-satellite dots when region hosts multiple servers
    const satCount = item.total > 1 ? item.total : 0;
    const satellites = [];
    for (let i = 0; i < satCount; i += 1) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / satCount;
      satellites.push({
        x: Math.round(Math.cos(ang) * 8.2 * 10) / 10,
        y: Math.round(Math.sin(ang) * 8.2 * 10) / 10,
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
      leader,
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
    const cx = mx + ((idx % 3) - 1) * 8;
    const cy = my;
    return {
      code: `${a.code}-${b.code}`,
      from: a,
      to: b,
      cx,
      cy,
      // Seconds for a pulse to cross, and where it starts.
      go: 2.5 + (idx % 5) * 0.38,
      back: 3.05 + ((idx + 2) % 5) * 0.42,
      phase: 0.65 + (idx % 4) * 0.45,
    };
  });
});

// Pulses run both ways along each route and leave a short trail.
const routes = ref(null),
  skin = useSkin();
let ctx,
  scale = 1,
  time = 0,
  idle = 0,
  visible = false,
  colors = [],
  release;
const along = (r, t) => {
  const u = 1 - t;
  return [
    (u * u * r.from.x + 2 * u * t * r.cx + t * t * r.to.x) * scale,
    (u * u * r.from.y + 2 * u * t * r.cy + t * t * r.to.y) * scale,
  ];
};
function pulse(r, t, dir, color) {
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineCap = "butt";
  let last = along(r, t);
  for (let i = 1; i <= 18; i++) {
    const at = t - dir * i * 0.009;
    if (at < 0 || at > 1) break;
    const next = along(r, at);
    ctx.globalAlpha = 0.95 * (1 - i / 19) ** 1.6;
    ctx.lineWidth = 2.1 * (1 - i / 26);
    ctx.beginPath();
    ctx.moveTo(...last);
    ctx.lineTo(...next);
    ctx.stroke();
    last = next;
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(...along(r, t), 1.7, 0, 7);
  ctx.fill();
}
function draw() {
  const c = routes.value;
  if (!ctx || !c) return;
  ctx.clearRect(0, 0, c.width, c.height);
  // Each site lights the land around it.
  for (const pin of mapPins.value) {
    const x = pin.x * scale,
      y = pin.y * scale,
      r = 62 * scale,
      glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, probe(pin.colorVar));
    glow.addColorStop(1, "transparent");
    ctx.globalAlpha = focusCode.value === pin.code ? 0.3 : 0.15;
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.lineCap = "round";
  for (const r of mapArcs.value) {
    const dim =
      focusCode.value && !r.code.split("-").includes(focusCode.value);
    const line = ctx.createLinearGradient(...along(r, 0), ...along(r, 1));
    line.addColorStop(0, colors[0]);
    line.addColorStop(1, colors[1]);
    ctx.strokeStyle = line;
    ctx.beginPath();
    ctx.moveTo(...along(r, 0));
    ctx.quadraticCurveTo(r.cx * scale, r.cy * scale, ...along(r, 1));
    ctx.lineCap = "round";
    ctx.globalAlpha = dim ? 0.02 : 0.07;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.globalAlpha = dim ? 0.1 : 0.52;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    if (!showParticles.value || dim) continue;
    pulse(r, (time / r.go) % 1, 1, colors[0]);
    pulse(r, 1 - (((time + r.phase) / r.back) % 1), -1, colors[1]);
  }
  if (showParticles.value)
    for (const pin of mapPins.value) {
      if (!pin.online) continue;
      const f = ((time + pin.x) % 3.2) / 3.2,
        size = 1 - (1 - Math.min(1, f / 0.7)) ** 3;
      ctx.globalAlpha = 0.6 * (1 - size);
      ctx.strokeStyle = probe(pin.colorVar);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(pin.x * scale, pin.y * scale, (8 + 15 * size) * scale, 0, 7);
      ctx.stroke();
    }
  ctx.globalAlpha = 1;
}
const known = new Map();
function probe(name) {
  if (!known.has(name)) {
    routes.value.style.color = name;
    known.set(name, getComputedStyle(routes.value).color);
  }
  return known.get(name);
}
// 30 frames a second is plenty for a slow pulse.
function advance(dt) {
  if (!visible || !showParticles.value) return false;
  idle += dt;
  if (idle < 32) return true;
  time += idle / 1000;
  idle = 0;
  draw();
  return true;
}
function repaint() {
  if (!routes.value) return;
  known.clear();
  colors = [probe("var(--accent)"), probe("var(--send)")];
  draw();
}
// ---- the land -------------------------------------------------------------
// Degree ticks along the foot, longer every thirty.
const ticks = Array.from({ length: 37 }, (_, i) => {
  const x = i * 20;
  return `M${x} 296v${i % 3 ? 2.5 : 5}`;
}).join("");
const world = ref(null);
const sheet = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true });
};
let shape, drawnAt = 0;
function drawWorld() {
  const c = world.value,
    w = mapWidth.value;
  if (!c || !w) return;
  shape ??= outline();
  const ratio = Math.min(3, devicePixelRatio || 1),
    k = (w / MAP_WIDTH) * ratio,
    W = Math.round(w * ratio),
    H = Math.round(MAP_HEIGHT * k),
    px = ratio / k, // one screen pixel, in map units
    fine = Math.min(1, Math.max(0.6, w / 560)), // thinner marks on a small map
    now = Date.now(),
    above = sun(now);
  drawnAt = now;
  c.width = W;
  c.height = H;
  const g = c.getContext("2d"),
    t = sheet(W, H);
  for (const x of [g, t]) {
    x.setTransform(k, 0, 0, k, 0, 0);
    x.lineJoin = "round";
  }
  // Night to day across the map, for the land and its coast.
  const shade = (night, day) => {
    const fill = g.createLinearGradient(0, 0, MAP_WIDTH, 0);
    for (let i = 0; i <= 24; i++) {
      const d = daylight((i / 24) * MAP_WIDTH, 120, above),
        [red, green, blue, alpha] = night.map((n, q) => n + (day[q] - n) * d);
      fill.addColorStop(i / 24, `rgb(${red} ${green} ${blue} / ${alpha})`);
    }
    return fill;
  };
  // Depth contours: hairlines that follow the coast at three distances.
  for (const [away, alpha] of [
    [2.6, 0.2],
    [5.6, 0.12],
    [9.6, 0.07],
  ]) {
    t.globalCompositeOperation = "source-over";
    t.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    t.strokeStyle = "#a9bbd6";
    t.lineWidth = 2 * away;
    t.stroke(shape.coast);
    t.globalCompositeOperation = "destination-out";
    t.lineWidth = 2 * (away - px * 0.9);
    t.stroke(shape.coast);
    t.fill(shape.land);
    g.globalAlpha = alpha;
    g.drawImage(t.canvas, 0, 0, MAP_WIDTH, MAP_HEIGHT);
  }
  g.globalAlpha = 1;
  g.fillStyle = shade([22, 25, 31, 1], [41, 45, 52, 1]);
  g.fill(shape.land);
  g.strokeStyle = shade([128, 145, 174, 0.72], [222, 229, 238, 0.84]);
  g.lineWidth = 0.75 * fine * px;
  g.stroke(shape.coast);

  // Dots on whole pixels, on land and clear of the coast, brighter by day.
  t.globalCompositeOperation = "copy";
  t.fill(shape.land);
  t.globalCompositeOperation = "destination-out";
  t.lineWidth = 2.6 * px;
  t.stroke(shape.coast);
  const mask = t.getImageData(0, 0, W, H).data,
    dot = Math.max(1, Math.round(ratio * fine)),
    step = Math.max(3, Math.round(3 * ratio * fine)),
    levels = Array.from({ length: 12 }, () => new Path2D());
  for (let y = step, row = 0; y < H - step; row++, y += step)
    for (let x = row % 2 ? step : step + (step >> 1); x < W; x += step) {
      if (mask[(y * W + x) * 4 + 3] < 250) continue;
      levels[Math.round(daylight(x / k, y / k, above) * 11)].rect(x, y, dot, dot);
    }
  g.setTransform(1, 0, 0, 1, 0, 0);
  levels.forEach((path, i) => {
    const d = i / 11;
    g.fillStyle = `rgb(${112 + 116 * d} ${130 + 102 * d} ${164 + 74 * d} / ${0.5 + 0.34 * d})`;
    g.fill(path);
  });
}
// The terminator moves a quarter of a degree a minute.
watch(
  () => props.rows,
  () => Date.now() - drawnAt > 120000 && drawWorld(),
);

// Drawing the land takes a few frames, so while the window is being dragged the
// last drawing is stretched and the sharp one follows when it stops.
let settle;
onUnmounted(() => clearTimeout(settle));
watch(mapWidth, (w, before) => {
  clearTimeout(settle);
  if (before) settle = setTimeout(drawWorld, 140);
  else drawWorld();
  const ratio = Math.min(2, devicePixelRatio || 1),
    c = routes.value;
  if (!c) return;
  scale = w / MAP_WIDTH;
  c.width = Math.round(w * ratio);
  c.height = Math.round(w * ratio * (MAP_HEIGHT / MAP_WIDTH));
  ctx = c.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  repaint();
});
watch(routes, (c) => {
  release?.();
  if (!c) return;
  release = onVisible(c, (v) => {
    visible = v;
    if (v) play(advance);
  });
});
watch([showParticles, mapArcs, focusCode], () => {
  draw();
  play(advance);
});
watch(skin, () => nextTick(repaint));
onUnmounted(() => {
  release?.();
  halt(advance);
});
</script>
<style>
/* The map is a dot-matrix display set into the glass, so it has one palette. */
.v3-hero-map-block {
  --status-good: var(--send);
  --status-normal: var(--accent);
  --status-muted: var(--rtt-high);
  --surface-card: #0b0c0e;
  --surface-elevated: #1b1d20;
  --ocean-blue: var(--accent);
  --ocean-teal: var(--send);
  --map-coast: #4b5058;
  --map-grid: #c3ccd614;
  --map-ruler: #858c94;
  position: relative;
  container-type: inline-size;
  min-width: 0;
  display: flex;
}
.v3-world-map-canvas {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.mapViewport {
  margin-block: auto;
}
.mapViewport {
  overflow: hidden;
  mask-image: linear-gradient(
    90deg,
    transparent,
    #000 2.5%,
    #000 97.5%,
    transparent
  );
}
.mapExpanded .mapViewport {
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
/* Here it scrolls sideways, so a faded edge would hide part of it. */
@media (max-width: 820px) {
  .mapExpanded .mapViewport {
    mask-image: none;
  }
}
.v3-world-map-svg {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 720 / 320;
}
.mapStage {
  position: relative;
}
.mapExpanded .mapStage {
  min-width: 760px;
}
.mapWorld {
  display: block;
  width: 100%;
  aspect-ratio: 720 / 320;
}
.mapRoutes,
.mapPins {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.mapRoutes {
  pointer-events: none;
}
.v3-map-graticule,
.v3-pin-radar-burst,
.v3-pin-satellites,
.v3-single-region-radar {
  pointer-events: none;
}
.v3-map-ruler-text {
  fill: var(--map-ruler);
  font-family: var(--figures);
  font-weight: 500;
}
.v3-map-pin {
  cursor: pointer;
  outline: none;
}
.v3-pin-halo {
  transform-box: fill-box;
  transform-origin: center;
  transition:
    opacity 0.25s,
    transform 0.45s var(--spring);
}
.v3-map-pin:is(:hover, .active, .is-hovered) .v3-pin-halo {
  transform: scale(1.8);
}
.pinTag rect {
  transition: stroke-opacity 0.25s;
  vector-effect: non-scaling-stroke;
}
.v3-map-pin:is(:hover, :focus-visible, .is-hovered) .pinTag rect {
  stroke-opacity: 1;
}
.v3-map-pin:focus-visible .pinTag rect {
  stroke: var(--ink);
  stroke-width: 2;
}
.v3-map-pin.active .pinTag rect {
  stroke-width: 2.2;
}
.pinTag text {
  font-family: var(--figures);
  font-variant-numeric: tabular-nums;
}
.v3-pin-radar-burst {
  transform-box: fill-box;
  transform-origin: center;
  animation: v3RadarBurst 1.8s cubic-bezier(0.16, 1, 0.3, 1) infinite;
}
.v3-single-radar-wave {
  transform-box: fill-box;
  transform-origin: center;
  animation: v3SingleRadarWave 3.6s ease-out infinite;
}
.mapToolbar,
.mapModes,
.mapLegend,
.mapLegend span {
  display: flex;
  align-items: center;
}
.mapToolbar {
  justify-content: space-between;
  gap: 10px;
  min-height: 30px;
  font-size: 13px;
}
.mapModes {
  gap: 2px;
}
.mapModes button {
  min-height: 28px;
  padding: 0 9px;
  border-radius: 7px;
  font-size: 12px;
  color: var(--soft);
}
.mapModes button:hover {
  color: var(--ink);
}
.mapModes button[aria-pressed="true"]:not(.mapZoom) {
  color: var(--ink);
  background: #ffffff14;
}
.mapLegend {
  justify-content: center;
  gap: 14px;
  margin-top: 2px;
  font-family: var(--figures);
  font-size: 12px;
  pointer-events: none;
}
.mapLegend span {
  gap: 5px;
}
.mapLegend span::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.v3-map-tooltip {
  position: absolute;
  z-index: 40;
  min-width: 186px;
  max-width: 248px;
  padding: 11px 13px;
  border-radius: 11px;
  color: var(--ink);
  background: #222528f5;
  box-shadow:
    inset 0 1px 0 #ffffff1f,
    0 0 0 1px #0007,
    0 14px 34px #0009;
  font-size: 12px;
  line-height: 1.45;
  pointer-events: none;
  animation: tipIn 0.24s var(--ease);
}
@keyframes tipIn {
  from {
    opacity: 0;
    scale: 0.96;
  }
}
.v3-map-tt-head,
.v3-map-tt-avg,
.v3-map-tt-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.v3-map-tt-head > span:first-child {
  display: none;
}
.v3-map-tt-title,
.v3-map-tt-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.v3-map-tt-count,
.v3-map-tt-more {
  color: var(--soft);
  white-space: nowrap;
}
.v3-map-tt-avg {
  justify-content: space-between;
  margin: 5px 0 7px;
  padding-bottom: 6px;
  color: var(--soft);
  box-shadow: 0 1px 0 #ffffff1a;
}
.v3-map-tt-list {
  display: grid;
  gap: 3px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.v3-map-tt-ping {
  font-family: var(--figures);
  font-weight: 600;
}
.v3-map-tt-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rtt-high);
}
.v3-map-tt-dot.is-online {
  background: var(--rtt-low);
}
@container (max-width: 560px) {
  .v3-map-ruler {
    visibility: hidden;
  }
}
@keyframes v3RadarBurst {
  0% {
    transform: scale(0.5);
    opacity: 0.92;
  }
  to {
    transform: scale(3.4);
    opacity: 0;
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
