// Chatbot asisten owner dan kasir (milik tim AE). Back-end menambahkan data stok live dari database,
// lalu meneruskan pertanyaan ke AI Engine (FastAPI /api/v1/chat). Front-end tidak memanggil AI langsung.
import axios from "axios";
import { listStocks, stockAlerts } from "./stockService.js";

// Lebih lama dari prediksi stok karena chatbot menunggu jawaban Groq.
const CHAT_TIMEOUT_MS = Number(process.env.CHAT_TIMEOUT_MS || 15000);

const FALLBACK = {
  intent: null,
  keyakinan_intent: 0,
  jawaban:
    "Maaf, chatbot sedang tidak bisa dihubungi. Jika server AI baru dinyalakan, coba lagi sekitar satu menit lagi.",
  sumber: [],
  source: "static-fallback",
  is_fallback: true,
};

// Stok semua bahan beserta status peringatan terbaru (bahan yang tidak ada di daftar peringatan berarti SAFE).
export async function buildStockContext() {
  const [stocks, alerts] = await Promise.all([listStocks(), stockAlerts()]);
  const byId = new Map(alerts.map((a) => [a.id, a]));
  return stocks.map((s) => ({
    nama: s.name,
    stok: s.stock,
    status: byId.get(s.id)?.status ?? "SAFE",
    estimasi_sisa_pesanan: byId.get(s.id)?.ordersLeft ?? null,
  }));
}

export async function askChatbot(pertanyaan) {
  let stok = null;
  try {
    stok = await buildStockContext();
  } catch (error) {
    // Database bermasalah: chatbot tetap bisa menjawab menu dan panduan, hanya pertanyaan stok yang tidak.
    console.warn("[Chatbot] stok live tidak bisa dibaca:", error.message);
  }

  const baseUrl = process.env.FASTAPI_URL || "http://localhost:8000";
  try {
    const { data } = await axios.post(
      `${baseUrl}/api/v1/chat`,
      { pertanyaan, ...(stok ? { stok } : {}) },
      { timeout: CHAT_TIMEOUT_MS }
    );
    return data;
  } catch (error) {
    console.warn(`[Chatbot Fallback Active] ${error.message}`);
    return FALLBACK;
  }
}
