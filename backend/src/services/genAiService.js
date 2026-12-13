// Fitur generatif AI: saran menu pengganti untuk kasir dan ringkasan stok harian untuk owner.
// Memakai Groq API (endpoint kompatibel OpenAI) lewat fetch bawaan Node, tanpa library tambahan.

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// Nama model bisa diganti lewat .env (cek daftar model production di console.groq.com/docs/models)
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
const GROQ_TIMEOUT_MS = Number(process.env.GROQ_TIMEOUT_MS || 8000);

async function generateText(prompt) {
  // API key dibaca saat dipakai, supaya server tetap bisa jalan tanpa key (memakai fallback)
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY belum diisi");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);
  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.6,
        max_completion_tokens: 600,
        reasoning_effort: "low",
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Groq HTTP ${res.status}: ${detail.slice(0, 200)}`);
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Respons Groq kosong");
    return text;
  } catch (error) {
    if (error.name === "AbortError") throw new Error(`Groq tidak merespons dalam ${GROQ_TIMEOUT_MS} ms`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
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
    return { source: "groq-api", recommendation: text, isFallback: false };
  } catch (error) {
    console.error("[GenAI Error]:", error.message);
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
    return { source: "groq-api", summary: text, isFallback: false };
  } catch (error) {
    console.error("[GenAI Daily Summary Error]:", error.message);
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
