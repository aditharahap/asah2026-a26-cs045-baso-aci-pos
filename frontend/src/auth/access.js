// Halaman yang boleh dibuka tiap peran. Sama dengan hak akses di back-end (lihat backend/src/routes).
// Kasir hanya Kasir, Dapur hanya Dapur, Pemilik semua. Panduan boleh dibuka semua peran (hanya teks bantuan).
export const ROLE_PAGES = {
  kasir: ['kasir', 'panduan'],
  dapur: ['dapur', 'panduan'],
  pemilik: ['kasir', 'dapur', 'stok', 'laporan', 'dasbor', 'panduan'],
};

export const ROLE_LABEL = { kasir: 'Kasir', dapur: 'Dapur', pemilik: 'Pemilik' };

export const canOpen = (role, page) => (ROLE_PAGES[role] ?? []).includes(page);
// Halaman pertama setelah login, dan tujuan saat membuka halaman yang tidak diizinkan.
export const homePage = (role) => (ROLE_PAGES[role] ?? ['kasir'])[0];
export const allowedPage = (role, page) => (canOpen(role, page) ? page : homePage(role));

// Membaca isi token (tanpa memeriksa tanda tangan; itu tugas server) untuk tahu kapan kedaluwarsa.
export function tokenExpired(token, now = Date.now()) {
  try {
    const payload = JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp !== 'number' || payload.exp < now;
  } catch {
    return true;
  }
}
