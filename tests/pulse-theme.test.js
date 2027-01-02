import test from "node:test";
import assert from "node:assert/strict";
import { ref } from "vue";
import { useTheme } from "../src/pulse/theme.js";

function mockBrowser(initial = null) {
  const items = new Map([["cfsm.pulse.theme", initial]]);
  return { localStorage: { getItem: (k) => items.get(k), setItem: (k, v) => items.set(k, v) } };
}

test("theme uses site defaults until the user chooses a mode", () => {
  const browser = mockBrowser("bad-value");
  const cfg = ref({});
  const { theme } = useTheme(cfg, browser);
  assert.equal(theme.value, "auto");
  cfg.value = { preferred_theme: "dark" };
  assert.equal(theme.value, "dark");
  assert.equal(browser.localStorage.getItem("cfsm.pulse.theme"), "bad-value");
  theme.value = "dark";
  cfg.value = { preferred_theme: "light" };
  assert.equal(theme.value, "dark");
});

test("manual choices including auto survive reload and late site config", () => {
  const browser = mockBrowser();
  for (const mode of ["light", "dark", "auto"]) {
    const cfg = ref({});
    useTheme(cfg, browser).theme.value = mode;
    const { theme } = useTheme(cfg, browser);
    assert.equal(theme.value, mode);
    cfg.value = { preferred_theme: mode === "dark" ? "light" : "dark" };
    assert.equal(theme.value, mode);
  }
});

test("storage restrictions still allow switching in the current tab", () => {
  const browser = { get localStorage() { throw new Error("denied"); } };
  const cfg = ref({ preferred_theme: "dark" });
  const { theme, storageFailed } = useTheme(cfg, browser);
  theme.value = "light";
  cfg.value = { preferred_theme: "dark" };
  assert.equal(theme.value, "light");
  assert.equal(storageFailed.value, true);
});
