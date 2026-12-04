import express, { Response } from 'express';
import { pool } from '../db/pool';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';
import { stock } from '../lib/stock';

const router = express.Router();
router.use(authenticateToken);
router.use(requireRole(['admin', 'milk-entry', 'fat-snf', 'distributor']));

// What each login may record
const RULES: Record<string, { milk: boolean; products: boolean; stages: string[] }> = {
  'admin':       { milk: true,  products: true,  stages: ['collection', 'transport', 'testing', 'processing', 'storage', 'distributor'] },
  'milk-entry':  { milk: true,  products: false, stages: ['collection', 'transport'] },
  'fat-snf':     { milk: true,  products: false, stages: ['testing'] },
  'distributor': { milk: false, products: true,  stages: ['distributor'] },
};
const STAGES: Record<string, string> = {
  collection: 'Collection at samiti', transport: 'On the vehicle', testing: 'Quality testing',
  processing: 'Processing', storage: 'Cold storage', distributor: 'With distributor',
};
const ACTIONS: Record<string, { label: string; recovers?: boolean; steps: string }> = {
  processed: { label: 'Made into another product', recovers: true,
    steps: 'Only for milk that passes the lab check. Keep it chilled, process it the same day and record the new batch.' },
  discount:  { label: 'Sold early at a lower price', recovers: true,
    steps: 'Only before the last selling date. Offer it to nearby buyers first and keep it cold until it is handed over.' },
  returned:  { label: 'Sent back to sender',
    steps: 'Label the can or crate "not for use", keep it apart from good stock and note the reason for the samiti or plant.' },
  biogas:    { label: 'Sent to biogas or compost',
    steps: 'Empty the packs first. Put the contents into the digester or compost pit in small lots, and send the washed plastic to a recycler.' },
  discarded: { label: 'Thrown away through treated drain',
    steps: 'Never into an open drain, field or river, because milk pollutes water heavily. Send it to the effluent treatment plant a little at a time.' },
};
const SPOILT = ['returned', 'biogas', 'discarded'];

// For each reason: what may be done with the item, how to handle it, and how to stop it happening again.
// Anything that may be unsafe to eat can never go back into food or be sold.
type Rule = { label: string; milk?: string[]; product?: string[]; advice: string; prevent: string };
const REASONS: Record<string, Rule> = {
  unsold: {
    label: 'Not sold in time (still good)', milk: ['processed', 'discount'], product: ['discount', 'returned'],
    advice: 'Check quality first. Sell or use it before it spoils. Extra milk can go into ghee or paneer.',
    prevent: 'Compare the sales forecast with stock before making or ordering more.',
  },
  sour: {
    label: 'Turned sour', milk: ['processed', 'biogas', 'discarded'], product: SPOILT,
    advice: 'Keep it away from good milk. Reuse only if the lab check allows it. Curdled or bad smelling milk goes to biogas.',
    prevent: 'Reduce the time between milking and chilling, and wash cans after every trip.',
  },
  cooling: {
    label: 'Cooling stopped', milk: ['processed', 'biogas', 'discarded'], product: SPOILT,
    advice: 'Note how long it was warm and test before any reuse. If in doubt, do not use it.',
    prevent: 'Check the chiller temperature every shift and keep a backup power supply ready.',
  },
  spilled: {
    label: 'Spilled', milk: ['biogas', 'discarded'], product: ['biogas', 'discarded'],
    advice: 'Do not collect it back. Clean the area at once.',
    prevent: 'Use cans with tight lids and secure them on the vehicle.',
  },
  failed_test: {
    label: 'Failed quality test', milk: SPOILT,
    advice: 'Do not mix it with other milk. Inform the samiti and note the test result.',
    prevent: 'Test at the samiti before pouring into the common can, and follow up repeat cases.',
  },
  contaminated: {
    label: 'Dirt or other contamination', milk: SPOILT, product: SPOILT,
    advice: 'Not for people or animals. Keep it apart and find the source.',
    prevent: 'Cover containers and follow the cleaning schedule for equipment.',
  },
  expired: {
    label: 'Past expiry date', product: SPOILT,
    advice: 'Do not sell or remake it. Return it or send it for disposal.',
    prevent: 'Send the oldest stock out first and order in smaller lots.',
  },
  damaged: {
    label: 'Pack damaged', product: SPOILT,
    advice: 'Do not repack or sell it. Return it or send it for disposal.',
    prevent: 'Stack crates correctly and do not overload them.',
  },
};

