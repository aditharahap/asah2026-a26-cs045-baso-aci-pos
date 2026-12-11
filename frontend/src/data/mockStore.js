// Penyimpanan tiruan di browser. Sinkron HANYA antartab pada browser yang sama.
import * as logic from './logic.js';

const KEY = 'baso-aci-demo-v3';
const listeners = new Set();
let memory = logic.initialState();
let cachedRaw;

export function getState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      memory = raw ? JSON.parse(raw) : logic.initialState();
    }
  } catch { /* penyimpanan tidak tersedia: pakai memori */ }
  return memory;
}

function save(state) {
  memory = state;
  try {
    const raw = JSON.stringify(state);
    localStorage.setItem(KEY, raw);
    cachedRaw = raw;
  } catch { /* hanya tersimpan di tab ini */ }
  listeners.forEach((notify) => notify());
}

export function subscribe(notify) {
  listeners.add(notify);
  window.addEventListener('storage', notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener('storage', notify);
  };
}

// navigator.locks mencegah dua tab menimpa data (hanya ada di HTTPS/localhost).
async function mutate(change) {
  await new Promise((resolve) => setTimeout(resolve, 300)); // meniru jeda jaringan
  const run = () => save(change(getState()));
  return navigator.locks ? navigator.locks.request(KEY, run) : run();
}

export const mockApi = {
  createOrder: (payload) => mutate((s) => logic.createOrder(s, payload)),
  setStatus: (id, status) => mutate((s) => logic.setStatus(s, id, status)),
  markPickedUp: (id) => mutate((s) => logic.markPickedUp(s, id)),
  adjustStock: (id, delta) => mutate((s) => logic.adjustStock(s, id, delta)),
  reset: () => mutate(() => logic.initialState()),
};
