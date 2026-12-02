import { categoriesService } from '@/services/categories.service';
import { productsService } from '@/services/products.service';
import type { ProductFilters } from '@/types/catalog';
import { useQuery } from '@tanstack/react-query';

export function useCategoryTree() {
  return useQuery({
    queryKey: ['catalog', 'categories', 'tree'],
    queryFn: categoriesService.getTree,
  });
}

export function useCategoryBySlug(slug: string | undefined) {
  return useQuery({
    queryKey: ['catalog', 'category', slug],
    queryFn: () => categoriesService.getBySlug(slug!),
    enabled: Boolean(slug),
  });
}

export function useProducts(filters: ProductFilters, enabled = true) {
  return useQuery({
    queryKey: ['catalog', 'products', filters],
    queryFn: () => productsService.list(filters),
    enabled,
  });
}

export function useProductBySlug(slug: string | undefined) {
  return useQuery({
    queryKey: ['catalog', 'product', slug],
    queryFn: () => productsService.getBySlug(slug!),
    enabled: Boolean(slug),
  });
}

export function useBestSellers(limit = 3) {
  return useQuery({
    queryKey: ['catalog', 'products', 'best-sellers', limit],
    queryFn: () => productsService.getBestSellers(limit),
  });
}

export function usePromotions(page = 1, limit = 3) {
  return useQuery({
    queryKey: ['catalog', 'products', 'promotions', page, limit],
    queryFn: () => productsService.getPromotions(page, limit),
  });
}

export function useNewProducts(limit = 3) {
  return useQuery({
    queryKey: ['catalog', 'products', 'new', limit],
    queryFn: () => productsService.getNew(limit),
  });
}

export function useFeaturedProducts(limit = 3) {
  return useQuery({
    queryKey: ['catalog', 'products', 'featured', limit],
    queryFn: () => productsService.getFeatured(limit),
  });
}
