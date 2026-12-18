const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

// Loads config/env.js in a fresh process with the given environment.
function loadEnv(vars) {
  const script = `const e = require(${JSON.stringify(path.join(__dirname, '../src/config/env.js'))}); console.log(JSON.stringify(e));`;
  const clean = { PATH: process.env.PATH, DOTENV_CONFIG_QUIET: 'true', ...vars };
  try {
    return { env: JSON.parse(execFileSync(process.execPath, ['-e', script], { env: clean, cwd: '/', stdio: 'pipe' }).toString().trim().split('\n').pop()) };
  } catch (err) {
    return { error: err.stderr.toString() };
  }
}

const prod = { NODE_ENV: 'production', MONGO_URI: 'mongodb+srv://x', CLIENT_URL: 'https://app.example.com', JWT_SECRET: 'a'.repeat(32) };

describe('configuration', () => {
  it('accepts a complete production config and trusts one proxy', () => {
    const { env } = loadEnv(prod);
    assert.equal(env.TRUST_PROXY, 1);
    assert.deepEqual(env.CLIENT_URLS, ['https://app.example.com']);
  });

  it('refuses to start in production with missing or weak settings', () => {
    for (const missing of ['MONGO_URI', 'CLIENT_URL', 'JWT_SECRET']) {
      const { error } = loadEnv({ ...prod, [missing]: '' });
      assert.match(error, new RegExp(missing));
    }
    assert.match(loadEnv({ ...prod, JWT_SECRET: 'short' }).error, /at least 32 characters/);
  });

  it('normalizes frontend origins', () => {
    const { env } = loadEnv({ ...prod, CLIENT_URL: 'https://a.example.com/, https://b.example.com//' });
    assert.deepEqual(env.CLIENT_URLS, ['https://a.example.com', 'https://b.example.com']);
  });

  it('uses safe development defaults', () => {
    const { env } = loadEnv({});
    assert.equal(env.TRUST_PROXY, 0);
    assert.deepEqual(env.CLIENT_URLS, ['http://localhost:5173']);
  });
});
