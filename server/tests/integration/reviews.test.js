import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import Review from '../../src/models/Review.js';

const ORIGIN = 'http://localhost:5173';
const env = {
  CLIENT_URL: ORIGIN, GEMINI_MODEL: 'test-model',
  JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'r'.repeat(32),
};
const issue = {
  category: 'bug', severity: 'high', startLine: 1, endLine: 99,
  title: 'Off by one', explanation: 'e', suggestedFix: 'f',
};
const good = JSON.stringify({
  summary: 's', issues: [issue, issue, { ...issue, startLine: 50 }],
  complexity: { time: 'O(n)', space: 'O(1)' }, suggestedCode: 'x',
});
const generate = vi.fn().mockResolvedValue(good);
const app = createApp(env, { generate });
let mongo;

const signUp = async (email) => {
  const res = await request(app).post('/api/v1/auth/register').set('Origin', ORIGIN)
    .send({ name: 'Test', email, password: 'password123' });
  return `Bearer ${res.body.data.accessToken}`;
};
const submit = (token, extra = {}) => request(app).post('/api/v1/reviews').set('Authorization', token)
  .send({ language: 'javascript', code: 'const apiKey = "abcdef123456";\nrun();', consent: true, ...extra });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 600_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe('reviews', () => {
  it('redacts, validates, stores and protects a review', async () => {
    const owner = await signUp('owner@example.com');
    const res = await submit(owner);
    expect(res.status).toBe(201);
    expect(generate.mock.calls[0][0].code).not.toContain('abcdef123456');
    expect(res.body.data.issues).toHaveLength(3); // one AI (deduped, in range), one secret, one ESLint
    expect(res.body.data.issues.find((i) => i.source === 'ai').endLine).toBe(2);
    expect(res.body.data.review.score).toBe(83);

    const path = `/api/v1/reviews/${res.body.data.review._id}`;
    expect((await request(app).get(path).set('Authorization', owner)).status).toBe(200);
    const other = await signUp('other@example.com');
    expect((await request(app).get(path).set('Authorization', other)).status).toBe(404);

    generate.mockResolvedValueOnce('not json');
    const bad = await submit(owner);
    expect(bad.status).toBe(502);
    expect(bad.body.error.code).toBe('AI_ERROR');
    expect(await Review.countDocuments({ status: 'failed' })).toBe(1);

    expect((await submit(owner, { consent: false })).status).toBe(400);
  });
});
