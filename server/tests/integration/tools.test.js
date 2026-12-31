import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import AiArtifact from '../../src/models/AiArtifact.js';
import { TOOLS } from '../../src/services/tools.js';

const ORIGIN = 'http://localhost:5173';
const env = {
  CLIENT_URL: ORIGIN, GEMINI_MODEL: 'test-model',
  JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'r'.repeat(32),
};
const good = JSON.stringify({ explanation: 'e', code: 'c', time: 'O(n)', space: 'O(1)' });
const runTool = vi.fn().mockResolvedValue(good);
let mongo;
let token;
const app = createApp(env, { runTool });
const run = (tool, extra = {}) => request(app).post(`/api/v1/ai/${tool}`).set('Authorization', token)
  .send({ language: 'javascript', code: 'const password = "hunter2secret";', consent: true, ...extra });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const res = await request(app).post('/api/v1/auth/register').set('Origin', ORIGIN)
    .send({ name: 'Test', email: 'tools@example.com', password: 'password123' });
  token = `Bearer ${res.body.data.accessToken}`;
}, 600_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe('developer tools', () => {
  it('runs every mode, redacts secrets and stores results', async () => {
    for (const name of Object.keys(TOOLS)) {
      expect((await run(name, { errorLog: 'token="abc123456"' })).status).toBe(201);
    }
    for (const [{ contents }] of runTool.mock.calls) {
      expect(contents).not.toMatch(/hunter2secret|abc123456/);
    }
    expect(await AiArtifact.countDocuments()).toBe(6);
  });

  it('rejects bad output, unknown tools and missing consent', async () => {
    runTool.mockResolvedValueOnce(JSON.stringify({ explanation: 'e', code: '' }));
    expect((await run('optimize')).status).toBe(502);
    expect((await run('constructor')).status).toBe(404);
    expect((await run('explain', { consent: false })).status).toBe(400);
  });
});
