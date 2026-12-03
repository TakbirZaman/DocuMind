const crypto = require('crypto');

const TOKEN_TTL_SECONDS = 60 * 60 * 12;

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('AUTH_SECRET must be configured with at least 32 characters.');
  }
  return secret;
}

function signToken(user) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    sub: user._id.toString(),
    email: user.email,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  })).toString('base64url');
  const input = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', getSecret()).update(input).digest('base64url');
  return `${input}.${signature}`;
}

function verifyToken(token) {
  if (typeof token !== 'string' || token.length > 4096) throw new Error('Invalid token.');
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid token.');
  const [header, payload, signature] = parts;
  const parsedHeader = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
  if (parsedHeader.alg !== 'HS256' || parsedHeader.typ !== 'JWT') throw new Error('Invalid token.');
  const input = `${header}.${payload}`;
  const expected = crypto.createHmac('sha256', getSecret()).update(input).digest();
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) throw new Error('Invalid token.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  const now = Math.floor(Date.now() / 1000);
  if (!claims.sub || !Number.isInteger(claims.exp) || claims.exp <= now) throw new Error('Token expired.');
  return claims;
}

module.exports = { signToken, verifyToken };
