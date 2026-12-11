// Tes tidak memanggil layanan AI sungguhan: FastAPI diarahkan ke alamat mati dan Gemini tanpa API key,
// sehingga yang dipakai adalah fallback milik AE (deterministik).
process.env.FASTAPI_URL = 'http://127.0.0.1:9';
delete process.env.GEMINI_API_KEY;
