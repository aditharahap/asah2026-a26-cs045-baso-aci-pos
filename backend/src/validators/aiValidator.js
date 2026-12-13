import Joi from "joi";

const BAHAN_UTAMA = [
  "baso_aci_original",
  "baso_aci_ayam",
  "baso_aci_keju",
  "cuangki_lidah",
  "cuangki_tahu",
  "tiktuk_cikur",
];

export const earlyWarningSchema = Joi.object({
  bahan: Joi.string().valid(...BAHAN_UTAMA).required(),
  stok_saat_ini_pcs: Joi.number().integer().min(0).required(),
  pemakaian_1_jam_terakhir: Joi.number().integer().min(0).required(),
  pesanan_1_jam_terakhir: Joi.number().integer().min(0).required(),
  rata_rata_pemakaian_per_pesanan: Joi.number().greater(0).required(),
  jam: Joi.number().integer().min(0).max(23).required(),
  is_weekend: Joi.number().integer().valid(0, 1).required(),
});

export const dailySummarySchema = Joi.object({
  tanggal: Joi.string().isoDate().required(),
  ringkasanStok: Joi.array()
    .min(1)
    .max(20)
    .items(
      Joi.object({
        bahan: Joi.string().required(),
        stok_awal: Joi.number().min(0).required(),
        terpakai: Joi.number().min(0).required(),
        sisa_stok: Joi.number().min(0).required(),
        status: Joi.string().valid("SAFE", "WARNING", "CRITICAL", "OUT_OF_STOCK").required(),
      })
    )
    .required(),
});

export const chatSchema = Joi.object({
  pertanyaan: Joi.string().trim().min(2).max(500).required(),
});

export function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        success: false,
        message: "Input tidak valid",
        errors: error.details.map((d) => d.message),
      });
    }
    req.body = value;
    next();
  };
}
