import { computed, ref } from "vue";

const key = "cfsm.pulse.theme";
const valid = (value) => ["auto", "light", "dark"].includes(value);

export function useTheme(cfg, browser = window) {
  // An explicit "auto" follows the OS even if the site forces a default.
  const choice = ref(null);
  const storageFailed = ref(false);
  try {
    const saved = browser.localStorage.getItem(key);
    if (valid(saved)) choice.value = saved;
  } catch {
    storageFailed.value = true;
  }

  const theme = computed({
    get() {
      if (choice.value !== null) return choice.value;
      const fallback = cfg.value.preferred_theme;
      return valid(fallback) ? fallback : "auto";
    },
    set(value) {
      if (!valid(value)) return;
      choice.value = value;
      try {
        browser.localStorage.setItem(key, value);
        storageFailed.value = false;
      } catch {
        storageFailed.value = true;
      }
    },
  });
  return { theme, storageFailed };
}
