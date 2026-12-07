/**
 * Staff login for the admin page.
 *
 * Prototype version: ONE shared shop password (ADMIN_PASSWORD). Logging in
 * sets a signed, HttpOnly session cookie valid for 7 days. Later this can
 * become real staff accounts without changing any admin route: they all go
 * through requireStaff().
 *
 * Without ADMIN_PASSWORD (local development) there is no login, and the admin
 * API only answers requests from this machine itself.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type Request, type RequestHandler } from 'express';
import type { SessionInfo } from '../../shared/api.ts';
import { config } from './config.ts';
import { UserFacingError } from './errors.ts';
import { rateLimit } from './rateLimit.ts';

const COOKIE = 'tumbler_staff';
const MAX_AGE_MS = 7 * 24 * 3600_000;
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

// Key that signs session cookies. Without SESSION_SECRET a random one is made
// at startup, which just means staff log in again after a restart.
const secret = config.sessionSecret || randomBytes(32).toString('hex');

const sign = (value: string) => createHmac('sha256', secret).update(value).digest('base64url');

function sameText(a: string, b: string) {
  // Compare hashes so the comparison time doesn't reveal the password length or content.
  const ha = createHmac('sha256', secret).update(a).digest();
  const hb = createHmac('sha256', secret).update(b).digest();
  return timingSafeEqual(ha, hb);
}

function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/** Cookie value: "<expiry ms>.<signature>". Nothing secret inside, it just can't be forged. */
function hasValidSession(req: Request) {
  const value = readCookie(req, COOKIE);
  if (!value) return false;
  const [expiry, sig] = value.split('.');
  if (!expiry || !sig || Number(expiry) < Date.now()) return false;
  const expected = sign(`staff:${expiry}`);
  return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

const isLocal = (req: Request) => LOOPBACK.has(req.socket.remoteAddress ?? '');

function isStaff(req: Request) {
  return config.adminPassword ? hasValidSession(req) : isLocal(req);
}

export const requireStaff: RequestHandler = (req, _res, next) => {
  if (isStaff(req)) return next();
  throw config.adminPassword
    ? new UserFacingError(401, 'Please log in.')
    : new UserFacingError(403, 'The admin page is only available on the shop computer.');
};

/** /api/auth/... : login, logout and "am I logged in?" */
export function authRoutes(): Router {
  const r = Router();

  r.get('/session', (req, res) => {
    res.json({ staff: isStaff(req), loginRequired: Boolean(config.adminPassword) } satisfies SessionInfo);
  });

  // 10 attempts per 15 minutes per visitor, against password guessing.
  r.post('/login', rateLimit({ max: 10, windowMs: 15 * 60_000 }), (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!config.adminPassword) throw new UserFacingError(400, 'Login is not enabled on this server.');
    if (!sameText(password, config.adminPassword)) throw new UserFacingError(401, 'Wrong password.');
    const expiry = String(Date.now() + MAX_AGE_MS);
    res.cookie(COOKIE, `${expiry}.${sign(`staff:${expiry}`)}`, {
      httpOnly: true, // page scripts can't read it
      sameSite: 'strict', // not sent from other websites
      secure: req.secure, // HTTPS-only when served over HTTPS (needs TRUST_PROXY behind an ingress)
      maxAge: MAX_AGE_MS,
      path: config.basePath || '/', // only sent to this app, not to other apps on the same domain
    });
    res.json({ staff: true, loginRequired: true } satisfies SessionInfo);
  });

  r.post('/logout', (_req, res) => {
    res.clearCookie(COOKIE, { path: config.basePath || '/' });
    res.json({ staff: false, loginRequired: Boolean(config.adminPassword) } satisfies SessionInfo);
  });

  return r;
}
