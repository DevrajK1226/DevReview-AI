import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';

const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function issueTokens(env, userId, sessionId) {
  const claims = { sub: String(userId), sid: String(sessionId) };
  return {
    accessToken: jwt.sign(claims, env.JWT_ACCESS_SECRET, { expiresIn: '15m' }),
    // jwtid makes every refresh token unique, even within the same second
    refreshToken: jwt.sign(claims, env.JWT_REFRESH_SECRET, { expiresIn: '7d', jwtid: randomUUID() }),
    expiresAt: new Date(Date.now() + REFRESH_MS),
  };
}

export function verifyToken(token, secret) {
  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}
