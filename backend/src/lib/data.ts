// Series read straight from the records entered in the app
import { pool } from '../db/pool';
import { model, addDays, daysBetween, Model } from './forecast';

export type Forecast = Model & { model_run?: string; order?: number[]; simple_best?: string };

/* Use the SARIMAX and XGBoost results saved by ml/live_forecast.py, if they were made from
   records no more than a week older than the latest ones. The simple methods stay in the
   comparison, so it is visible when one of them does better. */
async function withStudy(series: string, m: Model | null): Promise<Forecast | null> {
  if (!m) return m;
  const found = await pool.query('SELECT result FROM model_forecasts WHERE series = $1', [series])
    .catch(() => ({ rows: [] as any[] }));
  const r = found.rows[0]?.result;
  if (!r) return m;
  const age = daysBetween(r.last_data_date, m.last_data_date);
  const at = r.future_dates.indexOf(m.future_dates[0]);
  if (age < 0 || age > 7 || at < 0 || at + m.future_dates.length > r.future_dates.length) return m;
  const names = Object.keys(r.metrics);
  const best = names.reduce((a, b) => (r.metrics[b].RMSE < r.metrics[a].RMSE ? b : a));
  const simple = m.best_method;
  return {
    ...m,
    metrics: { ...r.metrics, ...m.metrics },
    future: { ...Object.fromEntries(names.map(k => [k, r.future[k].slice(at, at + m.future_dates.length)])), ...m.future },
    best_method: best,
    simple_best: m.metrics[simple].RMSE < r.metrics[best].RMSE ? simple : undefined,
    model_run: r.run_date,
    order: r.order,
  };
}

export const TODAY = `(NOW() AT TIME ZONE 'Asia/Kolkata')::date`;
export const IST_DAY = (col: string) => `((${col} + INTERVAL '5 hours 30 minutes')::date)`;
export const today = async (): Promise<string> =>
  (await pool.query(`SELECT TO_CHAR(${TODAY}, 'YYYY-MM-DD') AS d`)).rows[0].d;

// Litres of raw milk for one litre or kilogram of product, and days it can be sold for.
// These are starting estimates; the admin should set the dairy's own figures.
const DEFAULTS: [RegExp, number, number][] = [
  [/ghee/i, 20, 180], [/paneer/i, 6, 7], [/khowa/i, 5, 3], [/peda/i, 3.5, 7], [/rabri/i, 3, 3],
  [/cham|raskadam/i, 2.5, 3], [/rasogulla|gulab/i, 1.2, 90], [/lassi/i, 0.7, 5], [/dahi/i, 1, 7], [/milk/i, 1, 2],
];
function size(unit: string, name: string): number {
  const m = /([\d.]+)\s*(kg|g|ml|l|pcs)\b/i.exec(unit) || /([\d.]+)\s*(kg|g|ml|l|pcs)\b/i.exec(name);
  if (!m) return /cup/i.test(unit) ? 0.1 : 1;
  const n = Number(m[1]), u = m[2].toLowerCase();
  return u === 'g' || u === 'ml' ? n / 1000 : u === 'pcs' ? n * 0.04 : n;
}

export type Product = { id: number; name: string; unit: string; price: number; milk: number; shelf: number };
export async function products(db: { query: typeof pool.query } = pool): Promise<Product[]> {
  const r = await db.query(
    `SELECT id, name, unit, category, price::float AS price, shelf_life_days, milk_per_unit::float AS milk_per_unit
     FROM products ORDER BY id`);
  return r.rows.map(p => {
    const text = `${p.name} ${p.category ?? ''}`;
    const [, factor, shelf] = DEFAULTS.find(([re]) => re.test(p.name)) ?? DEFAULTS.find(([re]) => re.test(text)) ?? [null, 1, 3];
    return {
      id: p.id, name: p.name, unit: p.unit, price: p.price,
      milk: p.milk_per_unit ?? Number((factor * size(p.unit ?? '', p.name)).toFixed(3)),
      shelf: p.shelf_life_days ?? shelf,
    };
  });
}

/* Daily milk from the samitis. Today is left out (still being entered), and so is any
   day with far fewer entries than usual, which would look like a sudden fall. */
export async function supply(day: string) {
  const rows = (await pool.query(
    `SELECT TO_CHAR(m.entry_date, 'YYYY-MM-DD') AS d, SUM(m.milk_quantity_liters)::float AS litres, COUNT(*)::int AS n,
            (SUM(f.total_amount) / NULLIF(SUM(m.milk_quantity_liters) FILTER (WHERE f.id IS NOT NULL), 0))::float AS rate
     FROM milk_entries m LEFT JOIN fat_snf_entries f ON f.milk_entry_id = m.id
     WHERE m.entry_date < ${TODAY} GROUP BY m.entry_date ORDER BY m.entry_date`)).rows;
  const counts = rows.slice(-60).map(r => r.n).sort((a, b) => a - b);
  const usual = counts[Math.floor(counts.length / 2)] ?? 0;
  const full = rows.filter(r => r.n >= usual * 0.7);
  return {
    milk: await withStudy('milk', model(new Map(full.map(r => [r.d, r.litres])), { today: day })),
    price: await withStudy('price', model(new Map(full.filter(r => r.rate).map(r => [r.d, r.rate])), { today: day, dp: 2 })),
    leftOut: rows.length - full.length,
  };
}

/* Distributor orders: packs of each product per day, and the same in litres of milk */
export async function demand(day: string, list: Product[]) {
  const rows = (await pool.query(
    `SELECT TO_CHAR(${IST_DAY('o.created_at')}, 'YYYY-MM-DD') AS d, i.product_id AS id, SUM(i.quantity)::float AS qty
     FROM order_items i JOIN orders o ON o.id = i.order_id GROUP BY 1, 2 ORDER BY 1`)).rows;
  const past = rows.filter(r => r.d < day);
  const first: string | undefined = past[0]?.d;
  const span = first ? Math.min(28, daysBetween(first, day)) : 0;
  const from = addDays(day, -span);
  const rate = new Map<number, number>();     // average packs a day over the latest four weeks
  past.filter(r => r.d >= from).forEach(r => rate.set(r.id, (rate.get(r.id) ?? 0) + r.qty / span));

  const milkOf = new Map(list.map(p => [p.id, p.milk]));
  const litres = new Map<string, number>();
  if (first) {
    for (let d = first; d < day; d = addDays(d, 1)) litres.set(d, 0);   // no order means no demand
    past.forEach(r => litres.set(r.d, litres.get(r.d)! + r.qty * (milkOf.get(r.id) ?? 0)));
  }
  const forecast = await withStudy('demand', model(litres, { today: day }));
  // Each product's share comes from its recent orders; the total moves up or down with
  // the demand forecast for the coming week, by half at most.
  const recent = [...rate].reduce((a, [id, r]) => a + r * (milkOf.get(id) ?? 0), 0);
  if (forecast && recent > 0) {
    const next = forecast.future[forecast.best_method].slice(0, 7);
    const factor = Math.min(1.5, Math.max(0.5, next.reduce((a, v) => a + v, 0) / next.length / recent));
    rate.forEach((r, id) => rate.set(id, r * factor));
  }
  const orderedToday = new Map<number, number>(rows.filter(r => r.d === day).map(r => [r.id, r.qty]));
  return { model: forecast, rate, span, orderedToday, lastOrder: past[past.length - 1]?.d ?? null };
}
