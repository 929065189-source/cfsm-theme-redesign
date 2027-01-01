import { getApiBases } from './services/apiBase.js';

// Keep each theme's global styles and WebSocket lifecycle isolated.
const params = new URLSearchParams(location.search);
if (params.has('pulse') && (params.has('demo') || getApiBases().length === 1)) {
  import('./pulse/main.js');
} else {
  import('./classic.js');
}
