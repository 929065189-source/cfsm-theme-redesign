<template>
  <header class="v3-nav-wrap">
    <nav class="v3-nav-island" aria-label="Primary Navigation">
      <!-- Zone 1: Brand + Real site_title + Live WS status -->
      <div class="v3-nav-brand">
        <button class="v3-brand-btn" type="button" @click="goHome">
          <span class="v3-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="8.5" />
              <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span class="v3-brand-title">{{ configState.siteTitle || 'CF Server Monitor' }}</span>
        </button>

        <span class="v3-ws-pill" :class="wsStatusClass" :title="wsLabel">
          <span class="v3-ws-dot"></span>
          <span class="v3-ws-text">{{ wsLabel }}</span>
        </span>
      </div>

      <!-- Zone 2: View Switcher Capsule (or Back link on detail page) -->
      <div v-if="isDashboard" class="v3-view-capsule" role="tablist" aria-label="View Mode">
        <button
          type="button"
          role="tab"
          class="v3-view-tab"
          :class="{ active: configState.activeView === 'card' }"
          :aria-selected="configState.activeView === 'card'"
          @click="setActiveView('card')"
        >
          {{ cardViewLabel }}
        </button>
        <button
          type="button"
          role="tab"
          class="v3-view-tab"
          :class="{ active: configState.activeView === 'compact' }"
          :aria-selected="configState.activeView === 'compact'"
          @click="setActiveView('compact')"
        >
          {{ t('viewCompact') }}
        </button>
        <button
          type="button"
          role="tab"
          class="v3-view-tab"
          :class="{ active: configState.activeView === 'table' }"
          :aria-selected="configState.activeView === 'table'"
          @click="setActiveView('table')"
        >
          {{ t('viewTable') }}
        </button>
      </div>
      <div v-else class="v3-view-capsule">
        <button id="backHomeBtn" type="button" class="v3-view-tab active" @click="goHome">
          ← {{ t('backDashboard') }}
        </button>
      </div>

      <!-- Zone 3: Strictly 2 Actions (Theme & FX + Admin) -->
      <div class="v3-nav-actions">
        <button
          type="button"
          class="v3-nav-btn v3-nav-btn-theme"
          data-open-theme-drawer
          @click="configState.drawerOpen = true"
        >
          <span class="v3-nav-btn-dot" aria-hidden="true"></span>
          <span>{{ t('navThemeBtn') }}</span>
        </button>

        <a
          class="v3-nav-btn v3-nav-btn-admin"
          :href="adminUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ t('navAdminBtn') }}
        </a>
      </div>
    </nav>
  </header>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getAdminUrl } from '../services/apiBase.js';
import { configState, setActiveView } from '../stores/configStore.js';
import { serversState } from '../stores/serversStore.js';
import { useI18n } from '../composables/useI18n.js';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const isDashboard = computed(() => route.name === 'dashboard' || route.path === '/');
const adminUrl = computed(() => getAdminUrl());

const cardViewLabel = computed(() => {
  if (configState.themeOptions.designLanguage === 'claude-editorial') {
    return t('viewCards');
  }
  return 'Bento';
});

const wsStatusClass = computed(() => {
  const s = serversState.wsStatus;
  if (s === 'open' || s === 'connected') return 'is-live';
  if (s === 'connecting') return 'is-connecting';
  return 'is-offline';
});

const wsLabel = computed(() => {
  const s = serversState.wsStatus;
  if (s === 'open' || s === 'connected') return t('wsLive');
  if (s === 'connecting') return t('wsConnecting');
  return t('wsOffline');
});

function goHome() {
  if (route.path !== '/') {
    router.push('/');
  }
}
</script>
