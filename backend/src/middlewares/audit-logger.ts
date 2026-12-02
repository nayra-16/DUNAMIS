import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { sanitizeSensitiveValue } from './request-logger';

interface AuditData {
  userId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export const auditLogger = (
  req: Request,
  res: Response,
  next: NextFunction
) : void => {
  // Skip audit for GET requests (read-only)
  if (req.method === 'GET') {
    return next();
  }

  // Capture original response json method
  const originalJson = res.json.bind(res);
  res.json = (body: unknown) => {
    return originalJson(body);
  };

  // Wait for response to finish
  res.on('finish', () => {
    // Only audit successful modifications
    if (res.statusCode >= 200 && res.statusCode < 300) {
      const auditData: AuditData = {
        userId: (req as any).user?.id ?? null,
        action: `${req.method} ${req.path}`,
        entity: extractEntityFromPath(req.path),
        entityId: extractEntityId(req.path, req.params) ?? null,
        newData: req.method !== 'DELETE'
          ? sanitizeSensitiveValue(req.body) as Record<string, unknown>
          : null,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      };

      // Don't await to not slow down response
      // Use type assertion to bypass strict Prisma JSON types
      prisma.auditLog.create({
        data: auditData as any,
      }).catch(err => {
        console.error('❌ Audit log failed:', err);
      });
    }
  });

  next();
};

function extractEntityFromPath(path: string): string {
  // Extract entity from path like /api/orders/123 -> orders
  const match = path.match(/\/api\/([^/]+)/);
  return match?.[1] || 'unknown';
}

function extractEntityId(path: string, params: Record<string, string>): string | undefined {
  // Try to extract ID from path parameters
  return params.id || params.orderId || params.productId || params.userId;
}

// Manual audit logging for service layer
export const createAuditLog = async (data: AuditData) => {
  try {
    await prisma.auditLog.create({ data: data as any });
  } catch (error) {
    console.error('❌ Failed to create audit log:', error);
  }
};