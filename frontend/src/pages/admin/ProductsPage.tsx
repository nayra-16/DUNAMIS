import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { categoriesService } from '@/services/categories.service';
import { productsService } from '@/services/products.service';
import type { AdminProduct, AdminProductDetail } from '@/types/catalog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Package, Plus, Search } from 'lucide-react';
import { FormEvent, useState } from 'react';

const inputClassName = 'h-11 w-full rounded-md border border-input bg-background px-3 text-body-sm';

interface ProductFormValues {
  reference: string;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  basePrice: string;
  promoPrice: string;
  promoStartAt: string;
  promoEndAt: string;
  categoryId: string;
  brand: string;
  model: string;
  sku: string;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
}

function getProductFormValues(product?: AdminProductDetail): ProductFormValues {
  return {
    reference: product?.reference ?? '',
    name: product?.name ?? '',
    slug: product?.slug ?? '',
    description: product?.description ?? '',
    shortDescription: product?.shortDescription ?? '',
    basePrice: product ? String(product.basePrice) : '',
    promoPrice: product?.promoPrice ? String(product.promoPrice) : '',
    promoStartAt: product?.promoStartAt
      ? new Date(product.promoStartAt).toISOString().slice(0, 16)
      : '',
    promoEndAt: product?.promoEndAt ? new Date(product.promoEndAt).toISOString().slice(0, 16) : '',
    categoryId: product?.categoryId ?? '',
    brand: product?.brand ?? '',
    model: product?.model ?? '',
    sku: product?.sku ?? '',
    isFeatured: product?.isFeatured ?? false,
    isNew: product?.isNew ?? false,
    isBestSeller: product?.isBestSeller ?? false,
  };
}

