<script setup>
import { onMounted, onUnmounted, ref } from "vue";
const props = defineProps({ power: Number, quiet: Boolean }),
  el = ref(null);
let observer,
  frame,
  visible = true,
  w = 0,
  h = 0,
  prev = 0,
  time = 0,
  value = 0.35;
function resize() {
  const c = el.value;
  if (!c) return;
  const d = Math.min(2, devicePixelRatio);
  w = c.clientWidth;
  h = c.clientHeight;
  c.width = w * d;
  c.height = h * d;
  c.getContext("2d").scale(d, d);
  draw();
}
function draw() {
  const c = el.value;
  if (!c || !w) return;
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  const color = getComputedStyle(c).color,
    grad = g.createLinearGradient(w * 0.22, 0, w, 0);
  grad.addColorStop(0, color);
  grad.addColorStop(0.6, color);
  grad.addColorStop(1, "#0dbeb2");
  g.fillStyle = grad;
  g.strokeStyle = grad;
  g.lineWidth = 0.94;
  for (let r = 0; r < 32; r++) {
    const z = r / 31;
    g.beginPath();
    let dots = [];
    for (let i = 0; i <= 96; i++) {
      const x = i / 96,
        peak = 0.65 + 0.08 * Math.sin(time + z * 3) + 0.16 * z;
      const a = Math.exp(-(((x - peak) / 0.195) ** 2)),
        b = Math.exp(-(((x - 0.27 - 0.16 * z) / 0.17) ** 2));
      const y =
        h *
        (0.6 +
          z * 0.35 -
          (0.42 + value * 0.25) * a * (1 - 0.33 * z) -
          0.19 * b * (1 - z) +
          0.055 * Math.sin(10 * x - time * 1.8 + z * 6));
      if (i) g.lineTo(x * w, y);
      else g.moveTo(0, y);
      if ((i + r) % 4 === 0) dots.push([x * w, y]);
    }
    g.globalAlpha = 0.14 + 0.32 * (1 - z);
    g.stroke();
    g.globalAlpha = 0.5;
    for (const [x, y] of dots) g.fillRect(x, y, 1.2, 1.2);
  }
}
function loop(t) {
  if (!props.quiet && visible && !document.hidden) {
    value +=
      ((props.power || 0.1) - value) *
      (1 - Math.exp(-Math.min(65, t - prev) / 420));
    time += Math.min(65, t - prev) / 1600;
    prev = t;
    draw();
  }
  frame = requestAnimationFrame(loop);
}
let view;
onMounted(() => {
  observer = new ResizeObserver(resize);
  observer.observe(el.value);
  view = new IntersectionObserver(
    (entries) => (visible = entries[0].isIntersecting),
  );
  view.observe(el.value);
  loop(0);
});
onUnmounted(() => {
  cancelAnimationFrame(frame);
  observer?.disconnect();
  view?.disconnect();
});
</script>
<template><canvas ref="el" class="wave" aria-hidden="true"></canvas></template>
