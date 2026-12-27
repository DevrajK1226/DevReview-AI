import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';

const app = createApp();

describe('foundation', () => {
  it('GET /health returns 200 and a request id', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('GET /ready returns 503 without a database', async () => {
    const res = await request(app).get('/api/v1/ready');
    expect(res.status).toBe(503);
  });

  it('unknown routes use the error format', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects a missing MONGODB_URI', () => {
    expect(() => loadEnv({})).toThrow(/MONGODB_URI/);
  });
});
