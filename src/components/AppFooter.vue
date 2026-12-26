<template>
  <footer class="app-footer">
    <div>
      <a
        href="https://github.com/huilang-me/CF-Server-Monitor/"
        target="_blank"
        rel="noopener noreferrer"
        :title="configState.version || 'CF-Server-Monitor'"
      >Powered by CF-Server-Monitor</a>
    </div>
    <div v-if="configState.version" class="mono" style="font-size:12px;">
      {{ configState.version }}
    </div>
  </footer>
</template>

<script setup>
import { configState } from '../stores/configStore.js';
</script>
