"""Daily product sales forecast.
Without real sales it SIMULATES them, so results only show that the pipeline works.
Real data: pass a CSV with columns Date,Product,Quantity (one row per product per day, no gaps).
Usage: python sales_forecast.py daily_collection.csv sales_forecast.json [real_sales.csv]"""
import sys, json
import numpy as np, pandas as pd
from forecast import build, calendar_features

# name: unit, base per day, wedding lift, Diwali lift, summer lift, Sunday lift (all assumed)
PRODUCTS = {"Milk": ("L", 1800, 0.10, 0.10, 0.00, 0.05), "Curd": ("kg", 250, 0.35, 0.10, 0.30, 0.08),
            "Paneer": ("kg", 80, 0.80, 0.40, -0.05, 0.15), "Ghee": ("kg", 30, 0.45, 0.70, -0.05, 0.05)}

def simulate(cal):
    rng = np.random.default_rng(42)
    rows = []
    for name, (_, base, wed, diw, summer, sun) in PRODUCTS.items():
        level = (1 + wed * cal.Wedding_Intensity) * (1 + diw * (cal.Festival == "Diwali"))
        level *= 1 + summer * cal.index.month.isin([4, 5, 6])
        level *= 1 + sun * (cal.index.dayofweek == 6)
        qty = base * level * rng.normal(1, 0.08, len(cal))
        rows.append(pd.DataFrame({"Date": cal.index, "Product": name, "Quantity": np.round(qty, 1)}))
    return pd.concat(rows)

def main():
    cal = pd.read_csv(sys.argv[1], parse_dates=["Date"]).set_index("Date").asfreq("D")
    real = len(sys.argv) > 3
    sales = pd.read_csv(sys.argv[3] if real else None, parse_dates=["Date"]) if real else simulate(cal)
    if not real:
        sales.to_csv("simulated_sales.csv", index=False)
    products = {}
    for name, g in sales.groupby("Product", sort=False):
        series = g.set_index("Date").Quantity.sort_index().asfreq("D")
        missing = series.index.difference(cal.index)
        if series.isna().any() or len(missing) or len(series) < 250:
            sys.exit(f"{name}: need 250+ days with no gaps, inside the season calendar's dates.")
        products[name] = {"unit": PRODUCTS.get(name, ("units",))[0],
                          **build(series, calendar_features(cal.loc[series.index]))}
        print(name, products[name]["metrics"], "best:", products[name]["best_method"])
    note = "Sales records supplied by the user." if real else \
        "SIMULATED sales, not real. Accuracy here does not show real-world performance."
    json.dump({"data_note": note, "simulated": not real, "products": products}, open(sys.argv[2], "w"), indent=1)

if __name__ == "__main__":
    main()
