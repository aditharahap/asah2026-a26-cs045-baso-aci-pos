export const STATUS = { new: 'Baru', processing: 'Diproses', completed: 'Selesai', cancelled: 'Batal' };
export const money = (n) => `Rp ${n.toLocaleString('id-ID')}`;
// crypto.randomUUID tidak tersedia di HTTP non-localhost.
export const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
export function duration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
