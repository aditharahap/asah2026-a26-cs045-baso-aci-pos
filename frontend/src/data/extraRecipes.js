// Resep untuk menu yang belum dilacak stoknya. DIISI dari data pemilik kedai.
// Template isian ada di docs/template_resep_menu_lain.csv.
//
// Bahan baru: { id: 'B10', name: 'Mie Telur', initialStock: 500 }  (satuan pcs)
// Resep per 1 porsi: 'M016': { B10: 1, B11: 1 }
//
// Data resep ini juga perlu diberikan ke DS (pembuat data) dan AE (model prediksi).
export const EXTRA_INGREDIENTS = [];

export const EXTRA_RECIPES = {};
