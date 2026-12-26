<template>
  <AtmosphereCanvas />
  <TopBar />

  <main class="container" data-depth-layer="2">
    <div v-if="configState.error && !configState.loaded" class="error-banner">
      <div>
        <div class="error-banner-title">{{ t('loadFailedTitle') }}</div>
        <div class="error-banner-msg mono">{{ configState.error }}</div>
      </div>
      <button class="icon-btn primary" type="button" @click="bootstrap">{{ t('retry') }}</button>
    </div>

    <router-view v-else-if="canRenderContent" />

    <div v-else-if="configState.loading" class="glass" style="padding:40px;text-align:center;border-radius:var(--radius-card);color:var(--text-muted);">
      Loading...
    </div>
  </main>

  <AppFooter />
  <ThemeOptionsDrawer />
  <WsTimeoutModal />
  <TurnstileGate />

  <div v-if="configState.toastMessage" class="toast" role="status" aria-live="polite">
    {{ configState.toastMessage }}
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import AppFooter from './components/AppFooter.vue';
import AtmosphereCanvas from './components/AtmosphereCanvas.vue';
import ThemeOptionsDrawer from './components/ThemeOptionsDrawer.vue';
import TopBar from './components/TopBar.vue';
import TurnstileGate from './components/TurnstileGate.vue';
import WsTimeoutModal from './components/WsTimeoutModal.vue';
import { useI18n } from './composables/useI18n.js';
import { wsManager } from './services/wsManager.js';
import { configState, loadConfigOnce } from './stores/configStore.js';
import { handleVisibilityChange } from './stores/serversStore.js';

const route = useRoute();
const { t } = useI18n();

const canRenderContent = computed(
  () =>
    configState.loaded &&
    !configState.needsTurnstile &&
    (configState.isPublic || configState.authorized)
);

async function bootstrap() {
  try {
    await loadConfigOnce();
  } catch {
    // Error explicitly surfaced via configState.error
  }
}

function onVisibilityChange() {
  handleVisibilityChange(route.name, route.params?.id ? String(route.params.id) : '');
}

onMounted(() => {
  bootstrap();
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  wsManager.disconnect();
});
</script>
