// Panduan singkat untuk pemilik, kasir, dan dapur. Isi sama dengan PANDUAN_PENGGUNA.md di root repo.
const DAILY = [
  ['Buka kedai', 'Buka menu Stok. Lihat Daftar Belanja Otomatis, belanja bahan yang disarankan, lalu catat restock saat barang datang.'],
  ['Melayani', 'Kasir memasukkan pesanan di menu Kasir. Pesanan langsung muncul di layar Dapur, dan stok bahan berkurang otomatis sesuai resep.'],
  ['Memasak', 'Dapur menekan MULAI MASAK, lalu SELESAI. Nomor pesanan pindah ke "Siap Diambil" di layar Kasir.'],
  ['Tutup kedai', 'Pemilik membuka menu Laporan untuk melihat omzet, menu terlaris, dan bahan yang terpakai hari itu.'],
];

const SECTIONS = [
  {
    id: 'kasir', title: 'Kasir: mencatat pesanan', steps: [
      'Pilih kategori atau ketik nama menu, lalu ketuk kartu menu.',
      'Atur pilihan (tingkat pedas, panas/es, makan di tempat/bungkus), lalu ketuk Simpan. Pilihan bisa diubah lewat "Ubah pilihan".',
      'Atur jumlah dengan tombol − dan +. Tombol + mati jika bahan tidak cukup untuk satu porsi lagi.',
      'Ketuk "Kirim ke Dapur". Tunggu tanda hijau "Berhasil". Jika merah "Gagal", baca pesannya lalu kirim ulang. Pesanan tidak akan tercatat dua kali.',
      'Saat pesanan selesai, nomornya muncul di "Siap Diambil". Ketuk nomornya setelah pesanan diserahkan ke pembeli.',
    ],
    notes: [
      'Label "Sisa: 3" di kartu menu = sisa porsi yang masih bisa dibuat dari stok. "HABIS" = menu tidak bisa dipesan.',
      'Kotak "Peringatan stok" menunjukkan bahan yang menipis beserta saran menu pengganti dari AI.',
      'Tombol "Asisten Kedai" di pojok kanan bawah bisa ditanya soal menu, harga, atau cara memakai aplikasi.',
    ],
  },
  {
    id: 'dapur', title: 'Dapur: memproses pesanan', steps: [
      'Pesanan baru muncul otomatis, urut dari yang paling lama. Ketuk MULAI MASAK saat mulai dibuat.',
      'Ketuk ✓ SELESAI setelah pesanan siap. Kasir langsung melihatnya.',
      'Kartu berwarna merah dan bertulisan TERLAMBAT jika pesanan menunggu lebih dari 10 menit.',
      'Batalkan hanya jika pembeli membatalkan. Stok bahan kembali jika pesanan belum mulai dimasak.',
    ],
    notes: ['Panel "Koreksi Stok Bahan" dipakai jika jumlah fisik berbeda dengan aplikasi (misalnya ada yang jatuh atau rusak).'],
  },
  {
    id: 'stok', title: 'Stok: belanja dan restock', steps: [
      'Daftar Belanja Otomatis berisi bahan berstatus Habis, Kritis, atau Menipis menurut prediksi Early Warning, beserta saran jumlah beli.',
      'Ketuk "Salin daftar" atau "Kirim via WhatsApp" untuk mengirim daftar ke orang yang belanja.',
      'Saat barang datang, ketuk "Restock" pada bahan itu (form terisi otomatis), periksa jumlahnya, lalu ketuk Simpan Restock.',
      'Bisa juga mengisi form Catat Restock secara manual: pilih bahan, isi jumlah (pcs), dan catatan bila perlu.',
      'Semua restock dan koreksi tercatat di Riwayat Stok, lengkap dengan waktu dan stok sebelum/sesudah.',
    ],
    notes: ['Satuan stok adalah pcs. Saran beli = jumlah untuk mengisi kembali sampai stok awal.'],
  },
  {
    id: 'laporan', title: 'Laporan: memantau penjualan', steps: [
      'Pilih Harian (per jam) atau Bulanan (per tanggal), lalu pilih tanggal atau bulannya.',
      'Omzet = total harga semua pesanan yang tidak dibatalkan, memakai harga saat pesanan dibuat.',
      'Arahkan kursor (atau ketuk lama) ke batang grafik untuk melihat angka per jam/tanggal.',
      'Tabel Bahan utama membandingkan bahan yang terpakai dengan restock yang masuk pada periode yang sama.',
    ],
    notes: ['Menu Dasbor menampilkan analisis dari tim Data Science. Jika dasbor tidak tampil, ketuk "Buka di tab baru".'],
  },
];

