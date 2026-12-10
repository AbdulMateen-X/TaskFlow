import { createHash, randomBytes } from 'node:crypto';
export const normalizeEmail = (email) => email.trim().toLowerCase();
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
export const createResetToken = () => randomBytes(32).toString('hex');
export const isValidPassword = (password) => typeof password === 'string' && password.length >= 12 && Buffer.byteLength(password, 'utf8') <= 72;
export const cookieOptions = (config) => ({ httpOnly: true, secure: config.production, sameSite: 'lax', path: '/' });
export function validateMutation({ method, origin, fetchSite, contentType, expectedOrigin }) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return null;
  if (fetchSite === 'cross-site' || (origin && origin !== expectedOrigin)) return { status: 403, message: 'Request origin is not allowed' };
  if (!/^application\/json(?:\s*;|$)/i.test(contentType || '')) return { status: 415, message: 'Content-Type must be application/json' };
  return null;
}
