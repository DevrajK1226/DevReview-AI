import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { logger } from './config/logger.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRouter from './routes/auth.js';
import reviewRouter from './routes/reviews.js';
import { createGenerator, createToolRunner } from './services/gemini.js';
import aiRouter from './routes/ai.js';
import githubRouter from './routes/github.js';
import { createGithub } from './services/github.js';
import health from './routes/health.js';

export function createApp(env = {}, { generate = createGenerator(env), runTool = createToolRunner(env), fetchImpl = fetch } = {}) {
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

  const github = createGithub(env, fetchImpl);
  app.use('/api/v1', githubRouter({ ...env, CLIENT_URL: clientUrl }, github, fetchImpl));
  app.use('/api/v1/auth', authRouter({ ...env, CLIENT_URL: clientUrl }));
  app.use('/api/v1/reviews', reviewRouter(env, generate, github));
  app.use('/api/v1/ai', aiRouter(env, runTool));
  app.use('/api/v1', health);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
