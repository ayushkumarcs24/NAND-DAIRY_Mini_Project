// Sets the staff and distributor logins and adds sample data from 1 November 2026
// up to yesterday: morning and evening milk entries with fat/SNF, and distributor orders.
// It also adds more sample distributors and about Rs 35 lakh of sales for every month of
// records, removes the DEMO vehicles, and replaces earlier sample stock batches.
// The admin login is never changed. Your logins are read from data/local-users.json,
// which is not committed to git. The password is typed when the script runs.
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import bcrypt from 'bcryptjs';
import { pool } from '../db/pool';
import { products as productList } from '../lib/data';

type Account = { name: string; mobile: string; role: string; vehicles?: string[] };
const START = '2026-11-01';
const MONTHLY_SALES = 3500000;   // rupees
// Made-up distributors with made-up phone numbers, used only as logins
const MORE_DISTRIBUTORS: Account[] = ['Samastipur', 'Rosera', 'Dalsinghsarai', 'Tajpur', 'Pusa', 'Warisnagar', 'Kalyanpur', 'Hasanpur']
  .map((town, i) => ({ name: `${town} Distributor`, mobile: `900000010${i + 1}`, role: 'distributor' }));
// Share of sales value for each product category
const SHARE: Record<string, number> = {
  'Milk': 40, 'Dahi': 22, 'Ghee': 12, 'Paneer': 10, 'Sweets': 6, 'Lassi & Rabri': 4, 'Rasogulla': 3, 'Gulab Jamun': 3,
};
const NOTE = 'Sample data';

const between = (a: number, b: number) => a + Math.random() * (b - a);
const whole = (a: number, b: number) => Math.floor(between(a, b + 1));
// A clock time in India, written as the UTC value the database stores.
const istTime = (day: string, hour: number, minute: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + (hour * 60 + minute - 330) * 60000)
    .toISOString().replace('T', ' ').slice(0, 19);

function ask(question: string, hidden = false): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise(resolve => {
    rl.question(question, answer => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
    if (hidden) (rl as any)._writeToOutput = () => {};
  });
}

