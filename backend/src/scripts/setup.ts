// Runs before the server starts: applies migrations and adds any catalogue
// product that is missing. It never changes or deletes existing rows.
import fs from 'fs';
import path from 'path';
import { pool } from '../db/pool';

async function setup() {
  const dir = path.join(process.cwd(), 'src', 'db', 'migrations');
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    await pool.query(fs.readFileSync(path.join(dir, file), 'utf8'));
  }
  const products = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'products.json'), 'utf8'));
  const added = await pool.query(
    `INSERT INTO products (name, category, unit, price, mrp, image_url, image_back_url)
     SELECT x.name, x.category, x.unit, x.price, x.mrp, x.image_url, x.image_back_url
     FROM json_to_recordset($1::json) AS x(name text, category text, unit text,
       price numeric, mrp numeric, image_url text, image_back_url text)
     WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.name = x.name OR p.image_url = x.image_url)`,
    [JSON.stringify(products)]);
  console.log(`Setup done. Added ${added.rowCount} products.`);
}

setup()
  .catch(e => { console.error('Setup failed:', e.message); process.exitCode = 1; })
  .finally(() => pool.end());
