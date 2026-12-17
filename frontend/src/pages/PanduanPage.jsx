// Panduan singkat untuk kasir, staf dapur, dan pemilik kedai.
const SECTIONS = [
  { title: 'Kasir: membuat pesanan', steps: [
    'Cari menu lewat kolom pencarian atau pilih kategori.',
    'Ketuk menu, pilih opsinya, lalu tekan “Tambah ke pesanan”.',
    'Atur jumlah dengan tombol − dan +, lalu tekan “Kirim ke Dapur”.',
    'Saat pesanan muncul di “Siap Diambil”, ketuk setelah pelanggan mengambilnya.',
  ] },
  { title: 'Dapur: memproses pesanan', steps: [
    'Tekan “MULAI MASAK” saat pesanan mulai dibuat.',
    'Tekan “SELESAI” saat pesanan siap; kasir langsung melihatnya.',
    'Tekan “Batalkan” jika perlu. Stok hanya kembali jika pesanan belum mulai dimasak.',
    'Jika jumlah bahan tidak sesuai, perbaiki di “Koreksi Stok Bahan”.',
  ] },
  { title: 'Stok: mencatat belanja', steps: [
    'Buka halaman Stok saat bahan dari pasar atau pemasok datang.',
    'Pilih bahan, isi jumlah (pcs), lalu tekan “Simpan Restock”.',
    'Cek perubahan sebelumnya di “Riwayat Stok”.',
  ] },
  { title: 'Laporan: melihat penjualan', steps: [
    'Buka halaman Laporan, pilih “Harian” atau “Bulanan”.',
    'Pilih tanggal atau bulan untuk melihat omzet, jumlah pesanan, dan bahan terpakai.',
  ] },
];

const STATUS_STOK = [
  ['SAFE', 'Aman, cukup untuk lebih dari 5 pesanan.'],
  ['WARNING', 'Menipis, sekitar 3 sampai 5 pesanan lagi.'],
  ['CRITICAL', 'Kritis, 2 pesanan atau kurang.'],
  ['OUT_OF_STOCK', 'Habis. Segera belanja.'],
];

export default function PanduanPage() {
  return (
    <div className="owner">
      <h1>Cara Pakai</h1>
      <div className="owner-grid">
        {SECTIONS.map((section) => (
          <section className="card" key={section.title}>
            <h2>{section.title}</h2>
            <ol className="guide">{section.steps.map((step) => <li key={step}>{step}</li>)}</ol>
          </section>
        ))}
      </div>
      <section className="card">
        <h2>Arti status stok</h2>
        <p className="muted">Angka pesanan adalah perkiraan, jadi tetap cek stok fisik.</p>
        <ul className="guide">{STATUS_STOK.map(([name, text]) => <li key={name}><b>{name}</b>: {text}</li>)}</ul>
      </section>
      <p className="notice">Masih bingung? Buka halaman Kasir, lalu tekan tombol “Tanya AI”.</p>
    </div>
  );
}
