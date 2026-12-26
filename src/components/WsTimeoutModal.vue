<template>
  <div v-if="serversState.wsTimeoutModalOpen" class="modal-overlay" role="dialog" aria-modal="true">
    <div class="modal-card">
      <div class="modal-title">{{ t('wsTimeoutTitle') }}</div>
      <div class="modal-body">
        {{ t('wsTimeoutBody', { m: configState.frontendWsTimeoutMinutes }) }}
      </div>
      <div class="modal-actions">
        <button id="wsTimeoutDeclineBtn" class="icon-btn" type="button" @click="declineWsTimeout">
          {{ t('wsStayStatic') }}
        </button>
        <button id="wsTimeoutContinueBtn" class="icon-btn primary" type="button" @click="confirmWsTimeoutContinue">
          {{ t('wsContinue') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from '../composables/useI18n.js';
import { configState } from '../stores/configStore.js';
import {
  confirmWsTimeoutContinue,
  declineWsTimeout,
  serversState
} from '../stores/serversStore.js';

const { t } = useI18n();
</script>
