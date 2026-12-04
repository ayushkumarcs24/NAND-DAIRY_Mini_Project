-- Stock batches with a last selling date, and per-product shelf life. Safe to run again.
ALTER TABLE products ADD COLUMN IF NOT EXISTS shelf_life_days INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS milk_per_unit DECIMAL(8, 3);

CREATE TABLE IF NOT EXISTS stock_batches (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    made_date DATE NOT NULL,
    expiry_date DATE NOT NULL,          -- last day it can be sold
    quantity DECIMAL(10, 2) NOT NULL CHECK (quantity > 0),
    notes VARCHAR(300),
    entered_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE waste_records ADD COLUMN IF NOT EXISTS batch_id INTEGER REFERENCES stock_batches(id) ON DELETE SET NULL;
