export interface CartItem {
  id: string;
  productId: string;
  productReference: string;
  productName: string;
  productSlug: string;
  productSku: string;
  productImage: string | null;
  variantId: string | null;
  variantName: string | null;
  variantValue: string | null;
  variantSku: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  isAvailable: boolean;
  availableQuantity: number;
  availabilityMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Cart {
  id: string;
  userId: string | null;
  sessionId: string | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  isEmpty: boolean;
  lastActivityAt: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CartOperationResult {
  success: boolean;
  cart: Cart;
  message?: string;
  warnings?: string[];
}

export interface CartMergeResult extends CartOperationResult {
  conflicts: Array<{
    productId: string;
    variantId: string | null;
    guestQuantity: number;
    userQuantity: number;
    mergedQuantity: number;
    stockAvailable: boolean;
  }>;
  guestCartRemaining: boolean;
}

export interface AddCartItemInput {
  productId: string;
  variantId?: string;
  quantity: number;
}