const SIGNS = [
  ['Kuning "Diproses"', 'Aplikasi sedang menyimpan. Tunggu sebentar.'],
  ['Hijau "Berhasil"', 'Data sudah tersimpan di server.'],
  ['Merah "Gagal"', 'Data belum tersimpan. Baca pesannya, perbaiki, lalu coba lagi.'],
  ['"Terhubung ke server"', 'Semua layar tersinkron. Jika tertulis "Terputus", periksa internet; aplikasi menyambung ulang sendiri.'],
];

const FAQ = [
  ['Pesanan ditolak "Stok … kurang"?', 'Bahan tidak cukup. Catat restock jika barang sudah ada, atau koreksi stok jika jumlah di aplikasi salah.'],
  ['Layar Dapur tidak berubah?', 'Periksa tulisan di pojok kanan atas. Jika "Terputus", tunggu atau muat ulang halaman. Pesanan yang sudah berhasil dikirim tidak hilang.'],
  ['Tidak ada bunyi bel saat pesanan masuk?', 'Ketuk tombol "Aktifkan suara" (browser butuh satu ketukan setelah halaman dibuka) dan pastikan tombolnya bertuliskan "🔔 Suara aktif". Volume perangkat juga harus menyala.'],
  ['Pindah halaman saat keranjang belum dikirim?', 'Aplikasi akan bertanya dulu. Isi keranjang tetap tersimpan dan muncul lagi saat kembali ke Kasir.'],
  ['Angka laporan berbeda dengan catatan kasir?', 'Laporan tidak menghitung pesanan yang dibatalkan. Pastikan pesanan yang batal memang dibatalkan di layar Dapur.'],
];

export default function GuidePage() {
  return (
    <div className="owner guide">
      <h1>Panduan Pemakaian</h1>
      <p className="muted">Untuk pemilik, kasir, dan dapur Baso Aci Classic. Buka Kasir dan Dapur di perangkat berbeda (misal HP kasir dan tablet dapur); keduanya tersinkron otomatis.</p>

      <section className="card">
        <h2>Alur harian</h2>
        <ol className="daily">
          {DAILY.map(([title, text]) => <li key={title}><b>{title}.</b> {text}</li>)}
        </ol>
      </section>

      <nav className="guide-nav" aria-label="Bagian panduan">
        {SECTIONS.map((s) => <a key={s.id} href={`#/panduan`} onClick={(e) => {
          e.preventDefault(); document.getElementById(`panduan-${s.id}`)?.scrollIntoView({ behavior: 'smooth' });
        }}>{s.title.split(':')[0]}</a>)}
      </nav>

      {SECTIONS.map((s) => (
        <section className="card" key={s.id} id={`panduan-${s.id}`}>
          <h2>{s.title}</h2>
          <ol>{s.steps.map((step) => <li key={step}>{step}</li>)}</ol>
          {s.notes.length > 0 && <ul className="muted">{s.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          <a className="button" href={`#/${s.id}`}>Buka {s.title.split(':')[0]} →</a>
        </section>
      ))}

      <div className="owner-grid">
        <section className="card">
          <h2>Arti tanda di layar</h2>
          <dl className="signs">{SIGNS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </section>
        <section className="card">
          <h2>Jika ada masalah</h2>
          <dl className="signs">{FAQ.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </section>
      </div>
    </div>
  );
}
