import { createApp } from 'vue';
import App from './App.vue';
import router from './router/index.js';
import './styles/theme.css';
import './styles/v3-spatial.css';

createApp(App).use(router).mount('#app');
