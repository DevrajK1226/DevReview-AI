import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();
const dbUp = () => mongoose.connection.readyState === 1;

// Liveness: is the process running?
router.get('/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok', db: dbUp() ? 'connected' : 'disconnected' } });
});

// Readiness: can it serve real requests?
router.get('/ready', (req, res) => {
  res.status(dbUp() ? 200 : 503).json(
    dbUp()
      ? { success: true, data: { status: 'ready' } }
      : { success: false, error: { code: 'NOT_READY', message: 'Database unavailable' } },
  );
});

export default router;
