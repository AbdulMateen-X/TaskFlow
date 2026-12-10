import { logEvent } from './logging.js';
export class AppError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.code === 11000) return res.status(409).json({ error: { message: req.path === '/register' || req.originalUrl?.startsWith('/api/auth/register') ? 'An account with this email already exists' : 'A record with these details already exists' } });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: { message: 'Invalid JSON request' } });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: { message: 'Request too large' } });
  if (err instanceof AppError) return res.status(err.status).json({ error: { message: err.message, ...(err.details ? { details: err.details } : {}) } });
  logEvent('error', 'request.error', { requestId: req.requestId, errorType: err.name, errorCode: err.code });
  return res.status(500).json({ error: { message: 'An unexpected error occurred', requestId: req.requestId } });
}
