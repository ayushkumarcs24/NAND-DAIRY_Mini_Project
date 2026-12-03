"""Adapt another dairy's collection data for the Nand Dairy project.
The output is ADAPTED data, not Nand Dairy's own records.
Usage: python adapt_data.py milk_collection_clean.csv season_calendar.csv out_dir"""
import sys, os
import pandas as pd
clean, season, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
# Illustrative locations in Samastipur district, Bihar
names = ["Samastipur","Kalyanpur","Warisnagar","Khanpur","Pusa","Tajpur","Morwa",
         "Patori","Mohanpur","Mohiuddinagar","Vidyapati Nagar","Dalsinghsarai","Ujiarpur","Bibhutipur","Rosera",
         "Shivajinagar","Singhia","Hasanpur","Bithan","Sarairanjan"]
villages = {f"MCC{i+1:02d}": n for i, n in enumerate(names)}
d = pd.read_csv(clean)
d["Village"] = d.Centre_Code.map(villages)
assert d.Village.notna().all()
d["Dairy_Union"], d["State"], d["District"] = "Nand Dairy", "Bihar", "Samastipur"

# The app stores one entry per samiti, date and shift (accepted milk only)
a = d[d.Status == "Accepted"].copy()
a["fq"], a["sq"] = a.Fat_Pct * a.Quantity_L, a.SNF_Pct * a.Quantity_L
g = a.groupby(["Date", "Shift", "Centre_Code", "Village"], as_index=False)[["Quantity_L","fq","sq","Amount_Rs"]].sum()
g["Fat_Pct"] = (g.fq / g.Quantity_L).round(2)
g["SNF_Pct"] = (g.sq / g.Quantity_L).round(2)
g["Rate_per_L"] = (g.Amount_Rs / g.Quantity_L).round(2)
g[["Quantity_L","Amount_Rs"]] = g[["Quantity_L","Amount_Rs"]].round(2)
g.drop(columns=["fq","sq"]).to_csv(f"{out}/samiti_shift_entries.csv", index=False)

cal = pd.read_csv(season)
day = a.groupby("Date", as_index=False).Quantity_L.sum().round(2).merge(cal, on="Date", how="left")
day.to_csv(f"{out}/daily_collection.csv", index=False)
pd.DataFrame({"Centre_Code": villages.keys(), "Samiti": villages.values(), "District": "Samastipur",
              "State": "Bihar"}).to_csv(f"{out}/samitis.csv", index=False)
d.to_csv(f"{out}/farmer_level_adapted.csv.gz", index=False)
print("farmer rows", len(d), "| samiti-shift rows", len(g), "| days", len(day))
print("date gaps:", len(pd.date_range(day.Date.min(), day.Date.max())) - len(day))
print(day.Quantity_L.describe())
