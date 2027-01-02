<script setup>
import { computed, ref, watch } from "vue";
import { chartRows } from "./windows.js";
import { ArrowLeft } from "lucide-vue-next";
import {
  size,
  capacity,
  schedule,
  daysLeft,
  dueText,
  stamp,
  lastReport,
  clock,
  periods,
  percent,
  ratio,
  gpu,
  diskActive,
  yes,
  present,
  keys,
} from "./metrics.js";
import { manage } from "./feed.js";
import Plot from "./Plot.vue";
import Roll from "./Roll.vue";
import Seg from "./Seg.vue";
import Resource from "./Resource.vue";
import Aura from "./Aura.vue";
import Uptime from "./Uptime.vue";
import LineMetric from "./LineMetric.vue";
import Flow from "./Flow.vue";
const props = defineProps({
  s: Object,
  quiet: Boolean,
  en: Boolean,
  sys: Object,
  stats: Object,
  history: Array,
  hours: Number,
  loading: Boolean,
  error: String,
  initial: Object,
  netName: Function,
  now: Number,
  regionLabel: String,
  transitionName: String,
});
const emit = defineEmits(["back", "range"]);
const tr = (a, b) => (props.en ? b : a),
  chosen = ref({ ping: "", loss: "" });
if (
  props.initial &&
  ["ping", "loss"].includes(props.initial.field) &&
  props.s.lines.some((x) => x.k === props.initial.key)
)
  chosen.value[props.initial.field] = props.initial.key;
const spans = ref({ ping: 6, loss: 6 });
if (props.initial?.field && [6, 48].includes(props.initial.hours))
  spans.value[props.initial.field] = props.initial.hours;
watch(
  () => props.hours,
  (h) => {
    spans.value = { ping: h, loss: h };
  },
);
const traces = computed(() =>
  Object.fromEntries(
    ["ping", "loss"].map((f) => {
      const h = spans.value[f];
      return [
        f,
        [6, 48].includes(h) ? chartRows(props.stats?.[h]) : props.history,
      ];
    }),
  ),
);
function selectMetric(field, key) {
  chosen.value[field] = chosen.value[field] === key ? "" : key;
}
// Green, amber and red mean status, so lines use other hues.
const palette = [
  "var(--accent)",
  "var(--line-2)",
  "var(--line-3)",
  "var(--line-4)",
  "var(--line-5)",
  "var(--line-6)",
  "var(--line-7)",
  "var(--line-8)",
];
const links = computed(() =>
  keys.filter(
    (k) =>
      props.s.lines.some((l) => l.k === k) ||
      props.history.some(
        (x) => present(x["ping_" + k]) || present(x["loss_" + k]),
      ),
  ),
);
const net = (field) =>
  links.value
    .map((k, i) => [field + "_" + k, props.netName(k), palette[i], k])
    .filter((a) => !chosen.value[field] || a[3] === chosen.value[field])
    .filter(
      (a) =>
        props.s.lines.some(
          (l) => l.k === a[3] && present(l[field === "ping" ? "p" : "l"]),
        ) || props.history.some((x) => present(x[a[0]])),
    );
