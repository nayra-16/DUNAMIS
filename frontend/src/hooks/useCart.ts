import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { cartService } from '@/services/cart.service';
import type { AddCartItemInput, CartOperationResult } from '@/types/cart';
import { cartQueryKey } from '@/hooks/queryKeys';

export { cartQueryKey } from '@/hooks/queryKeys';

export function useCart() {
  const { user, isLoading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: cartQueryKey(user?.id ?? null),
    queryFn: cartService.getCurrent,
    enabled: !authLoading,
  });

  return { ...query, isLoading: authLoading || query.isLoading };
}

function useCartMutation<TInput>(mutationFn: (input: TInput) => Promise<CartOperationResult>) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = cartQueryKey(user?.id ?? null);

  return useMutation({
    mutationFn,
    onSuccess: result => {
      queryClient.setQueryData(queryKey, result);
    },
  });
}

export function useAddCartItem() {
  return useCartMutation<AddCartItemInput>(cartService.addItem);
}

export function useUpdateCartItem() {
  return useCartMutation<{ itemId: string; quantity: number }>(({ itemId, quantity }) =>
    cartService.updateItem(itemId, quantity)
  );
}

export function useRemoveCartItem() {
  return useCartMutation<string>(cartService.removeItem);
}

export function useClearCart() {
  return useCartMutation<void>(() => cartService.clear());
}
