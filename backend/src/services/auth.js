import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { User, publicUser } from '../models/User.js';
import { Session } from '../models/Session.js';
import { AppError } from '../utils/errors.js';
import { cookieOptions, createResetToken, hashToken } from '../utils/security.js';
const COST = 12;
const dummyHash = bcrypt.hashSync('taskflow-non-user-password', COST);
const tokenOptions = { algorithm: 'HS256', issuer: 'taskflow', audience: 'taskflow-web' };
export async function establishSession(user, res, config) {
  const session = await Session.create({ user: user._id, authVersion: user.authVersion, expiresAt: new Date(Date.now() + config.sessionMs) });
  const token = jwt.sign({ sid: String(session._id) }, config.secret, { ...tokenOptions, subject: String(user._id), expiresIn: config.sessionMs / 1000 });
  res.cookie(config.cookieName, token, { ...cookieOptions(config), maxAge: config.sessionMs });
  return publicUser(user);
}
export function readToken(token, config) {
  try {
    const payload = jwt.verify(token, config.secret, { algorithms: ['HS256'], issuer: tokenOptions.issuer, audience: tokenOptions.audience });
    if (typeof payload !== 'object' || !/^[a-f0-9]{24}$/i.test(payload.sub || '') || !/^[a-f0-9]{24}$/i.test(payload.sid || '')) return null;
    return payload;
  } catch { return null; }
}
export async function register(input, res, config) {
  const passwordHash = await bcrypt.hash(input.password, COST);
  const user = await User.create({ name: input.name, email: input.email, passwordHash });
  return establishSession(user, res, config);
}
export async function login(input, res, config) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash +authVersion');
  const matches = await bcrypt.compare(input.password, user?.passwordHash || dummyHash);
  if (!user || !matches || Buffer.byteLength(input.password, 'utf8') > 72) throw new AppError(401, 'Invalid email or password');
  return establishSession(user, res, config);
}
export async function logout(token, res, config) {
  const payload = readToken(token, config);
  if (payload) await Session.deleteOne({ _id: payload.sid, user: payload.sub });
  res.clearCookie(config.cookieName, cookieOptions(config));
}
export async function requestReset(email, sendReset) {
  const token = createResetToken();
  const user = await User.findOneAndUpdate({ email }, { $set: { resetHash: hashToken(token), resetExpires: new Date(Date.now() + 30 * 60 * 1000) } });
  if (user) {
    // Delivery is asynchronous and best-effort until the Phase 5 durable queue.
    setImmediate(() => Promise.resolve().then(() => sendReset(user.email, token)).catch(err => console.error('Reset delivery failed:', err.code || err.name)));
  }
}
export async function resetPassword(token, password, res, config) {
  const passwordHash = await bcrypt.hash(password, COST);
  const user = await User.findOneAndUpdate({ resetHash: hashToken(token), resetExpires: { $gt: new Date() } }, {
    $set: { passwordHash }, $unset: { resetHash: 1, resetExpires: 1 }, $inc: { authVersion: 1 }
  }, { new: true });
  if (!user) throw new AppError(400, 'Reset link is invalid or expired');
  // Version increment invalidates every older session, even before TTL cleanup.
  res.clearCookie(config.cookieName, cookieOptions(config));
}
