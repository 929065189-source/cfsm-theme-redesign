<script setup>
// The light around a frame. Colour names the state and so does the movement:
//   ok       one light glides round, slowly and evenly
//   slow     a long tail that keeps stalling
//   loss     a train of packets runs past with some of them missing
//   offline  nothing travels; the whole rim is lit and sends out a beacon
//   due      a second hand, one step a second
// The travelling light is a tiny bitmap that the compositor stretches and turns,
// so it costs the page nothing per frame.
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { onVisible, useSkin } from "./motion.js";
const props = defineProps({
  state: String,
  // Also due for renewal, while a worse state owns the frame.
  due: Boolean,
});
const SIZE = 256;
const root = ref(null),
  beam = ref(null),
  away = ref(true),
  skin = useSkin();
const phase = `${(-Math.random() * 12).toFixed(2)}s`;
// Packets on the ring, as their brightness. Zero is a lost one.
const packets = [1, 0.8, 1, 0, 0.9, 1, 0, 0, 1, 0.85, 1, 0.9, 0, 1, 0.8, 0, 0];
function light(g, hue, hot) {
  const clear = "transparent";
  g.addColorStop(0, clear);
  if (props.state === "loss") {
    packets.forEach((p, i) => {
      const a = i / packets.length,
        b = a + 0.62 / packets.length;
      g.addColorStop(a, clear);
      g.addColorStop(a + 0.002, p ? hot : clear);
      g.addColorStop(b, p ? hue : clear);
      g.addColorStop(b + 0.002, clear);
    });
  } else {
    const tail = { ok: 0.36, slow: 0.66, due: 0.085 }[props.state];
    g.addColorStop(tail * 0.8, hue);
    g.addColorStop(tail, hot);
    g.addColorStop(tail + 0.003, clear);
  }
  g.addColorStop(1, clear);
}
function draw() {
  const c = beam.value,
    ctx = c?.getContext("2d");
  if (!ctx?.createConicGradient) return;
  const s = getComputedStyle(c),
    g = ctx.createConicGradient(0, SIZE / 2, SIZE / 2);
  light(g, s.color, s.borderTopColor);
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
}
let release;
onMounted(() => {
  draw();
  // Off screen the frame keeps its colour and drops its moving layers.
  release = onVisible(root.value, (seen) => (away.value = !seen));
});
onUnmounted(() => release?.());
watch([() => props.state, skin], () => nextTick(draw));
</script>
<template>
  <span
    ref="root"
    class="aura"
    :class="{ away }"
    :data-vital="state"
    :style="{ '--phase': phase }"
    aria-hidden="true"
  >
    <Aura v-if="due && state !== 'due'" class="outer" state="due" />
    <span class="halo"></span>
    <span v-if="state === 'offline'" class="sonar"></span>
    <span class="rim"
      ><canvas
        v-if="state !== 'offline'"
        ref="beam"
        class="beam"
        :width="SIZE"
        :height="SIZE"
      ></canvas
      ><span class="streak"></span
    ></span>
  </span>
