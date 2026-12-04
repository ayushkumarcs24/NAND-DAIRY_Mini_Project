// Daily forecasting on whatever is in the database. Five simple methods are tried on
// recent days they have not seen, and the one with the smallest error is used.

export type Method = (train: number[], h: number) => number[];
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / (a.length || 1);

const lastWeek: Method = (y, h) => Array.from({ length: h }, (_, k) => y[y.length - 7 + (k % 7)] ?? y[y.length - 1] ?? 0);
const weekAverage: Method = (y, h) => Array(h).fill(mean(y.slice(-7)));
const monthAverage: Method = (y, h) => Array(h).fill(mean(y.slice(-28)));

// Exponential smoothing with a damped trend and a 7-day pattern (Holt-Winters, additive)
const smoothing: Method = (y, h) => {
  if (y.length < 21) return weekAverage(y, h);
  const PHI = 0.9;
  const run = (a: number, b: number, g: number) => {
    let level = mean(y.slice(0, 7));
    let trend = (mean(y.slice(7, 14)) - level) / 7;
    const season = y.slice(0, 7).map(v => v - level);
    let sse = 0;
    for (let t = 7; t < y.length; t++) {
      const s = season[t % 7];
      const guess = level + PHI * trend + s;
      if (t >= 14) sse += (y[t] - guess) ** 2;
      const old = level;
      level = a * (y[t] - s) + (1 - a) * (level + PHI * trend);
      trend = b * (level - old) + (1 - b) * PHI * trend;
      season[t % 7] = g * (y[t] - level) + (1 - g) * s;
    }
    return { sse, level, trend, season };
  };
  let best = run(0.2, 0, 0.1);
  for (const a of [0.1, 0.2, 0.35, 0.5, 0.7]) for (const b of [0, 0.02, 0.1]) for (const g of [0.05, 0.15, 0.3]) {
    const r = run(a, b, g);
    if (r.sse < best.sse) best = r;
  }
  let damp = 0;
  return Array.from({ length: h }, (_, k) => {
    damp += PHI ** (k + 1);
    return best.level + damp * best.trend + best.season[(y.length + k) % 7];
  });
};

// Regression on yesterday, the day before, the same day last week and the weekly average
const autoregression: Method = (y, h) => {
  if (y.length < 35) return weekAverage(y, h);
  const base = mean(y);
  const row = (z: number[], i: number) => [
    z[i - 1] - base, z[i - 2] - base, z[i - 7] - base, mean(z.slice(i - 7, i)) - base,
    ...[0, 1, 2, 3, 4, 5, 6].map(d => (i % 7 === d ? 1 : 0)),
  ];
  const X: number[][] = [], target: number[] = [];
  for (let i = 7; i < y.length; i++) { X.push(row(y, i)); target.push(y[i] - base); }
  const n = X[0].length;
  const A = Array.from({ length: n }, (_, r) => Array.from({ length: n + 1 }, (_, c) =>
    c === n ? X.reduce((s, x, i) => s + x[r] * target[i], 0)
      : X.reduce((s, x) => s + x[r] * x[c], 0) + (r === c ? 1 : 0)));   // small ridge penalty
  for (let p = 0; p < n; p++) {
    for (let r = p + 1; r < n; r++) {
      const f = A[r][p] / A[p][p];
      for (let c = p; c <= n; c++) A[r][c] -= f * A[p][c];
    }
  }
  const w = Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) w[r] = (A[r][n] - w.reduce((s, v, c) => s + (c > r ? A[r][c] * v : 0), 0)) / A[r][r];
  const z = [...y];
  for (let k = 0; k < h; k++) {
    const x = row(z, z.length);
    z.push(base + x.reduce((s, v, i) => s + v * w[i], 0));
  }
  return z.slice(y.length);
};

export const METHODS: Record<string, Method> = {
  'Smoothing with weekly pattern': smoothing,
  'Autoregression': autoregression,
  '7-day average': weekAverage,
  '28-day average': monthAverage,
  'Last week repeated': lastWeek,
};

export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

/* `known` holds the recorded days. Days missing between them are filled with a straight
   line (or with `fill`), and are never used to measure accuracy. */
export function model(known: Map<string, number>, opts: { dp?: number; fill?: number; today: string; ahead?: number }) {
  const { dp = 0, fill, today, ahead = 14 } = opts;
  const days = [...known.keys()].sort().slice(-400);
  if (days.length < 14) return null;
  const dates: string[] = [];
  for (let d = days[0]; d <= days[days.length - 1]; d = addDays(d, 1)) dates.push(d);
  const real = dates.map(d => known.has(d));
  const y: number[] = [];
  for (let i = 0; i < dates.length; i++) {
    if (real[i]) { y.push(known.get(dates[i])!); continue; }
    if (fill !== undefined) { y.push(fill); continue; }
    let j = i; while (!real[j]) j++;
    y.push(y[i - 1] + (known.get(dates[j])! - y[i - 1]) / (j - i + 1));
  }
  const last = dates[dates.length - 1];

  // Test: forecast a week at a time over the latest 8 weeks, using only earlier days
  const testDays = Math.min(56, Math.floor((y.length - 7) / 7) * 7);
  const backtest: Record<string, number[]> = {};
  const metrics: Record<string, { MAE: number; RMSE: number; MAPE: number }> = {};
  const round = (v: number) => Number(Math.max(0, v).toFixed(dp));
  for (const [name, method] of Object.entries(METHODS)) {
    const guesses: number[] = [];
    for (let s = y.length - testDays; s < y.length; s += 7) guesses.push(...method(y.slice(0, s), 7));
    backtest[name] = guesses.map(round);
    const errors: number[] = [], percents: number[] = [];
    guesses.forEach((g, k) => {
      const i = y.length - testDays + k;
      if (!real[i]) return;
      errors.push(Math.abs(y[i] - g));
      if (y[i] > 0) percents.push(Math.abs(y[i] - g) / y[i] * 100);
    });
    metrics[name] = {
      MAE: Number(mean(errors).toFixed(dp || 1)),
      RMSE: Number(Math.sqrt(mean(errors.map(e => e * e))).toFixed(dp || 1)),
      MAPE: Number(mean(percents).toFixed(2)),
    };
  }
  const best = Object.keys(metrics).reduce((a, b) => (metrics[b].RMSE < metrics[a].RMSE ? b : a));

  // Forecast from the last recorded day far enough to cover the next `ahead` days from today
  const gap = Math.max(0, daysBetween(last, today) - 1);
  const h = Math.min(gap, 60) + ahead;
  const futureDates = Array.from({ length: h }, (_, k) => addDays(last, k + 1)).slice(-ahead);
  const future = Object.fromEntries(Object.entries(METHODS).map(([k, f]) => [k, f(y, h).slice(-ahead).map(round)]));
  return {
    last_data_date: last, days_used: days.length, days_filled: real.filter(r => !r).length, stale_days: gap,
    test_days: testDays, metrics, best_method: best,
    history: { dates: dates.slice(-180), values: y.slice(-180).map(round) },
    future_dates: futureDates, future, backtest,
  };
}
export type Model = NonNullable<ReturnType<typeof model>>;
