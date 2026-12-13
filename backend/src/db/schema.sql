CREATE TABLE IF NOT EXISTS ingredients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  initial_stock INTEGER NOT NULL CHECK (initial_stock >= 0),
  stock INTEGER NOT NULL CHECK (stock >= 0)
);
CREATE TABLE IF NOT EXISTS menus (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0)
);
CREATE TABLE IF NOT EXISTS recipes (
  menu_id TEXT NOT NULL REFERENCES menus(id),
  ingredient_id TEXT NOT NULL REFERENCES ingredients(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  PRIMARY KEY (menu_id, ingredient_id)
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,                      -- sama dengan request_id (idempotensi)
  business_date DATE NOT NULL,
  number INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new', 'processing', 'completed', 'cancelled')),
  picked_up BOOLEAN NOT NULL DEFAULT FALSE,
  needs JSONB NOT NULL,                     -- bahan terpakai { B01: 6 }, untuk pengembalian stok
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  UNIQUE (business_date, number)
);
CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_id TEXT NOT NULL REFERENCES menus(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  options JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);
-- Riwayat saran menu dari AI generatif (Groq) (atau fallback statis) saat stok menipis.
CREATE TABLE IF NOT EXISTS ai_recommendations (
  id SERIAL PRIMARY KEY,
  ingredient_id TEXT NOT NULL REFERENCES ingredients(id),
  bahan TEXT NOT NULL,
  status TEXT NOT NULL,
  estimated_orders_left INTEGER,
  source TEXT NOT NULL,                     -- groq-api / static-fallback
  text TEXT NOT NULL,
  is_fallback BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
