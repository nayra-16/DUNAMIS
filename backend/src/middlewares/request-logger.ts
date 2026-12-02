import { NextFunction, Request, Response } from 'express';

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const requestId = crypto.randomUUID();

  // Add request ID to request
  (req as any).requestId = requestId;

  // Log request
  console.log(`📥 ${req.method} ${req.path}`, {
    requestId,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    query: Object.keys(req.query).length ? req.query : undefined,
    body: req.method !== 'GET' ? getLoggableRequestBody(req.body) : undefined,
  });

  // Log response
  res.on('finish', () => {
    const duration = Date.now() - start;
    const statusEmoji = res.statusCode >= 400 ? '❌' : res.statusCode >= 300 ? '⚠️' : '✅';
    console.log(`${statusEmoji} ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`, {
      requestId,
      statusCode: res.statusCode,
      duration,
    });
  });

  next();
};

export function sanitizeSensitiveValue(value: unknown): unknown {
  if (Buffer.isBuffer(value)) return '[RAW BODY OMITTED]';
  if (Array.isArray(value)) {
    return value.map(item => sanitizeSensitiveValue(item));
  }
  if (value && typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const normalizedKey = key.toLowerCase();
      const isSensitive =
        normalizedKey.includes('password') ||
        normalizedKey.includes('token') ||
        normalizedKey.includes('secret') ||
        normalizedKey === 'cvv' ||
        normalizedKey === 'pin' ||
        normalizedKey.includes('cardnumber');
      sanitized[key] = isSensitive ? '[REDACTED]' : sanitizeSensitiveValue(item);
    }
    return sanitized;
  }
  return value;
}

function sanitizeBody(body: Record<string, unknown>): Record<string, unknown> {
  return sanitizeSensitiveValue(body) as Record<string, unknown>;
}

export function getLoggableRequestBody(body: unknown): unknown {
  if (Buffer.isBuffer(body)) return '[RAW BODY OMITTED]';
  if (!body || typeof body !== 'object' || Object.keys(body).length === 0) return undefined;
  return sanitizeBody(body as Record<string, unknown>);
}