</template>
<style>
.aura {
  position: absolute;
  inset: -2.5px;
  z-index: -2;
  border-radius: calc(var(--r, 22px) + 2.5px);
  pointer-events: none;
}
.aura > span {
  position: absolute;
  inset: 0;
  border-radius: inherit;
}
.aura.outer {
  inset: -3px;
  border-radius: inherit;
  z-index: auto;
}
.outer .halo {
  display: none;
}
.halo {
  box-shadow:
    0 0 var(--spread, 18px) 0 color-mix(in srgb, var(--vital) var(--glow), #0000),
    0 10px 38px -10px color-mix(in srgb, var(--vital) var(--glow), #0000);
  opacity: 0.5;
}
.rim {
  container-type: size;
  overflow: hidden;
  background: color-mix(in srgb, var(--vital) var(--rest, 42%), var(--rim));
  transition: background 0.6s;
}
.beam {
  position: absolute;
  left: 50%;
  top: 50%;
  /* Just enough to reach the corners while it turns. */
  width: calc(100cqw + 100cqh);
  width: hypot(100cqw, 100cqh);
  aspect-ratio: 1;
  translate: -50% -50%;
  color: var(--vital);
  border: 0 solid var(--vital-hot);
}
/* On a long, low frame the light runs along the edge. --len is the whole train. */
.streak {
  --len: 420px;
  display: none;
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, #0000, var(--vital) 80%, var(--vital-hot))
    0 0 / var(--len) 100% no-repeat;
}
.sonar {
  border: 1.5px solid var(--vital);
}

/* ok: steady, one lap in eleven seconds */
.aura[data-vital="ok"] {
  --rest: 30%;
}
[data-vital="ok"] > .halo {
  opacity: 0.34;
}
[data-vital="ok"] > .rim .beam {
  animation: lap 11s var(--phase) linear infinite;
}
[data-vital="ok"] > .rim .streak {
  animation: run 8s var(--phase) linear infinite;
}
/* slow: three pushes and three stalls */
[data-vital="slow"] > .halo {
  animation: swell 3s ease-in-out infinite;
}
[data-vital="slow"] > .rim .beam {
  animation: crawl 9s var(--phase) ease-in-out infinite;
}
[data-vital="slow"] > .rim .streak {
  --len: 760px;
  animation: crawlRun 9s var(--phase) ease-in-out infinite;
}
/* loss: fast, broken, and the glow drops out with it */
[data-vital="loss"] > .halo {
  animation: dropout 3.1s linear infinite;
}
[data-vital="loss"] > .rim .beam {
  animation: lap 5s var(--phase) linear infinite;
}
[data-vital="loss"] > .rim .streak {
  --len: 560px;
  background-image: linear-gradient(
    90deg,
    var(--vital-hot) 0 26px,
    #0000 26px 40px,
    var(--vital-hot) 40px 66px,
    #0000 66px 148px,
    var(--vital-hot) 148px 174px,
    #0000 174px 188px,
    var(--vital-hot) 188px 214px,
    #0000 214px 228px,
    var(--vital-hot) 228px 254px,
    #0000 254px 388px,
    var(--vital-hot) 388px 414px,
    #0000 414px 428px,
    var(--vital-hot) 428px 454px,
    #0000 454px 534px,
    var(--vital-hot) 534px 560px
  );
  animation: run 4.2s var(--phase) linear infinite;
}
/* offline: no movement along the rim */
.aura[data-vital="offline"] {
  --rest: 100%;
}
[data-vital="offline"] > .halo {
  animation: swell 2.8s ease-in-out infinite;
}
.sonar {
  animation: beacon 2.8s ease-out infinite;
}
/* due: one step a second, and the glow ticks with it */
.aura[data-vital="due"] {
  --rest: 48%;
}
[data-vital="due"] > .halo {
  animation: tick 1s ease-out infinite;
}
[data-vital="due"] > .rim .beam {
  animation: lap 12s steps(12) infinite;
}
[data-vital="due"] > .rim .streak {
  --len: 130px;
  animation: run 12s steps(12) infinite;
}

@keyframes lap {
  to {
    rotate: 1turn;
  }
}
@keyframes crawl {
  18%,
  33% {
    rotate: 0.34turn;
  }
  52%,
  67% {
    rotate: 0.67turn;
  }
  86%,
  to {
    rotate: 1turn;
  }
}
@keyframes run {
  from {
    transform: translateX(calc(-1 * var(--len)));
  }
  to {
    transform: translateX(100%);
  }
}
@keyframes crawlRun {
  from {
    transform: translateX(calc(-1 * var(--len)));
  }
  18%,
  33% {
    transform: translateX(-20%);
  }
  52%,
  67% {
    transform: translateX(30%);
  }
  86%,
  to {
    transform: translateX(100%);
  }
}
@keyframes swell {
  50% {
    opacity: 1;
  }
}
@keyframes dropout {
  0%,
  31%,
  39%,
  62%,
  66%,
  71%,
  to {
    opacity: 0.85;
  }
  33%,
  37%,
  64%,
  68%,
  70% {
    opacity: 0.16;
  }
}
@keyframes tick {
  from {
    opacity: 1;
  }
  55%,
  to {
    opacity: 0.34;
  }
}
@keyframes beacon {
  from {
    opacity: 0.9;
    transform: none;
  }
  70%,
  to {
    opacity: 0;
    transform: scale(1.045, 1.035);
  }
}
/* Table rows and the detail header are long and low. */
@media (min-width: 1160px) {
  :is(.tableMode .unit, .vitalFrame) .beam {
    display: none;
  }
  :is(.tableMode .unit, .vitalFrame) .streak {
    display: block;
  }
  :is(.tableMode .unit, .vitalFrame) .sonar {
    animation-name: beaconWide;
  }
  /* Rows sit close together, so each keeps its light to itself. */
  .tableMode .unit .halo {
    box-shadow: 0 0 9px 0 color-mix(in srgb, var(--vital) var(--glow), #0000);
  }
}
@keyframes beaconWide {
  from {
    opacity: 0.9;
    transform: none;
  }
  70%,
  to {
    opacity: 0;
    transform: scale(1.008, 1.09);
  }
}
/* Without motion the colour alone carries the state. */
.quiet .aura {
  --rest: 88%;
}
.quiet :is(.beam, .streak, .sonar) {
  display: none;
}
.held .aura * {
  animation-play-state: paused;
}
.away > .sonar,
.away > .rim > * {
  display: none !important;
}
.away > .halo {
  animation: none !important;
}
</style>
