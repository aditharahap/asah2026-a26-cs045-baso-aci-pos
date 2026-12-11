// Aturan resep murni (tanpa database). Sama dengan front-end (src/data/logic.js).
import { BASO_PORTION_PCS, BASO_VARIANTS } from './options.js';

// Baso Aci Komplit: 8 pcs dibagi rata ke varian yang dicentang, sisa diberikan berurutan.
export function recipeFor(menu, options = {}) {
  if (!options.baso) return menu.recipe;
  const recipe = { ...menu.recipe };
  for (const id of Object.values(BASO_VARIANTS)) delete recipe[id];
  const each = Math.floor(BASO_PORTION_PCS / options.baso.length);
  const extra = BASO_PORTION_PCS % options.baso.length;
  options.baso.forEach((name, i) => { recipe[BASO_VARIANTS[name]] = each + (i < extra ? 1 : 0); });
  return recipe;
}

// items: [{ menu, qty, options }] -> { B01: 6, ... }
export function ingredientNeeds(items) {
  const needs = {};
  for (const { menu, qty, options } of items) {
    for (const [id, perPortion] of Object.entries(recipeFor(menu, options))) {
      needs[id] = (needs[id] ?? 0) + perPortion * qty;
    }
  }
  return needs;
}

// Status peringatan SIMULASI. Ambang mengikuti kode AE; diganti hasil FastAPI di minggu 3.
export function alertStatus(stock, average) {
  if (stock === 0) return 'OUT_OF_STOCK';
  const ordersLeft = Math.floor(stock / average);
  return ordersLeft <= 2 ? 'CRITICAL' : ordersLeft <= 5 ? 'WARNING' : 'SAFE';
}
