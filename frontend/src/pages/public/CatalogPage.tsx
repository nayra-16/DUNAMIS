import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ProductCard } from '@/components/product/ProductCard';
import { useCategoryBySlug, useCategoryTree, useProducts } from '@/hooks/useCatalog';
import type { CategoryTree, ProductFilters } from '@/types/catalog';
import { ChevronLeft, ChevronRight, Filter, Grid, List, Search } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

const priceRanges = [
  { label: 'Moins de 10 000 FCFA', min: 1, max: 9999 },
  { label: '10 000 - 50 000 FCFA', min: 10000, max: 50000 },
  { label: '50 000 - 100 000 FCFA', min: 50001, max: 100000 },
  { label: 'Plus de 100 000 FCFA', min: 100001 },
];

function flattenCategories(categories: CategoryTree[]): CategoryTree[] {
  return categories.flatMap(category => [category, ...flattenCategories(category.children)]);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Une erreur est survenue pendant le chargement.';
}

export function CatalogPage() {
  const { categorySlug } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const categoriesQuery = useCategoryTree();
  const categoryQuery = useCategoryBySlug(categorySlug);

  useEffect(() => {
    setSearchInput(searchParams.get('q') ?? '');
  }, [searchParams]);

  const filters = useMemo<ProductFilters>(() => {
    const sort = searchParams.get('sort')?.split(':') ?? [];
    const sortBy =
      sort[0] === 'basePrice' || sort[0] === 'name' || sort[0] === 'updatedAt'
        ? sort[0]
        : 'createdAt';
    const sortOrder = sort[1] === 'asc' ? 'asc' : 'desc';
    const query: ProductFilters = {
      page: Math.max(1, Number(searchParams.get('page')) || 1),
      limit: 12,
      search: searchParams.get('q')?.trim() || undefined,
      categoryId: categorySlug ? categoryQuery.data?.id : searchParams.get('categoryId') || undefined,
      priceMin: Number(searchParams.get('priceMin')) || undefined,
      priceMax: Number(searchParams.get('priceMax')) || undefined,
      hasPromo: searchParams.get('promo') === 'true' ? true : undefined,
      isBestSeller: searchParams.get('isBestSeller') === 'true' ? true : undefined,
      isNew: searchParams.get('isNew') === 'true' ? true : undefined,
      isFeatured: searchParams.get('isFeatured') === 'true' ? true : undefined,
      sortBy,
      sortOrder,
    };
    return query;
  }, [categoryQuery.data?.id, categorySlug, searchParams]);
  const productsQuery = useProducts(filters, !categorySlug || categoryQuery.isSuccess);
  const categories = flattenCategories(categoriesQuery.data ?? []);
  const page = productsQuery.data?.meta.page ?? filters.page ?? 1;
  const totalPages = productsQuery.data?.meta.totalPages ?? 0;
  const selectedCategory = categorySlug
    ? categoryQuery.data?.name
    : categories.find(category => category.id === filters.categoryId)?.name;

  const updateQuery = (key: string, value?: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    const query = next.toString();
    navigate(`${categorySlug ? location.pathname : '/catalog'}${query ? `?${query}` : ''}`);
  };

  const updatePage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    const query = next.toString();
    navigate(`${location.pathname}${query ? `?${query}` : ''}`);
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    const value = searchInput.trim();
    if (value) next.set('q', value);
    else next.delete('q');
    next.set('page', '1');
    const query = next.toString();
    navigate(`${categorySlug ? location.pathname : '/catalog'}${query ? `?${query}` : ''}`);
  };

  const handleReset = () => {
    setSearchInput('');
    navigate('/catalog');
  };

  const handlePriceChange = (min: number, max?: number) => {
    const isSelected =
      Number(searchParams.get('priceMin')) === min &&
      Number(searchParams.get('priceMax') || 0) === (max ?? 0);
    const next = new URLSearchParams(searchParams);
    if (isSelected) {
      next.delete('priceMin');
      next.delete('priceMax');
    } else {
      next.set('priceMin', String(min));
      if (max) next.set('priceMax', String(max));
      else next.delete('priceMax');
    }
    next.set('page', '1');
    const query = next.toString();
    navigate(`${categorySlug ? location.pathname : '/catalog'}${query ? `?${query}` : ''}`);
  };

  const sortValue = `${filters.sortBy}:${filters.sortOrder}`;
  const sortOptions = [
    { value: 'createdAt:desc', label: 'Nouveautés' },
    { value: 'basePrice:asc', label: 'Prix croissant' },
    { value: 'basePrice:desc', label: 'Prix décroissant' },
    { value: 'name:asc', label: 'Nom A à Z' },
  ];

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container-dunamis">
        <div className="mb-8">
          <h1 className="font-heading text-heading-xl text-black-deep">
            {categoryQuery.isLoading
              ? 'Chargement de la catégorie...'
              : selectedCategory || (searchParams.get('q') ? 'Résultats de recherche' : 'Catalogue')}
          </h1>
          <p className="mt-1 text-body-md text-gray-600 dark:text-gray-400">
            {selectedCategory
              ? `Découvrez les produits de la catégorie ${selectedCategory}`
              : 'Découvrez l’ensemble de nos produits'}
          </p>
        </div>

        {(categoryQuery.isError || categoriesQuery.isError || productsQuery.isError) && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>
              {getErrorMessage(categoryQuery.error || categoriesQuery.error || productsQuery.error)}
            </AlertDescription>
          </Alert>
        )}

        {categoryQuery.isSuccess && !categoryQuery.data.isActive && (
          <Alert variant="warning" className="mb-6">
            <AlertDescription>Cette catégorie n’est pas disponible.</AlertDescription>
          </Alert>
        )}

        <div className="mb-8 flex flex-col gap-6 lg:flex-row">
          <aside className="flex-shrink-0 lg:w-64">
            <div className="rounded-xl border border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-heading text-heading-sm">Filtres</h2>
                <Button variant="ghost" size="sm" onClick={handleReset}>
                  Réinitialiser
                </Button>
              </div>
              <div className="space-y-5">
                <div>
                  <h3 className="mb-2 font-medium text-body-sm">Catégories</h3>
                  {categoriesQuery.isLoading ? (
                    <p className="text-body-sm text-muted-foreground">Chargement...</p>
                  ) : categories.length ? (
                    <ul className="max-h-60 space-y-2 overflow-auto">
                      {categories.map(category => (
                        <li key={category.id}>
                          <label className="flex cursor-pointer items-center gap-2">
                            <input
                              type="radio"
                              name="category"
                              checked={filters.categoryId === category.id}
                              onChange={() => navigate(`/catalog/${encodeURIComponent(category.slug)}`)}
                              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                            />
                            <span className="text-body-sm text-gray-700 dark:text-gray-300">
                              {category.name}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-body-sm text-muted-foreground">Aucune catégorie disponible.</p>
                  )}
                  {filters.categoryId && (
                    <Link to="/catalog" className="mt-2 inline-block text-caption text-primary underline">
                      Toutes les catégories
                    </Link>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 font-medium text-body-sm">Prix de base</h3>
                  <div className="space-y-2">
                    {priceRanges.map(range => {
                      const checked =
                        Number(searchParams.get('priceMin')) === range.min &&
                        Number(searchParams.get('priceMax') || 0) === (range.max ?? 0);
                      return (
                        <label key={range.label} className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handlePriceChange(range.min, range.max)}
                            className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                          />
                          <span className="text-body-sm text-gray-700 dark:text-gray-300">
                            {range.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 font-medium text-body-sm">Promotions</h3>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={searchParams.get('promo') === 'true'}
                      onChange={() =>
                        updateQuery('promo', searchParams.get('promo') === 'true' ? undefined : 'true')
                      }
                      className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                    />
                    <span className="text-body-sm text-gray-700 dark:text-gray-300">
                      Promotions en cours
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <form onSubmit={handleSearch} className="relative min-w-[220px] max-w-xs flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={event => setSearchInput(event.target.value)}
                  placeholder="Rechercher dans le catalogue..."
                  aria-label="Rechercher un produit"
                  className="h-10 w-full rounded-lg border border-border bg-background pl-10 pr-4 text-body-md placeholder:text-muted-foreground focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </form>
              <div className="flex items-center gap-2">
                <select
                  value={sortValue}
                  onChange={event => updateQuery('sort', event.target.value)}
                  aria-label="Trier les produits"
                  className="h-10 rounded-lg border border-border bg-background px-3 text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {sortOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <Button
                  variant={view === 'grid' ? 'primary' : 'outline'}
                  size="icon"
                  aria-label="Affichage en grille"
                  onClick={() => setView('grid')}
                >
                  <Grid className="h-4 w-4" />
                </Button>
                <Button
                  variant={view === 'list' ? 'primary' : 'outline'}
                  size="icon"
                  aria-label="Affichage en liste"
                  onClick={() => setView('list')}
                >
                  <List className="h-4 w-4" />
                </Button>
                <span className="hidden items-center text-sm text-muted-foreground sm:inline-flex">
                  <Filter className="mr-1 h-4 w-4" /> {productsQuery.data?.meta.total ?? 0}
                </span>
              </div>
            </div>

            {productsQuery.isLoading ? (
              <p className="py-16 text-center text-muted-foreground" role="status">
                Chargement des produits...
              </p>
            ) : productsQuery.isError ? null : productsQuery.data?.data.length ? (
              <div
                className={
                  view === 'grid'
                    ? 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                    : 'grid grid-cols-1 gap-4'
                }
              >
                {productsQuery.data.data.map(product => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-surface px-6 py-16 text-center">
                <p className="font-heading text-heading-md text-black-deep">
                  Aucun produit trouvé
                </p>
                <p className="mt-2 text-body-sm text-muted-foreground">
                  Modifiez vos critères de recherche ou revenez au catalogue complet.
                </p>
                <Button className="mt-5" variant="outline" onClick={handleReset}>
                  Réinitialiser les filtres
                </Button>
              </div>
            )}

            {totalPages > 1 && (
              <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
                <Button
                  variant="outline"
                  size="icon"
                  disabled={page <= 1}
                  onClick={() => updatePage(page - 1)}
                  aria-label="Page précédente"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                {Array.from({ length: totalPages }, (_, index) => index + 1)
                  .filter(number => number === 1 || number === totalPages || Math.abs(number - page) <= 1)
                  .map((number, index, visible) => (
                    <span key={number} className="contents">
                      {index > 0 && visible[index - 1] !== number - 1 && (
                        <span className="px-1 text-muted-foreground">…</span>
                      )}
                      <Button
                        variant={number === page ? 'primary' : 'outline'}
                        size="icon"
                        className="w-10"
                        onClick={() => updatePage(number)}
                        aria-current={number === page ? 'page' : undefined}
                      >
                        {number}
                      </Button>
                    </span>
                  ))}
                <Button
                  variant="outline"
                  size="icon"
                  disabled={page >= totalPages}
                  onClick={() => updatePage(page + 1)}
                  aria-label="Page suivante"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </nav>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
