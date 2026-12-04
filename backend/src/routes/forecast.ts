import express, { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { demand, products, supply, today } from '../lib/data';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';

const router = express.Router();
router.use(authenticateToken);
router.use(requireRole(['admin']));   // predictions are for the admin only

// Worked out now from the milk entries and orders in the database
router.get('/live', async (_req: AuthRequest, res: Response) => {
  try {
    const day = await today();
    const list = await products();
    const [s, d] = await Promise.all([supply(day), demand(day, list)]);
    res.json({
      today: day, milk: s.milk, price: s.price, demand: d.model, leftOut: s.leftOut, orderDays: d.span,
      products: list.filter(p => d.rate.get(p.id)).map(p => ({
        name: p.name, perDay: Number(d.rate.get(p.id)!.toFixed(1)), week: Math.round(d.rate.get(p.id)! * 7),
        milk: Math.round(d.rate.get(p.id)! * 7 * p.milk),
      })).sort((a, b) => b.milk - a.milk),
    });
  } catch (error) {
    console.error('Live forecast error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// Research models: output of ml/forecast.py and ml/sales_forecast.py
const serve = (name: string) => (_req: AuthRequest, res: Response) => {
  try {
    const file = path.join(process.cwd(), 'data', name);
    res.json(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch {
    res.status(404).json({ error: 'Forecast not generated yet.' });
  }
};

router.get('/', serve('forecast.json'));
router.get('/sales', serve('sales_forecast.json'));
router.get('/price', serve('price_forecast.json'));

export default router;
