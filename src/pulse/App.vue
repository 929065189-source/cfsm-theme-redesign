<script setup>
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  Activity,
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
  ArrowDownUp,
  X,
  TriangleAlert,
  Maximize,
  Minimize,
  Languages,
  RefreshCw,
  Globe2,
  Server,
  Settings2,
  ArrowUpRight,
  Layers3,
} from "lucide-vue-next";
import { useFeed, demo, manage } from "./feed.js";
import { useTheme } from "./theme.js";
import {
  info,
  clock,
  numeric,
  size,
  pingColor,
  pingText,
  uptimeLabel,
  uptimeMs,
} from "./metrics.js";
import Wave from "./Wave.vue";
import Pacific from "./Pacific.vue";
import Flow from "./Flow.vue";
import NodePanel from "./NodePanel.vue";
import "./surface.css";
import Detail from "./Detail.vue";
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
  fleet.value.map((s) =>
    info(
      s,
      now.value,
      sys.value.show_three_net_details === true,
      sys.value.show_tf === true,
    ),
  ),
);
const single = computed(() => rows.value[0]),
  attention = (s) =>
    s.level >= 2 ||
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
  })[r] || r;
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
  k;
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
function switchView(k) {
  if (layout.value === k) return;
  if (!document.startViewTransition || reduced.value || document.hidden) {
    layout.value = k;
    return;
  }
  const transition = document.startViewTransition(() => {
    layout.value = k;
    return nextTick();
  });
  // Browsers skip the animation when a tab loses visibility mid-transition.
  transition.ready.catch(() => {});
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
              : !attention(s))) &&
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
  ["ok", tr("正常", "Healthy"), rows.value.length - issues.value.length],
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
function toDetail(s, key = null) {
  line.value = key;

  router.push("/server/" + encodeURIComponent(s.id));
}
const uptime = (s) => uptimeLabel(uptimeMs(s, now.value), en.value);
function shortcut(e) {
  if (e.key === "Escape") {
    if (settings.value) settings.value = false;
    else if (id.value) router.push("/");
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
watch(id, () => {
  window.scrollTo(0, 0);
});
const logoText = computed(() => cfg.value.site_title || "Pulse");
</script>
<template>
  <div
    class="app"
    :data-scheme="scheme"
    :data-tone="accent"
    :class="{ quiet: reduced, focus }"
  >
    <header>
      <div class="wrap nav">
        <button class="brand" @click="id ? router.push('/') : clear()">
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="11" fill="var(--blue)" />
            <path
              d="M5 22H10L15 9L20 27L25 14L27 18H31"
              stroke="white"
              stroke-width="2.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg
          ><b>阿简</b><span class="brandName">{{ logoText }}</span>
        </button>
        <div class="actions">
          <button
            class="connection"
            :class="state"
            :disabled="!!error"
            @click="paused || state === 'stale' ? resume() : pause()"
            :title="paused ? tr('继续', 'Resume') : tr('暂停更新', 'Pause')"
          >
            <i class="signal"></i>{{ stateText }} <time>{{ clock(last) }}</time
            ><Play v-if="paused" /><RefreshCw
              v-else-if="state === 'stale'"
            /><Pause v-else />
          </button>
          <span class="divider"></span
          ><button
            v-if="!id"
            class="icon screen"
            :title="tr('专注模式', 'Focus mode')"
            @click="focus = !focus"
          >
            <Minimize v-if="focus" /><Maximize v-else /></button
          ><button
            class="icon"
            :title="toggleLabel"
            :aria-label="toggleLabel"
            @click="theme = scheme === 'dark' ? 'light' : 'dark'"
          >
            <Sun v-if="scheme === 'dark'" /><Moon v-else /></button
          ><button
            class="icon"
            :title="tr('显示设置', 'Preferences')"
            @click="settings = true"
          >
            <SlidersHorizontal />
          </button>
        </div>
      </div>
    </header>
    <main class="wrap">
      <section v-if="error" class="notice" role="alert">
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
      <div
        v-if="!fleet.length && !error && state === 'starting'"
        class="skeleton"
      >
        <div v-for="i in 8"></div>
      </div>
      <template v-if="!id && fleet.length">
        <section v-if="!focus" class="mast">
          <div class="geoSurface">
            <div class="fleetOverview">
              <Wave
                :quiet="reduced || paused"
                :power="
                  Math.min(
                    1,
                    Math.log10(1 + (totals.up + totals.down) / 1e4) / 4,
                  )
                "
              />
              <div class="caption">
                <Server />{{ tr("在线节点", "Online nodes") }}
              </div>
              <div class="fleetScore">
                <strong>{{ online }}</strong
                ><span>/ {{ rows.length }}</span>
                <div class="orbit">
                  <svg viewBox="0 0 60 60">
                    <circle cx="30" cy="30" r="26" pathLength="100" />
                    <circle
                      cx="30"
                      cy="30"
                      r="26"
                      pathLength="100"
                      :stroke-dasharray="`${rate * 100} 100`"
                    /></svg
                  >{{ Math.round(rate * 100) }}%
                </div>
              </div>
              <button
                class="triage"
                :class="{ clearState: !issues.length }"
                @click="
                  clear();
                  setScope(issues.length ? 'warn' : 'all');
                "
              >
                <TriangleAlert v-if="issues.length" />{{
                  issues.length
                    ? issues.length + tr(" 台需关注", " need attention")
                    : tr("全部正常", "All healthy")
                }}<ChevronRight />
              </button>
              <div class="regionList">
                <button
                  v-for="r in summaryRegions"
                  :key="r.k"
                  :class="{ chosen: region === r.k }"
                  @click="region = region === r.k ? '' : r.k"
                >
                  <b>{{ regionName(r.k) }}</b
                  ><span>{{ r.on }}/{{ r.n }}</span
                  ><small
                    v-if="r.avg !== null"
                    :style="{ color: pingColor(r.avg) }"
                    :title="tr('地区平均延迟', 'Average latency')"
                    >{{ pingText(r.avg) }}</small
                  >
                </button>
              </div>
            </div>
            <Pacific
              :rows="rows"
              :quiet="reduced || paused"
              :selected-region="region || 'ALL'"
              :en="en"
              @select-region="region = $event === 'ALL' ? '' : $event"
            />
          </div>
          <article class="networkOverview">
            <div class="caption">
              <Activity />{{ tr("全局带宽", "Bandwidth")
              }}<span class="meta"
                >{{ size(totals.up + totals.down, true) }} · {{ trail.length }}
                {{ tr("帧", "samples") }}</span
              >
            </div>
            <Flow large :samples="trail" :en="en" :quiet="reduced || paused" />
            <div class="transfer">
              <div>
                <span>{{ tr("累计入站", "Inbound") }}</span
                ><b>{{ size(totals.rx) }}</b>
              </div>
              <div>
                <span>{{ tr("累计出站", "Outbound") }}</span
                ><b>{{ size(totals.tx) }}</b>
              </div>
            </div>
            <div class="proportion" v-if="totals.rx + totals.tx > 0">
              <i
                :style="{
                  width: (100 * totals.rx) / (totals.rx + totals.tx) + '%',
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
        </section>
        <div v-if="offline.length" class="offlineAlert" role="status">
          <TriangleAlert /><strong
            >{{ offline.length }}{{ tr(" 台离线", " offline") }}</strong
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
          <div class="tabs">
            <button
              v-for="[k, l, n] in filters"
              :class="{
                active: scope === k,
                offlineTab: k === 'offline' && n > 0,
              }"
              :data-filter="k"
              @click="setScope(k)"
              :key="k"
            >
              {{ l }}<b :class="{ alert: k === 'warn' && n }">{{ n }}</b>
            </button>
          </div>
          <div class="tools">
            <label class="search"
              ><Search /><input
                ref="finder"
                v-model="query"
                :placeholder="tr('搜索节点、标签', 'Search nodes')"
              /><button v-if="query" @click="query = ''" aria-label="clear">
                <X /></button
              ><kbd v-else>/</kbd></label
            >
            <select v-if="groups.length > 1" v-model="group">
              <option value="">{{ tr("所有分组", "Groups") }}</option>
              <option v-for="g in groups">{{ g }}</option>
            </select>
            <label class="select"
              ><Globe2 /><select
                v-model="region"
                :aria-label="tr('地区', 'Region')"
              >
                <option value="">{{ tr("全部地区", "Regions") }}</option>
                <option v-for="(n, r) in regions" :value="r">
                  {{ regionName(r) }} ({{ n }})
                </option>
              </select></label
            >
            <label class="select sort"
              ><ArrowDownUp /><select
                v-model="sort"
                @change="reverse = false"
                :aria-label="tr('排序', 'Sort')"
              >
                <option v-for="(l, k) in sorts" :value="k">{{ l }}</option>
              </select></label
            >
            <button
              class="expandAll"
              :aria-pressed="expand"
              @click="expand = !expand"
            >
              <Layers3 />{{
                expand ? tr("全部收起", "Collapse") : tr("全部展开", "Expand")
              }}
            </button>
            <div class="switch">
              <button
                v-for="[k, icon, l] in [
                  ['table', Table2, tr('对比表', 'Table')],
                  ['compact', Rows3, tr('紧凑', 'Compact')],
                  ['card', LayoutGrid, tr('卡片', 'Cards')],
                ]"
                :title="l"
                :aria-pressed="layout === k"
                :class="{ chosen: layout === k }"
                @click="switchView(k)"
              >
                <component :is="icon" />
              </button>
            </div>
          </div>
        </section>
        <div class="metricGuide" v-if="sys.show_three_net_details">
          <span
            >{{ tr("延迟", "Latency") }} <b>&lt;120</b> <b>120–&lt;300</b>
            <b>≥300 ms</b></span
          >
          <span
            >{{ tr("丢包", "Loss") }} <b>0%</b> <b>&gt;0–5%</b>
            <b>&gt;5%</b></span
          >
          <span
            >{{ tr("资源 / 流量", "Usage") }} <b>&lt;75%</b> <b>75–&lt;90%</b>
            <b>≥90%</b></span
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
        </div>
        <div v-if="!shown.length" class="empty box">
          {{ tr("没有匹配的服务器", "No matching nodes") }}
          <button @click="clear">{{ tr("清除筛选", "Clear filters") }}</button>
        </div>
        <section v-else :class="['fleet', layout + 'Mode']">
          <div class="compareBar" v-if="layout === 'table'">
            <button
              v-for="k in [
                'name',
                'cpu',
                'ram',
                'diskPct',
                'speed',
                'delay',
                'left',
                'uptime',
              ]"
              @click="order(k)"
              :class="{ chosen: sort === k }"
            >
              {{ sorts[k]
              }}<component
                v-if="sort === k"
                :is="reverse ? ArrowUp : ArrowDown"
              />
            </button>
          </div>
          <TransitionGroup tag="div" class="unitGrid" name="nodes" appear
            ><NodePanel
              v-for="(s, i) in shown"
              :id="'node-' + s.id"
              :key="s.id"
              :style="{
                '--delay': Math.min(i * 34, 240) + 'ms',
                viewTransitionName: reduced ? 'none' : 'unit-' + s.id,
              }"
              :s="s"
              :en="en"
              :sys="sys"
              :uptime="uptime(s)"
              :quiet="reduced || paused"
              :netName="netName"
              :regionName="regionName"
              :stats="linkStats[s.id]"
              :showHeat="showHeat"
              :expand="expand"
              @open="toDetail(s, $event)"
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
              "按 / 搜索　·　点击节点查看详情",
              "/ Search　·　Select a node for details",
            )
          }}</span>
        </div>
      </template>
      <Detail
        v-if="id && single"
        :key="id"
        :s="single"
        :region-label="regionName(single.region)"
        :en="en"
        :sys="sys"
        :stats="linkStats[single.id]"
        :history="history"
        :hours="hours"
        :error="historyError"
        :loading="loading"
        :initial="line"
        :quiet="reduced || paused"
        :netName="netName"
        :uptime="uptime(single)"
        @range="range"
        @back="router.push('/')"
      />
      <footer>
        <a
          href="https://github.com/huilang-me/CF-Server-Monitor/"
          target="_blank"
          rel="noopener"
          :title="cfg.version"
          >Powered by CF-Server-Monitor</a
        ><span>阿简　/　PULSE</span>
      </footer>
    </main>
    <Transition name="drawer"
      ><div
        v-if="settings || expired"
        class="shade"
        @click.self="!expired && (settings = false)"
      >
        <aside class="box" role="dialog" aria-modal="true">
          <template v-if="expired"
            ><h2>{{ tr("实时订阅已到时", "Session timed out") }}</h2>
            <button @click="resume">{{ tr("继续监控", "Continue") }}</button
            ><button @click="expired = false">
              {{ tr("保持暂停", "Stay paused") }}
            </button></template
          >
          <template v-else
            ><div class="caption">
              <Settings2 />{{ tr("显示设置", "Preferences")
              }}<button class="icon" @click="settings = false"><X /></button>
            </div>
            <h4>{{ tr("外观", "Appearance") }}</h4>
            <div class="choices">
              <button
                v-for="[k, icon, l] in [
                  ['auto', Monitor, tr('自动', 'Auto')],
                  ['light', Sun, tr('白天', 'Light')],
                  ['dark', Moon, tr('夜晚', 'Dark')],
                ]"
                :key="k"
                :class="{ chosen: theme === k }"
                :aria-pressed="theme === k"
                @click="theme = k"
              >
                <component :is="icon" />{{ l }}
              </button>
            </div>
            <h4>{{ tr("主题颜色", "Accent") }}</h4>
            <div class="choices">
              <button
                v-for="[k, l] in [
                  ['blue', tr('钴蓝', 'Cobalt')],
                  ['jade', tr('青玉', 'Jade')],
                  ['orange', tr('琥珀', 'Amber')],
                ]"
                :class="{ chosen: accent === k }"
                @click="accent = k"
              >
                {{ l }}
              </button>
            </div>
            <label
              ><Languages />简体中文 / English<button @click="en = !en">
                {{ en ? "中文" : "English" }}
              </button></label
            >
            <label
              >{{ tr("显示单机链路历史", "Show node link history")
              }}<input type="checkbox" v-model="showHeat" /></label
            ><label
              >{{ tr("离线节点置底", "Offline last")
              }}<input type="checkbox" v-model="offlineLast" /></label
            ><label
              >{{ tr("减少动效", "Reduce motion")
              }}<input type="checkbox" v-model="reduced"
            /></label>
            <p>
              {{
                storageFailed
                  ? tr("无法保存外观选择，仅本次生效。", "Appearance could not be saved for future visits.")
                  : tr("此浏览器会记住外观选择。自动模式跟随系统。", "This browser remembers your appearance. Auto follows your system.")
              }}
            </p>
            <a :href="manage" target="_blank" rel="noopener"
              >{{ tr("前往管理后台", "Open admin") }} <ArrowUpRight /></a
          ></template>
        </aside></div
    ></Transition>
  </div>
</template>
