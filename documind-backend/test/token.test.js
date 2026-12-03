const test = require('node:test');
const assert = require('node:assert/strict');

process.env.AUTH_SECRET = 'test-secret-that-is-long-enough-for-hmac-authentication';

const { signToken, verifyToken } = require('../src/utils/token');

test('signed tokens verify and retain the subject', () => {
  const token = signToken({ _id: '507f1f77bcf86cd799439011', email: 'person@example.com' });
  const claims = verifyToken(token);
  assert.equal(claims.sub, '507f1f77bcf86cd799439011');
  assert.equal(claims.email, 'person@example.com');
});

test('tampered tokens are rejected', () => {
  const token = signToken({ _id: '507f1f77bcf86cd799439011', email: 'person@example.com' });
  const [header, payload, signature] = token.split('.');
  const altered = (signature.startsWith('a') ? 'b' : 'a') + signature.slice(1);
  assert.throws(() => verifyToken([header, payload, altered].join('.')));
});

test('expired tokens are rejected', () => {
  const crypto = require('node:crypto');
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: 'user-id', exp: Math.floor(Date.now() / 1000) - 1 })).toString('base64url');
  const input = header + '.' + payload;
  const signature = crypto.createHmac('sha256', process.env.AUTH_SECRET).update(input).digest('base64url');
  assert.throws(() => verifyToken(input + '.' + signature), /expired/i);
});

test('short authentication secrets are rejected', () => {
  const token = signToken({ _id: '507f1f77bcf86cd799439011', email: 'person@example.com' });
  process.env.AUTH_SECRET = 'too-short';
  assert.throws(() => verifyToken(token), /32 characters/i);
});
