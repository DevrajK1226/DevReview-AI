import { logger } from '../config/logger.js';

export function notFound(req, res) {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

// Express recognises error handlers by their four arguments.
export function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) logger.error({ err, requestId: req.id });
  res.status(status).json({
    success: false,
    error: {
      code: status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
      message: status >= 500 ? 'Something went wrong' : err.message,
    },
  });
}
