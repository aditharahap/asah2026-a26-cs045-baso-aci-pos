import { useEffect, useSyncExternalStore } from 'react';
import {
  getSound, installAutoUnlock, playDing, setSoundEnabled, soundSupported, subscribeSound, unlock,
} from '../notify/sound.js';

// Tombol 🔔 suara aktif/mati + ajakan "Aktifkan suara" bila browser belum mengizinkan.
export default function SoundToggle() {
  const { enabled, ready } = useSyncExternalStore(subscribeSound, getSound);
  useEffect(installAutoUnlock, []);
  if (!soundSupported) return null;

  const toggle = () => setSoundEnabled(!enabled).then((ok) => { if (ok) playDing(); });
  return (
    <div className="sound-control">
      {enabled && !ready && (
        <button type="button" className="sound-unlock" onClick={() => unlock().then((ok) => ok && playDing())}>
          🔈 Aktifkan suara
        </button>
      )}
      <button type="button" className={`sound-toggle ${enabled ? 'on' : ''}`} aria-pressed={enabled}
        title={enabled ? 'Matikan suara notifikasi' : 'Nyalakan suara notifikasi'} onClick={toggle}>
        {enabled ? '🔔 Suara aktif' : '🔕 Suara mati'}
      </button>
    </div>
  );
}
