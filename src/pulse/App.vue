<script setup>
import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  provide,
  ref,
  watch,
} from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
  Moon,
  Monitor,
  Search,
  LayoutGrid,
  Rows3,
  Table2,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  X,
  TriangleAlert,
  Maximize,
  Minimize,
  RefreshCw,
  ArrowUpRight,
  ChevronsUpDown,
} from "lucide-vue-next";
import { useFeed, manage } from "./feed.js";
import { useTheme } from "./theme.js";
import {
  info,
  clock,
  numeric,
  size,
  odometer,
  uptimeMs,
  vital,
  vitalStates,
} from "./metrics.js";
import { STILL, SKIN, followLight, dimLight } from "./motion.js";
import Roll from "./Roll.vue";
import Seg from "./Seg.vue";
import Gate from "./Gate.vue";
import Pacific from "./Pacific.vue";
import Flow from "./Flow.vue";
import NodePanel from "./NodePanel.vue";
import Detail from "./Detail.vue";
import Regions from "./Regions.vue";
import Aura from "./Aura.vue";
import { REGION_COORDS } from "../utils/worldMapData.js";
const route = useRoute(),
  router = useRouter(),
  id = computed(() => route.params.id);
const {
  cfg,
  sys,
  fleet,
  stats,
  regions,
  totals,
  trail,
  last,
  now,
  state,
  paused,
  pause,
  resume,
  expired,
  gate,
  verify,
  error,
  history,
  hours,
  linkStats,
  historyError,
  range,
  loading,
} = useFeed(id);
const dark = matchMedia("(prefers-color-scheme:dark)"),
  motion = matchMedia("(prefers-reduced-motion:reduce)"),
  systemDark = ref(dark.matches),
  reduced = ref(motion.matches),
  en = ref(false),
  accent = ref("blue"),
  settings = ref(false),
  focus = ref(false),
  showHeat = ref(true),
  offlineLast = ref(false);
const layout = ref("card"),
  region = ref(""),
  group = ref(""),
  scope = ref("all"),
  query = ref(""),
  sort = ref("order"),
  reverse = ref(false),
  finder = ref(null),
  expand = ref(false),
  line = ref(null);
const tr = (a, b) => (en.value ? b : a);
const { theme, storageFailed } = useTheme(cfg);
const scheme = computed(() =>
  theme.value === "auto" ? (systemDark.value ? "dark" : "light") : theme.value,
);
motion.onchange = (e) => (reduced.value = e.matches);
const quiet = computed(() => reduced.value || paused.value);
provide(STILL, quiet);
provide(
  SKIN,
  computed(() => scheme.value + accent.value),
);
const toggleLabel = computed(() =>
  scheme.value === "dark"
    ? tr("切换到白天模式", "Switch to light mode")
    : tr("切换到夜晚模式", "Switch to dark mode"),
);
watch(cfg, (c) => {
  en.value =
    c.default_language === "en" ||
    (c.default_language === "auto" && !navigator.language.startsWith("zh"));
  document.title = (c.site_title || "阿简") + " · Pulse";
});
watch(en, (v) => (document.documentElement.lang = v ? "en" : "zh-CN"));
watch(scheme, (v) => (document.documentElement.dataset.scheme = v), {
  immediate: true,
});
const stateText = computed(
  () =>
    ({
      demo: tr("模拟数据", "Demo"),
      starting: tr("连接中", "Connecting"),
      waiting: tr("等候推送", "Snapshot"),
      live: tr("实时同步", "Live"),
      retry: tr("重连中 · 快照", "Reconnecting"),
      paused: tr("已暂停", "Paused"),
      stale: tr("连接中断", "Disconnected"),
    })[state.value],
);
const rows = computed(() =>
  fleet.value.map((s) => {
    const row = info(
      s,
      now.value,
      sys.value.show_three_net_details === true,
      sys.value.show_tf === true,
    );
    row.vital = vital(row, sys.value, now.value);
    return row;
  }),
);
const single = computed(() => rows.value[0]),
  attention = (s) =>
    s.level >= 2 ||
    s.vital.due !== undefined ||
    ["loss1", "loss2", "loss3", "otherLoss", "slow"].includes(s.signal.mode),
  issues = computed(() => rows.value.filter(attention)),
  groups = computed(() => [
    ...new Set(rows.value.map((s) => s.server_group).filter(Boolean)),
  ]);
