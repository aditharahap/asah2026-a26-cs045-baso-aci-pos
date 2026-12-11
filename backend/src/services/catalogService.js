// Membaca menu + resep dari database (sumber utama setelah migrasi).
export async function loadMenus(db) {
  const { rows } = await db.query(
    `SELECT m.id, m.name, m.category, m.price, r.ingredient_id, r.qty
     FROM menus m LEFT JOIN recipes r ON r.menu_id = m.id ORDER BY m.id, r.ingredient_id`);
  const menus = new Map();
  for (const row of rows) {
    if (!menus.has(row.id)) {
      menus.set(row.id, { id: row.id, name: row.name, category: row.category, price: row.price, recipe: {} });
    }
    if (row.ingredient_id) menus.get(row.id).recipe[row.ingredient_id] = row.qty;
  }
  return menus;
}
