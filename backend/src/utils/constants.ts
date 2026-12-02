/**
 * Application constants for DUNAMIS backend
 */

// Pagination
export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

// Cache TTL (in seconds)
export const CACHE_TTL = {
  SHORT: 60,           // 1 minute
  MEDIUM: 300,         // 5 minutes
  LONG: 3600,          // 1 hour
  VERY_LONG: 86400,    // 24 hours
};

// Rate limiting
export const RATE_LIMIT = {
  WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  MAX_REQUESTS: 100,
  AUTH_MAX_REQUESTS: 10,     // Stricter for auth endpoints
};

// JWT
export const JWT = {
  ACCESS_TOKEN_EXPIRY: '15m',
  REFRESH_TOKEN_EXPIRY: '7d',
  ISSUER: 'dunamis-api',
  AUDIENCE: 'dunamis-client',
};

// Password
export const PASSWORD = {
  MIN_LENGTH: 8,
  MAX_LENGTH: 128,
  REQUIRE_UPPERCASE: true,
  REQUIRE_LOWERCASE: true,
  REQUIRE_NUMBERS: true,
  REQUIRE_SPECIAL: true,
  BCRYPT_ROUNDS: 12,
};

// File upload
export const UPLOAD = {
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  ALLOWED_DOCUMENT_TYPES: ['application/pdf'],
  ALLOWED_TYPES: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'application/pdf',
  ],
  UPLOAD_DIR: 'uploads',
  THUMBNAIL_SIZES: {
    SMALL: { width: 150, height: 150 },
    MEDIUM: { width: 300, height: 300 },
    LARGE: { width: 800, height: 600 },
  },
};

// Order statuses that allow cancellation
export const CANCELLABLE_ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PAID',
] as const;

// Order statuses that allow refund
export const REFUNDABLE_ORDER_STATUSES = [
  'PAID',
  'SHIPPED',
  'IN_TRANSIT',
  'AT_RELAY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const;

// Delivery fee ranges (FCFA)
export const DELIVERY_FEES = {
  RELAY_MIN: 1000,
  RELAY_MAX: 1500,
  HOME_DELIVERY: 2500,
  FREE_SHIPPING_THRESHOLD: 50000, // Free shipping above 50,000 FCFA
};

// Warranty default durations (months)
export const DEFAULT_WARRANTY_MONTHS = {
  ELECTRONICS: 12,
  APPLIANCES: 24,
  TEXTILES: 3,
  FURNITURE: 6,
  PROFESSIONAL_EQUIPMENT: 12,
};

// Return windows (days)
export const RETURN_WINDOW_DAYS = {
  ELECTRONICS: 30,
  APPLIANCES: 1,      // 24 hours
  TEXTILES: 14,
  FURNITURE: 1,       // 24 hours
  DEFAULT: 14,
};

// Product statuses
export const PRODUCT_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  DRAFT: 'draft',
  ARCHIVED: 'archived',
} as const;

// Payment statuses
export const PAYMENT_STATUS = {
  PENDING: 'PENDING',
  AUTHORIZED: 'AUTHORIZED',
  PAID: 'PAID',
  FAILED: 'FAILED',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
  REFUNDED: 'REFUNDED',
  PARTIALLY_REFUNDED: 'PARTIALLY_REFUNDED',
  DISPUTED: 'DISPUTED',
} as const;

// Payment methods
export const PAYMENT_METHOD = {
  MOBILE_MONEY: 'MOBILE_MONEY',
  CARD: 'CARD',
  CASH_ON_DELIVERY: 'CASH_ON_DELIVERY',
  BANK_TRANSFER: 'BANK_TRANSFER',
} as const;

// Mobile Money providers
export const MOBILE_MONEY_PROVIDERS = {
  TMONEY: 'TMONEY',
  FLOOZ: 'FLOOZ',
} as const;

// SAV priorities
export const SAV_PRIORITY = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
  CRITICAL: 'CRITICAL',
} as const;

// SAV statuses
export const SAV_STATUS = {
  OPEN: 'OPEN',
  ANALYZING: 'ANALYZING',
  AWAITING_PICKUP: 'AWAITING_PICKUP',
  IN_DIAGNOSIS: 'IN_DIAGNOSIS',
  AWAITING_PARTS: 'AWAITING_PARTS',
  IN_REPAIR: 'IN_REPAIR',
  AWAITING_CLIENT_DECISION: 'AWAITING_CLIENT_DECISION',
  READY_FOR_RETURN: 'READY_FOR_RETURN',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
  CANCELLED: 'CANCELLED',
} as const;

