import test from 'node:test';
import assert from 'node:assert/strict';
import { createResetToken, hashToken, normalizeEmail, isValidPassword, cookieOptions, validateMutation } from '../src/utils/security.js';
import { loadConfig } from '../src/config/env.js';
const env = { JWT_SECRET: 'a'.repeat(64), MONGODB_URI: 'mongodb://localhost:27017/taskflow', APP_ORIGIN: 'http://localhost:5173' };
test('normalizes email without changing internal characters', () => assert.equal(normalizeEmail('  Person+work@Example.COM '), 'person+work@example.com'));
test('reset tokens are random, hex and hashed deterministically', () => {
  const a = createResetToken(), b = createResetToken(); assert.match(a, /^[a-f0-9]{64}$/); assert.notEqual(a, b); assert.notEqual(hashToken(a), a); assert.equal(hashToken(a), hashToken(a)); assert.notEqual(hashToken(a), hashToken(b));
});
test('password enforces minimum length and bcrypt byte limit', () => {
  assert.equal(isValidPassword('too-short'), false); assert.equal(isValidPassword('a'.repeat(12)), true); assert.equal(isValidPassword('a'.repeat(72)), true); assert.equal(isValidPassword('a'.repeat(73)), false); assert.equal(isValidPassword('é'.repeat(37)), false);
});
test('rejects cross-origin mutations and non-JSON form posts', () => {
  const request = { method: 'POST', expectedOrigin: env.APP_ORIGIN, origin: env.APP_ORIGIN, contentType: 'application/json; charset=utf-8' };
  assert.equal(validateMutation(request), null); assert.equal(validateMutation({ ...request, origin: 'https://evil.example' }).status, 403); assert.equal(validateMutation({ ...request, origin: 'null' }).status, 403); assert.equal(validateMutation({ ...request, contentType: 'text/plain' }).status, 415); assert.equal(validateMutation({ ...request, contentType: 'application/x-www-form-urlencoded' }).status, 415); assert.equal(validateMutation({ method: 'GET' }), null);
});
test('session cookies are HttpOnly, SameSite and secure in production', () => {
  assert.deepEqual(cookieOptions({ production: true }), { httpOnly: true, secure: true, sameSite: 'lax', path: '/' }); assert.equal(cookieOptions({ production: false }).secure, false);
});
test('config rejects placeholder secret and invalid origin', () => {
  assert.throws(() => loadConfig({ ...env, JWT_SECRET: 'replace-with-a-random-secret-at-least-32-characters' })); assert.throws(() => loadConfig({ ...env, APP_ORIGIN: 'http://localhost:5173/some-path' })); assert.throws(() => loadConfig({ ...env, SESSION_HOURS: '0' })); assert.equal(loadConfig(env).port, 4000);
});
test('production config enforces HTTPS, SMTP and no reset-token logging', () => {
  assert.throws(() => loadConfig({ ...env, NODE_ENV: 'production' })); const prod = { ...env, NODE_ENV: 'production', APP_ORIGIN: 'https://taskflow.example', SMTP_HOST: 'smtp.example', MAIL_FROM: 'admin@example.com' }; assert.throws(() => loadConfig({ ...prod, DEV_RESET_LOG: 'true' })); assert.equal(loadConfig(prod).cookieName, '__Host-taskflow_session');
});
