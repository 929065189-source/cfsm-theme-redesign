<script setup>
import { computed, ref, watch } from "vue";
import { ChevronRight, ChevronDown } from "lucide-vue-next";
import {
  capacity,
  percent,
  size,
  yes,
  ratio,
  gpu,
  clock,
  schedule,
  daysLeft,
  dueText,
  loadColor,
  pingColor,
  pingText,
  numeric,
  flagCode,
  lastReport,
} from "./metrics.js";
import LineMetric from "./LineMetric.vue";
import Flow from "./Flow.vue";
import Roll from "./Roll.vue";
import Uptime from "./Uptime.vue";
import Resource from "./Resource.vue";
import Aura from "./Aura.vue";
const props = defineProps({
  s: Object,
  sys: Object,
  netName: Function,
  regionName: Function,
  now: Number,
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
    ["cpu", "CPU", s.cpu, `${s.cpu_cores ?? "—"} ${tr("核", "cores")}`],
    ["ram", tr("内存", "RAM"), s.ram, capacity(s.ram_total)],
    ["disk", tr("磁盘", "Disk"), s.diskPct, capacity(s.disk_total)],
  ];
});
const status = computed(() => {
  const s = props.s;
  const due = s.vital.due;
  if (!s.online)
    return [tr("离线", "Offline"), due !== undefined && dueText(due, props.en)]
      .filter(Boolean)
      .join(" · ");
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
  for (const [, l, v] of resources.value) if (v >= 75) labels.push(l);
  if (s.q.pct >= 75) labels.push(tr("流量", "Quota"));
  if (due !== undefined) labels.push(dueText(due, props.en));
  return labels.join(" · ") || tr("在线", "Online");
});
// Values in the normal range stay neutral. Colour is for what needs a look.
const alert = (v) => (v >= 75 ? { color: loadColor(v) } : null);
const fill = (v) => ({
  transform: `scaleX(${Math.min(100, Math.max(0, v || 0)) / 100})`,
  background: v >= 75 ? loadColor(v) : "var(--accent)",
});
const dates = computed(() => schedule(props.s, props.sys, props.en));
const left = computed(() => daysLeft(dates.value.expiry, props.now));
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
    :class="['level' + s.level, { expanded }]"
    :data-vital="s.vital.state"
    :data-signal="s.signal.mode"
    :data-loss-count="s.signal.count"
    tabindex="0"
    :aria-label="s.name + ' ' + status"
    @click="emit('open')"
    @keydown.enter.self="emit('open')"
  >
    <Aura :state="s.vital.state" :due="s.vital.due !== undefined" />
    <div class="shell plate lit"></div>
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
        /><span v-else>{{ s.region || "—" }}</span>
      </div>
      <div class="unitName">
        <h3>{{ s.name }}</h3>
        <span>{{
          [regionName(s.region), s.os, s.arch, ips].filter(Boolean).join(" · ")
        }}</span>
      </div>
      <div class="unitState">
        <strong
          :key="s.signal.mode"
          class="signalBadge"
          :title="s.signal.carriers.map(netName).join(' · ') || status"
          ><i class="lamps" aria-hidden="true"
            ><i v-for="k in Math.max(1, s.signal.count)" :key="k"></i></i
          >{{ status }}</strong
        >
        <span v-if="!s.online" class="lastReport"
          >{{ tr("最后快照", "Last snapshot") }} {{ lastReport(s, en) }}</span
        >
        <span
          v-else-if="numeric(s.delay)"
          class="avgRtt"
          :style="{ color: pingColor(s.delay) }"
          >{{ tr("平均", "Avg") }}
          <Roll :text="pingText(s.delay)" :value="s.delay"
        /></span>
        <span v-else><Roll :text="clock(s.last_updated)" /></span>
      </div>
    </div>
    <div class="unitFlow glass">
      <Flow :samples="s.__trail" :quiet="quiet || !s.online" :en="en" />
      <div class="volume">
        <Roll :text="size(s.net_rx)" :value="s.net_rx" />
        <small>{{ tr("累计流量", "Transferred") }}</small>
        <Roll :text="size(s.net_tx)" :value="s.net_tx" />
      </div>
      <div class="instruments">
        <Resource
          v-for="[kind, label, v, detail] in resources"
          :key="kind"
          :kind="kind"
          :label="label"
          :value="v"
          :detail="detail"
        />
      </div>
    </div>
    <div v-if="s.lines.length" class="connections">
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
    <div class="ledger">
      <div v-if="sys.show_tf" class="allocation">
        <small>{{ tr("月流量", "Monthly") }}</small>
        <span :style="alert(s.q.pct)"
          ><Roll :text="size(s.q.used)" :value="s.q.used" /> /
          {{ s.q.limit ? size(s.q.limit) : tr("未设限", "Unlimited") }}</span
        >
        <strong v-if="s.q.limit"
          >{{ tr("余", "Left") }}
          <Roll :text="size(s.q.left)" :value="s.q.left"
        /></strong>
        <div v-if="s.q.limit" class="gauge"><i :style="fill(s.q.pct)"></i></div>
      </div>
      <dl class="timeRail">
        <div v-if="dates.expiry !== null">
          <dt>{{ tr("到期日", "Expiry") }}</dt>
          <dd>
            {{ dates.expiry
            }}<em
              v-if="left !== undefined"
              :class="{ soon: left <= 7, due: left <= 3 }"
              >{{
              left < 0
                ? tr("已过期", "expired")
                : tr(`${left} 天`, `${left}d`)
            }}</em>
          </dd>
        </div>
        <div v-if="dates.reset !== null">
          <dt>{{ tr("重置日", "Reset") }}</dt>
          <dd>{{ dates.reset }}</dd>
        </div>
        <div
          :title="
            tr(
              '自开机起，离线时截至最后采样',
              'Since boot, frozen at last sample if offline',
            )
          "
        >
          <dt>
            {{
              s.online
                ? tr("在线时间", "Uptime")
                : tr("离线前运行", "Last uptime")
            }}
          </dt>
          <dd><Uptime :s="s" :now="now" :en="en" /></dd>
        </div>
      </dl>
    </div>
    <div class="statsFoot">
      <span>TCP <Roll :text="String(s.tcp_conn ?? '—')" /></span>
      <span>UDP <Roll :text="String(s.udp_conn ?? '—')" /></span>
      <span
        >{{ tr("进程", "Proc") }} <Roll :text="String(s.processes ?? '—')"
      /></span>
      <span v-if="price" class="price">{{ price }}</span>
      <button
        class="chip"
        :aria-expanded="expanded"
        @click.stop="expanded = !expanded"
      >
        {{ tr("硬件与 I/O", "Host & I/O") }}<ChevronDown />
      </button>
    </div>
    <div class="unitExpand" :inert="!expanded">
      <div>
        <div class="inside">
          <div v-if="expanded && s.disk" class="glass diskGlass">
            <Flow :samples="s.__trail" :quiet="quiet" :en="en" disk />
          </div>
          <div v-for="[k, v] in summary" :key="k" class="fact">
            <span>{{ k }}</span
            ><b>{{ v }}</b>
          </div>
          <button class="key historyButton" @click.stop="emit('open')">
            {{ tr("查看完整历史", "Full history") }}<ChevronRight />
          </button>
        </div>
      </div>
    </div>
  </article>
</template>
