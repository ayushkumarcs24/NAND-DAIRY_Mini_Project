# Nand Dairy: website version

Copied from the phone app. The original `NAND DAIRY` folder is not changed.

**Data:** adapted from another dairy, with illustrative Samastipur (Bihar) samiti names. See `ml/DATA_NOTE.md`.

## What is in the website
- A separate sign-in for each role: `/login?role=admin`, `milk-entry`, `fat-snf`, `report`, `distributor`.
  The admin creates the accounts under Staff.
- 44 Anmol products with photos, distributor rate and MRP (`backend/data/products.json`).
  Rates: rate chart dated 30-11-2026; the 500 ml and 150 ml milk come from the 25-05-2026 price lists.
- Vehicles with name, registration number and driver (admin edits them under Vehicles).
- Admin only: milk quantity, milk price and product sales forecasts, and a sales report from real orders.
- The server adds the new database columns and any missing products when it starts. It does not delete data.

## Run on your Mac (needs Node 18+ and PostgreSQL)
Backend:

    cd backend
    npm install
    cp .env.example .env      # fill in values; use a NEW database; DB_SSL=false for a local one
    npm run migrate
    npm run seed              # admin mobile 9999999999, password = ADMIN_PASSWORD
    npm run import-data
    npm run dev

Website:

    cd NandDairy
    npm install
    cp .env.example .env
    npx expo start --web

## Put it online
1. Database: create a new free Postgres database (for example on Neon). Run migrate, seed and import-data against it.
2. Backend: a web service on Render, root folder `backend`, build `npm install && npm run build`, start `npm start`.
   Set DB_URL, DB_SSL=true and JWT_SECRET.
3. Website: a Vercel project, root folder `NandDairy`, with EXPO_PUBLIC_API_URL=https://YOUR-BACKEND/api.

Do not use the phone app's database or backend for this website.

## Rebuild the forecast

    pip install -r ml/requirements.txt
    python ml/forecast.py ml/daily_collection.csv backend/data/forecast.json data/samiti_shift_entries.csv backend/data/price_forecast.json

## Sales forecast
The product sales shown are SIMULATED. Say so in the report and PPT. To use real sales,
make a CSV with columns Date,Product,Quantity (250+ days, no gaps, within the season calendar), then:

    cd ml
    python sales_forecast.py daily_collection.csv ../backend/data/sales_forecast.json my_sales.csv
