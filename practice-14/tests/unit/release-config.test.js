import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const env = { DATABASE_URL: 'postgresql://example' };
test('API_HOST читается и проверяется', () => {
  assert.equal(readConfig({ ...env, API_HOST: '0.0.0.0' }).host, '0.0.0.0');
  assert.throws(() => readConfig({ ...env, API_HOST: '   ' }), /API_HOST/);
});
test('безопасные значения конфигурации по умолчанию', () => {
  const c = readConfig(env);
  assert.equal(c.host, '127.0.0.1');
  assert.equal(c.environment, 'development');
  assert.equal(c.logLevel, 'info');
  assert.equal(c.releaseVersion, '0.0.0-local');
});
test('недопустимые параметры релиза отклоняются', () => {
  for (const [key, value] of [
    ['NODE_ENV', 'beta'],
    ['LOG_LEVEL', 'verbose'],
    ['RELEASE_VERSION', 'v 1'],
  ]) {
    assert.throws(() => readConfig({ ...env, [key]: value }), new RegExp(key));
  }
});
test('production запрещает учебный reset', () => {
  assert.throws(
    () => readConfig({ ...env, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'true' }),
    /ENABLE_DEBUG_RESET/,
  );
  assert.equal(readConfig({ ...env, NODE_ENV: 'production' }).enableDebugReset, false);
});
