// Products Module - Barrel Export
// ============================================

// Types - Export DTOs and unique types from products.types
export * from './products.types';

// Validators - Export Zod schemas and inferred input types
export * from './products.validators';

// Events
export * from './products.events';

// Services
export { categoriesService } from './categories.service';
export { productsService } from './products.service';
export { imagesService } from './images.service';
export { variantsService } from './variants.service';
export { characteristicsService } from './characteristics.service';

// Controllers
export { categoriesController } from './categories.controller';
export { productsController } from './products.controller';
export { imagesController } from './images.controller';
export { variantsController } from './variants.controller';
export { characteristicsController } from './characteristics.controller';

// Routes
export { default as categoriesRoutes } from './categories.routes';
export { default as productsRoutes } from './products.routes';
export { default as imagesRoutes } from './images.routes';
export { default as variantsRoutes } from './variants.routes';
export { default as characteristicsRoutes } from './characteristics.routes';