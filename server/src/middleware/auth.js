import Session from '../models/Session.js';
import { verifyToken } from '../services/tokens.js';
import { httpError } from './errorHandler.js';

export const requireAuth = (env) => async (req, res, next) => {
  const [type, token] = (req.headers.authorization || '').split(' ');
  const claims = type === 'Bearer' && verifyToken(token, env.JWT_ACCESS_SECRET);
  // Checking the session makes logout take effect immediately.
  const active = claims && await Session.exists({ _id: claims.sid, userId: claims.sub, revokedAt: null });
  if (!active) throw httpError(401, 'UNAUTHORIZED', 'Please log in');
  req.userId = claims.sub;
  next();
};

// CSRF defence: cookie-based routes only accept requests from our own client.
export const requireOrigin = (env) => (req, res, next) => {
  if (req.method !== 'GET' && req.headers.origin !== env.CLIENT_URL) {
    throw httpError(403, 'BAD_ORIGIN', 'Origin not allowed');
  }
  next();
};
