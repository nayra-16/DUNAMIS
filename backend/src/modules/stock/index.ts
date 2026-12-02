// Barrel export for Stock module
export { stockService } from './stock.service';
export { stockController } from './stock.controller';
export { stockEventEmitter, StockEventType, StockEventPayload, subscribeToStockEvents } from './stock.events';

// Export types (avoiding conflicts with validators)
export type {
  MovementTypeValue,
  InventoryDto,
  StockMovementDto,
  StockSummaryDto,
  LowStockAlertDto,
  PhysicalInventoryDto,
  PhysicalInventoryItemDto,
  CreateInventoryInput,
  UpdateInventoryInput,
  StockMovementInput,
  AdjustStockInput,
  ReserveStockInput,
  ReleaseStockInput,
  TransferStockInput,
  PhysicalCountInput,
  BulkStockMovementInput,
  StockFilters,
  MovementFilters,
  PaginationParams,
  PaginatedResult,
  ExportFormat,
  ExportStockInput,
  ImportStockInput,
  CreatePhysicalInventoryInput,
  CountPhysicalInventoryInput,
  STOCK_BACK_OFFICE_ROLES,
} from './stock.types';

export type {
  StockFiltersInput,
  InventoryIdParam,
  MovementFiltersInput,
  MovementIdParam,
  CreateStockMovementInput,
  PhysicalCountInput as PhysicalCountInputValidator,
  BulkStockMovementInput as BulkStockMovementInputValidator,
  ExportStockInput as ExportStockInputValidator,
  ImportStockInput as ImportStockInputValidator,
  CreatePhysicalInventoryInput as CreatePhysicalInventoryInputValidator,
  CountPhysicalInventoryInput as CountPhysicalInventoryInputValidator,
  PhysicalInventoryIdParam,
  PhysicalInventoryItemIdParam,
  PaginationInput,
} from './stock.validators';

export { default as stockRoutes } from './stock.routes';