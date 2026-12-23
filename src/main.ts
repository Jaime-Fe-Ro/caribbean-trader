import './ui/style.css';
import { startMap } from './map/MapScene';
import { startUi } from './ui/ui';

startUi();
// Let the browser show the loading text before the map is painted.
requestAnimationFrame(() => setTimeout(() => startMap(document.getElementById('map')!), 0));

if (import.meta.env.PROD && location.protocol.startsWith('http')) {
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  // Ask the browser not to clear saved games when the device runs low on space.
  void navigator.storage?.persist?.().catch(() => {});
}
