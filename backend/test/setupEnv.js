// Tes tidak memanggil layanan AI sungguhan: FastAPI diarahkan ke alamat mati dan Groq tanpa API key,
// sehingga yang dipakai adalah fallback milik AE (deterministik).
process.env.FASTAPI_URL = 'http://127.0.0.1:9';
// Diisi string kosong (bukan dihapus): dotenv tidak menimpa variabel yang sudah ada,
// jadi key di backend/.env tidak ikut terbaca saat tes.
process.env.GROQ_API_KEY = '';
// Kunci token tetap agar tes login tidak bergantung pada backend/.env.
process.env.AUTH_SECRET = 'kunci-tes';
