"""SARIMAX and SARIMAX + XGBoost on the records in the app's database.

Forecasts milk collection, milk price and product demand (as litres of milk) and saves
the results in the model_forecasts table, which the website reads.
Run again after new records:   python ml/live_forecast.py
The database address is read from DB_URL, or from backend/.env.
"""
import json, os, sys, warnings
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import re
import numpy as np, pandas as pd, psycopg2
from statsmodels.tsa.statespace.sarimax import SARIMAX
from xgboost import XGBRegressor
warnings.filterwarnings("ignore")

ROOT = Path(__file__).resolve().parent.parent
AHEAD = 30          # days forecast beyond the last record
ORDERS = [(1, 0, 1), (1, 1, 1), (2, 1, 1)]
TODAY = datetime.now(timezone(timedelta(hours=5, minutes=30))).date()

def db_url():
    if os.environ.get("DB_URL"):
        return os.environ["DB_URL"]
    for line in (ROOT / "backend" / ".env").read_text().splitlines():
        if line.startswith("DB_URL="):
            return line.split("=", 1)[1].strip().strip("\"'")
    sys.exit("DB_URL not found. Put it in backend/.env.")

def query(db, sql, args=()):
    with db.cursor() as c:
        c.execute(sql, args)
        return c.fetchall()

# ---- The same daily series the website uses (see backend/src/lib/data.ts) ----

