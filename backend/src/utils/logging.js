// Allowlist log fields. Never log request URLs, payloads, cookies or raw exception messages.
const safeToken = value => typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,80}$/.test(value) ? value : undefined;
export function eventRecord(level, event, fields = {}, now = new Date()) {
  const record = { timestamp: now.toISOString(), level: safeToken(level), event: safeToken(event) };
  for (const key of ['requestId', 'method', 'errorType', 'errorCode', 'outcome']) {
    const value = typeof fields[key] === 'number' ? String(fields[key]) : fields[key];
    const safe = safeToken(value);
    if (safe !== undefined) record[key] = safe;
  }
  for (const key of ['status', 'durationMs', 'port']) if (Number.isFinite(fields[key])) record[key] = fields[key];
  return record;
}
export function logEvent(level, event, fields) {
  const line = JSON.stringify(eventRecord(level, event, fields));
  (level === 'error' ? console.error : console.log)(line);
}
