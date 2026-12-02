import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { corsOptions } from './config/cors';
import env from './config/env';
import { swaggerSpec } from './config/swagger';
import { auditLogger } from './middlewares/audit-logger';
import { errorHandler } from './middlewares/error-handler';
import { requestLogger } from './middlewares/request-logger';
import { validationErrorHandler } from './middlewares/validation';

// Import routes
import authRoutes from './modules/auth/auth.routes';
import { cartRoutes } from './modules/cart';
import { deliveriesRouter } from './modules/deliveries';
import { favoritesRoutes } from './modules/favorites/favorites.routes';
import { orderRoutes } from './modules/orders';
import { paymentRoutes, paymentWebhookRequestHandler } from './modules/payments';
import {
  categoriesRoutes,
  characteristicsRoutes,
  imagesRoutes,
  productsRoutes,
  variantsRoutes,
} from './modules/products';
import { relayRoutes } from './modules/relays';
import { stockRoutes } from './modules/stock';
import { trackingRoutes } from './modules/tracking';
import addressesRoutes from './modules/users/addresses.routes';
import usersRoutes from './modules/users/users.routes';

const app = express();

// Trust proxy for rate limiting behind reverse proxy
app.set('trust proxy', 1);

// Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'", 'https:'],
        fontSrc: ["'self'", 'data:', 'https:'],
      },
    },
  })
);

// CORS
app.use(cors(corsOptions));

// FedaPay signs the original JSON bytes; this parser must run before express.json().
app.use('/api/payments/webhook/fedapay', express.raw({ type: 'application/json', limit: '1mb' }));

// Request parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Logging
if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Custom request logger
app.use(requestLogger);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'production' ? 100 : 1000, // limit each IP
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Audit logging for sensitive operations
app.use('/api/orders', auditLogger);
app.use('/api/tracking', auditLogger);
app.use('/api/relays', auditLogger);
app.use('/api/deliveries', auditLogger);
app.use('/api/payments', auditLogger);
app.use('/api/admin', auditLogger);

// Health check
app.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: env.NODE_ENV,
      version: '1.0.0',
    },
  });
});

// API Documentation
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'DUNAMIS API Documentation',
  })
);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes); // Back-Office: /api/users/*
app.use('/api/users/me/addresses', addressesRoutes); // Client: /api/users/me/addresses
app.use('/api/categories', categoriesRoutes); // Back-Office: Catégories
app.use('/api/products', productsRoutes); // Back-Office: Produits
app.use('/api/products/:productId/images', imagesRoutes); // Back-Office: Images
app.use('/api/products/:productId/variants', variantsRoutes); // Back-Office: Variantes
app.use('/api/products/:productId/characteristics', characteristicsRoutes); // Back-Office: Caractéristiques
app.use('/api/stock', stockRoutes); // Back-Office: Stock
app.use('/api/cart', cartRoutes); // Client: Panier
app.use('/api/favorites', favoritesRoutes); // Client: Favoris
app.use('/api/orders', orderRoutes); // Client + Back-Office: Commandes
app.use('/api/tracking', trackingRoutes); // Client + Back-Office: Suivi
app.use('/api/relays', relayRoutes); // Client + Back-Office: Points relais
app.use('/api/deliveries', deliveriesRouter); // Client + Back-Office: Livraisons
app.post('/api/payments/webhook/fedapay', paymentWebhookRequestHandler);
app.use('/api/payments', paymentRoutes);
// app.use('/api/returns', returnRoutes);
// app.use('/api/sav', savRoutes);
// app.use('/api/notifications', notificationRoutes);
// app.use('/api/admin', adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
});

// Global error handler
app.use(validationErrorHandler);
app.use(errorHandler);

export default app;
