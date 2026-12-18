import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { diffOrders, orderMarks } from '../data/notify.js';

const TOAST_MS = 5000;

// Memanggil onChange({ arrived, ready }) setiap daftar pesanan berubah.
// Pemuatan awal (saat halaman dibuka) hanya dicatat, tidak memicu notifikasi.
export function useOrderWatch(orders, onChange) {
  const prev = useRef(null);
  const callback = useRef(onChange);
  useLayoutEffect(() => { callback.current = onChange; });
  useEffect(() => {
    if (prev.current) {
      const diff = diffOrders(prev.current, orders);
      if (diff.arrived.length || diff.ready.length) callback.current(diff);
    }
    prev.current = orderMarks(orders);
  }, [orders]);
}

// Antrean pop-up pojok kanan atas; tiap pop-up hilang sendiri setelah ~5 detik.
export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const dismiss = useCallback((key) => {
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    setToasts((list) => list.filter((t) => t.key !== key));
  }, []);
  const push = useCallback((toast) => {
    const key = `${toast.id}-${Date.now()}-${Math.random()}`;
    setToasts((list) => [...list.slice(-3), { ...toast, key }]); // maksimal 4 sekaligus
    timers.current.set(key, setTimeout(() => dismiss(key), TOAST_MS));
  }, [dismiss]);
  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);
  return { toasts, push, dismiss };
}

export function OrderToasts({ toasts, dismiss }) {
  return (
    <div className="order-toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.key} className={`order-toast ${t.tone ?? ''}`}>
          <button type="button" className="order-toast-body" onClick={() => { t.onOpen?.(); dismiss(t.key); }}>
            <strong>{t.title}</strong>
            {t.body && <span>{t.body}</span>}
          </button>
          <button type="button" className="order-toast-close" aria-label="Tutup" onClick={() => dismiss(t.key)}>×</button>
        </div>
      ))}
    </div>
  );
}
