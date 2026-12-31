const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { loadEnvFiles, validateDatabaseUrl } = require('../src/config/load-env.ts');

test('validates connection URL format without including it in errors', () => {
  assert.doesNotThrow(() => validateDatabaseUrl('postgresql://example:pass%23word@localhost:5432/apparel'));
  assert.throws(() => validateDatabaseUrl(undefined), /DATABASE_URL is missing/);
  assert.throws(() => validateDatabaseUrl('postgresql://example:pass'), /DATABASE_URL is not a valid PostgreSQL URL/);
  assert.throws(() => validateDatabaseUrl('postgresql://example:pass#word@localhost/apparel'), /DATABASE_URL is not a valid PostgreSQL URL/);
});

test('loads local then root values without overriding process variables', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'threadform-env-'));
  const keys = ['TF_TEST_ENV_EXISTING', 'TF_TEST_ENV_LOCAL', 'TF_TEST_ENV_ROOT'];
  try {
    process.env[keys[0]] = 'process';
    delete process.env[keys[1]];
    delete process.env[keys[2]];
    const local = path.join(dir, 'local.env');
    const root = path.join(dir, 'root.env');
    fs.writeFileSync(local, 'TF_TEST_ENV_EXISTING=local\nTF_TEST_ENV_LOCAL=local\n');
    fs.writeFileSync(root, 'TF_TEST_ENV_EXISTING=root\nTF_TEST_ENV_LOCAL=root\nTF_TEST_ENV_ROOT=root\n');
    loadEnvFiles([pathToFileURL(local), pathToFileURL(root), pathToFileURL(path.join(dir, 'missing.env'))]);
    assert.equal(process.env[keys[0]], 'process');
    assert.equal(process.env[keys[1]], 'local');
    assert.equal(process.env[keys[2]], 'root');
  } finally {
    for (const key of keys) delete process.env[key];
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
