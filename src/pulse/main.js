import { createApp } from "vue";
import { createRouter, createWebHashHistory } from "vue-router";
import "./ui.css";
import App from "./App.vue";
const view = { render: () => null };
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", component: view },
    { path: "/server/:id", component: view },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});
const app = createApp(App).use(router);
router.isReady().then(() => app.mount("#app"));
