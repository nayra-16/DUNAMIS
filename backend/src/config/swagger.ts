import swaggerJsdoc from 'swagger-jsdoc';
import env from './env';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'DUNAMIS E-Commerce API',
      version: '1.0.0',
      description: `
        API documentation for DUNAMIS E-Commerce Platform with AFRICARELAY logistics.

        ## Features
        - **Catalog**: Products, categories, search, filters
        - **Orders**: Cart, checkout, order management
        - **Payments**: Mobile Money (TMoney, Flooz), Cards (Stripe)
        - **Logistics**: AFRACARELAY relay points, deliveries, tracking
        - **After-Sales**: SAV tickets, warranties, interventions
        - **Admin**: Dashboard, users, inventory, reports
      `,
      contact: {
        name: 'DUNAMIS Team',
        email: 'api@dunamis.tg',
      },
      license: {
        name: 'Proprietary',
      },
    },
    servers: [
      {
        url: `http://${env.HOST}:${env.PORT}`,
        description: 'Development server',
      },
      {
        url: 'https://api.dunamis.tg',
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'VALIDATION_ERROR' },
                message: { type: 'string', example: 'Invalid input data' },
                details: { type: 'object' },
              },
            },
          },
        },
        Success: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { type: 'object' },
            meta: { type: 'object' },
          },
        },
        PaginatedResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { type: 'array', items: { type: 'object' } },
            meta: {
              type: 'object',
              properties: {
                page: { type: 'integer', example: 1 },
                limit: { type: 'integer', example: 20 },
                total: { type: 'integer', example: 100 },
                totalPages: { type: 'integer', example: 5 },
              },
            },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Authentication', description: 'Auth endpoints' },
      { name: 'Users', description: 'User management' },
      { name: 'Products', description: 'Product catalog' },
      { name: 'Categories', description: 'Product categories' },
      { name: 'Cart', description: 'Shopping cart' },
      { name: 'Orders', description: 'Order management' },
      { name: 'Payments', description: 'Payment processing' },
      { name: 'Tracking', description: 'Order tracking' },
      { name: 'Relay Points', description: 'AFRICARELAY relay points' },
      { name: 'Deliveries', description: 'Delivery management' },
      { name: 'Returns', description: 'Returns and refunds' },
      { name: 'SAV', description: 'After-sales service' },
      { name: 'Notifications', description: 'Notifications' },
      { name: 'Admin', description: 'Admin panel' },
    ],
  },
  apis: ['./src/modules/**/*.ts', './src/app.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);