const gauges = computed(() => {
  const s = props.s;
  return [
    ["cpu", "CPU", s.cpu, `${s.cpu_cores ?? "—"} ${tr("核", "cores")}`],
    [
      "ram",
      tr("内存", "RAM"),
      s.ram,
      capacity(s.ram_used) + " / " + capacity(s.ram_total),
    ],
    [
      "disk",
      tr("磁盘", "Disk"),
      s.diskPct,
      capacity(s.disk_used) + " / " + capacity(s.disk_total),
    ],
  ];
});
const facts = computed(() => {
  const s = props.s,
    d = s.disk,
    dates = schedule(s, props.sys, props.en),
    left = daysLeft(dates.expiry, props.now),
    showPrice = props.sys.show_price && String(s.price ?? "").trim() !== "";
  const groups = [
    [
      tr("运行", "Runtime"),
      [
        [
          s.online
            ? tr("在线时间", "Uptime")
            : tr("离线前运行", "Last uptime"),
          Uptime,
        ],
        [
          tr("开机时间", "Booted"),
          stamp(s.boot_time) > 0
            ? new Date(stamp(s.boot_time)).toLocaleString(
                props.en ? "en-GB" : "zh-CN",
                { hour12: false },
              )
            : null,
        ],
        ["Load Avg", s.load_avg],
        [tr("进程数", "Processes"), s.processes],
        ["TCP / UDP", `${s.tcp_conn ?? "—"} / ${s.udp_conn ?? "—"}`],
        [
          tr("内存", "RAM"),
          capacity(s.ram_used) + " / " + capacity(s.ram_total),
        ],
        [
          "Swap",
          s.swap_total > 0
            ? capacity(s.swap_used) + " / " + capacity(s.swap_total)
            : null,
        ],
        [
          tr("磁盘", "Disk"),
          capacity(s.disk_used) + " / " + capacity(s.disk_total),
        ],
        ...(diskActive(d)
          ? [
              ["IOPS · R / W", `${d.read_iops ?? "—"} / ${d.write_iops ?? "—"}`],
              ["Await / Util", `${d.await_ms ?? "—"} ms / ${percent(d.util)}`],
            ]
          : []),
        ...gpu(s.gpu_info).map((g) => [
          g.name || "GPU " + g.id,
          percent(Number(g.info)),
        ]),
      ],
    ],
    [
      tr("流量与费用", "Traffic and billing"),
      [
        [
          tr("总入站 / 出站", "Total in / out"),
          size(s.net_rx) + " / " + size(s.net_tx),
        ],
        ...(s.q.limit
          ? [
              [
                tr("月用量 / 限额", "Used / quota"),
                size(s.q.used) + " / " + size(s.q.limit),
              ],
              [tr("月剩余", "Remaining"), size(s.q.left)],
            ]
          : []),
        [tr("流量重置日", "Reset"), dates.reset],
        [
          tr("到期日", "Expiry"),
          dates.expiry && left >= 0
            ? dates.expiry + tr(`（${left} 天）`, ` (${left}d)`)
            : dates.expiry,
        ],
        [
          tr("费用", "Price"),
          showPrice
            ? Number(s.price) <= 0
              ? tr("免费", "Free")
              : [s.currency, s.price, s.billing_cycle].join(" ")
            : null,
        ],
        [
          tr("自动续费", "Auto renew"),
          showPrice
            ? yes(s.auto_renewal)
              ? tr("是", "Yes")
              : tr("否", "No")
            : null,
        ],
      ],
    ],
    [
      tr("主机", "Host"),
      [
        [tr("处理器", "CPU"), s.cpu_info],
        [
          tr("架构 / 核心", "Architecture"),
          `${s.arch || "—"} · ${s.cpu_cores ?? "—"} C`,
        ],
        [tr("系统", "System"), s.os],
        [tr("内核", "Kernel"), s.kernel_version],
        [
          "IP",
          [yes(s.ip_v4) ? "IPv4" : "", yes(s.ip_v6) ? "IPv6" : ""]
            .filter(Boolean)
            .join(" / "),
        ],
        [tr("分组", "Group"), s.server_group],
        [tr("标签", "Tags"), String(s.tags || "")],
      ],
    ],
  ];
  return groups.map(([name, rows]) => [
    name,
    rows.filter(([, v]) => v !== undefined && v !== null && v !== ""),
  ]);
});
const spanLabel = (h) => (h < 1 ? Math.round(h * 60) + "m" : h + "h");
const ranges = computed(() =>
  periods.map((h, i) => ({
    k: h,
    label: ["10m", "30m", "1h", "6h", "12h", "24h", "48h", "96h", "7d"][i],
  })),
);
const plots = computed(() => {
  const arr = [
    [
      tr("资源利用率", "Utilization"),
      "%",
      [
        ["cpu", "CPU", palette[0]],
        [(r) => ratio(r.ram_used, r.ram_total), tr("内存", "RAM"), palette[1]],
      ],
    ],
    [
      props.s.online
        ? tr("实时带宽", "Throughput")
        : tr("历史带宽", "Bandwidth history"),
      "speed",
      [
        ["net_in_speed", tr("下行", "Down"), palette[0]],
        ["net_out_speed", tr("上行", "Up"), "var(--send)"],
      ],
    ],
  ];
  if (props.sys.show_three_net_details && links.value.length) {
    const l = [
      [tr("线路延迟", "Latency"), " ms", net("ping"), "ping"],
      [tr("丢包率", "Packet loss"), "%", net("loss"), "loss"],
    ];
    if (props.initial?.field === "loss") l.reverse();
    const available = l.filter((x) => x[2].length);
    if (chosen.value.ping || chosen.value.loss) arr.unshift(...available);
    else arr.push(...available);
  }
  if (diskActive(props.s.disk))
    arr.push([
      tr("磁盘读写", "Disk I/O"),
      "speed",
      [
        [
          (r) => r.disk?.read_bps ?? r.disk_read_bps,
          tr("读取", "Read"),
          palette[0],
        ],
        [
          (r) => r.disk?.write_bps ?? r.disk_write_bps,
          tr("写入", "Write"),
          "var(--send)",
        ],
      ],
    ]);
  const list = gpu(props.s.gpu_info);
  if (list.length)
    arr.push([
      "GPU",
      "%",
      list.map((g, i) => [
        (r) => gpu(r.gpu_info)[i]?.info,
        g.name || "GPU " + i,
        palette[i % 8],
      ]),
    ]);
  return arr;
});
</script>
<template>
  <section
    class="detail"
    :data-vital="s.vital.state"
    :data-signal="s.signal.mode"
  >
    <div class="detailTitle">
      <button
        class="key icon"
        :title="tr('返回总览', 'Back')"
        :aria-label="tr('返回总览', 'Back')"
        @click="emit('back')"
      >
        <ArrowLeft />
      </button>
      <div class="detailName">
        <h2>{{ s.name }}</h2>
        <span
          >{{ regionLabel }} ·
          {{ s.online ? tr("在线", "Online") : tr("离线", "Offline") }} ·
          <Roll :text="clock(s.last_updated)"
        /></span>
      </div>
      <strong v-if="s.signal.count" class="signalBadge"
        ><i class="lamps" aria-hidden="true"
          ><i v-for="k in s.signal.carriers" :key="k"></i></i
        >{{
          tr(
            ["", "单网丢包", "双网丢包", "三网丢包"][s.signal.count],
            `Loss ×${s.signal.count}`,
          )
        }}
        · {{ s.signal.carriers.map(netName).join(" / ") }}</strong
      >
      <strong v-if="s.vital.due !== undefined" class="signalBadge dueBadge">{{
        dueText(s.vital.due, en)
      }}</strong>
      <Seg
        class="period"
        :model-value="hours"
        :options="ranges"
        :label="tr('历史范围', 'History range')"
        @update:model-value="emit('range', $event)"
      />
    </div>
    <div v-if="!s.online" class="offlineAlert" role="status">
      <strong>{{ tr("节点离线", "Offline") }}</strong
      ><span
        >{{ tr("最后快照", "Last snapshot") }} · {{ lastReport(s, en) }}</span
      >
    </div>
    <div class="vitalFrame" :style="{ viewTransitionName: transitionName }">
      <Aura :state="s.vital.state" :due="s.vital.due !== undefined" />
      <div class="plate frame lit">
      <div class="quick glass slab">
      <Resource
        v-for="[kind, label, v, detail] in gauges"
        :key="kind"
        named
        :kind="kind"
        :label="label"
        :value="v"
        :detail="detail"
      />
      <Flow large :samples="s.__trail" :en="en" :quiet="quiet || !s.online" />
      </div>
      </div>
    </div>
    <div class="detailBody">
      <article class="plate lit facts">
        <section v-for="[name, rows] in facts" :key="name">
          <h3>{{ name }}</h3>
          <div v-for="[k, v] in rows" :key="k">
            <span>{{ k }}</span
            ><b
              ><Uptime v-if="v === Uptime" :s="s" :now="now" :en="en" /><Roll
                v-else
                :text="String(v)"
            /></b>
          </div>
        </section>
      </article>
      <section class="history">
        <div v-if="s.lines.length" class="detailMetrics plate lit">
          <LineMetric
            v-for="field in ['ping', 'loss']"
            :key="field"
            :s="s"
            :net-name="netName"
            :en="en"
            :field="field"
            :active="chosen[field]"
            :hours="spans[field]"
            :stats="stats"
            detail
            @range="spans[field] = $event"
            @choose="selectMetric(field, $event)"
          />
        </div>
        <div
          v-if="
            stats?.local &&
            s.lines.length &&
            (spans.ping === 48 || spans.loss === 48)
          "
          class="linkNote"
        >
          {{
            stats.locked
              ? tr("远端 48h 需登录。", "Remote 48h requires sign-in. ")
              : ""
          }}{{
            tr(
              "48h* 使用本机有效采样，空白为缺测。",
              "48h* uses local samples. Gaps indicate missing data.",
            )
          }}
        </div>
        <div v-if="loading" class="skeleton"><div></div></div>
        <div v-else-if="error" class="notice plate">
          {{
            error === "401"
              ? tr("该时间范围需要登录", "Sign in for this range")
              : tr("未能读取历史", "History unavailable") + " · " + error
          }}<a v-if="error === '401'" :href="manage" target="_blank">{{
            tr("前往后台", "Admin")
          }}</a
          ><button v-else @click="emit('range', hours)">
            {{ tr("重试", "Retry") }}
          </button>
        </div>
        <div class="plots">
          <Plot
            v-for="[label, unit, series, field] in plots.filter(
              (p) =>
                (!loading && !error) || (p[3] && [6, 48].includes(spans[p[3]])),
            )"
            :key="label + series.map((x) => x[3]).join()"
            class="plate"
            :title="
              field
                ? label +
                  ' · ' +
                  spanLabel(spans[field]) +
                  (stats?.local && spans[field] === 48 ? '*' : '')
                : label
            "
            :en="en"
            :unit="unit"
            :series="series"
            :data="field ? traces[field] : history"
          />
        </div>
      </section>
    </div>
  </section>
</template>