const today = `(NOW() AT TIME ZONE 'Asia/Kolkata')::date`;

// Average price per litre paid to samitis over the latest week of tested milk
async function milkRate(): Promise<number> {
  const r = await pool.query(
    `SELECT (SUM(f.total_amount) / NULLIF(SUM(m.milk_quantity_liters), 0))::float AS rate
     FROM milk_entries m JOIN fat_snf_entries f ON f.milk_entry_id = m.id
     WHERE m.entry_date > (SELECT MAX(entry_date) FROM milk_entries) - 7`);
  return Number((r.rows[0]?.rate ?? 0).toFixed(2));
}

router.get('/options', async (req: AuthRequest, res: Response) => {
  const rule = RULES[req.user!.role];
  try {
    const [products, samitis, rate, day] = await Promise.all([
      rule.products ? pool.query('SELECT id, name, unit, price::float AS price FROM products ORDER BY name') : { rows: [] },
      rule.milk ? pool.query('SELECT id, name FROM samitis ORDER BY name') : { rows: [] },
      rule.milk ? milkRate() : 0,
      pool.query(`SELECT TO_CHAR(${today}, 'YYYY-MM-DD') AS d`),
    ]);
    res.json({
      today: day.rows[0].d, milk: rule.milk, milkRate: rate, products: products.rows, samitis: samitis.rows,
      stages: rule.stages.map(key => ({ key, label: STAGES[key] })),
      actions: ACTIONS, reasons: REASONS,
    });
  } catch (error) {
    console.error('Waste options error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// GET /api/waste?days=30 — admin sees every record, others only their own
router.get('/', async (req: AuthRequest, res: Response) => {
  const days = Math.max(1, Math.min(3650, parseInt(String(req.query.days ?? '30'), 10) || 30));
  const admin = req.user!.role === 'admin';
  const where = `WHERE w.record_date > ${today} - $1::int ${admin ? '' : 'AND w.entered_by = $2'}`;
  const params = admin ? [days] : [days, req.user!.id];
  try {
    const rows = (await pool.query(
      `SELECT w.id, TO_CHAR(w.record_date, 'YYYY-MM-DD') AS date, w.item_name, w.is_milk, w.quantity::float AS quantity,
              w.unit, w.stage, w.reason, w.action, w.value_amount::float AS value,
              w.recovered_amount::float AS recovered, w.notes, s.name AS samiti, u.name AS entered_by
       FROM waste_records w
       LEFT JOIN samitis s ON s.id = w.samiti_id
       LEFT JOIN users u ON u.id = w.entered_by
       ${where} ORDER BY w.record_date DESC, w.id DESC`, params)).rows;

    const lost = (r: any) => r.value - r.recovered;
    const money = (n: number) => Number(n.toFixed(2));
    const group = (key: (r: any) => string | null, label: (k: string) => string = k => k) => {
      const m = new Map<string, { count: number; lost: number }>();
      rows.forEach(r => {
        const k = key(r);
        if (k === null) return;
        const g = m.get(k) ?? { count: 0, lost: 0 };
        g.count++; g.lost += lost(r); m.set(k, g);
      });
      return [...m].map(([k, g]) => ({ key: k, name: label(k), count: g.count, lost: money(g.lost) }))
        .sort((a, b) => b.lost - a.lost);
    };
    const byReason = group(r => r.reason, k => REASONS[k]?.label ?? k);
    res.json({
      totals: {
        count: rows.length,
        value: money(rows.reduce((s, r) => s + r.value, 0)),
        recovered: money(rows.reduce((s, r) => s + r.recovered, 0)),
        lost: money(rows.reduce((s, r) => s + lost(r), 0)),
        milkLitres: money(rows.reduce((s, r) => s + (r.is_milk ? r.quantity : 0), 0)),
      },
      byReason,
      byStage: group(r => r.stage, k => STAGES[k] ?? k),
      byItem: group(r => r.item_name),
      byAction: group(r => r.action, k => ACTIONS[k]?.label ?? k),
      treatment: Object.entries(ACTIONS).map(([key, a]) => {
        const mine = rows.filter(r => r.action === key);
        return {
          key, name: a.label, steps: a.steps, count: mine.length,
          litres: money(mine.reduce((s, r) => s + (r.is_milk ? r.quantity : 0), 0)),
          packs: money(mine.reduce((s, r) => s + (r.is_milk ? 0 : r.quantity), 0)),
        };
      }).filter(a => a.count),
      bySamiti: group(r => r.samiti),
      prevent: byReason.slice(0, 3).map(g => ({ reason: g.name, tip: REASONS[g.key]?.prevent ?? '' })),
      records: rows.map(r => ({
        ...r, stage: STAGES[r.stage] ?? r.stage, reason: REASONS[r.reason]?.label ?? r.reason,
        action: ACTIONS[r.action]?.label ?? r.action,
      })),
    });
  } catch (error) {
    console.error('Waste report error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// The value is worked out here from the product price or milk rate, not taken from the browser
router.post('/', async (req: AuthRequest, res: Response) => {
  const rule = RULES[req.user!.role];
  const { product_id, date, stage, reason, action, samiti_id, notes } = req.body ?? {};
  const batch = Number(req.body?.batch_id) || null;
  const quantity = Number(req.body?.quantity);
  const recovered = Number(req.body?.recovered || 0);
  const isMilk = !product_id;
  const fail = (error: string, code = 400) => { res.status(code).json({ error }); };

  if (isMilk ? !rule.milk : !rule.products) return fail('You cannot record this item.', 403);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) return fail('Enter a quantity above 0.');
  if (!rule.stages.includes(stage)) return fail('Choose where it happened.');
  const why = Object.prototype.hasOwnProperty.call(REASONS, reason) ? REASONS[reason] : undefined;
  const allowed = why && (isMilk ? why.milk : why.product);
  if (!allowed) return fail('Choose why it happened.');
  if (!allowed.includes(action)) return fail('That cannot be done with this item for safety reasons.');
  if (!Number.isFinite(recovered) || recovered < 0) return fail('Enter the amount got back, or leave it empty.');
  if (recovered > 0 && !ACTIONS[action].recovers) return fail('No money can be got back with this action.');
  if (date && !(/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).toJSON()?.startsWith(date))) {
    return fail('Choose a date.');
  }

  // Expired stock sent for treatment from the plan page names the batch it came from
  if (batch && req.user!.role !== 'admin') return fail('Only the admin can clear a batch.', 403);

  try {
    const day = (await pool.query(
      `SELECT COALESCE($1::date, ${today}) BETWEEN ${today} - 60 AND ${today} AS ok,
              TO_CHAR(COALESCE($1::date, ${today}), 'YYYY-MM-DD') AS d`, [date || null])).rows[0];
    if (!day.ok) return fail('The date must be within the last 60 days.');

    let name = 'Raw milk', unit = 'L', price = 0;
    if (isMilk) price = await milkRate();
    else {
      const p = await pool.query('SELECT name, price::float AS price FROM products WHERE id = $1', [Number(product_id) || 0]);
      if (!p.rows[0]) return fail('Product not found.');
      name = p.rows[0].name; unit = 'packs'; price = p.rows[0].price;
    }
    if (batch) {
      const found = (await stock(day.d)).find(b => b.id === batch);
      if (!found || found.product_id !== Number(product_id)) return fail('Batch not found.');
      if (quantity > found.left + 0.001) return fail(`Only ${Math.floor(found.left)} packs are left in that batch.`);
    }
    const value = Number((quantity * price).toFixed(2));
    if (recovered > value) return fail(`The amount got back cannot be more than ₹${value}.`);

    const r = await pool.query(
      `INSERT INTO waste_records (record_date, product_id, item_name, is_milk, quantity, unit, stage, reason, action,
         samiti_id, value_amount, recovered_amount, notes, entered_by, batch_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id`,
      [day.d, isMilk ? null : Number(product_id), name, isMilk, quantity, unit, stage, reason, action,
        isMilk && samiti_id ? Number(samiti_id) : null, value, recovered,
        String(notes || '').trim().slice(0, 300) || null, req.user!.id, batch]);
    res.status(201).json({ id: r.rows[0].id, value });
  } catch (error: any) {
    if (error.code === '23503') return fail('Samiti not found.');
    console.error('Waste save error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

router.delete('/:id', requireRole(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const r = await pool.query('DELETE FROM waste_records WHERE id = $1', [Number(req.params.id) || 0]);
    if (!r.rowCount) { res.status(404).json({ error: 'Record not found.' }); return; }
    res.json({ message: 'Record removed' });
  } catch {
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;
