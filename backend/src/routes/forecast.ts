import express, { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';

const router = express.Router();
router.use(authenticateToken);
router.use(requireRole(['admin']));   // predictions are for the admin only

// Serves the output of ml/forecast.py and ml/sales_forecast.py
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
