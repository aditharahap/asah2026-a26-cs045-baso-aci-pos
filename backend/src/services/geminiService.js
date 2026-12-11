import { GoogleGenAI } from "@google/genai";

// Nama model bisa diganti lewat .env tanpa mengubah kode (cek daftar model aktif di Google AI Studio)
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 8000);

let client = null;
function getClient() {
  // Dibuat saat pertama dipakai, supaya server tetap bisa jalan tanpa API key (memakai fallback)
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY belum diisi");
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

async function generateText(prompt) {
  const request = getClient().models.generateContent({ model: GEMINI_MODEL, contents: prompt });
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error(`Gemini tidak merespons dalam ${GEMINI_TIMEOUT_MS} ms`)), GEMINI_TIMEOUT_MS)
  );
  const response = await Promise.race([request, timeout]);
  const text = response?.text?.trim();
  if (!text) throw new Error("Respons Gemini kosong");
  return text;
}

const MENU_ALTERNATIF = [
  "Baso Rangu Komplit (Rp17.000)",
  "Baso Urat Komplit (Rp17.000)",
  "Baso Campur (Rp18.000)",
  "Seblak Baso (Rp18.000)",
  "Mie Tek Tek Kuah (Rp16.000)",
  "topping Batagor Mini, Chikuwa, dan Tahu Walik",
];

const STATIC_FALLBACK_MENU = {
  baso_aci_ayam: "Sarankan pelanggan beralih ke Baso Rangu Komplit atau Baso Urat Komplit (Rp17.000).",
  baso_aci_keju: "Sarankan pelanggan memilih Baso Rangu Komplit atau Seblak Baso (Rp17.000 sampai Rp18.000).",
  baso_aci_original: "Sarankan pelanggan memilih Paket Lengkap atau Mie Tek Tek Kuah (Rp16.000 sampai Rp20.000).",
  cuangki_lidah: "Tawarkan penggantian topping ke Batagor Mini atau Siomay Goreng sebagai pelengkap.",
  cuangki_tahu: "Tawarkan penggantian topping ke Tahu Walik atau Pangsit Goreng.",
  tiktuk_cikur: "Informasikan stok Tiktuk Cikur menipis; tawarkan tambahan porsi Baso Urat atau Ceker.",
};

export function buildRecommendationPrompt({ namaTampil, estimasiSisaPesanan, status }) {
  const kondisi =
    status === "OUT_OF_STOCK"
      ? `Bahan "${namaTampil}" sudah HABIS.`
      : `Bahan "${namaTampil}" diperkirakan habis dalam ${estimasiSisaPesanan} pesanan lagi.`;

  return `
Peran: asisten kasir Kedai Baso Aci Classic Cileungsi.
Kondisi: ${kondisi}
Menu pengganti yang tersedia: ${MENU_ALTERNATIF.join(", ")}.

Aturan:
- Tulis tepat 1 kalimat, maksimal 25 kata, bahasa Indonesia santai dan sopan, sapa pelanggan dengan "Kak".
- Kalimat langsung dibacakan kasir ke pelanggan.
- Hanya sebut menu dari daftar di atas, jangan mengarang menu atau harga.
- Tanpa markdown, tanpa tanda kutip.

Contoh:
Kondisi: Bahan "Baso Aci Keju" diperkirakan habis dalam 2 pesanan lagi.
Jawaban: Baso aci kejunya tinggal sedikit nih Kak, gimana kalau coba Seblak Baso yang lagi favorit di sini?

Kondisi: ${kondisi}
Jawaban:`.trim();
}

export async function generateMenuRecommendation({ bahan, namaTampil, estimasiSisaPesanan, status }) {
  try {
    const text = await generateText(buildRecommendationPrompt({ namaTampil, estimasiSisaPesanan, status }));
    return { source: "gemini-api", recommendation: text, isFallback: false };
  } catch (error) {
    console.error("[GeminiService Error]:", error.message);
    return {
      source: "static-fallback",
      recommendation:
        STATIC_FALLBACK_MENU[bahan] ||
        "Sarankan pelanggan mencoba menu favorit lain seperti Baso Rangu Komplit atau Seblak Baso.",
      isFallback: true,
      errorMessage: "Layanan AI sedang sibuk atau mencapai batas kuota, menampilkan saran standar.",
    };
  }
}

export async function generateDailyStockSummary({ tanggal, ringkasanStok }) {
  const daftarStokText = ringkasanStok
    .map(
      (item) =>
        `- ${item.bahan}: awal ${item.stok_awal} pcs, terpakai ${item.terpakai} pcs, sisa ${item.sisa_stok} pcs (${item.status})`
    )
    .join("\n");

  const prompt = `
Peran: asisten manajer operasional Kedai Baso Aci Classic Cileungsi.
Laporan pemakaian bahan utama tanggal ${tanggal}:
${daftarStokText}

Tugas: tulis ringkasan evaluasi stok harian dalam 2 sampai 3 kalimat untuk pemilik kedai (Ibu Intan).
Sebutkan bahan yang paling cepat habis dan bahan yang harus di-restock besok pagi.
Gunakan hanya angka dari laporan di atas. Bahasa Indonesia yang jelas dan lugas, tanpa markdown.`.trim();

  try {
    const text = await generateText(prompt);
    return { source: "gemini-api", summary: text, isFallback: false };
  } catch (error) {
    console.error("[Gemini Daily Summary Error]:", error.message);
    const menipis = ringkasanStok
      .filter((i) => i.status !== "SAFE")
      .map((i) => i.bahan)
      .join(", ");

    return {
      source: "static-fallback",
      summary: menipis
        ? `Perhatian restock besok pagi: stok ${menipis} berada dalam status menipis atau kritis berdasarkan pemakaian hari ini.`
        : "Seluruh stok bahan utama hari ini dalam kondisi aman dan mencukupi untuk operasional awal besok.",
      isFallback: true,
    };
  }
}
