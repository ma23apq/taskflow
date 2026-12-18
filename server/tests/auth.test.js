const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, registerUser } = require('./helpers');

describe('Auth API', () => {
  it('registers a user and returns a token without the password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@test.dev', password: 'password123' });
    assert.equal(res.status, 201);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(res.body.user.name, 'Ada');
    assert.equal(res.body.user.email, 'ada@test.dev');
    assert.equal(res.body.user.password, undefined);
  });

  it('rejects duplicate emails', async () => {
    await registerUser({ email: 'dup@test.dev' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dup', email: 'dup@test.dev', password: 'password123' });
    assert.equal(res.status, 409);
  });

  it('validates input', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad', password: '1' });
    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.length > 0);
  });

  it('logs in with correct credentials only', async () => {
    await registerUser({ email: 'login@test.dev' });
    const ok = await request(app).post('/api/auth/login').send({ email: 'login@test.dev', password: 'password123' });
    assert.equal(ok.status, 200);
    const bad = await request(app).post('/api/auth/login').send({ email: 'login@test.dev', password: 'wrong-pass' });
    assert.equal(bad.status, 401);
  });

  it('returns the current user from /me and protects it', async () => {
    const { auth, user } = await registerUser();
    const me = await request(app).get('/api/auth/me').set(auth);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, user.email);
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
  });
});
