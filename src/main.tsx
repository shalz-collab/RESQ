import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

const ROOT_ID = "root";
const SW_RESET_KEY = "resq:sw_reset_once";

async function maybeResetServiceWorkerAndCaches() {
  // In some environments, stale Service Worker caches can serve mismatched bundles
  // (e.g. two React copies) which triggers "Cannot read properties of null (reading 'useRef')".
  if (!("serviceWorker" in navigator) || !("caches" in window)) return false;
  if (sessionStorage.getItem(SW_RESET_KEY) === "1") return false;

  const regs = await navigator.serviceWorker.getRegistrations();
  if (regs.length === 0) return false;

  sessionStorage.setItem(SW_RESET_KEY, "1");

  await Promise.all([
    Promise.all(regs.map((r) => r.unregister())),
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))),
  ]);

  return true;
}

(async () => {
  try {
    const didReset = await maybeResetServiceWorkerAndCaches();
    if (didReset) {
      window.location.reload();
      return;
    }
  } catch {
    // If anything goes wrong during cleanup, fall through and mount the app.
  }

  createRoot(document.getElementById(ROOT_ID)!).render(<App />);
})();
