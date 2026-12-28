import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

const ORIGIN = 'http://localhost:5173';
const env = {
  NODE_ENV: 'test',
  CLIENT_URL: ORIGIN,
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'r'.repeat(32),
};
const asha = { name: 'Asha', email: 'asha@example.com', password: 'password123' };
const ravi = { name: 'Ravi', email: 'ravi@example.com', password: 'password456' };

let mongo;
let app;
const post = (path) => request(app).post(`/api/v1/auth/${path}`).set('Origin', ORIGIN);
const me = (token) => request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
const cookieOf = (res) => res.headers['set-cookie'][0];

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await mongoose.model('User').init(); // build the unique email index
}, 600_000); // the first run downloads MongoDB

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  app = createApp(env); // fresh rate limiter
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
});

describe('auth', () => {
  it('registers with an HttpOnly cookie and never returns the hash', async () => {
    const res = await post('register').send(asha);
    expect(res.status).toBe(201);
    expect(cookieOf(res)).toMatch(/HttpOnly/);
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects duplicate emails, weak input and wrong passwords', async () => {
    await post('register').send(asha);
    expect((await post('register').send(asha)).status).toBe(409);
    expect((await post('register').send({ ...ravi, password: 'short' })).status).toBe(400);
    expect((await post('login').send({ email: asha.email, password: 'wrongpass1' })).status).toBe(401);
    expect((await post('login').send(asha)).status).toBe(200);
  });

  it('keeps users separate', async () => {
    const a = await post('register').send(asha);
    const b = await post('register').send(ravi);
    await post('logout').set('Cookie', cookieOf(a));
    expect((await me(a.body.data.accessToken)).status).toBe(401);
    expect((await me(b.body.data.accessToken)).body.data.user.email).toBe(ravi.email);
  });

  it('rotates refresh tokens and revokes the session on reuse', async () => {
    const first = cookieOf(await post('register').send(asha));
    const second = await post('refresh').set('Cookie', first);
    expect(second.status).toBe(200);
    expect((await post('refresh').set('Cookie', first)).status).toBe(401);
    expect((await post('refresh').set('Cookie', cookieOf(second))).status).toBe(401);
  });

  it('rejects missing tokens and foreign origins', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    const res = await post('login').set('Origin', 'https://evil.example').send(asha);
    expect(res.status).toBe(403);
  });
});
