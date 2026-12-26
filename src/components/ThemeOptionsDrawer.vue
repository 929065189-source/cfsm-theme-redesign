<template>
  <Teleport to="body">
    <div v-if="configState.drawerOpen" class="v3-drawer-backdrop" @click.self="configState.drawerOpen = false">
      <aside class="v3-drawer-panel" role="dialog" aria-modal="true" :aria-label="t('themeSettings')">
        <div class="v3-drawer-head">
          <h2 class="v3-drawer-title">{{ t('themeSettings') }}</h2>
          <button type="button" class="v3-drawer-close" aria-label="Close" @click="configState.drawerOpen = false">✕</button>
        </div>

        <div class="v3-drawer-body">
          <!-- 1. Design Language Selector -->
          <section class="v3-drawer-section">
            <div class="v3-drawer-label">{{ t('designLangLabel') }}</div>
            <div class="v3-lang-grid">
              <button
                v-for="item in designLanguages"
                :key="item.id"
                type="button"
                class="v3-lang-card"
                :class="{ active: configState.themeOptions.designLanguage === item.id }"
                :data-lang-choice="item.id"
                @click="setDesignLanguage(item.id)"
              >
                <div class="v3-lang-card-top">
                  <span class="v3-lang-swatch" :class="`swatch-${item.id}`"></span>
                  <span class="v3-lang-name">{{ t(item.nameKey) }}</span>
                </div>
                <div class="v3-lang-desc">{{ t(item.descKey) }}</div>
              </button>
            </div>
          </section>

          <!-- 2. Color Mode -->
          <section class="v3-drawer-section">
            <div class="v3-drawer-label">{{ t('colorModeLabel') }}</div>
            <div class="v3-seg-row">
              <button
                v-for="m in colorModes"
                :key="m.id"
                type="button"
                class="v3-seg-btn"
                :class="{ active: configState.themeMode === m.id }"
                :data-theme-mode-choice="m.id"
                @click="setThemeMode(m.id)"
              >
                {{ t(m.key) }}
              </button>
            </div>
          </section>

          <!-- 3. Accent Color -->
          <section class="v3-drawer-section">
            <div class="v3-drawer-label">{{ t('accentLabel') }}</div>
            <div class="v3-accent-row">
              <button
                v-for="ac in accents"
                :key="ac.id"
                type="button"
                class="v3-accent-chip"
                :class="{ active: configState.themeOptions.accentColor === ac.id }"
                :style="{ '--chip-color': ac.hex }"
                :title="ac.label"
                @click="setAccentColor(ac.id)"
              >
                <span class="v3-accent-dot"></span>
              </button>
            </div>
          </section>

          <!-- 4. FX Intensity -->
          <section class="v3-drawer-section">
            <div class="v3-drawer-label">{{ t('fxIntensityLabel') }}</div>
            <div class="v3-seg-row">
              <button
                v-for="fx in fxModes"
                :key="fx.id"
                type="button"
                class="v3-seg-btn"
                :class="{ active: configState.themeOptions.fxIntensity === fx.id }"
                @click="setFxIntensity(fx.id)"
              >
                {{ t(fx.key) }}
              </button>
            </div>
          </section>

          <!-- 5. 3-Net History Cycles -->
          <section class="v3-drawer-section">
            <div class="v3-drawer-label">{{ t('threeNetCyclesLabel') }}</div>
            <div class="v3-seg-row" data-threenet-cycles-selector>
              <button
                v-for="c in threeNetCycleOptions"
                :key="c"
                type="button"
                class="v3-seg-btn"
                :class="{ active: configState.themeOptions.threeNetHistoryCycles === c }"
                :data-cycles-choice="c"
                @click="setThreeNetHistoryCycles(c)"
              >
                {{ t('threeNetCyclesOption', { n: c }) }}
              </button>
            </div>
          </section>

          <!-- 6. Secondary Telemetry Row Toggle -->
          <section class="v3-drawer-section">
            <label class="v3-toggle-row">
              <span class="v3-toggle-copy">
                <span class="v3-toggle-title">{{ t('secondaryMetricsLabel') }}</span>
                <span class="v3-toggle-desc">{{ t('secondaryMetricsDesc') }}</span>
              </span>
              <input
                type="checkbox"
                class="v3-toggle-input"
                :checked="configState.themeOptions.showSecondaryMetrics"
                @change="setShowSecondaryMetrics($event.target.checked)"
              />
            </label>
          </section>

          <!-- 6. Interface Language -->
          <section class="v3-drawer-section">
            <div class="v3-drawer-label">{{ t('uiLangLabel') }}</div>
            <div class="v3-seg-row">
              <button
                type="button"
                class="v3-seg-btn"
                :class="{ active: lang === 'zh' }"
                @click="setLang('zh')"
              >
                简体中文
              </button>
              <button
                type="button"
                class="v3-seg-btn"
                :class="{ active: lang === 'en' }"
                @click="setLang('en')"
              >
                English
              </button>
            </div>
          </section>

          <!-- 7. Cloud Persistence -->
          <section class="v3-drawer-section v3-drawer-footer">
            <button
              v-if="configState.authorized"
              type="button"
              class="v3-save-btn"
              :disabled="configState.savingOptions"
              @click="handleSave"
            >
              {{ configState.savingOptions ? t('saving') : t('saveToCloud') }}
            </button>
            <p v-else class="v3-drawer-hint">{{ t('adminHint') }}</p>
            <p v-if="saveMsg" class="v3-save-msg">{{ saveMsg }}</p>
          </section>
        </div>
      </aside>
    </div>
  </Teleport>
</template>

<script setup>
import { ref } from 'vue';
import {
  configState,
  persistThemeOptionsToCloud,
  setAccentColor,
  setDesignLanguage,
  setFxIntensity,
  setLang,
  setShowSecondaryMetrics,
  setThemeMode,
  setThreeNetHistoryCycles,
  showToast,
  THREE_NET_CYCLES_LIST,
} from '../stores/configStore.js';
import { useI18n } from '../composables/useI18n.js';

const { lang, t } = useI18n();
const saveMsg = ref('');

const designLanguages = [
  { id: 'claude-editorial', nameKey: 'langClaude', descKey: 'langClaudeDesc' },
  { id: 'apple-glass', nameKey: 'langApple', descKey: 'langAppleDesc' },
  { id: 'google-m3e', nameKey: 'langM3e', descKey: 'langM3eDesc' },
];

const colorModes = [
  { id: 'auto', key: 'modeAuto' },
  { id: 'light', key: 'modeLight' },
  { id: 'dark', key: 'modeDark' },
];

const accents = [
  { id: 'terracotta', hex: '#c96442', label: 'Terracotta' },
  { id: 'blue', hex: '#0071e3', label: 'Blue' },
  { id: 'indigo', hex: '#5856d6', label: 'Indigo' },
  { id: 'emerald', hex: '#1e8e5a', label: 'Emerald' },
  { id: 'amber', hex: '#c27803', label: 'Amber' },
  { id: 'rose', hex: '#cf3a5c', label: 'Rose' },
];

const fxModes = [
  { id: 'balanced', key: 'fxBalanced' },
  { id: 'minimal', key: 'fxMinimal' },
  { id: 'high', key: 'fxHigh' },
];

const threeNetCycleOptions = THREE_NET_CYCLES_LIST;

async function handleSave() {
  saveMsg.value = '';
  const res = await persistThemeOptionsToCloud();
  if (res.ok) {
    saveMsg.value = t('savedOk');
    showToast(t('savedOk'));
  } else {
    saveMsg.value = res.message || t('savedFail');
  }
}
</script>