async function main() {
  const accounts: Account[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'local-users.json'), 'utf8'));
  if (accounts.some(a => a.role === 'admin')) throw new Error('Remove the admin from local-users.json.');
  accounts.push(...MORE_DISTRIBUTORS.filter(d => !accounts.some(a => a.mobile === d.mobile)));

  let host = 'unknown';
  try { host = new URL(process.env.DB_URL || '').hostname; } catch { throw new Error('DB_URL is missing in backend/.env'); }
  console.log(`Database: ${host}`);
  const password = process.env.DEMO_PASSWORD || await ask('New password for these users (typing is hidden): ', true);
  if (password.length < 8) throw new Error('Use at least 8 characters.');
  if (!process.env.DEMO_PASSWORD && await ask('This adds sample users and sales, removes DEMO vehicles and replaces old sample stock.\nType yes to continue: ') !== 'yes') {
    console.log('Nothing changed.'); return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Logins
    const hash = await bcrypt.hash(password, 10);
    const ids = new Map<string, number>();
    for (const a of accounts) {
      const r = await client.query(
        `INSERT INTO users (name, mobile_number, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (mobile_number) DO UPDATE
           SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, is_active = TRUE
           WHERE users.role <> 'admin'
         RETURNING id`, [a.name, a.mobile, hash, a.role]);
      if (!r.rows[0]) throw new Error(`${a.mobile} belongs to an admin. Nothing changed.`);
      ids.set(a.mobile, r.rows[0].id);
    }
    const withRole = (role: string) => accounts.filter(a => a.role === role);
    const entryUsers = withRole('milk-entry');
    const tester = withRole('fat-snf')[0];
    const distributors = withRole('distributor');
    if (!entryUsers.length || !tester || !distributors.length) throw new Error('local-users.json needs milk-entry, fat-snf and distributor users.');

    // 2. Vehicles: add the numbers, and share the samitis among those with none yet
    const samitis: number[] = (await client.query('SELECT id FROM samitis ORDER BY code_4digit')).rows.map(r => r.id);
    const vehicles: { id: number; owner: string }[] = [];
    for (const a of entryUsers) for (const number of a.vehicles ?? []) {
      await client.query('INSERT INTO vehicles (vehicle_number) VALUES ($1) ON CONFLICT (vehicle_number) DO NOTHING', [number]);
      const v = await client.query('SELECT id FROM vehicles WHERE vehicle_number = $1', [number]);
      vehicles.push({ id: v.rows[0].id, owner: a.mobile });
    }
    // Remove the placeholder DEMO vehicles, then give any samiti left without one to a real vehicle
    let removed = 0;
    if (vehicles.length) removed = (await client.query(`DELETE FROM vehicles WHERE vehicle_number LIKE 'DEMO-%'`)).rowCount ?? 0;
    const mapped = (await client.query('SELECT vehicle_id, samiti_id FROM vehicle_samiti_mappings')).rows;
    const free = samitis.filter(s => !mapped.some(m => m.samiti_id === s));
    const owner = new Map<number, string>();
    mapped.forEach(m => {
      const v = vehicles.find(x => x.id === m.vehicle_id);
      if (v) owner.set(m.samiti_id, v.owner);
    });
    const load = vehicles.map(v => ({ ...v, n: mapped.filter(m => m.vehicle_id === v.id).length }));
    for (const samiti of free) {
      if (!load.length) break;
      const v = load.reduce((a, x) => (x.n < a.n ? x : a));
      await client.query('INSERT INTO vehicle_samiti_mappings (vehicle_id, samiti_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [v.id, samiti]);
      v.n++;
      owner.set(samiti, v.owner);
    }

    // 3. Days to fill: 1 November up to yesterday (India time), at most 62 days
    const days: string[] = (await client.query(
      `SELECT TO_CHAR(d, 'YYYY-MM-DD') AS d FROM generate_series($1::date,
         LEAST((NOW() AT TIME ZONE 'Asia/Kolkata')::date - 1, $1::date + 61), '1 day') d`, [START])).rows.map(r => r.d);

    // 4. Milk and fat/SNF, based on each samiti's own earlier readings
    const past = await client.query(
      `SELECT m.samiti_id, m.shift, m.milk_quantity_liters::float AS qty, f.fat_value::float AS fat,
              f.snf_value::float AS snf, f.rate_per_liter::float AS rate
       FROM milk_entries m JOIN fat_snf_entries f ON f.milk_entry_id = m.id
       WHERE m.entry_date < $1::date AND m.entry_date >= $1::date - 45`, [START]);
    const history = new Map<string, any[]>();
    past.rows.forEach(r => {
      const key = `${r.samiti_id}|${r.shift}`;
      history.set(key, [...(history.get(key) ?? []), r]);
    });
    if (!history.size) throw new Error('No earlier milk records found. Run the data import first.');

    const rows: any[] = [];
    for (const day of days) for (const samiti_id of samitis) for (const shift of ['morning', 'evening']) {
      const old = history.get(`${samiti_id}|${shift}`);
      if (!old) continue;
      const base = old[whole(0, old.length - 1)];
      const qty = Number((base.qty * between(0.93, 1.07)).toFixed(1));
      const hour = shift === 'morning' ? whole(6, 8) : whole(17, 19);
      const minute = whole(0, 59);
      rows.push({
        samiti_id, shift, entry_date: day, qty, fat: base.fat, snf: base.snf, rate: base.rate,
        amount: Number((qty * base.rate).toFixed(2)),
        by: ids.get(owner.get(samiti_id) ?? entryUsers[0].mobile),
        at: istTime(day, hour, minute), tested: istTime(day, hour + 1, minute),
      });
    }
    const milk = await client.query(
      `WITH src AS (
         SELECT * FROM json_to_recordset($1::json) AS x(samiti_id int, shift text, entry_date date, qty numeric,
           fat numeric, snf numeric, rate numeric, amount numeric, "by" int, at timestamp, tested timestamp)
       ), ins AS (
         INSERT INTO milk_entries (samiti_id, shift, entry_date, milk_quantity_liters, entered_by, created_at)
         SELECT samiti_id, shift, entry_date, qty, "by", at FROM src
         ON CONFLICT (samiti_id, shift, entry_date) DO NOTHING
         RETURNING id, samiti_id, shift, entry_date
       )
       INSERT INTO fat_snf_entries (milk_entry_id, fat_value, snf_value, rate_per_liter, total_amount, entered_by, created_at)
       SELECT ins.id, src.fat, src.snf, src.rate, src.amount, $2, src.tested
       FROM ins JOIN src USING (samiti_id, shift, entry_date)`,
      [JSON.stringify(rows), ids.get(tester.mobile)]);

    // 5. Distributor orders: each month of milk records is topped up to about MONTHLY_SALES.
    //    All marked paid so no distributor is blocked from ordering. Running again adds nothing twice.
    const products = (await client.query('SELECT id, price::float AS price, category FROM products WHERE is_available ORDER BY id')).rows;
    if (!products.length) throw new Error('No products found.');
    const inCategory = new Map<string, number>();
    products.forEach(p => inCategory.set(p.category, (inCategory.get(p.category) ?? 0) + 1));
    const weights = products.map(p => (SHARE[p.category] ?? 1) / inCategory.get(p.category)!);
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    const salesDays: string[] = (await client.query(
      `SELECT TO_CHAR(d, 'YYYY-MM-DD') AS d FROM generate_series((SELECT MIN(entry_date) FROM milk_entries),
         (NOW() AT TIME ZONE 'Asia/Kolkata')::date - 1, '1 day') d`)).rows.map(r => r.d);
    const sold = new Map<string, number>((await client.query(
      `SELECT TO_CHAR(created_at + INTERVAL '5 hours 30 minutes', 'YYYY-MM-DD') AS d, SUM(total_amount)::float AS v
       FROM orders GROUP BY 1`)).rows.map(r => [r.d, r.v]));
    const buyers = distributors.map(d => ids.get(d.mobile)!);

    const newOrders: { ref: number; distributor: number; total: number; due: string; at: string; items: any[] }[] = [];
    for (const day of salesDays) {
      const date = new Date(`${day}T00:00:00Z`);
      const inMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
      const base = MONTHLY_SALES / inMonth;
      const have = sold.get(day) ?? 0;
      if (have >= base * 0.8) continue;
      const target = base * between(0.92, 1.08) * (date.getUTCDay() === 0 ? 1.06 : 0.99) - have;

      const today = [...buyers].sort(() => Math.random() - 0.5).slice(0, Math.min(buyers.length, whole(5, 7)))
        .map(distributor => ({ distributor, items: new Map<number, number>() }));
      products.forEach((p, i) => {
        const wanted = target * weights[i] / totalWeight * between(0.8, 1.2) / p.price;
        let packs = Math.floor(wanted) + (Math.random() < wanted % 1 ? 1 : 0);
        // Large amounts are split between up to three distributors
        const parts = Math.min(packs, packs > 10 ? 3 : 1);
        const start = whole(0, today.length - 1);
        for (let k = 0; k < parts; k++) {
          const quantity = Math.ceil(packs / (parts - k));
          packs -= quantity;
          today[(start + k) % today.length].items.set(p.id, quantity);
        }
      });
      for (const o of today) {
        if (!o.items.size) continue;
        const items = [...o.items].map(([product_id, quantity]) => {
          const price = products.find(p => p.id === product_id)!.price;
          return { product_id, quantity, price, subtotal: Number((price * quantity).toFixed(2)) };
        });
        newOrders.push({
          ref: newOrders.length, distributor: o.distributor, due: day, at: istTime(day, whole(7, 11), whole(0, 59)),
          total: Number(items.reduce((s, i) => s + i.subtotal, 0).toFixed(2)), items,
        });
      }
    }

    // Saved in large groups so a cloud database does not take thousands of round trips
    for (let i = 0; i < newOrders.length; i += 400) {
      const chunk = newOrders.slice(i, i + 400);
      const numbers = (await client.query(
        `SELECT nextval(pg_get_serial_sequence('orders', 'id'))::int AS id FROM generate_series(1, $1)`, [chunk.length])).rows;
      const withId = chunk.map((o, k) => ({ ...o, id: numbers[k].id }));
      await client.query(
        `INSERT INTO orders (id, distributor_id, total_amount, status, due_date, paid_at, notes, created_at)
         SELECT id, distributor, total, 'paid', due + 1, at + INTERVAL '1 day', $2, at
         FROM json_to_recordset($1::json) AS x(id int, distributor int, total numeric, due date, at timestamp)`,
        [JSON.stringify(withId.map(({ items, ...o }) => o)), NOTE]);
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal)
         SELECT order_id, product_id, quantity, price, subtotal
         FROM json_to_recordset($1::json) AS x(order_id int, product_id int, quantity numeric, price numeric, subtotal numeric)`,
        [JSON.stringify(withId.flatMap(o => o.items.map(it => ({ ...it, order_id: o.id }))))]);
    }
    const orders = newOrders.length;

    // 6. Waste records: a few each week, so the waste page has something to analyse.
    await client.query(fs.readFileSync(path.join(process.cwd(), 'src', 'db', 'migrations', '006_waste.sql'), 'utf8'));
    let waste = 0;
    if (!(await client.query('SELECT 1 FROM waste_records WHERE notes = $1 LIMIT 1', [NOTE])).rowCount) {
      const rate = rows.length ? rows.reduce((s, r) => s + r.amount, 0) / rows.reduce((s, r) => s + r.qty, 0) : 48;
      const dairy = (await client.query(
        `SELECT id, name, price::float AS price FROM products
         WHERE name ~* '(milk|dahi|curd|paneer|lassi)' AND is_available ORDER BY id LIMIT 6`)).rows;
      // [reason, stage, action, share of value got back, login]
      const milkCases: [string, string, string, number, string][] = [
        ['spilled', 'transport', 'discarded', 0, entryUsers[0].mobile],
        ['sour', 'collection', 'processed', 0.5, entryUsers[entryUsers.length - 1].mobile],
        ['sour', 'collection', 'biogas', 0, entryUsers[0].mobile],
        ['failed_test', 'testing', 'returned', 0, tester.mobile],
      ];
      const productCases: [string, string, string, number, string][] = [
        ['expired', 'distributor', 'returned', 0, distributors[0].mobile],
        ['damaged', 'distributor', 'returned', 0, distributors[distributors.length - 1].mobile],
        ['unsold', 'distributor', 'discount', 0.7, distributors[0].mobile],
      ];
      for (const [i, day] of days.entries()) {
        if (i % 2) continue;
        const milkTurn = !dairy.length || i % 6 !== 4;
        const cases = milkTurn ? milkCases : productCases;
        const [reason, stage, action, back, who] = cases[whole(0, cases.length - 1)];
        const product = milkTurn ? null : dairy[whole(0, dairy.length - 1)];
        const quantity = milkTurn ? whole(5, 40) : whole(2, 12);
        const value = Number((quantity * (product ? product.price : rate)).toFixed(2));
        await client.query(
          `INSERT INTO waste_records (record_date, product_id, item_name, is_milk, quantity, unit, stage, reason, action,
             samiti_id, value_amount, recovered_amount, notes, entered_by, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [day, product?.id ?? null, product?.name ?? 'Raw milk', milkTurn, quantity, milkTurn ? 'L' : 'packs',
            stage, reason, action, milkTurn && samitis.length ? samitis[whole(0, samitis.length - 1)] : null,
            value, Number((value * back).toFixed(2)), NOTE, ids.get(who), istTime(day, 12, 0)]);
        waste++;
      }
    }

    // 7. Stock batches for the last three weeks, sized from the orders. A few products are
    //    over-made on purpose, so the plan page shows stock at risk.
    await client.query(fs.readFileSync(path.join(process.cwd(), 'src', 'db', 'migrations', '007_planning.sql'), 'utf8'));
    await client.query('DELETE FROM stock_batches WHERE notes = $1', [NOTE]);
    const recent = salesDays.slice(-28);
    const lines = await client.query(
      `SELECT TO_CHAR(o.created_at + INTERVAL '5 hours 30 minutes', 'YYYY-MM-DD') AS d, i.product_id AS id, SUM(i.quantity)::float AS qty
       FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.created_at >= $1::date - 1 GROUP BY 1, 2`, [recent[0]]);
    const ordered = new Map<string, number>(lines.rows.map(r => [`${r.id}|${r.d}`, r.qty]));
    const made: any[] = [];
    const span = salesDays.slice(-21);
    for (const [n, p] of (await productList(client)).entries()) {
      const rate = recent.reduce((s, d) => s + (ordered.get(`${p.id}|${d}`) ?? 0), 0) / recent.length;
      if (!rate) continue;
      const every = p.shelf > 30 ? 10 : 2;
      for (let i = 0; i < span.length; i += every) {
        const window = span.slice(i, i + every);
        let base = window.reduce((s, d) => s + (ordered.get(`${p.id}|${d}`) ?? 0), 0);
        if (window.length < every) base = Math.max(base, rate * every);
        const quantity = Math.round(base * (n % 7 === 0 && i > 17 ? between(1.8, 2.4) : between(1, 1.04)));
        if (quantity > 0) made.push({ product_id: p.id, made: span[i], shelf: p.shelf, quantity });
      }
    }
    await client.query(
      `INSERT INTO stock_batches (product_id, made_date, expiry_date, quantity, notes)
       SELECT product_id, made, made + shelf - 1, quantity, $2
       FROM json_to_recordset($1::json) AS x(product_id int, made date, shelf int, quantity numeric)`,
      [JSON.stringify(made), NOTE]);
    const batches = made.length;

    await client.query('COMMIT');
    console.log(`Done. Users: ${accounts.length}. Days: ${days[0]} to ${days[days.length - 1]}.`);
    console.log(`Removed ${removed} DEMO vehicles.`);
    console.log(`Added ${milk.rowCount} milk entries with fat/SNF, ${orders} orders, ${waste} waste records and ${batches} stock batches.`);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

main()
  .catch(e => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());
