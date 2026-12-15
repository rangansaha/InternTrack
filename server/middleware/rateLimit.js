/**
 * Simple in-memory fixed-window rate limiter per client IP.
 * Suitable for local single-process auth brute-force protection.
 */
export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, message } = {}) {
  const hits = new Map();

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const entry = hits.get(key);

    if (!entry || now >= entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      // Prune stale entries opportunistically to keep memory bounded.
      if (hits.size > 1000) {
        for (const [ip, record] of hits) {
          if (now >= record.resetAt) hits.delete(ip);
        }
      }
      return next();
    }

    if (entry.count >= max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        message: message || 'Too many authentication attempts. Please try again later.'
      });
    }

    entry.count += 1;
    return next();
  };
}
