import { z } from 'zod';
import { AppError } from '../utils/errors.js';
import { isValidPassword, normalizeEmail } from '../utils/security.js';
const email = z.string().trim().max(254).email().transform(normalizeEmail);
const password = z.string().refine(isValidPassword, 'Use at least 12 characters and no more than 72 UTF-8 bytes');
export const schemas = {
  register: z.object({ name: z.string().trim().min(2).max(80), email, password }).strict(),
  login: z.object({ email, password: z.string().min(1).max(256) }).strict(),
  forgot: z.object({ email }).strict(),
  reset: z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password }).strict()
};
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) return next(new AppError(400, 'Please check the submitted fields', result.error.issues.map(i => ({ field: i.path.join('.'), message: i.message }))));
  req.input = result.data;
  next();
};
