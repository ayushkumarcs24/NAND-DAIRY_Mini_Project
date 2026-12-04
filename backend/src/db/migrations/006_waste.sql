-- Milk and milk product waste records. Safe to run again.
CREATE TABLE IF NOT EXISTS waste_records (
    id SERIAL PRIMARY KEY,
    record_date DATE NOT NULL,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    item_name VARCHAR(255) NOT NULL,
    is_milk BOOLEAN NOT NULL,
    quantity DECIMAL(10, 2) NOT NULL CHECK (quantity > 0),
    unit VARCHAR(20) NOT NULL,
    stage VARCHAR(20) NOT NULL,
    reason VARCHAR(20) NOT NULL,
    action VARCHAR(20) NOT NULL,
    samiti_id INTEGER REFERENCES samitis(id) ON DELETE SET NULL,
    value_amount DECIMAL(15, 2) NOT NULL,
    recovered_amount DECIMAL(15, 2) NOT NULL DEFAULT 0,
    notes VARCHAR(300),
    entered_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
