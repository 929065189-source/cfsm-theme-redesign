<template>
  <canvas
    ref="canvasRef"
    class="atmosphere-canvas"
    :data-raf-active="rafActive ? '1' : '0'"
    aria-hidden="true"
  ></canvas>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { configState } from '../stores/configStore.js';

const canvasRef = ref(null);
const rafActive = ref(false);

let ctx = null;
let rafId = 0;
let width = 0;
let height = 0;
let dpr = 1;
let pointerX = 0.5;
let pointerY = 0.35;
let reducedMotion = false;
let lastFrameTime = 0;

function getPalette() {
  const lang = configState.themeOptions.designLanguage || 'claude-editorial';
  const dark = configState.resolvedTheme === 'dark';

  if (lang === 'claude-editorial') {
    return dark
      ? [
          { r: 217, g: 119, b: 87, a: 0.075 },
          { r: 168, g: 152, b: 128, a: 0.055 },
        ]
      : [
          { r: 201, g: 100, b: 66, a: 0.055 },
          { r: 217, g: 196, b: 170, a: 0.08 },
        ];
  }
  if (lang === 'apple-glass') {
    return dark
      ? [
          { r: 41, g: 151, b: 255, a: 0.09 },
          { r: 56, g: 189, b: 248, a: 0.07 },
        ]
      : [
          { r: 0, g: 113, b: 227, a: 0.055 },
          { r: 90, g: 200, b: 250, a: 0.065 },
        ];
  }
  return dark
    ? [
        { r: 168, g: 199, b: 250, a: 0.085 },
        { r: 196, g: 174, b: 255, a: 0.065 },
      ]
    : [
        { r: 79, g: 102, b: 204, a: 0.055 },
        { r: 138, g: 168, b: 235, a: 0.065 },
      ];
}

function resize() {
  const el = canvasRef.value;
  if (!el) return;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  el.width = Math.max(1, Math.floor(width * dpr));
  el.height = Math.max(1, Math.floor(height * dpr));
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  ctx = el.getContext('2d');
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawFrame(now) {
  if (!ctx || !rafActive.value) return;
  const fx = configState.themeOptions.fxIntensity;
  const minDelta = fx === 'high' ? 32 : 55;
  if (now - lastFrameTime < minDelta) {
    rafId = requestAnimationFrame(drawFrame);
    return;
  }
  lastFrameTime = now;

  ctx.clearRect(0, 0, width, height);
  const t = now * 0.00025;
  const palette = getPalette();
  const scale = fx === 'high' ? 1.35 : 1.0;

  palette.forEach((c, idx) => {
    const cx =
      width * (idx === 0 ? 0.22 : 0.78) +
      Math.sin(t + idx * 2.1) * width * 0.05 +
      (pointerX - 0.5) * 32;
    const cy =
      height * (idx === 0 ? 0.18 : 0.62) +
      Math.cos(t * 0.8 + idx * 1.4) * height * 0.04 +
      (pointerY - 0.5) * 24;
    const radius = Math.max(width, height) * (idx === 0 ? 0.42 : 0.36);

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, ${(c.a * scale).toFixed(4)})`);
    grad.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  });

  if (!reducedMotion) {
    rafId = requestAnimationFrame(drawFrame);
  }
}

function startLoop() {
  if (document.hidden || configState.themeOptions.fxIntensity === 'minimal') {
    stopLoop();
    return;
  }
  if (!ctx) resize();
  if (!rafActive.value) {
    rafActive.value = true;
    lastFrameTime = 0;
    rafId = requestAnimationFrame(drawFrame);
  }
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  rafActive.value = false;
  if (ctx && configState.themeOptions.fxIntensity === 'minimal') {
    ctx.clearRect(0, 0, width, height);
  }
}

function onVisibilityChange() {
  if (document.hidden) {
    stopLoop();
  } else {
    startLoop();
  }
}

function onPointerMove(e) {
  if (!width || !height) return;
  pointerX = e.clientX / width;
  pointerY = e.clientY / height;
}

onMounted(() => {
  reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  startLoop();
});

watch(
  () => [
    configState.themeOptions.fxIntensity,
    configState.themeOptions.designLanguage,
    configState.resolvedTheme,
  ],
  () => {
    stopLoop();
    if (configState.themeOptions.fxIntensity !== 'minimal') {
      startLoop();
    }
  }
);

onBeforeUnmount(() => {
  stopLoop();
  window.removeEventListener('resize', resize);
  window.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('visibilitychange', onVisibilityChange);
});
</script>
