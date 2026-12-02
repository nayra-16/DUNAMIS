import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { favoritesService } from '@/services/favorites.service';
import { favoritesQueryKey } from '@/hooks/queryKeys';

export { favoritesQueryKey } from '@/hooks/queryKeys';

export function useFavorites() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  return useQuery({
    queryKey: favoritesQueryKey(user?.id ?? null),
    queryFn: favoritesService.list,
    enabled: !authLoading && isAuthenticated,
  });
}

function useFavoritesMutation<TInput>(mutationFn: (input: TInput) => Promise<unknown>) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: favoritesQueryKey(user?.id ?? null) }),
  });
}

export function useAddFavorite() {
  return useFavoritesMutation<string>(favoritesService.add);
}

export function useRemoveFavorite() {
  return useFavoritesMutation<string>(favoritesService.remove);
}
