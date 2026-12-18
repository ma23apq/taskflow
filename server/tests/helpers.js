require('./setup');
const request = require('supertest');
const app = require('../src/app');

let counter = 0;

async function registerUser(overrides = {}) {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}-${Date.now()}@test.dev`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  return { ...res.body, auth: { Authorization: `Bearer ${res.body.token}` } };
}

module.exports = { app, request, registerUser };
