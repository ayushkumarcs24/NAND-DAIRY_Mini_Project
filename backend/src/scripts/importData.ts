// Loads the adapted dataset into an EMPTY database. Run after migrate and seed.
import fs from 'fs';
import path from 'path';
import { pool } from '../db/pool';

const read = (name: string) => {
  const [head, ...rows] = fs.readFileSync(path.join(process.cwd(), 'data', 'import', name), 'utf8').trim().split(/\r?\n/);
  const keys = head.split(',');
  return rows.map(r => Object.fromEntries(r.split(',').map((v, i) => [keys[i], v])));
};

async function main() {
  const client = await pool.connect();
  try {
    const existing = await client.query('SELECT (SELECT COUNT(*) FROM milk_entries) + (SELECT COUNT(*) FROM samitis) AS n');
    if (Number(existing.rows[0].n) > 0) throw new Error('Database is not empty. Use a new database for the website.');
    await client.query('BEGIN');

    const ids: Record<string, number> = {};
    for (const [i, s] of read('samitis.csv').entries()) {
      const r = await client.query('INSERT INTO samitis (name, code_4digit) VALUES ($1, $2) RETURNING id',
        [s.Samiti, String(1001 + i)]);
      ids[s.Centre_Code] = r.rows[0].id;
      const v = await client.query('INSERT INTO vehicles (vehicle_number) VALUES ($1) RETURNING id',
        [`DEMO-${String(Math.floor(i / 4) + 1).padStart(2, '0')}-${i + 1}`]);
      await client.query('INSERT INTO vehicle_samiti_mappings (vehicle_id, samiti_id) VALUES ($1, $2)', [v.rows[0].id, r.rows[0].id]);
    }

    const rows = read('samiti_shift_entries.csv');
    for (let i = 0; i < rows.length; i += 1000) {
      const chunk = rows.slice(i, i + 1000).map(r => ({
        samiti_id: ids[r.Centre_Code], shift: r.Shift.toLowerCase(), entry_date: r.Date,
        qty: r.Quantity_L, fat: r.Fat_Pct, snf: r.SNF_Pct, rate: r.Rate_per_L, amount: r.Amount_Rs,
      }));
      await client.query(
        `WITH src AS (
           SELECT * FROM json_to_recordset($1::json) AS x(samiti_id int, shift text, entry_date date,
             qty numeric, fat numeric, snf numeric, rate numeric, amount numeric)
         ), ins AS (
           INSERT INTO milk_entries (samiti_id, shift, entry_date, milk_quantity_liters)
           SELECT samiti_id, shift, entry_date, qty FROM src
           RETURNING id, samiti_id, shift, entry_date
         )
         INSERT INTO fat_snf_entries (milk_entry_id, fat_value, snf_value, rate_per_liter, total_amount)
         SELECT ins.id, src.fat, src.snf, src.rate, src.amount
         FROM ins JOIN src USING (samiti_id, shift, entry_date)`,
        [JSON.stringify(chunk)]);
    }
    await client.query('COMMIT');
    console.log(`Imported ${Object.keys(ids).length} samitis and ${rows.length} entries.`);
  } catch (e: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
