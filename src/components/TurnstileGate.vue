<template>
  <div v-if="visible" id="turnstileGateModal" class="modal-overlay" role="dialog" aria-modal="true">
    <div class="modal-card" style="text-align:center;">
      <div class="modal-title">{{ t('turnstileTitle') }}</div>
      <div class="modal-body">{{ t('turnstileDesc') }}</div>
      <div ref="widgetContainer" style="min-height:66px;display:flex;justify-content:center;align-items:center;">
        <span v-if="loadingScript" style="font-size:12px;color:var(--text-muted);">{{ t('turnstileLoading') }}</span>
      </div>
      <div v-if="errorMsg" style="font-size:12px;color:var(--danger);font-weight:600;">{{ errorMsg }}</div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from '../composables/useI18n.js';
import { configState, verifyTurnstileToken } from '../stores/configStore.js';

const emit = defineEmits(['verified']);
const { t } = useI18n();

const widgetContainer = ref(null);
const loadingScript = ref(false);
const errorMsg = ref('');
let widgetId = null;

const visible = computed(
  () =>
    Boolean(configState.turnstileEnabled && configState.needsTurnstile) &&
    (configState.isPublic || configState.authorized)
);

function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.turnstile && typeof window.turnstile.render === 'function') {
    return Promise.resolve(window.turnstile);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-cfsm-turnstile="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile));
      existing.addEventListener('error', () => reject(new Error('Turnstile script failed')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.cfsmTurnstile = '1';
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => reject(new Error('Turnstile script failed'));
    document.head.appendChild(script);
  });
}

async function mountWidget() {
  if (!visible.value || !configState.turnstileSiteKey) return;
  await nextTick();
  if (!widgetContainer.value) return;

  loadingScript.value = true;
  errorMsg.value = '';
  try {
    const api = await loadTurnstileScript();
    loadingScript.value = false;
    if (!api || !widgetContainer.value) return;
    widgetContainer.value.innerHTML = '';
    widgetId = api.render(widgetContainer.value, {
      sitekey: configState.turnstileSiteKey,
      theme: configState.resolvedTheme === 'dark' ? 'dark' : 'light',
      callback: async (token) => {
        errorMsg.value = '';
        try {
          const ok = await verifyTurnstileToken(token);
          if (ok) {
            emit('verified');
          } else {
            errorMsg.value = t('turnstileError');
          }
        } catch (err) {
          errorMsg.value = err?.message || t('turnstileError');
        }
      },
      'error-callback': () => {
        errorMsg.value = t('turnstileError');
      },
      'expired-callback': () => {
        errorMsg.value = t('turnstileError');
      }
    });
  } catch (err) {
    loadingScript.value = false;
    errorMsg.value = err?.message || t('turnstileError');
  }
}

function cleanupWidget() {
  if (widgetId !== null && typeof window !== 'undefined' && window.turnstile?.remove) {
    try {
      window.turnstile.remove(widgetId);
    } catch {
      // ignore
    }
    widgetId = null;
  }
}

watch(visible, (val) => {
  if (val) mountWidget();
  else cleanupWidget();
}, { immediate: true });

onBeforeUnmount(cleanupWidget);
</script>
