<template>
  <main class="v3-container">
    <!-- Unified 62:38 Golden Ratio Hero Stage -->
    <HeroStats :selected-region="regionFilter" @select-region="regionFilter = $event" />

    <!-- Compact Filter / Search / Sort Toolbar -->
    <section class="v3-toolbar" aria-label="Filter and Sort">
      <div class="v3-toolbar-left">
        <div class="v3-status-pills" role="group" aria-label="Status Filter">
          <button
            type="button"
            class="v3-pill"
            :class="{ active: statusFilter === 'all' }"
            @click="statusFilter = 'all'"
          >
            {{ t('all') }}
          </button>
          <button
            type="button"
            class="v3-pill"
            :class="{ active: statusFilter === 'online' }"
            @click="statusFilter = 'online'"
          >
            {{ t('online') }}
          </button>
          <button
            type="button"
            class="v3-pill"
            :class="{ active: statusFilter === 'offline' }"
            @click="statusFilter = 'offline'"
          >
            {{ t('offline') }}
          </button>
        </div>

        <span v-if="regionFilter !== 'ALL'" class="v3-active-region-tag">
          {{ getRegionChapterTitle(regionFilter) }}
          <button type="button" class="v3-tag-clear" aria-label="Clear region" @click="regionFilter = 'ALL'">✕</button>
        </span>
      </div>

      <div class="v3-toolbar-right">
        <input
          v-model="searchQuery"
          type="search"
          class="v3-search-input"
          :placeholder="t('searchPlaceholder')"
          :aria-label="t('searchPlaceholder')"
        />
        <select v-model="sortBy" class="v3-sort-select" aria-label="Sort">
          <option value="default">{{ t('sortDefault') }}</option>
          <option value="name">{{ t('sortName') }}</option>
          <option value="cpu">{{ t('sortCpu') }}</option>
          <option value="mem">{{ t('sortMem') }}</option>
          <option value="net">{{ t('sortNet') }}</option>
        </select>
      </div>
    </section>

    <!-- Loading Skeleton -->
    <div v-if="serversState.loading && !serversState.servers.length" class="v3-empty-box">
      Loading...
    </div>

    <!-- Empty State -->
    <div v-else-if="!filteredServers.length" class="v3-empty-box">
      {{ t('noServers') }}
    </div>

    <!-- Table View -->
    <ServerTable
      v-else-if="configState.activeView === 'table'"
      :servers="filteredServers"
      :config="configState.raw"
      :sys-config="serversState.sysConfig"
      @open="openDetail"
    />

    <!-- Compact View -->
    <section v-else-if="configState.activeView === 'compact'" class="v3-compact-grid">
      <ServerCard
        v-for="(s, idx) in filteredServers"
        :key="s.id"
        :server="s"
        :index="idx + 1"
        compact
      />
    </section>

    <!-- Default Claude Editorial: Region-Chaptered Magazine Layout -->
    <div v-else-if="isClaudeEditorial" class="v3-chapters-stack" data-layout-mode="claude-chapters">
      <section
        v-for="chapter in regionChapters"
        :key="chapter.code"
        class="v3-chapter-section"
        :data-chapter-region="chapter.code"
      >
        <header class="v3-chapter-head">
          <div class="v3-chapter-title-group">
            <span class="v3-chapter-num num">{{ chapter.number }}</span>
            <span class="v3-chapter-slash">/</span>
            <RegionFlag :code="chapter.code" />
            <h2 class="v3-chapter-title">{{ chapter.title }}</h2>
          </div>
          <div class="v3-chapter-meta num">
            <span>{{ chapter.online }}/{{ chapter.servers.length }} {{ t('chapterOnlineUnit') }}</span>
            <template v-if="chapter.avgPing !== null">
              <span class="v3-sep">·</span>
              <span>{{ t('chapterAvgPing') }} {{ Math.round(chapter.avgPing) }}ms</span>
            </template>
          </div>
        </header>

        <div class="v3-card-grid">
          <ServerCard
            v-for="entry in chapter.entries"
            :key="entry.server.id"
            :server="entry.server"
            :index="entry.globalIndex"
          />
        </div>
      </section>
    </div>

    <!-- Apple Liquid Glass & Google M3E: Asymmetric Bento Grid with 2x1 Spotlight -->
    <section v-else class="v3-bento-grid" data-layout-mode="asymmetric-bento">
      <ServerCard
        v-for="(s, idx) in filteredServers"
        :key="s.id"
        :server="s"
        :index="idx + 1"
        :is-spotlight="isSpotlightNode(s, idx)"
      />
    </section>
  </main>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import HeroStats from '../components/HeroStats.vue';
