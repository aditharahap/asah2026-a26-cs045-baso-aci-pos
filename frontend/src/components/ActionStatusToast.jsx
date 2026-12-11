import { useEffect, useState } from 'react';

export default function ActionStatusToast({ action, onClose }) {
  useEffect(() => {
    if (action?.type !== 'success') return undefined;
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [action, onClose]);

  if (!action) return null;
  const title = { process: 'Diproses', success: 'Berhasil', error: 'Gagal' }[action.type];
  return (
    <div className={`toast ${action.type}`} role={action.type === 'error' ? 'alert' : 'status'}>
      <span><b>{title}.</b> {action.message}</span>
      {action.type !== 'process' && <button onClick={onClose} aria-label="Tutup">×</button>}
    </div>
  );
}

export function useAction() {
  const [action, setAction] = useState(null);
  const [close] = useState(() => () => setAction(null));
  async function run(process, success, task) {
    setAction({ type: 'process', message: process });
    try {
      await task();
      setAction({ type: 'success', message: success });
      return true;
    } catch (error) {
      setAction({ type: 'error', message: error.message });
      return false;
    }
  }
  return { action, close, run };
}
