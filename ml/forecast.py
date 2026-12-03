"""Daily milk collection forecast: SARIMAX + XGBoost hybrid vs simpler methods.
Method follows the hybrid idea (SARIMAX for trend/season, XGBoost on its residuals).
It is our own implementation on collection data, not a reproduction of the paper.
Usage: python forecast.py daily_collection.csv forecast.json [samiti_shift_entries.csv price_forecast.json]"""
import sys, json, warnings
import numpy as np, pandas as pd
from statsmodels.tsa.statespace.sarimax import SARIMAX
from xgboost import XGBRegressor
warnings.filterwarnings("ignore")
H, TEST, VAL = 14, 84, 84

y = X = None   # set by build()

def sarimax(end, order):
    return SARIMAX(y[:end], exog=X[:end], order=order, seasonal_order=(1, 0, 1, 7),
                   trend="c" if order[1] == 0 else "n", enforce_stationarity=False, enforce_invertibility=False).fit(disp=False, maxiter=200)

def features(res, dates, i):
    t = dates[i]
    return [res.iloc[i-1], res.iloc[i-2], res.iloc[i-7], res.iloc[i-7:i].mean(),
            t.dayofweek, t.month, X.wedding[t], X.diwali[t]]

def run(start, order):
    """Forecast y[start:start+H] using only data before `start`."""
    fit = sarimax(start, order)
    idx = y.index[start:start+H]
    base = fit.forecast(len(idx), exog=X.loc[idx]).values
    res = fit.resid.iloc[30:]
    rows = [features(res, res.index, i) for i in range(7, len(res))]
    xgb = XGBRegressor(n_estimators=150, max_depth=2, learning_rate=0.03, subsample=0.8, random_state=42)
    xgb.fit(np.array(rows), res.values[7:])
    ext, corr = res.copy(), []
    for t in idx:                      # residual lags are the model's own estimates
        ext.loc[t] = 0.0
        c = float(xgb.predict(np.array([features(ext, ext.index, len(ext)-1)]))[0])
        ext.loc[t] = c; corr.append(c)
    past = y.values[:start]
    return {"Last week repeated": np.array([past[-7 + (k % 7)] for k in range(len(idx))]),
            "7-day average": np.repeat(past[-7:].mean(), len(idx)),
            "SARIMAX": base, "SARIMAX + XGBoost": base + np.array(corr)}

def evaluate(starts, order, dp=1):
    preds, actual = {}, []
    for s in starts:
        for k, v in run(s, order).items(): preds.setdefault(k, []).extend(v)
        actual.extend(y.values[s:s+H])
    a = np.array(actual)
    m = {k: {"MAE": round(float(np.mean(np.abs(a-np.array(v)))), dp),
             "RMSE": round(float(np.sqrt(np.mean((a-np.array(v))**2))), dp),
             "MAPE": round(float(np.mean(np.abs(a-np.array(v))/a)*100), 2)} for k, v in preds.items()}
    return m, a, preds

def calendar_features(d):
    return pd.DataFrame({"wedding": d.Wedding_Intensity, "diwali": (d.Festival == "Diwali").astype(int)}, index=d.index)

def build(series, exog, dp=1):
    """Evaluate all methods on one daily series and forecast the next H days."""
    global y, X
    y, X = series.copy(), exog.copy()
    n = len(y)
    test_starts = list(range(n-TEST, n, H))
    val_starts = list(range(n-TEST-VAL, n-TEST, H))
    # pick the SARIMAX order on a validation period that comes before the test period
    scores = {o: evaluate(val_starts, o)[0]["SARIMAX"]["RMSE"] for o in [(1,0,1), (2,0,1), (1,1,1), (2,1,1)]}
    order = min(scores, key=scores.get)
    metrics, actual, preds = evaluate(test_starts, order, dp)

    # Next 14 days. The calendar file ends with the data, so assume no weddings or festival.
    fit = sarimax(n, order)
    fut = pd.date_range(y.index[-1] + pd.Timedelta(days=1), periods=H)
    for t in fut: X.loc[t] = [0.0, 0]
    y = pd.concat([y, pd.Series(np.nan, index=fut)])
    final = run(n, order)
    # `best` is the method with the lowest test RMSE
    best = min(metrics, key=lambda k: metrics[k]["RMSE"])
    r = lambda values: [round(float(v), dp) for v in values]
    return {"last_data_date": str(series.index[-1].date()), "sarimax_order": list(order),
            "test_days": TEST, "horizon_days": H, "metrics": metrics, "best_method": best,
            "assumption": "Future dates assume no wedding season or festival effect.",
            # every method is saved so the admin can compare them on screen
            "history": {"dates": [str(t.date()) for t in series.index[-180:]], "values": r(series.values[-180:])},
            "future_dates": [str(t.date()) for t in fut],
            "future": {k: r(v) for k, v in final.items()},
            "backtest": {k: r(v) for k, v in preds.items()}}

def main():
    d = pd.read_csv(sys.argv[1], parse_dates=["Date"]).set_index("Date").asfreq("D")
    out = {"data_note": "Adapted data from another dairy; not Nand Dairy's own records.",
           **build(d.Quantity_L, calendar_features(d))}
    json.dump(out, open(sys.argv[2], "w"), indent=1)
    print(pd.DataFrame(out["metrics"]).T); print("best", out["best_method"])
    if len(sys.argv) > 3:                      # milk price paid to samitis, rupees per litre
        e = pd.read_csv(sys.argv[3], parse_dates=["Date"]).groupby("Date")[["Amount_Rs", "Quantity_L"]].sum()
        price = (e.Amount_Rs / e.Quantity_L).asfreq("D")
        out = {"data_note": "Average rate paid per litre, from the adapted records; not Nand Dairy's own prices.",
               **build(price, calendar_features(d.loc[price.index]), dp=2)}
        json.dump(out, open(sys.argv[4], "w"), indent=1)
        print(pd.DataFrame(out["metrics"]).T); print("best", out["best_method"])

if __name__ == "__main__":
    main()
