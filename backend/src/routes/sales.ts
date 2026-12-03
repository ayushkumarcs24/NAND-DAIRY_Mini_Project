import express, { Response } from 'express';
import { pool } from '../db/pool';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';

const router = express.Router();
router.use(authenticateToken);
router.use(requireRole(['admin']));

// GET /api/sales?days=30 — report built from the real orders in this database.
// days=0 means all time.
router.get('/', async (req: AuthRequest, res: Response) => {
  const days = Math.max(0, Math.min(3650, parseInt(String(req.query.days ?? '30'), 10) || 0));
  const since = days ? `AND o.created_at >= CURRENT_DATE - ${days - 1}` : '';
  const items = `FROM order_items i JOIN orders o ON o.id = i.order_id
                 JOIN products p ON p.id = i.product_id WHERE TRUE ${since}`;
  try {
    const [totals, byDay, byProduct, byCategory, byDistributor] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS orders,
                    COALESCE(SUM(o.total_amount), 0)::float AS revenue,
                    COALESCE(SUM(o.total_amount) FILTER (WHERE o.status = 'paid'), 0)::float AS paid,
                    COALESCE(SUM(o.total_amount) FILTER (WHERE o.status <> 'paid'), 0)::float AS unpaid
                  FROM orders o WHERE TRUE ${since}`),
      pool.query(`SELECT TO_CHAR(o.created_at, 'YYYY-MM-DD') AS date, COUNT(*)::int AS orders,
                    SUM(o.total_amount)::float AS revenue
                  FROM orders o WHERE TRUE ${since} GROUP BY 1 ORDER BY 1`),
      pool.query(`SELECT p.name, p.image_url, SUM(i.quantity)::float AS quantity,
                    SUM(i.subtotal)::float AS revenue
                  ${items} GROUP BY p.id, p.name, p.image_url ORDER BY revenue DESC`),
      pool.query(`SELECT COALESCE(p.category, 'Other') AS name, SUM(i.subtotal)::float AS revenue
                  ${items} GROUP BY 1 ORDER BY revenue DESC`),
      pool.query(`SELECT u.name, COUNT(*)::int AS orders, SUM(o.total_amount)::float AS revenue,
                    COALESCE(SUM(o.total_amount) FILTER (WHERE o.status <> 'paid'), 0)::float AS unpaid
                  FROM orders o JOIN users u ON u.id = o.distributor_id WHERE TRUE ${since}
                  GROUP BY u.id, u.name ORDER BY revenue DESC`),
    ]);
    res.json({
      totals: totals.rows[0], byDay: byDay.rows, byProduct: byProduct.rows,
      byCategory: byCategory.rows, byDistributor: byDistributor.rows,
    });
  } catch (error) {
    console.error('Sales report error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;
