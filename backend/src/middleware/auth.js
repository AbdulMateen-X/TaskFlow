import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { readToken } from '../services/auth.js';
import { AppError } from '../utils/errors.js';
export const requireAuth = (config) => async (req, res, next) => {
  const payload = readToken(req.cookies[config.cookieName], config);
  if (!payload) throw new AppError(401, 'Please sign in');
  const [session, user] = await Promise.all([
    Session.findOne({ _id: payload.sid, user: payload.sub, expiresAt: { $gt: new Date() } }),
    User.findById(payload.sub).select('+authVersion')
  ]);
  if (!session || !user || session.authVersion !== user.authVersion) throw new AppError(401, 'Session expired. Please sign in again');
  req.user = user;
  req.session = session;
  next();
};

