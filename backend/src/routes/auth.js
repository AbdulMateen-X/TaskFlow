import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { publicUser } from '../models/User.js';
import * as auth from '../services/auth.js';
export function authRouter(config, sendReset) {
  const router = Router();
  const limit = (max, minutes) => rateLimit({ windowMs: minutes * 60000, limit: max, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { message: 'Too many requests. Try again later.' } } });
  const loginLimit = limit(20, 15);
  const resetLimit = limit(8, 15);
  router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.post('/register', limit(10, 60), validate(schemas.register), async (req, res) => res.status(201).json({ user: await auth.register(req.input, res, config) }));
  router.post('/login', loginLimit, validate(schemas.login), async (req, res) => res.json({ user: await auth.login(req.input, res, config) }));
  router.post('/logout', async (req, res) => { await auth.logout(req.cookies[config.cookieName], res, config); res.status(204).end(); });
  router.get('/me', requireAuth(config), (req, res) => res.json({ user: publicUser(req.user) }));
  router.post('/forgot-password', resetLimit, validate(schemas.forgot), async (req, res) => {
    await auth.requestReset(req.input.email, sendReset);
    res.json({ message: 'If an account exists, password reset instructions will be sent.' });
  });
  router.post('/reset-password', resetLimit, validate(schemas.reset), async (req, res) => {
    await auth.resetPassword(req.input.token, req.input.password, res, config);
    res.json({ message: 'Password updated. Please sign in again.' });
  });
  return router;
}
