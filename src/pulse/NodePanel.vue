<script setup>
import { computed, ref, watch } from "vue";
import {
  Cpu,
  MemoryStick,
  HardDrive,
  Clock3,
  CalendarClock,
  CalendarSync,
  ChevronRight,
  ChevronDown,
  Network,
  ArrowDownLeft,
  ArrowUpRight,
  Server,
  Layers3,
} from "lucide-vue-next";
import {
  capacity,
  percent,
  size,
  yes,
  ratio,
  gpu,
  clock,
  schedule,
  loadColor,
  loadText,
  pingColor,
  pingText,
  numeric,
  flagCode,
  lastReport,
} from "./metrics.js";
import LineMetric from "./LineMetric.vue";
import Flow from "./Flow.vue";
const props = defineProps({
  s: Object,
  sys: Object,
  netName: Function,
  regionName: Function,
  uptime: String,
  quiet: Boolean,
  en: Boolean,
  stats: Object,
  showHeat: Boolean,
  expand: Boolean,
});
const emit = defineEmits(["open"]);
const tr = (a, b) => (props.en ? b : a);
// Vite emits local SVG URLs. Only visible flags are fetched.
const flagAssets = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', {
  eager: true, query: '?no-inline', import: 'default',
});
const flag = computed(
  () => {
    const code = flagCode(props.s.region || props.s.country_code).toLowerCase();
    return flagAssets[`/node_modules/flag-icons/flags/4x3/${code}.svg`];
  },
);
const expanded = ref(props.expand);
watch(
  () => props.expand,
  (v) => (expanded.value = v),
);
const resources = computed(() => {
  const s = props.s;
  return [
    [
      "CPU",
      Cpu,
      s.cpu,
      "var(--blue)",
      `${s.cpu_cores ?? "—"} ${tr("核", "cores")}`,
    ],
    [
      tr("内存", "RAM"),
      MemoryStick,
      s.ram,
      "var(--purple)",
      capacity(s.ram_total),
    ],
    [
      tr("磁盘", "Disk"),
      HardDrive,
      s.diskPct,
      "var(--teal)",
      capacity(s.disk_total),
    ],
  ];
});
const status = computed(() => {
  const s = props.s;
  if (!s.online) return tr("离线", "Offline");
  const labels = [];
  if (s.lines.some((x) => x.l === null || x.p === null))
    labels.push(tr("超时", "Timeout"));
  if (s.signal.count)
    labels.unshift(
      tr(
        ["", "单网丢包", "双网丢包", "三网丢包"][s.signal.count],
        `Loss ×${s.signal.count}`,
      ),
    );
  if (
    s.lines.some(
      (x) => !["ct", "cu", "cm"].includes(x.k) && numeric(x.l) && x.l > 0,
    )
  )
    labels.push(tr("其他线路丢包", "Other loss"));
  if (s.signal.mode === "slow") labels.push(tr("高延迟", "High latency"));
  for (const [l, , v] of resources.value) if (v >= 75) labels.push(l);
  if (s.q.pct >= 75) labels.push(tr("流量", "Quota"));
  return labels.join(" · ") || tr("在线", "Online");
});
function tone(v, c) {
  return v >= 90 ? "var(--bad)" : v >= 75 ? "var(--warn)" : c;
}
const dates = computed(() => schedule(props.s, props.sys, props.en));
const summary = computed(() => {
  const s = props.s,
    d = s.disk,
    q = s.q;
  return [
    [tr("处理器", "Processor"), s.cpu_info],
    [tr("内核", "Kernel"), s.kernel_version],
    ["Load · 1/5/15m", s.load_avg],
    [tr("内存", "RAM"), `${capacity(s.ram_used)} / ${capacity(s.ram_total)}`],
    [
      "Swap",
      s.swap_total > 0
        ? `${capacity(s.swap_used)} / ${capacity(s.swap_total)} · ${percent(ratio(s.swap_used, s.swap_total))}`
        : s.swap_total === 0
          ? tr("未启用", "Off")
          : null,
    ],
    [
      tr("磁盘", "Disk"),
      `${capacity(s.disk_used)} / ${capacity(s.disk_total)}`,
    ],
    [
      tr("月入 / 出", "Monthly RX / TX"),
      props.sys.show_tf
        ? `${size(s.net_rx_monthly)} / ${size(s.net_tx_monthly)}`
        : null,
    ],
    [
      tr("计量 / 重置日", "Mode / reset day"),
      q.limit
        ? `${s.traffic_calc_type || "total"} · ${s.reset_day ?? "—"}`
        : null,
    ],
    ["IOPS · R/W", d ? `${d.read_iops ?? "—"} / ${d.write_iops ?? "—"}` : null],
    ["Await / Util", d ? `${d.await_ms ?? "—"} ms / ${percent(d.util)}` : null],
    ...gpu(s.gpu_info).map((g) => [
      g.name || "GPU " + g.id,
      percent(Number(g.info)),
    ]),
    [tr("分组", "Group"), s.server_group],
    [tr("标签", "Tags"), String(s.tags || "")],
    ["Agent", s.agent_version],
    [tr("最后采样", "Sample"), clock(s.last_updated)],
  ].filter(([, v]) => v !== null && v !== undefined && v !== "");
});
const price = computed(() => {
  const s = props.s;
  if (!props.sys.show_price || !String(s.price ?? "").trim()) return "";
  return (
    (Number(s.price) === 0
      ? tr("免费", "Free")
      : `${s.currency || "¥"} ${s.price} / ${s.billing_cycle || "—"}`) +
    (yes(s.auto_renewal) ? tr(" · 自动续费", " · Auto renew") : "")
  );
});
const ips = computed(() =>
  [yes(props.s.ip_v4) ? "V4" : "", yes(props.s.ip_v6) ? "V6" : ""]
    .filter(Boolean)
    .join("/"),
);
</script>
<template>
  <article
    class="unit"
    :class="['level' + s.level, { expanded, still: quiet, hasTimeout: s.online && s.signal.timeouts.length }]"
    :data-signal="s.signal.mode"
    :data-loss-count="s.signal.count"
    @click="emit('open')"
    @keydown.enter.self="emit('open')"
    tabindex="0"
    :aria-label="s.name + ' ' + status"
  >
    <div
      class="unitTitle"
      :title="
        s.online
          ? s.name
          : tr('离线，显示最后快照', 'Offline, showing last snapshot')
      "
    >
      <div class="insignia" :title="regionName(s.region)">
        <img
          v-if="flag"
          :src="flag"
          :alt="regionName(s.region)"
          :data-flag="flagCode(s.region)"
        /><span v-else>{{ s.region || "—" }}</span
        ><i :class="{ away: !s.online }"></i>
      </div>
      <div class="unitName">
        <h3>{{ s.name }}</h3>
        <span>{{
          [regionName(s.region), s.os, s.arch, ips].filter(Boolean).join(" · ")
        }}</span>
      </div>
      <div class="unitState">
        <strong
          class="signalBadge"
          :key="s.signal.mode"
          :title="s.signal.carriers.map(netName).join(' · ') || status"
          ><i v-if="s.signal.count" class="lossBeats" aria-hidden="true"
            ><i v-for="k in s.signal.carriers" :key="k"></i></i
          >{{ status }}</strong
        ><span
          class="avgRtt"
          v-if="s.online && numeric(s.delay)"
          :style="{ color: pingColor(s.delay) }"
          >{{ tr("平均", "Avg") }} {{ pingText(s.delay) }}</span
        ><span v-else-if="s.online">{{ clock(s.last_updated) }}</span>
      </div>
      <ChevronRight class="go" />
    </div>
    <div class="instruments">
      <div
        v-for="[label, icon, v, color, detail] in resources"
        :key="label"
        class="instrument"
        :style="{ '--tone': tone(v, color) }"
        :title="label + ' ' + percent(v) + ' · ' + detail"
      >
        <div class="dial">
          <svg viewBox="0 0 42 42">
            <circle cx="21" cy="21" r="17" pathLength="100" class="dialBase" />
            <circle
              cx="21"
              cy="21"
              r="17"
              pathLength="100"
              class="dialFill"
              :stroke-dasharray="`${Math.min(100, Math.max(0, v || 0))} 100`"
            /></svg
          ><component :is="icon" />
        </div>
        <div>
          <small>{{ label }}</small
          ><b :style="{ color: loadColor(v) }">{{ loadText(v) }}</b
          ><span>{{ detail }}</span>
        </div>
      </div>
    </div>
    <div class="unitFlow">
      <div v-if="!s.online" class="lastReport">
        {{ tr("最后快照", "Last snapshot") }} · {{ lastReport(s, en) }}
      </div>
      <Flow :samples="s.__trail" :quiet="quiet || !s.online" :en="en" />
      <div class="volume">
        <span><ArrowDownLeft />{{ size(s.net_rx) }}</span
        ><small>{{ tr("累计流量", "Transferred") }}</small
        ><span>{{ size(s.net_tx) }}<ArrowUpRight /></span>
      </div>
    </div>
    <div class="connections" v-if="s.lines.length">
      <LineMetric
        v-for="field in ['ping', 'loss']"
        :key="field"
        :s="s"
        :en="en"
        :net-name="netName"
        :show-heat="showHeat"
        :stats="stats"
        :field="field"
        @choose="(key, hours) => emit('open', { field, key, hours })"
      />
    </div>
    <div class="allocation" v-if="sys.show_tf">
      <div>
        <small>{{ tr("月流量", "Monthly") }}</small
        ><span :style="s.q.limit ? { color: loadColor(s.q.pct) } : null"
          >{{ size(s.q.used) }} /
          {{ s.q.limit ? size(s.q.limit) : tr("未设限", "Unlimited") }}</span
        ><strong v-if="s.q.limit"
          >{{ tr("余", "Left") }} {{ size(s.q.left) }}</strong
        >
      </div>
      <div v-if="s.q.limit" class="budget">
        <i
          :style="{
            width: Math.min(100, s.q.pct || 0) + '%',
            background: tone(s.q.pct, 'var(--teal)'),
          }"
        ></i>
      </div>
    </div>
    <div class="billing">
      <div class="timeRail">
        <div v-if="dates.expiry !== null">
          <span><CalendarClock />{{ tr("到期日", "Expiry") }}</span
          ><b>{{ dates.expiry }}</b>
        </div>
        <div v-if="dates.reset !== null">
          <span><CalendarSync />{{ tr("重置日", "Reset") }}</span
          ><b>{{ dates.reset }}</b>
        </div>
        <div
          :title="
            tr(
              '自开机起，离线时截至最后采样',
              'Since boot, frozen at last sample if offline',
            )
          "
        >
          <span
            ><Clock3 />{{
              s.online
                ? tr("在线时间", "Uptime")
                : tr("离线前运行", "Last uptime")
            }}</span
          ><b>{{ uptime }}</b>
        </div>
      </div>
      <span v-if="price">{{ price }}</span>
    </div>
    <div class="statsFoot">
      <span
        ><Network />TCP {{ s.tcp_conn ?? "—" }} · UDP
        {{ s.udp_conn ?? "—" }}</span
      ><span><Layers3 />{{ tr("进程", "Proc") }} {{ s.processes ?? "—" }}</span
      ><button :aria-expanded="expanded" @click.stop="expanded = !expanded">
        <Server />{{ tr("硬件与 I/O", "Host & I/O") }}<ChevronDown />
      </button>
    </div>
    <div class="unitExpand" :inert="!expanded">
      <div>
        <div class="inside">
          <Flow
            v-if="expanded && s.disk"
            :samples="s.__trail"
            :quiet="quiet"
            :en="en"
            disk
          />
          <div class="fact" v-for="[k, v] in summary" :key="k">
            <span>{{ k }}</span
            ><b>{{ v }}</b>
          </div>
          <button class="historyButton" @click.stop="emit('open')">
            {{ tr("查看完整历史", "Full history") }}<ChevronRight />
          </button>
        </div>
      </div>
    </div>
  </article>
</template>