def collection(db):
    rows = query(db, """
        SELECT m.entry_date, SUM(m.milk_quantity_liters)::float, COUNT(*),
               (SUM(f.total_amount) / NULLIF(SUM(m.milk_quantity_liters) FILTER (WHERE f.id IS NOT NULL), 0))::float
        FROM milk_entries m LEFT JOIN fat_snf_entries f ON f.milk_entry_id = m.id
        WHERE m.entry_date < %s GROUP BY m.entry_date ORDER BY m.entry_date""", (TODAY,))
    if not rows:
        return {}, {}
    counts = sorted(r[2] for r in rows[-60:])
    full = [r for r in rows if r[2] >= counts[len(counts) // 2] * 0.7]   # leave out half-entered days
    return {r[0]: r[1] for r in full}, {r[0]: r[3] for r in full if r[3]}

# litres of raw milk per kg or litre of product (same estimates as the website)
FACTORS = [("ghee", 20), ("paneer", 6), ("khowa", 5), ("peda", 3.5), ("rabri", 3), ("cham|raskadam", 2.5),
           ("rasogulla|gulab", 1.2), ("lassi", 0.7), ("dahi", 1), ("milk", 1)]

def milk_per_pack(name, unit, category, own):
    if own is not None:
        return own
    factor = next((f for p, f in FACTORS if re.search(p, name, re.I)), None)
    if factor is None:
        factor = next((f for p, f in FACTORS if re.search(p, f"{name} {category or ''}", re.I)), 1)
    pattern = r"([\d.]+)\s*(kg|g|ml|l|pcs)\b"
    m = re.search(pattern, unit or "", re.I) or re.search(pattern, name, re.I)
    if not m:
        size = 0.1 if re.search("cup", unit or "", re.I) else 1
    else:
        n, u = float(m[1]), m[2].lower()
        size = n / 1000 if u in ("g", "ml") else n * 0.04 if u == "pcs" else n
    return round(factor * size, 3)

def order_litres(db):
    milk = {i: milk_per_pack(n, u, c, own) for i, n, u, c, own in
            query(db, "SELECT id, name, unit, category, milk_per_unit::float FROM products")}
    rows = query(db, """
        SELECT (o.created_at + INTERVAL '5 hours 30 minutes')::date, i.product_id, SUM(i.quantity)::float
        FROM order_items i JOIN orders o ON o.id = i.order_id GROUP BY 1, 2 ORDER BY 1""")
    past = [r for r in rows if r[0] < TODAY]
    if not past:
        return {}
    out = {past[0][0] + timedelta(days=k): 0.0 for k in range((TODAY - past[0][0]).days)}
    for d, product, qty in past:
        out[d] += qty * milk.get(product, 0)
    return out

# ---- Models ----

def calendar(index):
    """Outside (exogenous) variables for SARIMAX: the time of year."""
    angle = 2 * np.pi * index.dayofyear / 365.25
    return pd.DataFrame({"sin": np.sin(angle), "cos": np.cos(angle)}, index=index)

def features(res, i):
    t = res.index[i]
    return [res.iloc[i-1], res.iloc[i-2], res.iloc[i-7], res.iloc[i-7:i].mean(), t.dayofweek, t.month]

def forecast(y, order, h, yearly):
    """SARIMAX on y, then XGBoost on what SARIMAX got wrong. Returns both forecasts."""
    ahead = pd.date_range(y.index[-1] + pd.Timedelta(days=1), periods=h)
    x = calendar(y.index) if yearly else None
    fit = SARIMAX(y, exog=x, order=order, seasonal_order=(1, 0, 1, 7), trend="c" if order[1] == 0 else "n",
                  enforce_stationarity=False, enforce_invertibility=False).fit(disp=False, maxiter=200)
    base = fit.forecast(h, exog=calendar(ahead) if yearly else None).values
    res = fit.resid.iloc[min(30, len(y) // 4):]
    xgb = XGBRegressor(n_estimators=150, max_depth=2, learning_rate=0.03, subsample=0.8, random_state=42)
    xgb.fit(np.array([features(res, i) for i in range(7, len(res))]), res.values[7:])
    ext, correction = res.copy(), []
    for t in ahead:                 # later days use the model's own earlier corrections
        ext.loc[t] = 0.0
        c = float(xgb.predict(np.array([features(ext, len(ext) - 1)]))[0])
        ext.loc[t] = c
        correction.append(c)
    return {"SARIMAX": base, "SARIMAX + XGBoost": base + np.array(correction)}

def build(known, dp=0, fill=None):
    days = sorted(known)[-400:]
    if len(days) < 60:
        return None
    index = pd.date_range(days[0], days[-1])
    y = pd.Series([known.get(d.date(), np.nan) for d in index], index=index, dtype=float)
    real = y.notna().values
    y = y.fillna(fill) if fill is not None else y.interpolate()
    n = len(y)
    yearly = n >= 365
    # Same test as the website: the latest 8 weeks, one week at a time, using only earlier days
    test = min(56, (n - 42) // 7 * 7)

    def evaluate(order, start, end):
        guesses = {}
        for s in range(start, end, 7):
            for k, v in forecast(y.iloc[:s], order, 7, yearly).items():
                guesses.setdefault(k, []).extend(np.maximum(v, 0))
        actual, ok = y.values[start:end], real[start:end]
        metrics = {}
        for k, v in guesses.items():
            err = np.abs(actual - np.array(v))
            pos = ok & (actual > 0)
            metrics[k] = {"MAE": round(float(err[ok].mean()), dp or 1),
                          "RMSE": round(float(np.sqrt((err[ok] ** 2).mean())), dp or 1),
                          "MAPE": round(float((err[pos] / actual[pos]).mean() * 100), 2)}
        return metrics

    # Choose the SARIMAX order on the four weeks before the test period
    start = n - test
    order = ORDERS[0]
    if start - 28 >= 35:
        order = min(ORDERS, key=lambda o: evaluate(o, start - 28, start)["SARIMAX"]["RMSE"])
    metrics = evaluate(order, start, n)
    final = forecast(y, order, AHEAD, yearly)
    return {"run_date": str(TODAY), "last_data_date": str(days[-1]), "order": list(order), "test_days": test,
            "metrics": metrics,
            "future_dates": [str(days[-1] + timedelta(days=k + 1)) for k in range(AHEAD)],
            "future": {k: [round(float(max(v, 0)), dp) for v in values] for k, values in final.items()}}

def main():
    db = psycopg2.connect(db_url())
    with db, db.cursor() as c:
        c.execute((ROOT / "backend/src/db/migrations/008_model_forecasts.sql").read_text())
    milk, price = collection(db)
    for name, known, options in (("milk", milk, {}), ("price", price, {"dp": 2}), ("demand", order_litres(db), {"fill": 0})):
        print(f"Working on {name} ...", flush=True)
        result = build(known, **options)
        if result is None:
            print(f"  skipped: at least 60 days of records are needed")
            continue
        with db, db.cursor() as c:
            c.execute("""INSERT INTO model_forecasts (series, result) VALUES (%s, %s)
                         ON CONFLICT (series) DO UPDATE SET result = EXCLUDED.result, created_at = CURRENT_TIMESTAMP""",
                      (name, json.dumps(result)))
        for k, m in result["metrics"].items():
            print(f"  {k}: MAE {m['MAE']}, RMSE {m['RMSE']}, MAPE {m['MAPE']}%")
    db.close()
    print("Done. Refresh the website.")

if __name__ == "__main__":
    main()