const regionName = (r) =>
  ({
    TW: tr("中国台湾", "Taiwan, China"),
    MO: tr("中国澳门", "Macao, China"),
    HK: tr("中国香港", "Hong Kong, China"),
    US: tr("美国", "US"),
    SG: tr("新加坡", "Singapore"),
    JP: tr("日本", "Japan"),
    DE: tr("德国", "Germany"),
  })[r] ||
  (!en.value && REGION_COORDS[r]?.labelZh) ||
  r;
const netName = (k) =>
  cfg.value["custom_" + k + "_name"] ||
  cfg.value[k + "_name"] ||
  sys.value["custom_" + k + "_name"] ||
  sys.value[k + "_name"] ||
  {
    ct: tr("电信", "CT"),
    cu: tr("联通", "CU"),
    cm: tr("移动", "CM"),
    bd: "BGP",
  }[k] ||
  k.replace(/^node_/, "Node ");
const online = computed(() => rows.value.filter((s) => s.online).length);
const offline = computed(() => rows.value.filter((s) => !s.online));
const rate = computed(() =>
  rows.value.length ? online.value / rows.value.length : 0,
);
const summaryRegions = computed(() =>
  Object.keys(regions.value).map((k) => {
    const list = rows.value.filter((s) => s.region === k),
      valid = list.filter((s) => s.online && numeric(s.delay));
    return {
      k,
      n: list.length,
      on: list.filter((s) => s.online).length,
      avg: valid.length
        ? valid.reduce((n, r) => n + r.delay, 0) / valid.length
        : null,
    };
  }),
);
const sorts = computed(() => ({
  order: tr("默认顺序", "Default"),
  name: tr("名称", "Name"),
  cpu: "CPU",
  ram: tr("内存", "RAM"),
  diskPct: tr("磁盘", "Disk"),
  speed: tr("带宽", "Bandwidth"),
  left: tr("剩余流量", "Quota left"),
  delay: tr("平均延迟", "Latency"),
  level: tr("异常优先", "Severity"),
  uptime: tr("运行时间", "Uptime"),
}));
const getVal = (s, k) =>
  k === "order"
    ? s.sort_order
    : k === "left"
      ? s.q.left
      : k === "speed"
        ? s.net_in_speed + s.net_out_speed
        : k === "uptime"
          ? uptimeMs(s, now.value)
          : s[k];
// Which cards carry a transition name: all of them when the view changes,
// one when a card opens, none when only the colours change.
const named = ref("none");
const ident = (id) => "unit-" + String(id).replace(/[^\w-]/g, "_");
async function morph(names, change, type = "") {
  if (!document.startViewTransition || reduced.value || document.hidden)
    return change();
  named.value = names;
  await nextTick();
  const root = document.documentElement;
  if (type) root.dataset.morph = type;
  const t = document.startViewTransition(async () => {
    await change();
    await nextTick();
  });
  // Browsers skip the animation when a tab loses visibility mid-transition.
  t.ready.catch(() => {});
  await t.finished.catch(() => {});
  named.value = "none";
  delete root.dataset.morph;
}
const transitionName = (key) =>
  named.value === "all" || named.value === key ? ident(key) : "none";
