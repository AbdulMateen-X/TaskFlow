import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { logEvent } from '../utils/logging.js';
export function requestContext(config, write = logEvent) {
  return (req, res, next) => {
    const started = performance.now();
    req.requestId = randomUUID(); // Do not trust caller-supplied IDs.
    res.set('X-Request-ID', req.requestId);
    res.set('Cache-Control', 'no-store');
    if (config.requestLogging) {
      let recorded = false;
      const finish = outcome => {
        if (recorded) return;
        recorded = true;
        write('info', 'request.completed', { requestId: req.requestId, method: req.method, status: outcome === 'finished' ? res.statusCode : undefined, outcome, durationMs: Math.round((performance.now() - started) * 100) / 100 });
      };
      res.once('finish', () => finish('finished'));
      res.once('close', () => finish(res.writableFinished ? 'finished' : 'aborted'));
    }
    next();
  };
}
