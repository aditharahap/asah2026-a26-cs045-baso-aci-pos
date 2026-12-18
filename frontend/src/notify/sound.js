// Bunyi notifikasi dengan Web Audio API (tanpa file audio).
// Browser baru mengizinkan suara setelah ada interaksi (klik/ketuk/tombol) di halaman,
// jadi AudioContext dibuat/dilanjutkan saat interaksi pertama.
const KEY = 'baso-aci-sound';
const AudioCtx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : undefined;

let ctx = null;
let enabled = readPref();
let snapshot = null;
const listeners = new Set();

function readPref() {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
function emit() {
  snapshot = null;
  listeners.forEach((fn) => fn());
}

export const soundSupported = Boolean(AudioCtx);

// { enabled: pilihan pengguna, ready: browser sudah mengizinkan suara }
export function getSound() {
  if (!snapshot) snapshot = { enabled, ready: ctx?.state === 'running' };
  return snapshot;
}
export function subscribeSound(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Panggil dari dalam handler klik/ketuk. Mengembalikan Promise yang selesai saat suara siap.
export function unlock() {
  if (!AudioCtx) return Promise.resolve(false);
  if (!ctx) {
    ctx = new AudioCtx();
    ctx.onstatechange = emit;
  }
  const done = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
  return done.then(() => { emit(); return true; }, () => false);
}

// Interaksi pertama di mana saja pada halaman langsung membuka izin suara.
let autoInstalled = false;
export function installAutoUnlock() {
  if (autoInstalled || typeof window === 'undefined') return;
  autoInstalled = true;
  const once = () => {
    unlock().then((ok) => {
      if (!ok) return;
      window.removeEventListener('pointerdown', once, true);
      window.removeEventListener('keydown', once, true);
    });
  };
  window.addEventListener('pointerdown', once, true);
  window.addEventListener('keydown', once, true);
}

export function setSoundEnabled(next) {
  enabled = next;
  try { localStorage.setItem(KEY, next ? 'on' : 'off'); } catch { /* abaikan */ }
  emit();
  return next ? unlock() : Promise.resolve(false);
}

// Satu dentang lonceng: nada dasar + harmonik lembut, cepat naik lalu meluruh.
function strike(freq, at, volume) {
  const start = ctx.currentTime + at;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.3);
  gain.connect(ctx.destination);
  [[freq, 'sine', 1], [freq * 2.76, 'sine', 0.18], [freq * 5.4, 'sine', 0.06]].forEach(([f, type, level]) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = f;
    g.gain.value = level;
    osc.connect(g).connect(gain);
    osc.start(start);
    osc.stop(start + 1.35);
  });
}

function play(notes) {
  if (!enabled || !ctx || ctx.state !== 'running') return false;
  notes.forEach(([freq, at, volume]) => strike(freq, at, volume));
  return true;
}

// Dapur: "ding-ding" (dua dentang) untuk pesanan baru.
export const playBell = () => play([[1318.5, 0, 0.32], [1318.5, 0.32, 0.28]]);
// Kasir: "ding" sekali untuk pesanan siap diambil.
export const playDing = () => play([[1046.5, 0, 0.3]]);
