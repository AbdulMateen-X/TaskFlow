export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const secret = env.JWT_SECRET || '';
  if (secret.length < 32 || secret.startsWith('replace-with')) throw new Error('JWT_SECRET must be a generated secret of at least 32 characters');
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  const origin = new URL(env.APP_ORIGIN || 'http://localhost:5173');
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw new Error('APP_ORIGIN must be an HTTP(S) origin without a path');
  if (production && origin.protocol !== 'https:') throw new Error('Production APP_ORIGIN must use HTTPS');
  const integer = (name, fallback, min, max) => {
    const n = Number(env[name] || fallback);
    if (!Number.isInteger(n) || n < min || n > max) throw new Error(`Invalid ${name}`);
    return n;
  };
  const smtp = env.SMTP_HOST ? {
    host: env.SMTP_HOST, port: integer('SMTP_PORT', 587, 1, 65535),
    secure: env.SMTP_SECURE === 'true',
    ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS || '' } } : {})
  } : null;
  if (smtp && !env.MAIL_FROM) throw new Error('MAIL_FROM required when SMTP_HOST is set');
  if (production && (!smtp || env.DEV_RESET_LOG === 'true')) throw new Error('Production requires SMTP and must disable DEV_RESET_LOG');
  const redisUrl = env.REDIS_URL || null;
  if (redisUrl && !['redis:','rediss:'].includes(new URL(redisUrl).protocol)) throw new Error('REDIS_URL must use redis or rediss');
  return {
    requestLogging: env.REQUEST_LOGGING === 'true' || (production && env.REQUEST_LOGGING !== 'false'),
    redisUrl, analyticsTtl: integer('ANALYTICS_CACHE_TTL',30,5,120),
    production, mongoUri: env.MONGODB_URI, secret, origin: origin.origin,
    port: integer('PORT', 4000, 1, 65535), sessionMs: integer('SESSION_HOURS', 24, 1, 168) * 3600000,
    trustProxy: integer('TRUST_PROXY_HOPS', 0, 0, 10), smtp, mailFrom: env.MAIL_FROM,
    devResetLog: !production && env.DEV_RESET_LOG === 'true',
    cookieName: production ? '__Host-taskflow_session' : 'taskflow_session'
  };
}
