// Stock is worked out from the batches made, the orders and the waste records, oldest first,
// so there is no separate stock number that can drift out of step.
import { pool } from '../db/pool';
import { IST_DAY } from './data';

export type Batch = { id: number; product_id: number; made: string; expiry: string; quantity: number; left: number; wasted: number };

export async function stock(day: string): Promise<Batch[]> {
  const [b, o, w] = await Promise.all([
    pool.query(`SELECT id, product_id, TO_CHAR(made_date, 'YYYY-MM-DD') AS made, TO_CHAR(expiry_date, 'YYYY-MM-DD') AS expiry,
                  quantity::float AS quantity FROM stock_batches ORDER BY expiry_date, made_date, id`),
    pool.query(`SELECT TO_CHAR(${IST_DAY('o.created_at')}, 'YYYY-MM-DD') AS d, i.product_id, SUM(i.quantity)::float AS qty
                FROM order_items i JOIN orders o ON o.id = i.order_id GROUP BY 1, 2`),
    pool.query(`SELECT TO_CHAR(record_date, 'YYYY-MM-DD') AS d, product_id, batch_id, quantity::float AS qty, stage
                FROM waste_records WHERE product_id IS NOT NULL`),
  ]);
  const batches: Batch[] = b.rows.map(r => ({ ...r, left: r.quantity, wasted: 0 }));

  // Waste tied to a batch comes off that batch
  w.rows.filter(r => r.batch_id).forEach(r => {
    const x = batches.find(v => v.id === r.batch_id);
    if (x) { x.left = Math.max(0, x.left - r.qty); x.wasted += r.qty; }
  });

  // Orders, and waste in the plant or cold store, use the batch that expires first
  const use = [...o.rows, ...w.rows.filter(r => !r.batch_id && (r.stage === 'storage' || r.stage === 'processing'))]
    .filter(r => r.d <= day).sort((x, y) => x.d.localeCompare(y.d));
  for (const u of use) {
    let need = u.qty;
    for (const x of batches) {
      if (need <= 0) break;
      if (x.product_id !== u.product_id || x.made > u.d || x.expiry < u.d) continue;
      const take = Math.min(x.left, need);
      x.left -= take; need -= take;
    }
  }
  return batches;
}
