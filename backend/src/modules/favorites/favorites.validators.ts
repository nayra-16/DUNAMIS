import { z } from 'zod';

export const addFavoriteSchema = z.object({
  body: z.object({
    productId: z.string().cuid('ID produit invalide'),
  }),
});

export const favoriteProductParamSchema = z.object({
  params: z.object({
    productId: z.string().cuid('ID produit invalide'),
  }),
});

export type AddFavoriteInput = z.infer<typeof addFavoriteSchema>['body'];
