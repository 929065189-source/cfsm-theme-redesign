<script setup>
// Turnstile check, or a notice while a private site hands over to the admin login.
import { onMounted, onUnmounted, ref, watch } from "vue";
import { LogIn, ShieldCheck } from "lucide-vue-next";
import { manage } from "./feed.js";
const props = defineProps({
  kind: String,
  siteKey: String,
  dark: Boolean,
  en: Boolean,
  verify: Function,
});
const tr = (a, b) => (props.en ? b : a);
const slot = ref(null),
  problem = ref("");
let widget = null,
  alive = true;
function script() {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    let el = document.querySelector("script[data-cfsm-turnstile]");
    if (!el) {
      el = document.createElement("script");
      el.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      el.async = true;
      el.dataset.cfsmTurnstile = "1";
      document.head.append(el);
    }
    el.addEventListener("load", () => resolve(window.turnstile));
    el.addEventListener("error", () => {
      el.remove();
      reject(Error("script"));
    });
  });
}
const failed = () =>
  (problem.value = tr(
    "验证没有通过，请再试一次。",
    "The check did not pass. Try again.",
  ));
function clear() {
  if (widget !== null) window.turnstile?.remove(widget);
  widget = null;
}
async function mount() {
  clear();
  problem.value = "";
  if (props.kind !== "turnstile") return;
  try {
    const api = await script();
    if (!alive || props.kind !== "turnstile") return;
    widget = api.render(slot.value, {
      sitekey: props.siteKey,
      theme: props.dark ? "dark" : "light",
      callback: async (token) => {
        try {
          if (!(await props.verify(token))) throw Error("rejected");
        } catch {
          failed();
          if (widget !== null) api.reset(widget);
        }
      },
      "error-callback": failed,
    });
  } catch {
    problem.value = tr(
      "验证组件没有加载出来，请检查网络后重试。",
      "The check could not load. Check your connection and retry.",
    );
  }
}
onMounted(mount);
watch(() => props.kind, mount, { flush: "post" });
onUnmounted(() => {
  alive = false;
  clear();
});
</script>
<template>
  <section class="gate plate">
    <template v-if="kind === 'login'">
      <LogIn />
      <h2>{{ tr("这个站点需要登录", "This site requires sign-in") }}</h2>
      <p>
        {{
          tr(
            "正在前往管理后台，登录后再回到这里。",
            "Opening the admin page. Come back after signing in.",
          )
        }}
      </p>
      <a class="key" :href="manage">{{ tr("前往登录", "Sign in") }}</a>
    </template>
    <template v-else>
      <ShieldCheck />
      <h2>{{ tr("请先完成人机验证", "Confirm you are human") }}</h2>
      <p>
        {{
          tr(
            "通过后会记住结果，刷新页面不用重做。",
            "The result is remembered, so a reload does not repeat it.",
          )
        }}
      </p>
      <div ref="slot" class="gateSlot"></div>
      <p v-if="problem" class="gateError" role="alert">
        {{ problem }}
        <button class="key" @click="mount">{{ tr("重试", "Retry") }}</button>
      </p>
    </template>
  </section>
</template>
