import { randomBytes } from 'node:crypto';
import cookieParser from 'cookie-parser';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from '../config/logger.js';
import { requireAuth } from '../middleware/auth.js';
import Integration from '../models/Integration.js';
import { encrypt } from '../services/crypto.js';
import { verifyToken } from '../services/tokens.js';

export default function githubRouter(env, github, fetchImpl = fetch) {
  const router = Router();
  const auth = requireAuth(env);
  const production = env.NODE_ENV === 'production';
  const cookie = { httpOnly: true, secure: production, sameSite: production ? 'none' : 'lax', path: '/api/v1/auth/github' };
  const stateKey = () => `${env.JWT_REFRESH_SECRET}:github-state`;

  router.get('/auth/github', auth, (req, res) => {
    const state = randomBytes(24).toString('hex');
    // The cookie ties this OAuth round trip to one browser and one DevReview user.
    res.cookie('githubState', jwt.sign({ sub: req.userId, state }, stateKey(), { expiresIn: '10m' }), { ...cookie, maxAge: 600000 });
    // No scope requested: read-only access to public data.
    const query = new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, redirect_uri: env.GITHUB_CALLBACK_URL, state });
    res.json({ success: true, data: { url: `https://github.com/login/oauth/authorize?${query}` } });
  });

  router.get('/auth/github/callback', cookieParser(), async (req, res) => {
    const done = (status) => res.redirect(`${env.CLIENT_URL}/repositories?github=${status}`);
    const saved = verifyToken(req.cookies.githubState, stateKey());
    res.clearCookie('githubState', cookie);
    const { code, state } = req.query;
    if (!saved || saved.state !== state || typeof code !== 'string') return done('error');
    try {
      const response = await fetchImpl('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: env.GITHUB_CALLBACK_URL }),
        signal: AbortSignal.timeout(15_000),
      });
      const { access_token: token } = await response.json();
      if (!token) throw new Error('No access token returned');
      const profile = await github.get('/user', token);
      await Integration.findOneAndUpdate(
        { userId: saved.sub },
        { githubId: profile.id, login: profile.login, token: encrypt(token, env.ENCRYPTION_KEY) },
        { upsert: true },
      );
      return done('connected');
    } catch (err) {
      logger.warn({ reason: err.message, requestId: req.id }, 'GitHub connection failed');
      return done('error');
    }
  });

  router.get('/github/status', auth, async (req, res) => {
    const saved = await Integration.findOne({ userId: req.userId });
    res.json({ success: true, data: { login: saved?.login ?? null } });
  });
  router.delete('/github/disconnect', auth, async (req, res) => {
    await Integration.deleteOne({ userId: req.userId });
    res.json({ success: true, data: null });
  });
  router.get('/github/repositories', auth, async (req, res) => {
    res.json({ success: true, data: await github.repositories(req.userId) });
  });
  router.get('/github/repositories/:repo/tree', auth, async (req, res) => {
    res.json({ success: true, data: await github.tree(req.userId, req.params.repo) });
  });
  router.get('/github/repositories/:repo/file', auth, async (req, res) => {
    const { path = '', sha = '' } = req.query;
    res.json({ success: true, data: await github.file(req.userId, req.params.repo, String(path), String(sha)) });
  });

  return router;
}
