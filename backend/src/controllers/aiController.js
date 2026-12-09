import { predictStockEarlyWarning } from "../services/fastApiClient.js";
import { generateDailyStockSummary, generateMenuRecommendation } from "../services/geminiService.js";

// POST /api/v1/ai/early-warning
export async function getEarlyWarning(req, res, next) {
  try {
    const prediction = await predictStockEarlyWarning(req.body);

    const recommendation = prediction.trigger_gemini_recommendation
      ? await generateMenuRecommendation({
          bahan: prediction.bahan,
          namaTampil: prediction.nama_tampil,
          estimasiSisaPesanan: prediction.estimasi_sisa_pesanan,
          status: prediction.status,
        })
      : null;

    res.json({ success: true, data: { prediction, recommendation } });
  } catch (error) {
    next(error);
  }
}

// POST /api/v1/ai/daily-summary
export async function getDailySummary(req, res, next) {
  try {
    const summary = await generateDailyStockSummary(req.body);
    res.json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
}
