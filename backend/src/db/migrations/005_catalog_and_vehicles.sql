-- Product catalogue details and vehicle names. Safe to run again.
ALTER TABLE products ADD COLUMN IF NOT EXISTS category VARCHAR(40);
ALTER TABLE products ADD COLUMN IF NOT EXISTS mrp DECIMAL(10, 2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_back_url TEXT;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS vehicle_name VARCHAR(80);
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS driver_name VARCHAR(80);
