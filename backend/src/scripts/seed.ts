import { pool } from '../db/pool';
import bcrypt from 'bcryptjs';

async function seed() {
  console.log('Seeding database...');
  try {
    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 8) throw new Error('Set ADMIN_PASSWORD (8+ characters) before seeding.');
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, mobile_number, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (mobile_number) DO NOTHING
       RETURNING *`,
      ['Admin User', '9999999999', passwordHash, 'admin', true]
    );
    if (result.rows.length > 0) {
        console.log('Seed successful: Created default admin user +91 9999999999 with your ADMIN_PASSWORD');
    } else {
        console.log('Seed message: Admin user already exists');
    }
  } catch (error) {
    console.error('Seeding failed:', error);
  } finally {
    await pool.end();
  }
}

seed();
