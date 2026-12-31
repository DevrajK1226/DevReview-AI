import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { logger } from './config/logger.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRouter from './routes/auth.js';
import reviewRouter from './routes/reviews.js';
import { createGenerator } from './services/gemini.js';
import health from './routes/health.js';

export function createApp(env = {}, { generate = createGenerator(env) } = {}) {
  const clientUrl = env.CLIENT_URL ?? 'http://localhost:5173';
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
  app.use(express.json({ limit: '300kb' }));

  app.use('/api/v1/auth', authRouter({ ...env, CLIENT_URL: clientUrl }));
  app.use('/api/v1/reviews', reviewRouter(env, generate));
  app.use('/api/v1', health);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
