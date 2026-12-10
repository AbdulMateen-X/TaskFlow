import { randomUUID } from 'node:crypto';
// No cached authorization. Every request passes workspace/project checks before calling this.
export function createAnalyticsCache(redis, prefix, ttl = 30) {
  const versionKey = wid => `${prefix}:analytics:version:${wid}`;
  const getVersion = async wid => (await redis.get(versionKey(wid))) || 'initial';
  const key = (wid,scope,day,members,version) => `${prefix}:analytics:v1:${wid}:${scope}:${day}:${members}:${version}`;
  return {
    async read({wid,scope,day,members}, compute) {
      let cacheKey;
      try {
        cacheKey = key(wid,scope,day,members,await getVersion(wid));
        const cached = await redis.get(cacheKey);
        if (cached) return {data:JSON.parse(cached),cache:'hit'};
      } catch { cacheKey = undefined; }
      const data = await compute();
      if (cacheKey) { try { await redis.set(cacheKey,JSON.stringify(data),'EX',ttl); } catch { /* database remains authoritative */ } }
      return {data,cache:cacheKey?'miss':'bypass'};
    },
    async invalidate(wid) { try { await redis.set(versionKey(wid),randomUUID(),'EX',86400); } catch { /* TTL bounds ordinary stale reads */ } }
  };
}
