import { Inventory, StockMovement, MovementType, Product, ProductVariant } from '@prisma/client';
import { AuthUser } from '../../types/auth';

/**
 * Types et DTOs pour le module STOCK
 */

// ============================================
// Enums et statuts
// ============================================

export type MovementTypeValue = 'IN' | 'OUT' | 'RESERVE' | 'RELEASE' | 'ADJUSTMENT' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'RETURN';

export const MOVEMENT_TYPE_LABELS: Record<MovementTypeValue, string> = {
  IN: 'Entrée',
  OUT: 'Sortie',
  RESERVE: 'Réservation',
  RELEASE: 'Libération',
  ADJUSTMENT: 'Ajustement',
  TRANSFER_IN: 'Transfert entrée',
  TRANSFER_OUT: 'Transfert sortie',
  RETURN: 'Retour',
};

export const MOVEMENT_TYPE_COLORS: Record<MovementTypeValue, string> = {
  IN: 'green',
  OUT: 'red',
  RESERVE: 'orange',
  RELEASE: 'blue',
  ADJUSTMENT: 'purple',
  TRANSFER_IN: 'cyan',
  TRANSFER_OUT: 'pink',
  RETURN: 'gray',
};

// ============================================
// DTOs de sortie
// ============================================

export interface InventoryDto {
  id: string;
  productId: string;
  productReference?: string;
  productName?: string;
  productSku?: string;
  variantId?: string;
  variantName?: string;
  variantSku?: string;
  quantity: number;
  reservedQty: number;
  availableQty: number;
  minAlertQty: number;
  maxStockQty: number | null;
  location: string | null;
  lastCountAt: Date | null;
  isLowStock: boolean;
  isOutOfStock: boolean;
  status: 'OK' | 'LOW' | 'OUT' | 'OVERSTOCK';
  createdAt: Date;
  updatedAt: Date;
}

export interface StockMovementDto {
  id: string;
  inventoryId: string;
  type: MovementTypeValue;
  typeLabel: string;
  quantity: number;
  reason: string | null;
  reference: string | null;
  performedById: string | null;
  performedByName: string | null;
  performedByRole: string | null;
  createdAt: Date;
}

export interface StockSummaryDto {
  totalProducts: number;
  totalVariants: number;
  totalQuantity: number;
  totalReserved: number;
  totalAvailable: number;
  lowStockCount: number;
  outOfStockCount: number;
  overstockCount: number;
  value: number; // Valeur totale du stock (prix d'achat * quantité)
}

export interface LowStockAlertDto {
  inventory: InventoryDto;
  alertLevel: 'WARNING' | 'CRITICAL';
  message: string;
}

// ============================================
// Inputs pour mutations
// ============================================

export interface CreateInventoryInput {
  productId: string;
  variantId?: string;
  quantity?: number;
  minAlertQty?: number;
  maxStockQty?: number;
  location?: string;
}

export interface UpdateInventoryInput {
  quantity?: number;
  reservedQty?: number;
  minAlertQty?: number;
  maxStockQty?: number | null;
  location?: string | null;
  lastCountAt?: Date | string | null;
}

export interface StockMovementInput {
  inventoryId: string;
  type: MovementTypeValue;
  quantity: number;
  reason?: string;
  reference?: string;
  performedById?: string;
}

export interface AdjustStockInput {
  inventoryId: string;
  newQuantity: number;
  reason: string;
  reference?: string;
}

export interface ReserveStockInput {
  inventoryId: string;
  quantity: number;
  reference?: string; // ex: orderId, cartId
  reason?: string;
}

export interface ReleaseStockInput {
  inventoryId: string;
  quantity: number;
  reference?: string;
  reason?: string;
}

export interface TransferStockInput {
  fromInventoryId: string;
  toInventoryId: string;
  quantity: number;
  reason?: string;
  reference?: string;
}

export interface PhysicalCountInput {
  inventoryId: string;
  countedQuantity: number;
  reason?: string;
  reference?: string;
}

export interface BulkStockMovementInput {
  movements: Array<{
    inventoryId: string;
    type: MovementTypeValue;
    quantity: number;
    reason?: string;
    reference?: string;
  }>;
}

// ============================================
// Filtres et pagination
// ============================================

