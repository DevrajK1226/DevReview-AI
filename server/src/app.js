import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { logger } from './config/logger.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import health from './routes/health.js';

export function createApp({ clientUrl = 'http://localhost:5173' } = {}) {
  const app = express();

  app.use(pinoHttp({
    logger,
    genReqId: (req, res) => {
      const id = randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
  }));
  app.use(helmet());
  app.use(cors({ origin: clientUrl, credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1', health);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