function switchView(k) {
  if (layout.value !== k) morph("all", () => void (layout.value = k));
}
// The new colours spread out from the button that was pressed.
function setTheme(value, e) {
  const r = e.currentTarget.getBoundingClientRect(),
    x = r.left + r.width / 2,
    y = r.top + r.height / 2,
    root = document.documentElement.style;
  root.setProperty("--tx", x + "px");
  root.setProperty("--ty", y + "px");
  root.setProperty(
    "--tr",
    Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) +
      "px",
  );
  morph("none", () => void (theme.value = value), "theme");
}
function order(k) {
  if (sort.value === k) reverse.value = !reverse.value;
  else {
    sort.value = k;
    reverse.value = false;
  }
}
const shown = computed(() =>
  rows.value
    .filter(
      (s) =>
        (!region.value || s.region === region.value) &&
        (!group.value || s.server_group === group.value) &&
        (scope.value === "all" ||
          (scope.value === "offline"
            ? !s.online
            : scope.value === "warn"
              ? attention(s)
              : scope.value === "ok"
                ? !attention(s)
                : inState(s, scope.value))) &&
        [s.name, s.region, regionName(s.region), s.os, s.tags, s.server_group]
          .join(" ")
          .toLowerCase()
          .includes(query.value.trim().toLowerCase()),
    )
    .sort((a, b) => {
      if (a.online !== b.online)
        return offlineLast.value ? b.online - a.online : a.online - b.online;
      const k = sort.value,
        x = getVal(a, k),
        y = getVal(b, k),
        sign = reverse.value ? -1 : 1;
      if (k === "name")
        return sign * a.name.localeCompare(b.name, "zh-CN", { numeric: true });
      if (!numeric(x) || !numeric(y))
        return Number(numeric(y)) - Number(numeric(x));
      return sign * (k === "order" || k === "left" ? x - y : y - x);
    }),
);
const filters = computed(() => [
  ["all", tr("全部节点", "All nodes"), rows.value.length],
  ["offline", tr("离线", "Offline"), offline.value.length],
  ["warn", tr("需关注", "Attention"), issues.value.length],
  ["ok", tr("无需关注", "All clear"), rows.value.length - issues.value.length],
]);
const priceSummary = computed(() => {
  const sums = {};
  if (sys.value.show_price)
    for (const s of rows.value) {
      if (!(Number(s.price) > 0)) continue;
      const key = [s.currency || "¥", s.billing_cycle || ""].join(" ");
      sums[key] = (sums[key] || 0) + Number(s.price);
    }
  return Object.entries(sums)
    .map(([k, v]) => k + " " + v.toFixed(2))
    .join(" · ");
});
// The frame states double as filters. A node that is due counts there even when
// a worse state colours its frame.
const inState = (s, key) =>
  key === "state:due"
    ? s.vital.due !== undefined
    : "state:" + s.vital.state === key;
