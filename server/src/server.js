import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { logger } from './config/logger.js';

try {
  const env = loadEnv();
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  logger.info('MongoDB connected');
  createApp({ clientUrl: env.CLIENT_URL }).listen(env.PORT, () => {
    logger.info(`API on http://localhost:${env.PORT}`);
  });
} catch (err) {
  logger.fatal(err.message);
  process.exit(1);
}