// Notification channels
export const NOTIFICATION_CHANNELS = {
  IN_APP: 'IN_APP',
  EMAIL: 'EMAIL',
  SMS: 'SMS',
  PUSH: 'PUSH',
  WHATSAPP: 'WHATSAPP',
} as const;

// Notification types
export const NOTIFICATION_TYPES = {
  WELCOME: 'WELCOME',
  ORDER_CONFIRMED: 'ORDER_CONFIRMED',
  PAYMENT_SUCCESS: 'PAYMENT_SUCCESS',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  ORDER_PREPARING: 'ORDER_PREPARING',
  ORDER_SHIPPED: 'ORDER_SHIPPED',
  IN_TRANSIT: 'IN_TRANSIT',
  ARRIVED_AT_RELAY: 'ARRIVED_AT_RELAY',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  DELIVERY_FAILED: 'DELIVERY_FAILED',
  PICKUP_READY: 'PICKUP_READY',
  PICKUP_REMINDER: 'PICKUP_REMINDER',
  RETURN_INITIATED: 'RETURN_INITIATED',
  RETURN_RECEIVED: 'RETURN_RECEIVED',
  REFUND_PROCESSED: 'REFUND_PROCESSED',
  SAV_CREATED: 'SAV_CREATED',
  SAV_ASSIGNED: 'SAV_ASSIGNED',
  SAV_DIAGNOSIS: 'SAV_DIAGNOSIS',
  SAV_RESOLVED: 'SAV_RESOLVED',
  SAV_CLOSED: 'SAV_CLOSED',
  PROMOTION: 'PROMOTION',
  STOCK_ALERT: 'STOCK_ALERT',
  PRICE_DROP: 'PRICE_DROP',
  BACK_IN_STOCK: 'BACK_IN_STOCK',
} as const;

// Currency
export const CURRENCY = {
  CODE: 'XOF',
  SYMBOL: 'FCFA',
  LOCALE: 'fr-TG',
  DECIMALS: 0,
};

// Countries
export const COUNTRIES = {
  TG: { code: 'TG', name: 'Togo', currency: 'XOF' },
  // Add more as needed
};

// Togo regions and communes (Grand Lomé)
export const TOGO_COMMUNES = [
  'Lomé',
  'Agoè-Nyivé',
  'Bè',
  'Golfe',
  'Agoè',
  'Adétikopé',
  'Sanguera',
  'Kovié',
  'Mission Tové',
  'Togoville',
  'Aneho',
  'Vogan',
  'Tabligbo',
] as const;

// Regex patterns
export const REGEX = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE_TG: /^(\+228|00228)?[0-9]{8}$/,
  PHONE_INTERNATIONAL: /^\+[1-9]\d{1,14}$/,
  SLUG: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  SKU: /^[A-Z0-9]{3,20}$/,
  TRACKING_NUMBER: /^TRK-[A-Z0-9]{8}$/,
  ORDER_REFERENCE: /^CMD-\d{8}-[A-Z0-9]{4}$/,
  PAYMENT_REFERENCE: /^PAY-[A-Z0-9]{8}$/,
  RETURN_REFERENCE: /^RET-[A-Z0-9]{8}$/,
  SAV_REFERENCE: /^SAV-[A-Z0-9]{8}$/,
  SUPPORT_REFERENCE: /^SUP-[A-Z0-9]{8}$/,
  RELAY_CODE: /^RL-[A-Z0-9]{4}$/,
  PICKUP_CODE: /^[A-Z0-9]{6,8}$/,
} as const;

// HTTP status codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

// Error codes
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  AUTHENTICATION_REQUIRED: 'AUTHENTICATION_REQUIRED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  RESOURCE_ALREADY_EXISTS: 'RESOURCE_ALREADY_EXISTS',
  DATABASE_ERROR: 'DATABASE_ERROR',
  EXTERNAL_SERVICE_ERROR: 'EXTERNAL_SERVICE_ERROR',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  PAYMENT_EXPIRED: 'PAYMENT_EXPIRED',
  INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
  ORDER_CANNOT_BE_CANCELLED: 'ORDER_CANNOT_BE_CANCELLED',
  ORDER_CANNOT_BE_REFUNDED: 'ORDER_CANNOT_BE_REFUNDED',
  IDEMPOTENCY_KEY_REQUIRED: 'IDEMPOTENCY_KEY_REQUIRED',
  IDEMPOTENCY_KEY_EXISTS: 'IDEMPOTENCY_KEY_EXISTS',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

// Default values for configurable settings
export const DEFAULTS = {
  CURRENCY: 'XOF',
  LOCALE: 'fr-TG',
  TIMEZONE: 'Africa/Lome',
  DATE_FORMAT: 'DD/MM/YYYY',
  DATETIME_FORMAT: 'DD/MM/YYYY HH:mm',
  PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const;