function ProductForm({
  initialProduct,
  categories,
  categoriesLoading,
  categoriesError,
  onRetryCategories,
  pending,
  onCancel,
  onSave,
}: {
  initialProduct?: AdminProductDetail;
  categories: Awaited<ReturnType<typeof categoriesService.listAdmin>>['data'];
  categoriesLoading: boolean;
  categoriesError?: unknown;
  onRetryCategories: () => void;
  pending: boolean;
  onCancel: () => void;
  onSave: (values: ProductFormValues) => void;
}) {
  const [values, setValues] = useState(() => getProductFormValues(initialProduct));
  const [validationError, setValidationError] = useState('');
  const update = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) =>
    setValues(current => ({ ...current, [key]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      !values.reference.trim() ||
      !values.sku.trim() ||
      !values.name.trim() ||
      !values.description.trim()
    ) {
      setValidationError('La référence, le SKU, le nom et la description sont obligatoires.');
      return;
    }
    if (!Number.isFinite(Number(values.basePrice)) || Number(values.basePrice) <= 0) {
      setValidationError('Le prix de base doit être un nombre positif.');
      return;
    }
    if (
      values.promoPrice &&
      (!Number.isFinite(Number(values.promoPrice)) ||
        Number(values.promoPrice) <= 0 ||
        Number(values.promoPrice) >= Number(values.basePrice))
    ) {
      setValidationError('Le prix promotionnel doit être positif et inférieur au prix de base.');
      return;
    }
    if (
      values.promoPrice &&
      (!values.promoStartAt ||
        !values.promoEndAt ||
        new Date(values.promoEndAt) <= new Date(values.promoStartAt))
    ) {
      setValidationError('Une promotion exige une date de début et une date de fin ultérieure.');
      return;
    }
    setValidationError('');
    onSave(values);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{initialProduct ? 'Modifier le produit' : 'Nouveau produit'}</CardTitle>
      </CardHeader>
      <CardContent>
        {validationError && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{validationError}</AlertDescription>
          </Alert>
        )}
        {Boolean(categoriesError) && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>
              Impossible de charger les catégories. Réessayez avant d’enregistrer le produit.
            </AlertDescription>
            <Button className="mt-3" variant="outline" onClick={onRetryCategories}>
              Réessayer
            </Button>
          </Alert>
        )}
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="Référence"
              value={values.reference}
              onChange={event => update('reference', event.target.value)}
              required
              maxLength={50}
            />
            <Input
              label="SKU"
              value={values.sku}
              onChange={event => update('sku', event.target.value)}
              required
              maxLength={100}
            />
            <Input
              label="Nom"
              value={values.name}
              onChange={event => update('name', event.target.value)}
              required
              maxLength={200}
            />
            <Input
              label="Slug (facultatif)"
              value={values.slug}
              onChange={event => update('slug', event.target.value)}
              maxLength={220}
              pattern="[a-z0-9-]+"
              title="Utilisez uniquement des lettres minuscules, chiffres et tirets."
            />
            <label className="block text-body-sm font-medium">
              Catégorie
              <select
                className={`${inputClassName} mt-2`}
                value={values.categoryId}
                onChange={event => update('categoryId', event.target.value)}
                required
                disabled={categoriesLoading || Boolean(categoriesError)}
              >
                <option value="">
                  {categoriesLoading ? 'Chargement des catégories…' : 'Sélectionner une catégorie'}
                </option>
                {categories.map(category => (
                  <option key={category.id} value={category.id} disabled={!category.isActive}>
                    {category.name}
                    {!category.isActive ? ' (inactive)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <Input
              label="Prix de base (FCFA)"
              type="number"
              value={values.basePrice}
              onChange={event => update('basePrice', event.target.value)}
              required
              min="0.01"
              max="999999.99"
              step="0.01"
            />
            <Input
              label="Prix promotionnel (facultatif)"
              type="number"
              value={values.promoPrice}
              onChange={event => update('promoPrice', event.target.value)}
              min="0.01"
              max={values.basePrice || '999999.99'}
              step="0.01"
            />
            {values.promoPrice && (
              <>
                <Input
                  label="Début de promotion"
                  type="datetime-local"
                  value={values.promoStartAt}
                  onChange={event => update('promoStartAt', event.target.value)}
                  required
                />
                <Input
                  label="Fin de promotion"
                  type="datetime-local"
                  value={values.promoEndAt}
                  onChange={event => update('promoEndAt', event.target.value)}
                  required
                />
              </>
            )}
            <Input
              label="Marque (facultatif)"
              value={values.brand}
              onChange={event => update('brand', event.target.value)}
              required={Boolean(initialProduct?.brand)}
              maxLength={100}
            />
            <Input
              label="Modèle (facultatif)"
              value={values.model}
              onChange={event => update('model', event.target.value)}
              required={Boolean(initialProduct?.model)}
              maxLength={100}
            />
          </div>
          <Input
            label="Description courte (facultatif)"
            value={values.shortDescription}
            onChange={event => update('shortDescription', event.target.value)}
            required={Boolean(initialProduct?.shortDescription)}
            maxLength={500}
          />
          <Textarea
            label="Description"
            value={values.description}
            onChange={event => update('description', event.target.value)}
            required
            maxLength={10000}
          />
          <div className="flex flex-wrap gap-5">
            {(
              [
                ['isFeatured', 'Produit vedette'],
                ['isNew', 'Nouveauté'],
                ['isBestSeller', 'Meilleure vente'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="inline-flex items-center gap-2 text-body-sm">
                <input
                  type="checkbox"
                  checked={values[field]}
                  onChange={event => update(field, event.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-ring"
                />
                {label}
              </label>
            ))}
          </div>
          {initialProduct && (
            <p className="text-caption text-muted-foreground">
              Les valeurs facultatives déjà renseignées ne peuvent pas être effacées par le service
              actuel; elles peuvent toutefois être remplacées.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
              Annuler
            </Button>
            <Button
              type="submit"
              loading={pending}
              disabled={categoriesLoading || Boolean(categoriesError) || categories.length === 0}
            >
              {initialProduct ? 'Enregistrer les modifications' : 'Créer le produit'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function formatPrice(value: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(value)} FCFA`;
}

export function ProductsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [editingId, setEditingId] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const listQuery = useQuery({
    queryKey: ['admin', 'catalog', 'products', page, search, activeFilter],
    queryFn: () =>
      productsService.listAdmin({
        page,
        limit: 20,
        search: search || undefined,
        isActive: activeFilter === 'all' ? undefined : activeFilter === 'active',
      }),
  });
  const categoriesQuery = useQuery({
    queryKey: ['admin', 'catalog', 'categories', 'all'],
    queryFn: async () => {
      const firstPage = await categoriesService.listAdmin({ page: 1, limit: 100 });
      const pages = await Promise.all(
        Array.from({ length: Math.max(0, firstPage.meta.totalPages - 1) }, (_, index) =>
          categoriesService.listAdmin({ page: index + 2, limit: 100 })
        )
      );
      return [...firstPage.data, ...pages.flatMap(result => result.data)];
    },
    enabled: showCreateForm || Boolean(editingId),
  });
  const detailQuery = useQuery({
    queryKey: ['admin', 'catalog', 'product', editingId],
    queryFn: () => productsService.getAdminById(editingId),
    enabled: Boolean(editingId),
  });

  const refreshProductData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'products'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'product'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'product'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'categories'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'categories'] }),
    ]);
  };
  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof productsService.create>[0]) =>
      productsService.create(input),
    onSuccess: async () => {
      setShowCreateForm(false);
      setPage(1);
      await refreshProductData();
    },
  });
  const updateMutation = useMutation({
    mutationFn: (input: Parameters<typeof productsService.update>[1]) =>
      productsService.update(editingId, input),
    onSuccess: async () => {
      setEditingId('');
      await refreshProductData();
    },
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'PUBLISHED' | 'ARCHIVED' }) =>
      productsService.updateStatus(id, status),
    onSuccess: refreshProductData,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => productsService.delete(id),
    onSuccess: refreshProductData,
  });

  const mutationError =
    createMutation.error || updateMutation.error || statusMutation.error || deleteMutation.error;
  const products = listQuery.data?.data ?? [];

  const toPayload = (values: ProductFormValues, isActive = true, editing = false) => ({
    reference: values.reference.trim(),
    name: values.name.trim(),
    slug: values.slug.trim() || undefined,
    description: values.description.trim(),
    shortDescription: values.shortDescription.trim() || undefined,
    basePrice: Number(values.basePrice),
    promoPrice: values.promoPrice ? Number(values.promoPrice) : editing ? null : undefined,
    promoStartAt:
      values.promoPrice && values.promoStartAt
        ? new Date(values.promoStartAt).toISOString()
        : editing
          ? null
          : undefined,
    promoEndAt:
      values.promoPrice && values.promoEndAt
        ? new Date(values.promoEndAt).toISOString()
        : editing
          ? null
          : undefined,
    categoryId: values.categoryId,
    brand: values.brand.trim() || undefined,
    model: values.model.trim() || undefined,
    sku: values.sku.trim(),
    status: isActive ? ('PUBLISHED' as const) : ('ARCHIVED' as const),
    isActive,
    isFeatured: values.isFeatured,
    isNew: values.isNew,
    isBestSeller: values.isBestSeller,
  });

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  const confirmDelete = (product: AdminProduct) => {
    const action = product._count?.orderItems ? 'archiver' : 'supprimer';
    if (window.confirm(`Voulez-vous vraiment ${action} « ${product.name} » ?`)) {
      deleteMutation.mutate(product.id);
    }
  };

  if (listQuery.isLoading) {
    return (
      <p className="py-16 text-center text-muted-foreground" role="status">
        Chargement des produits…
      </p>
    );
  }
  if (listQuery.isError) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(listQuery.error).message}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => void listQuery.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-heading-xl text-black-deep">Gestion des produits</h1>
          <p className="mt-1 text-body-sm text-muted-foreground">
            Créez, modifiez et gérez la disponibilité des produits du catalogue.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingId('');
            setShowCreateForm(true);
          }}
          disabled={showCreateForm || Boolean(editingId)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nouveau produit
        </Button>
      </div>

      {mutationError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(mutationError).message}</AlertDescription>
        </Alert>
      )}

      {showCreateForm && (
        <ProductForm
          key="new-product"
          categories={categoriesQuery.data ?? []}
          categoriesLoading={categoriesQuery.isLoading}
          categoriesError={categoriesQuery.error}
          onRetryCategories={() => void categoriesQuery.refetch()}
          pending={createMutation.isPending}
          onCancel={() => setShowCreateForm(false)}
          onSave={values => createMutation.mutate(toPayload(values))}
        />
      )}

      {editingId &&
        (detailQuery.isLoading ? (
          <p className="py-8 text-center text-muted-foreground" role="status">
            Chargement du produit…
          </p>
        ) : detailQuery.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{normalizeApiError(detailQuery.error).message}</AlertDescription>
            <Button className="mt-3" variant="outline" onClick={() => void detailQuery.refetch()}>
              Réessayer
            </Button>
          </Alert>
        ) : detailQuery.data ? (
          <ProductForm
            key={detailQuery.data.id}
            initialProduct={detailQuery.data}
            categories={categoriesQuery.data ?? []}
            categoriesLoading={categoriesQuery.isLoading}
            categoriesError={categoriesQuery.error}
            onRetryCategories={() => void categoriesQuery.refetch()}
            pending={updateMutation.isPending}
            onCancel={() => setEditingId('')}
            onSave={values =>
              updateMutation.mutate(toPayload(values, detailQuery.data?.isActive ?? true, true))
            }
          />
        ) : null)}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <CardTitle>Produits</CardTitle>
          <div className="flex flex-col gap-3 sm:flex-row">
            <form onSubmit={submitSearch} className="flex gap-2">
              <Input
                aria-label="Rechercher un produit"
                placeholder="Nom, référence, SKU…"
                value={searchInput}
                onChange={event => setSearchInput(event.target.value)}
              />
              <Button type="submit" variant="outline" aria-label="Rechercher">
                <Search className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>
            <label className="block text-body-sm font-medium">
              Disponibilité
              <select
                className={`${inputClassName} mt-2 sm:w-44`}
                value={activeFilter}
                onChange={event => {
                  setActiveFilter(event.target.value as typeof activeFilter);
                  setPage(1);
                }}
              >
                <option value="all">Tous les produits</option>
                <option value="active">Actifs</option>
                <option value="archived">Désactivés</option>
              </select>
            </label>
          </div>
        </CardHeader>
        <CardContent>
          {listQuery.isFetching && (
            <p className="mb-3 text-body-sm text-muted-foreground" role="status">
              Actualisation…
            </p>
          )}
          {products.length ? (
            <div className="space-y-3">
              {products.map(product => (
                <Card key={product.id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="rounded-lg bg-primary/10 p-2 text-primary">
                        <Package className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium">{product.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Réf. {product.reference} · SKU {product.sku}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {product.categoryName || 'Sans catégorie'} ·{' '}
                          {formatPrice(product.basePrice)}
                          {product.promoPrice ? ` · Promo ${formatPrice(product.promoPrice)}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <span
                        className={`rounded-full px-2.5 py-1 text-caption font-medium ${
                          product.isActive
                            ? 'bg-success/10 text-success'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {product.isActive ? 'Actif' : 'Désactivé'}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={showCreateForm || Boolean(editingId)}
                        onClick={() => setEditingId(product.id)}
                      >
                        Modifier
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        loading={
                          statusMutation.isPending && statusMutation.variables?.id === product.id
                        }
                        disabled={statusMutation.isPending || deleteMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            id: product.id,
                            status: product.isActive ? 'ARCHIVED' : 'PUBLISHED',
                          })
                        }
                      >
                        {product.isActive ? 'Désactiver' : 'Activer'}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        loading={
                          deleteMutation.isPending && deleteMutation.variables === product.id
                        }
                        disabled={deleteMutation.isPending || statusMutation.isPending}
                        onClick={() => confirmDelete(product)}
                      >
                        {product._count?.orderItems ? 'Archiver' : 'Supprimer'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {(listQuery.data?.meta.totalPages ?? 0) > 1 && (
                <nav
                  className="flex items-center justify-center gap-3 pt-3"
                  aria-label="Pagination des produits"
                >
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Page précédente"
                    disabled={page <= 1}
                    onClick={() => setPage(current => current - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="text-sm">
                    Page {listQuery.data?.meta.page ?? page} / {listQuery.data?.meta.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Page suivante"
                    disabled={page >= (listQuery.data?.meta.totalPages ?? 1)}
                    onClick={() => setPage(current => current + 1)}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </nav>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center py-12 text-center">
              <Package className="h-10 w-10 text-primary" aria-hidden="true" />
              <h2 className="mt-4 font-heading text-heading-md">Aucun produit trouvé</h2>
              <p className="mt-2 text-body-sm text-muted-foreground">
                Les produits correspondant à vos filtres apparaîtront ici.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
