import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { requireAuth, requireOrigin } from '../middleware/auth.js';
import { httpError } from '../middleware/errorHandler.js';
import Session from '../models/Session.js';
import User from '../models/User.js';
import { hashToken, issueTokens, verifyToken } from '../services/tokens.js';
import { loginSchema, registerSchema } from '../validators/auth.js';

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });
// Compared against when the email is unknown, so both failures take similar time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

export default function authRouter(env) {
  const router = Router();
  const production = env.NODE_ENV === 'production';
  const cookie = {
    httpOnly: true,
    secure: production,
    sameSite: production ? 'none' : 'lax', // Vercel and Render are different sites
    path: '/api/v1/auth',
  };
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many attempts, try later' } },
  });

  const send = (res, status, user, tokens) => {
    res.cookie('refreshToken', tokens.refreshToken, { ...cookie, expires: tokens.expiresAt });
    res.status(status).json({
      success: true,
      data: { user: publicUser(user), accessToken: tokens.accessToken },
    });
  };

  const startSession = async (res, status, user) => {
    const _id = new mongoose.Types.ObjectId();
    const tokens = issueTokens(env, user.id, _id);
    await Session.create({
      _id, userId: user.id, expiresAt: tokens.expiresAt, refreshTokenHash: hashToken(tokens.refreshToken),
    });
    send(res, status, user, tokens);
  };

  router.use(cookieParser(), requireOrigin(env));

  router.post('/register', limiter, async (req, res) => {
    const { name, email, password } = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash });
    await startSession(res, 201, user);
  });

  router.post('/login', limiter, async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw httpError(401, 'INVALID_CREDENTIALS', 'Wrong email or password');
    await startSession(res, 200, user);
  });

  router.post('/refresh', async (req, res) => {
    const old = req.cookies.refreshToken;
    const claims = old && verifyToken(old, env.JWT_REFRESH_SECRET);
    if (!claims) throw httpError(401, 'UNAUTHORIZED', 'Please log in');

    const tokens = issueTokens(env, claims.sub, claims.sid);
    // Atomic swap: only the current token can be exchanged, and only once.
    const session = await Session.findOneAndUpdate(
      { _id: claims.sid, userId: claims.sub, revokedAt: null, refreshTokenHash: hashToken(old) },
      { refreshTokenHash: hashToken(tokens.refreshToken), expiresAt: tokens.expiresAt },
    );
    if (!session) {
      // A reused token may have been stolen, so end the whole session.
      await Session.updateOne({ _id: claims.sid }, { revokedAt: new Date() });
      throw httpError(401, 'UNAUTHORIZED', 'Please log in');
    }
    const user = await User.findById(claims.sub);
    if (!user) throw httpError(401, 'UNAUTHORIZED', 'Please log in');
    send(res, 200, user, tokens);
  });

  router.post('/logout', async (req, res) => {
    const claims = verifyToken(req.cookies.refreshToken, env.JWT_REFRESH_SECRET);
    if (claims) await Session.updateOne({ _id: claims.sid }, { revokedAt: new Date() });
    res.clearCookie('refreshToken', cookie);
    res.json({ success: true, data: null });
  });

  router.get('/me', requireAuth(env), async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) throw httpError(401, 'UNAUTHORIZED', 'Please log in');
    res.json({ success: true, data: { user: publicUser(user) } });
  });

  return router;
}
