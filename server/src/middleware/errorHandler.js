import { logger } from '../config/logger.js';

export function notFound(req, res) {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

export const httpError = (status, code, message) =>
  Object.assign(new Error(message), { status, code, expose: true });

// Express recognises error handlers by their four arguments.
export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let code = err.expose && typeof err.code === 'string' ? err.code : 'BAD_REQUEST';
  let message = err.message;

  if (err.name === 'ZodError') {
    [status, code, message] = [400, 'VALIDATION_ERROR', err.issues[0].message];
  } else if (err.code === 11000) {
    [status, code, message] = [409, 'EMAIL_TAKEN', 'That email is already registered'];
  }
  if (status >= 500) {
    logger.error({ err, requestId: req.id });
    if (!err.expose) [code, message] = ['INTERNAL_ERROR', 'Something went wrong'];
  }
  res.status(status).json({ success: false, error: { code, message } });
}