import RegionFlag from '../components/RegionFlag.vue';
import ServerCard from '../components/ServerCard.vue';
import ServerTable from '../components/ServerTable.vue';
import { configState } from '../stores/configStore.js';
import { initDashboard, serversState } from '../stores/serversStore.js';
import { getAvgPing, getMaxLoss, isServerOnline } from '../utils/format.js';
import { useI18n } from '../composables/useI18n.js';

const router = useRouter();
const { t, getRegionChapterTitle } = useI18n();

const regionFilter = ref('ALL');
const statusFilter = ref('all');
const searchQuery = ref('');
const sortBy = ref('default');

const isClaudeEditorial = computed(
  () => (configState.themeOptions.designLanguage || 'claude-editorial') === 'claude-editorial'
);

const filteredServers = computed(() => {
  let list = (serversState.servers || []).slice();

  if (regionFilter.value !== 'ALL') {
    list = list.filter(
      (s) => (String(s.region || s.country_code || 'OTHER').trim().toUpperCase() || 'OTHER') === regionFilter.value
    );
  }

  if (statusFilter.value === 'online') {
    list = list.filter((s) => isServerOnline(s, serversState.nowTs));
  } else if (statusFilter.value === 'offline') {
    list = list.filter((s) => !isServerOnline(s, serversState.nowTs));
  }

  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter((s) => {
      const hay = `${s.name || ''} ${s.os || ''} ${s.region || ''} ${s.country_code || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }

  if (sortBy.value === 'name') {
    list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  } else if (sortBy.value === 'cpu') {
    list.sort((a, b) => (Number(b.cpu) || 0) - (Number(a.cpu) || 0));
  } else if (sortBy.value === 'mem') {
    const pct = (s) => (Number(s.ram_total) > 0 ? Number(s.ram_used || 0) / Number(s.ram_total) : 0);
    list.sort((a, b) => pct(b) - pct(a));
  } else if (sortBy.value === 'net') {
    list.sort(
      (a, b) =>
        (Number(b.net_in_speed) || 0) +
        (Number(b.net_out_speed) || 0) -
        ((Number(a.net_in_speed) || 0) + (Number(a.net_out_speed) || 0))
    );
  }

  return list;
});

const regionChapters = computed(() => {
  const groups = new Map();
  let runningIdx = 0;

  for (const s of filteredServers.value) {
    const code = String(s.region || s.country_code || 'OTHER').trim().toUpperCase() || 'OTHER';
    if (!groups.has(code)) {
      groups.set(code, { code, servers: [], online: 0, pingSum: 0, pingCount: 0 });
    }
    const g = groups.get(code);
    g.servers.push(s);
    if (isServerOnline(s, serversState.nowTs)) {
      g.online += 1;
      const avg = getAvgPing(s);
      if (typeof avg === 'number' && Number.isFinite(avg) && avg > 0) {
        g.pingSum += avg;
        g.pingCount += 1;
      }
    }
  }

  const ordered = Array.from(groups.values()).sort(
    (a, b) => b.servers.length - a.servers.length || a.code.localeCompare(b.code)
  );

  return ordered.map((g, chapterIdx) => {
    const entries = g.servers.map((server) => {
      runningIdx += 1;
      return { server, globalIndex: runningIdx };
    });
    return {
      code: g.code,
      number: String(chapterIdx + 1).padStart(2, '0'),
      title: getRegionChapterTitle(g.code),
      servers: g.servers,
      entries,
      online: g.online,
      avgPing: g.pingCount ? g.pingSum / g.pingCount : null,
    };
  });
});

function isSpotlightNode(server, idx) {
  if (isServerOnline(server, serversState.nowTs) && getMaxLoss(server) > 15) return true;
  if (idx === 0 && filteredServers.value.length >= 3) return true;
  return false;
}

function openDetail(s) {
  const id = typeof s === 'string' ? s : s?.id;
  if (id) router.push(`/server/${id}`);
}

onMounted(() => {
  initDashboard();
});
</script>
