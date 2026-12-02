export const cartQueryKey = (userId: string | null) => ['cart', userId ?? 'guest'] as const;

export const favoritesQueryKey = (userId: string | null) =>
  ['favorites', userId ?? 'anonymous'] as const;
