import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import Integration from '../../src/models/Integration.js';
import Review from '../../src/models/Review.js';

const ORIGIN = 'http://localhost:5173';
const env = {
  CLIENT_URL: ORIGIN, GEMINI_MODEL: 'm', GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 's',
  GITHUB_CALLBACK_URL: 'http://localhost:5000/api/v1/auth/github/callback', ENCRYPTION_KEY: '1'.repeat(64),
  JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'r'.repeat(32),
};
const SHA = 'a'.repeat(40);
const reply = (data) => ({ ok: true, status: 200, json: async () => data });
const fetchImpl = vi.fn(async (url) => {
  if (url.endsWith('access_token')) return reply({ access_token: 'gho_secret' });
  if (url.endsWith('/user')) return reply({ id: 7, login: 'dev' });
  if (url.includes('/contents/')) return reply({ type: 'file', size: 4, content: Buffer.from('run()').toString('base64') });
  return reply({ private: url.endsWith('/hidden'), owner: { id: 7 }, default_branch: 'main' });
});
const generate = async () => JSON.stringify({ summary: 's', issues: [], complexity: { time: '1', space: '1' }, suggestedCode: '' });
const app = createApp(env, { fetchImpl, generate });
let mongo;

const signUp = async (email) => {
  const res = await request(app).post('/api/v1/auth/register').set('Origin', ORIGIN)
    .send({ name: 'Test', email, password: 'password123' });
  return `Bearer ${res.body.data.accessToken}`;
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 600_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe('github', () => {
  it('connects only with a valid state and reviews an owned public file', async () => {
    const token = await signUp('gh@example.com');
    const start = await request(app).get('/api/v1/auth/github').set('Authorization', token);
    const state = new URL(start.body.data.url).searchParams.get('state');
    const callback = (value) => request(app).get(`/api/v1/auth/github/callback?code=c&state=${value}`)
      .set('Cookie', start.headers['set-cookie'][0]);

    expect((await callback('wrong')).headers.location).toContain('github=error');
    expect(await Integration.countDocuments()).toBe(0);
    expect((await callback(state)).headers.location).toContain('github=connected');
    expect((await Integration.findOne()).token.data).not.toContain('gho_secret');

    const review = (auth, repo) => request(app).post('/api/v1/reviews').set('Authorization', auth)
      .send({ consent: true, github: { repo, path: 'src/a.js', sha: SHA } });
    expect((await review(token, 'demo')).status).toBe(201);
    expect((await Review.findOne()).commitSha).toBe(SHA);
    expect((await review(token, 'hidden')).status).toBe(404);
    expect((await review(await signUp('other@example.com'), 'demo')).status).toBe(409);
    const traversal = await request(app).get(`/api/v1/github/repositories/demo/file?path=../a.js&sha=${SHA}`)
      .set('Authorization', token);
    expect(traversal.status).toBe(400);
  });
});
