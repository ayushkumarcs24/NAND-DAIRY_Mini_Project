import express, { Response } from 'express';
import { pool } from '../db/pool';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';
import { TODAY, demand, products, supply, today } from '../lib/data';
import { stock } from '../lib/stock';
import { addDays, daysBetween } from '../lib/forecast';

const router = express.Router();
router.use(authenticateToken);
router.use(requireRole(['admin']));

const RAW_MILK_DAYS = 2;     // chilled raw milk should be used within this many days
const COVER_DAYS = 3;        // never make more than this many days of orders ahead
const one = (n: number) => Number(n.toFixed(1));

router.get('/', async (_req: AuthRequest, res: Response) => {
  try {
    const day = await today();
    const list = await products();
    const [s, d, batches, raw] = await Promise.all([
      supply(day), demand(day, list), stock(day),
      pool.query(
        `SELECT
           (SELECT COALESCE(SUM(milk_quantity_liters), 0) FROM milk_entries WHERE entry_date > ${TODAY} - $1::int)::float AS collected,
           (SELECT COALESCE(SUM(quantity), 0) FROM waste_records WHERE is_milk AND record_date > ${TODAY} - $1::int)::float AS wasted`,
        [RAW_MILK_DAYS]),
    ]);

    const rows = list.map(p => {
      const rate = d.rate.get(p.id) ?? 0;
      const mine = batches.filter(b => b.product_id === p.id);
      const good = mine.filter(b => b.expiry >= day && b.left > 0.001);
      const inStock = good.reduce((a, b) => a + b.left, 0);

      // Sell day by day at the expected rate, oldest first; whatever is left on its last day is at risk
      const lots = good.map(b => ({ ...b }));
      let atRisk = 0, riskDate: string | null = null;
      for (let k = 0, date = day; k < 30; k++, date = addDays(date, 1)) {
        let need = k === 0 ? Math.max(0, rate - (d.orderedToday.get(p.id) ?? 0)) : rate;
        for (const lot of lots) {
          if (lot.expiry < date) continue;
          const take = Math.min(lot.left, need);
          lot.left -= take; need -= take;
        }
        for (const lot of lots) {
          if (lot.expiry === date && lot.left >= 0.5) { atRisk += lot.left; riskDate = riskDate ?? date; }
        }
      }
      const cover = Math.min(COVER_DAYS, p.shelf);
      const make = atRisk >= 1 ? 0 : Math.max(0, Math.ceil(rate * cover - inStock - 0.001));
      return {
        id: p.id, name: p.name, unit: p.unit, price: p.price, milk: p.milk, shelf: p.shelf,
        perDay: one(rate), week: Math.round(rate * 7), inStock: one(inStock),
        daysLeft: rate > 0 ? one(inStock / rate) : null,
        atRisk: Math.round(atRisk), riskDate, riskValue: Math.round(atRisk * p.price), make, cover,
      };
    }).filter(r => r.perDay > 0 || r.inStock > 0)
      .sort((a, b) => b.riskValue - a.riskValue || b.make * b.milk - a.make * a.milk);

    // Batches past their last selling date that still have packs not sent for treatment
    const byId = new Map(list.map(p => [p.id, p]));
    const expired = batches.filter(b => b.expiry < day && b.left >= 0.5 && daysBetween(b.expiry, day) <= 59)
      .map(b => ({
        batch: b.id, product_id: b.product_id, name: byId.get(b.product_id)!.name, made: b.made, expiry: b.expiry,
        quantity: Math.floor(b.left), value: Math.round(b.left * byId.get(b.product_id)!.price),
      })).filter(b => b.quantity > 0).sort((a, b) => b.expiry.localeCompare(a.expiry));

    const needPerDay = list.reduce((a, p) => a + (d.rate.get(p.id) ?? 0) * p.milk, 0);
    const week = s.milk ? s.milk.future[s.milk.best_method].slice(0, 7) : [];
    const dates = s.milk ? s.milk.future_dates.slice(0, 7) : [];
    const used = batches.filter(b => daysBetween(b.made, day) < RAW_MILK_DAYS)
      .reduce((a, b) => a + b.quantity * byId.get(b.product_id)!.milk, 0);
    const makeToday = rows.reduce((a, r) => a + r.make * r.milk, 0);
    const coming = week[0] ?? 0;

    res.json({
      today: day,
      records: { milkTo: s.milk?.last_data_date ?? null, milkStale: s.milk?.stale_days ?? 0, ordersTo: d.lastOrder, orderDays: d.span },
      week: dates.map((date, i) => ({ date, supply: Math.round(week[i]), need: Math.round(needPerDay), surplus: Math.round(week[i] - needPerDay) })),
      milk: {
        coming: Math.round(coming), forProducts: Math.round(makeToday), spare: Math.round(coming - makeToday),
        waiting: batches.length ? Math.max(0, Math.round(raw.rows[0].collected - used - raw.rows[0].wasted)) : null,
        days: RAW_MILK_DAYS,
      },
      products: rows,
      allProducts: list.map(p => ({ id: p.id, name: p.name, shelf: p.shelf, milk: p.milk })),
      batches: batches.filter(b => b.expiry >= day).map(b => ({
        id: b.id, name: byId.get(b.product_id)!.name, made: b.made, expiry: b.expiry, quantity: b.quantity, left: one(b.left),
      })),
      expired,
    });
  } catch (error) {
    console.error('Planning error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// Record packs made. The last selling date comes from the product's shelf life.
router.post('/batches', async (req: AuthRequest, res: Response) => {
  const product = Number(req.body?.product_id) || 0;
  const quantity = Number(req.body?.quantity);
  const ago = Number(req.body?.days_ago ?? 0);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) { res.status(400).json({ error: 'Enter the number of packs.' }); return; }
  if (!Number.isInteger(ago) || ago < 0 || ago > 6) { res.status(400).json({ error: 'Choose the date it was made.' }); return; }
  try {
    const p = (await products()).find(x => x.id === product);
    if (!p) { res.status(400).json({ error: 'Choose the product.' }); return; }
    const made = addDays(await today(), -ago);
    const r = await pool.query(
      `INSERT INTO stock_batches (product_id, made_date, expiry_date, quantity, entered_by) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [product, made, addDays(made, p.shelf - 1), quantity, req.user!.id]);
    res.status(201).json({ id: r.rows[0].id, expiry: addDays(made, p.shelf - 1) });
  } catch (error) {
    console.error('Batch save error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

router.delete('/batches/:id', async (req: AuthRequest, res: Response) => {
  try {
    const r = await pool.query('DELETE FROM stock_batches WHERE id = $1', [Number(req.params.id) || 0]);
    if (!r.rowCount) { res.status(404).json({ error: 'Batch not found.' }); return; }
    res.json({ message: 'Batch removed' });
  } catch {
    res.status(500).json({ error: 'Database error' });
  }
});

// The dairy's own shelf life and milk used per pack
router.put('/products/:id', async (req: AuthRequest, res: Response) => {
  const shelf = Number(req.body?.shelf);
  const milk = Number(req.body?.milk);
  if (!Number.isInteger(shelf) || shelf < 1 || shelf > 730) { res.status(400).json({ error: 'Shelf life must be 1 to 730 days.' }); return; }
  if (!Number.isFinite(milk) || milk < 0 || milk > 1000) { res.status(400).json({ error: 'Milk per pack must be 0 to 1000 litres.' }); return; }
  try {
    const r = await pool.query('UPDATE products SET shelf_life_days = $1, milk_per_unit = $2 WHERE id = $3',
      [shelf, milk, Number(req.params.id) || 0]);
    if (!r.rowCount) { res.status(404).json({ error: 'Product not found.' }); return; }
    res.json({ message: 'Saved' });
  } catch {
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;