export interface StockFilters {
  search?: string;
  productId?: string;
  variantId?: string;
  status?: 'OK' | 'LOW' | 'OUT' | 'OVERSTOCK';
  location?: string;
  hasLowStock?: boolean;
  minQuantity?: number;
  maxQuantity?: number;
  sortBy?: 'productName' | 'quantity' | 'availableQty' | 'minAlertQty' | 'lastCountAt' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface MovementFilters {
  inventoryId?: string;
  productId?: string;
  type?: MovementTypeValue;
  performedById?: string;
  dateFrom?: Date | string;
  dateTo?: Date | string;
  reference?: string;
  sortBy?: 'createdAt' | 'type' | 'quantity';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ============================================
// Export / Import
// ============================================

export type ExportFormat = 'csv' | 'xlsx';

export interface ExportStockInput {
  format: ExportFormat;
  filters: StockFilters;
}

export interface ImportStockInput {
  items: Array<{
    productReference: string;
    variantSku?: string;
    quantity: number;
    minAlertQty?: number;
    location?: string;
  }>;
  updateExisting?: boolean;
}

// ============================================
// Inventaires physiques
// ============================================

export interface PhysicalInventoryDto {
  id: string;
  reference: string;
  status: 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  startedAt: Date | null;
  completedAt: Date | null;
  createdById: string;
  createdByName: string;
  totalItems: number;
  countedItems: number;
  discrepancies: number;
  totalValue: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PhysicalInventoryItemDto {
  id: string;
  inventoryId: string;
  productId: string;
  productReference: string;
  productName: string;
  variantId: string | null;
  variantName: string | null;
  variantSku: string | null;
  systemQuantity: number;
  countedQuantity: number | null;
  discrepancy: number | null;
  discrepancyValue: number | null;
  location: string | null;
  status: 'PENDING' | 'COUNTED' | 'DISCREPANCY' | 'VALIDATED';
  countedById: string | null;
  countedByName: string | null;
  countedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePhysicalInventoryInput {
  reference?: string;
  productIds?: string[]; // Si vide, tous les produits actifs
  location?: string;
}

export interface CountPhysicalInventoryInput {
  itemId: string;
  countedQuantity: number;
  notes?: string;
}

// ============================================
// Helpers de contrôle d'accès
// ============================================

/**
 * Rôles autorisés pour le back-office stock
 */
export const STOCK_BACK_OFFICE_ROLES = [
  'ADMIN',
  'DIRECTION',
  'STOCK_MANAGER',
  'LOGISTICS_MANAGER',
  'TECH_LEAD',
  'COMMERCIAL',
  'CONSEILLER',
  'TECHNICIAN',
  'ACCOUNTANT',
] as const;

/**
 * Vérifie si un rôle peut accéder au back-office stock
 */
export function canAccessStockBackOffice(role: string): boolean {
  return STOCK_BACK_OFFICE_ROLES.includes(role as any);
}

/**
 * Vérifie si un utilisateur peut voir le stock
 */
export function canViewStock(user: AuthUser): boolean {
  return canAccessStockBackOffice(user.role);
}

/**
 * Vérifie si un utilisateur peut gérer le stock (entrées/sorties/ajustements)
 */
export function canManageStock(user: AuthUser): boolean {
  return ['ADMIN', 'DIRECTION', 'STOCK_MANAGER', 'LOGISTICS_MANAGER'].includes(user.role);
}

/**
 * Vérifie si un utilisateur peut faire des inventaires physiques
 */
export function canManagePhysicalInventory(user: AuthUser): boolean {
  return ['ADMIN', 'DIRECTION', 'STOCK_MANAGER', 'LOGISTICS_MANAGER'].includes(user.role);
}

/**
 * Vérifie si un utilisateur peut gérer les approvisionnements
 */
export function canManagePurchaseOrders(user: AuthUser): boolean {
  return ['ADMIN', 'DIRECTION', 'STOCK_MANAGER', 'LOGISTICS_MANAGER', 'COMMERCIAL', 'ACCOUNTANT'].includes(user.role);
}

/**
 * Vérifie si un utilisateur peut voir les alertes de stock
 */
export function canViewStockAlerts(user: AuthUser): boolean {
  return canAccessStockBackOffice(user.role);
}