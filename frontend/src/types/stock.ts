export interface StockSummary {
  totalProducts: number;
  totalVariants: number;
  totalQuantity: number;
  totalReserved: number;
  totalAvailable: number;
  lowStockCount: number;
  outOfStockCount: number;
  overstockCount: number;
  value: number;
}

export type InventoryStatus = 'OK' | 'LOW' | 'OUT' | 'OVERSTOCK';

export interface StockInventory {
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
  lastCountAt: string | null;
  isLowStock: boolean;
  isOutOfStock: boolean;
  status: InventoryStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedStockInventory {
  data: StockInventory[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface StockInventoryFilters {
  page?: number;
  limit?: number;
  search?: string;
  productId?: string;
  status?: InventoryStatus;
}

export interface AdjustStockInput {
  inventoryId: string;
  newQuantity: number;
  reason: string;
  reference?: string;
}

export interface StockMovement {
  id: string;
  inventoryId: string;
  type: string;
  quantity: number;
  reason: string | null;
  reference: string | null;
  createdAt: string;
}

export interface LowStockAlert {
  inventory: StockInventory;
  alertLevel: 'WARNING' | 'CRITICAL';
  message: string;
}