const states = computed(() =>
  vitalStates
    .filter((k) => k !== "due" || sys.value.show_expire)
    .map((k) => ({
      k,
      label: {
        ok: tr("正常", "Normal"),
        slow: tr("高延迟", "High latency"),
        loss: tr("丢包严重", "Heavy loss"),
        offline: tr("离线", "Offline"),
        due: tr("3 天内续期", "Due within 3 days"),
      }[k],
      n: rows.value.filter((s) => inState(s, "state:" + k)).length,
    })),
);
function clear() {
  scope.value = "all";
  query.value = "";
  region.value = "";
  group.value = "";

  order("order");
  reverse.value = false;
}
function setScope(k) {
  scope.value = k;
}
let listTop = 0;
function toDetail(s, key = null) {
  line.value = key;
  listTop = window.scrollY;
  morph(s.id, () => router.push("/server/" + encodeURIComponent(s.id)));
}
function toList() {
  morph(id.value, () => router.push("/"));
}
function shortcut(e) {
  if (e.key === "Escape") {
    if (settings.value) settings.value = false;
    else if (id.value) toList();
    else if (query.value) query.value = "";
    else focus.value = false;
  }
  if (e.key === "/" && !id.value && e.target.tagName !== "INPUT") {
    e.preventDefault();
    finder.value?.focus();
  }
}
function updateDark() {
  systemDark.value = dark.matches;
}
onMounted(() => {
  window.addEventListener("keydown", shortcut);
  dark.addEventListener("change", updateDark);
});
onUnmounted(() => {
  window.removeEventListener("keydown", shortcut);
  dark.removeEventListener("change", updateDark);
});
watch(
  id,
  (now) => {
    window.scrollTo(0, now ? 0 : listTop);
  },
  { flush: "post" },
);
const logoText = computed(() => cfg.value.site_title || "Pulse");
// One lamp per node, in the configured order.
const lamps = computed(() =>
  [...rows.value]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((s) => ({ s, state: s.vital.state })),
);
const hoverRegion = ref("");
// Up to five regions fit beside the count. More run along the foot.
const wideRegions = computed(() => summaryRegions.value.length > 5);
const regionProps = computed(() => ({
  list: summaryRegions.value,
  selected: region.value,
  lead: hoverRegion.value,
  latencyLabel: tr("地区平均延迟", "Average latency"),
  regionName,
}));
const regionOn = {
  select: (k) => (region.value = k),
  lead: (k) => (hoverRegion.value = k),
};
const tabs = computed(() => filters.value.map(([k, label, n]) => ({ k, label, n })));
const views = computed(() => [
  { k: "table", icon: Table2, title: tr("对比表", "Table") },
  { k: "compact", icon: Rows3, title: tr("紧凑", "Compact") },
  { k: "card", icon: LayoutGrid, title: tr("卡片", "Cards") },
]);
const schemes = computed(() => [
  { k: "auto", icon: Monitor, label: tr("自动", "Auto") },
  { k: "light", icon: Sun, label: tr("白天", "Light") },
  { k: "dark", icon: Moon, label: tr("夜晚", "Dark") },
]);
const tones = computed(() => [
  { k: "blue", label: tr("钴蓝", "Cobalt") },
  { k: "jade", label: tr("青玉", "Jade") },
  { k: "orange", label: tr("琥珀", "Amber") },
]);
// Cards rise once, on the first load only.
const settled = ref(false);
watch(
  () => fleet.value.length > 0 && !id.value,
  (v) => v && setTimeout(() => (settled.value = true), 1200),
  { immediate: true },
);
</script>
<template>
  <div
    class="app"
    :data-scheme="scheme"
    :data-tone="accent"
    :class="{ quiet: reduced, held: paused, focus }"
    @pointermove.passive="followLight"
    @pointerleave="dimLight"
  >
    <header class="wrap nav">
      <button class="brand" @click="id ? toList() : clear()">
        <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
          <rect width="36" height="36" rx="10" fill="var(--accent)" />
          <path
            d="M5 22H10L15 9L20 27L25 14L27 18H31"
            stroke="white"
            stroke-width="2.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <b>阿简</b><span class="brandName">{{ logoText }}</span>
      </button>
      <div class="actions">
        <button
          class="connection key"
          :class="state"
          :disabled="!!error || !!gate"
          :title="paused ? tr('继续', 'Resume') : tr('暂停更新', 'Pause')"
          @click="paused || state === 'stale' ? resume() : pause()"
        >
          <i class="signal"></i><span>{{ stateText }}</span>
          <time><Roll :text="clock(last)" /></time>
          <Play v-if="paused" /><RefreshCw v-else-if="state === 'stale'" /><Pause
            v-else
          />
        </button>
        <button
          v-if="!id"
          class="key icon screen"
          :title="tr('专注模式', 'Focus mode')"
          :aria-label="tr('专注模式', 'Focus mode')"
          :aria-pressed="focus"
          @click="focus = !focus"
        >
          <Minimize v-if="focus" /><Maximize v-else />
        </button>
        <button
          class="key icon"
          :title="toggleLabel"
          :aria-label="toggleLabel"
          @click="setTheme(scheme === 'dark' ? 'light' : 'dark', $event)"
        >
          <Sun v-if="scheme === 'dark'" /><Moon v-else />
        </button>
        <button
          class="key icon"
          :title="tr('显示设置', 'Preferences')"
          :aria-label="tr('显示设置', 'Preferences')"
          @click="settings = true"
        >
          <SlidersHorizontal />
        </button>
      </div>
    </header>
    <main class="wrap">
      <section v-if="error" class="notice plate" role="alert">
        <TriangleAlert />{{
          tr("暂时无法同步，已停止更新", "Sync unavailable")
        }}
        · {{ error }}<button @click="resume">{{ tr("重试", "Retry") }}</button
        ><a
          v-if="['401', '403'].includes(error)"
          :href="manage"
          target="_blank"
          >{{ tr("前往后台", "Admin") }}</a
        >
      </section>
      <Gate
        v-if="gate"
        :kind="gate"
        :site-key="cfg.turnstile_site_key"
        :dark="scheme === 'dark'"
        :en="en"
        :verify="verify"
      />
      <div
        v-else-if="!fleet.length && !error && state === 'starting'"
        class="skeleton"
      >
        <div v-for="i in 7" :key="i"></div>
      </div>
      <template v-if="!id && !gate && fleet.length">
        <section v-if="!focus" class="plate frame lit">
          <div class="mast glass slab">
          <div class="fleetOverview">
            <div class="caption">
              {{ tr("在线节点", "Online nodes")
              }}<Roll class="meta" :text="Math.round(rate * 100) + '%'" />
            </div>
            <div class="fleetScore">
              <strong><Roll :text="String(online)" /></strong
              ><span>/ <Roll :text="String(rows.length)" /></span>
            </div>
            <div class="lampRow">
              <button
                v-for="{ s, state: lamp } in lamps"
                :key="s.id"
                :data-vital="lamp"
                :class="{
                  dim:
                    (hoverRegion || region) &&
                    s.region !== (hoverRegion || region),
                }"
                :title="s.name + ' · ' + regionName(s.region)"
                :aria-label="s.name"
                @click="toDetail(s)"
              ></button>
            </div>
            <button
              class="triage"
              :class="{ clearState: !issues.length }"
              @click="
                clear();
                setScope(issues.length ? 'warn' : 'all');
              "
            >
              <template v-if="issues.length"
                ><Roll :text="String(issues.length)" />{{
                  tr("台需关注", "need attention")
                }}</template
              ><template v-else>{{ tr("全部正常", "All healthy") }}</template
              ><ChevronRight />
            </button>
            <Regions v-if="!wideRegions" v-bind="regionProps" v-on="regionOn" />
          </div>
          <Pacific
            :rows="rows"
            :quiet="quiet"
            :selected-region="region || 'ALL'"
            :lead="hoverRegion"
            :en="en"
            @hover-region="hoverRegion = $event"
            @select-region="region = $event === 'ALL' ? '' : $event"
          />
          <article class="networkOverview">
            <div class="caption">
              {{ tr("全局带宽", "Bandwidth")
              }}<span class="meta"
                ><Roll
                  :text="size(totals.up + totals.down, true)"
                  :value="totals.up + totals.down"
                />
                · {{ trail.length }} {{ tr("帧", "samples") }}</span
              >
            </div>
            <Flow large :span="60" :samples="trail" :en="en" :quiet="quiet" />
            <div class="transfer">
              <div :title="size(totals.rx)">
                <span>{{ tr("累计入站", "Inbound") }}</span
                ><Roll meter :text="odometer(totals.rx)" />
              </div>
              <div :title="size(totals.tx)">
                <span>{{ tr("累计出站", "Outbound") }}</span
                ><Roll meter :text="odometer(totals.tx)" />
              </div>
            </div>
            <div v-if="totals.rx + totals.tx > 0" class="proportion">
              <i
                :style="{
                  transform: `scaleX(${totals.rx / (totals.rx + totals.tx)})`,
                }"
              ></i>
            </div>
            <div class="sampleSummary">
              <span
                >{{ tr("快照", "Snapshot") }}
                {{ clock(stats._at || now) }}</span
              ><span>{{
                priceSummary ||
                tr("总流量 ", "Total ") + size(totals.rx + totals.tx)
              }}</span>
            </div>
          </article>
          <Regions
            v-if="wideRegions"
            strip
            v-bind="regionProps"
            v-on="regionOn"
          />
          </div>
        </section>
        <div v-if="offline.length" class="offlineAlert" role="status">
          <TriangleAlert /><strong
            ><Roll :text="String(offline.length)" />{{
              tr(" 台离线", " offline")
            }}</strong
          >
          <span>{{ offline.map((s) => s.name).join(" · ") }}</span>
          <button
            @click="
              clear();
              setScope('offline');
            "
          >
            {{ tr("只看离线", "View offline") }}<ChevronRight />
          </button>
        </div>
        <section class="toolbar">
          <Seg
            class="tabs"
            :model-value="scope"
            :options="tabs"
            :label="tr('状态筛选', 'Status filter')"
            @update:model-value="setScope"
          >
            <template #default="{ o }"
              ><span :data-filter="o.k">{{ o.label }}</span
              ><b
                :class="{
                  hot: o.n && o.k === 'offline',
                  warm: o.n && o.k === 'warn',
                }"
                ><Roll :text="String(o.n)" /></b
            ></template>
          </Seg>
          <div class="tools">
            <label class="search"
              ><Search /><input
                ref="finder"
                v-model="query"
                :placeholder="tr('搜索节点、标签', 'Search nodes')"
                :aria-label="tr('搜索节点、标签', 'Search nodes')"
              /><button
                v-if="query"
                :aria-label="tr('清除搜索', 'Clear search')"
                @click="query = ''"
              >
                <X /></button
              ><kbd v-else>/</kbd></label
            >
            <select
              v-if="groups.length > 1"
              v-model="group"
              class="key groupSelect"
              :aria-label="tr('分组', 'Group')"
            >
              <option value="">{{ tr("所有分组", "Groups") }}</option>
              <option v-for="g in groups" :key="g">{{ g }}</option>
            </select>
            <select
              v-model="region"
              class="key regionSelect"
              :aria-label="tr('地区', 'Region')"
            >
              <option value="">{{ tr("全部地区", "Regions") }}</option>
              <option v-for="(n, r) in regions" :key="r" :value="r">
                {{ regionName(r) }} ({{ n }})
              </option>
            </select>
            <select
              v-model="sort"
              class="key sortSelect"
              :aria-label="tr('排序', 'Sort')"
              @change="reverse = false"
            >
              <option v-for="(l, k) in sorts" :key="k" :value="k">
                {{ l }}
              </option>
            </select>
            <button
              class="key expandAll"
              :aria-pressed="expand"
              @click="expand = !expand"
            >
              <ChevronsUpDown />{{
                expand ? tr("全部收起", "Collapse") : tr("全部展开", "Expand")
              }}
            </button>
            <Seg
              class="switch"
              :model-value="layout"
              :options="views"
              :label="tr('视图', 'View')"
              @update:model-value="switchView"
            >
              <template #default="{ o }"><component :is="o.icon" /></template>
            </Seg>
          </div>
        </section>
        <div class="stateGuide" role="group" :aria-label="tr('外框状态', 'Frame states')">
          <button
            v-for="v in states"
            :key="v.k"
            :data-vital="v.k"
            :aria-pressed="scope === 'state:' + v.k"
            :class="{ none: !v.n }"
            @click="setScope(scope === 'state:' + v.k ? 'all' : 'state:' + v.k)"
          >
            <span class="mini"><Aura :state="v.k" /><i class="face"></i></span
            >{{ v.label }}<Roll :text="String(v.n)" />
          </button>
        </div>
        <div class="metricGuide">
          <template v-if="sys.show_three_net_details">
            <span
              >{{ tr("延迟", "Latency") }} <b>&lt;120</b> <b>120–&lt;300</b>
              <b>≥300 ms</b></span
            >
            <span
              >{{ tr("丢包", "Loss") }} <b>0%</b> <b>&gt;0–5%</b>
              <b>&gt;5%</b></span
            >
            <span class="usage"
              >{{ tr("资源 / 流量", "Usage") }} <b>&lt;75%</b>
              <b>75–&lt;90%</b> <b>≥90%</b></span
            >
            <span
              v-if="showHeat && Object.values(linkStats).some((s) => s.local)"
              class="localHint"
              >{{
                tr(
                  "数字为当前值，点击时段切换历史，空白为缺测",
                  "Numbers show current values. Switch periods to view history. Gaps indicate missing data.",
                )
              }}</span
            >
          </template>
        </div>
        <div v-if="!shown.length" class="empty plate">
          {{ tr("没有匹配的服务器", "No matching nodes") }}
          <button class="key" @click="clear">
            {{ tr("清除筛选", "Clear filters") }}
          </button>
        </div>
        <section v-else :class="['fleet', layout + 'Mode', { arriving: !settled }]">
          <div v-if="layout === 'table'" class="compareBar plate">
            <div
              v-for="column in [
                ['name'],
                ['speed', 'cpu', 'ram', 'diskPct'],
                ['delay'],
                ['left', 'uptime'],
              ]"
              :key="column[0]"
            >
              <button
                v-for="k in column"
                :key="k"
                :aria-pressed="sort === k"
                @click="order(k)"
              >
                {{ sorts[k]
                }}<component
                  :is="reverse ? ArrowUp : ArrowDown"
                  v-if="sort === k"
                />
              </button>
            </div>
          </div>
          <TransitionGroup tag="div" class="unitGrid" name="nodes"
            ><NodePanel
              v-for="(s, i) in shown"
              :id="'node-' + s.id"
              :key="s.id"
              :style="{
                '--delay': Math.min(i * 45, 360) + 'ms',
                viewTransitionName: transitionName(s.id),
              }"
              :s="s"
              :en="en"
              :sys="sys"
              :now="now"
              :quiet="quiet"
              :net-name="netName"
              :region-name="regionName"
              :stats="linkStats[s.id]"
              :show-heat="showHeat"
              :expand="expand"
              @open="toDetail(s, $event)"
              @pointerenter="hoverRegion = s.region"
              @pointerleave="hoverRegion = ''"
          /></TransitionGroup>
        </section>
        <div class="hint">
          <span
            >{{ shown.length }} / {{ rows.length }}
            {{
              tr(
                "台 · 延迟按毫秒分色，丢包率单独统计",
                "nodes · Latency is color-coded in ms. Loss is charted separately.",
              )
            }}</span
          ><span v-if="priceSummary">{{ priceSummary }}</span
          ><span>{{
            tr(
              "按 / 搜索 · 点击节点查看详情",
              "/ Search · Select a node for details",
            )
          }}</span>
        </div>
      </template>
      <Detail
        v-if="id && single && !gate"
        :key="id"
        :s="single"
        :region-label="regionName(single.region)"
        :transition-name="transitionName(id)"
        :en="en"
        :sys="sys"
        :stats="linkStats[single.id]"
        :history="history"
        :hours="hours"
        :error="historyError"
        :loading="loading"
        :initial="line"
        :quiet="quiet"
        :net-name="netName"
        :now="now"
        @range="range"
        @back="toList"
      />
      <footer>
        <a
          href="https://github.com/huilang-me/CF-Server-Monitor/"
          target="_blank"
          rel="noopener"
          :title="cfg.version"
          >Powered by CF-Server-Monitor</a
        ><span>阿简 / PULSE</span>
      </footer>
    </main>
    <Transition name="drawer"
      ><div
        v-if="settings || expired"
        class="shade"
        @click.self="!expired && (settings = false)"
      >
        <aside class="plate" role="dialog" aria-modal="true">
          <template v-if="expired"
            ><h2>{{ tr("实时订阅已到时", "Session timed out") }}</h2>
            <div class="dialogKeys">
              <button class="key primary" @click="resume">
                {{ tr("继续监控", "Continue") }}</button
              ><button class="key" @click="expired = false">
                {{ tr("保持暂停", "Stay paused") }}
              </button>
            </div></template
          >
          <template v-else
            ><div class="caption">
              {{ tr("显示设置", "Preferences")
              }}<button
                class="key icon"
                :aria-label="tr('关闭', 'Close')"
                @click="settings = false"
              >
                <X />
              </button>
            </div>
            <h4>{{ tr("外观", "Appearance") }}</h4>
            <div class="choices" role="group">
              <button
                v-for="o in schemes"
                :key="o.k"
                class="key"
                :aria-pressed="theme === o.k"
                @click="setTheme(o.k, $event)"
              >
                <component :is="o.icon" />{{ o.label }}
              </button>
            </div>
            <h4>{{ tr("主题颜色", "Accent") }}</h4>
            <div class="choices" role="group">
              <button
                v-for="o in tones"
                :key="o.k"
                class="key"
                :aria-pressed="accent === o.k"
                @click="accent = o.k"
              >
                <i class="swatch" :data-tone="o.k"></i>{{ o.label }}
              </button>
            </div>
            <label
              >简体中文 / English<button class="key" @click="en = !en">
                {{ en ? "中文" : "English" }}
              </button></label
            >
            <label
              >{{ tr("显示单机链路历史", "Show node link history")
              }}<input v-model="showHeat" type="checkbox" /></label
            ><label
              >{{ tr("离线节点置底", "Offline last")
              }}<input v-model="offlineLast" type="checkbox" /></label
            ><label
              >{{ tr("减少动效", "Reduce motion")
              }}<input v-model="reduced" type="checkbox"
            /></label>
            <p>
              {{
                storageFailed
                  ? tr(
                      "无法保存外观选择，仅本次生效。",
                      "Appearance could not be saved for future visits.",
                    )
                  : tr(
                      "此浏览器会记住外观选择。自动模式跟随系统。",
                      "This browser remembers your appearance. Auto follows your system.",
                    )
              }}
            </p>
            <a :href="manage" target="_blank" rel="noopener"
              >{{ tr("前往管理后台", "Open admin") }} <ArrowUpRight /></a
          ></template>
        </aside></div
    ></Transition>
  </div>
</template>
