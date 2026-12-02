import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type {
  AdjustStockInput,
  LowStockAlert,
  PaginatedStockInventory,
  StockInventoryFilters,
  StockMovement,
  StockSummary,
} from '@/types/stock';

export const stockService = {
  async listInventories(filters: StockInventoryFilters = {}): Promise<PaginatedStockInventory> {
    const response = await api.get<PaginatedStockInventory>(API_ENDPOINTS.stock.inventories, {
      params: { page: 1, limit: 20, sortBy: 'productName', sortOrder: 'asc', ...filters },
    });
    return response.data;
  },

  async getSummary(): Promise<StockSummary> {
    const response = await api.get<StockSummary>(API_ENDPOINTS.stock.summary);
    return response.data;
  },

  async getLowStockAlerts(): Promise<LowStockAlert[]> {
    const response = await api.get<LowStockAlert[]>(API_ENDPOINTS.stock.alerts);
    return response.data;
  },

  async adjust(input: AdjustStockInput): Promise<StockMovement> {
    const response = await api.post<StockMovement>(API_ENDPOINTS.stock.adjust, input);
    return response.data;
  },
};
