import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withTransaction, closePool } from '../config/db.js';
import { INGREDIENTS, MENUS } from '../domain/catalog.js';
import { seedUsers } from '../services/authService.js';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

// Membuat tabel dan menyamakan katalog dengan src/domain/catalog.js.
// Stok yang sudah ada TIDAK diubah; hanya bahan baru yang diberi stok awal.
// Akun login awal (pemilik, kasir, dapur) dibuat jika belum ada; password yang sudah diganti tidak ditimpa.
export async function migrate() {
  await withTransaction(async (db) => {
    await db.query(schema);
    for (const i of INGREDIENTS) {
      await db.query(
        `INSERT INTO ingredients (id, name, initial_stock, stock) VALUES ($1, $2, $3, $3)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, initial_stock = EXCLUDED.initial_stock`,
        [i.id, i.name, i.initialStock]);
    }
    for (const m of MENUS) {
      await db.query(
        `INSERT INTO menus (id, name, category, price) VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, price = EXCLUDED.price`,
        [m.id, m.name, m.category, m.price]);
    }
    await db.query('DELETE FROM recipes');
    for (const m of MENUS) {
      for (const [ingredientId, qty] of Object.entries(m.recipe)) {
        await db.query('INSERT INTO recipes (menu_id, ingredient_id, qty) VALUES ($1, $2, $3)', [m.id, ingredientId, qty]);
      }
    }
    await seedUsers(db);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate().then(() => { console.log('Migrasi selesai'); return closePool(); })
    .catch((error) => { console.error(error); process.exit(1); });
}
