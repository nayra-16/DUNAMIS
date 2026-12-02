import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { categoriesService } from '@/services/categories.service';
import type { Category } from '@/types/catalog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, Tag } from 'lucide-react';
import { FormEvent, useState } from 'react';

const inputClassName = 'h-11 w-full rounded-md border border-input bg-background px-3 text-body-sm';

interface CategoryFormValues {
  name: string;
  slug: string;
  description: string;
  image: string;
  icon: string;
  parentId: string;
  sortOrder: string;
}

function getCategoryFormValues(category?: Category): CategoryFormValues {
  return {
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
    image: category?.image ?? '',
    icon: category?.icon ?? '',
    parentId: category?.parentId ?? '',
    sortOrder: String(category?.sortOrder ?? 0),
  };
}

function CategoryForm({
  category,
  categories,
  categoriesLoading,
  categoriesError,
  onRetryCategories,
  pending,
  onCancel,
  onSave,
}: {
  category?: Category;
  categories: Category[];
  categoriesLoading: boolean;
  categoriesError?: unknown;
  onRetryCategories: () => void;
  pending: boolean;
  onCancel: () => void;
  onSave: (values: CategoryFormValues) => void;
}) {
  const [values, setValues] = useState(() => getCategoryFormValues(category));
  const [validationError, setValidationError] = useState('');
  const update = <K extends keyof CategoryFormValues>(key: K, value: CategoryFormValues[K]) =>
    setValues(current => ({ ...current, [key]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setValidationError('Le nom de la catégorie est obligatoire.');
      return;
    }
    if (!Number.isInteger(Number(values.sortOrder))) {
      setValidationError('L’ordre d’affichage doit être un nombre entier.');
      return;
    }
    setValidationError('');
    onSave(values);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{category ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</CardTitle>
      </CardHeader>
      <CardContent>
        {validationError && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{validationError}</AlertDescription>
          </Alert>
        )}
        {Boolean(categoriesError) && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>Impossible de charger les catégories parentes.</AlertDescription>
            <Button className="mt-3" variant="outline" onClick={onRetryCategories}>
              Réessayer
            </Button>
          </Alert>
        )}
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="Nom"
              value={values.name}
              onChange={event => update('name', event.target.value)}
              required
              maxLength={100}
            />
            <Input
              label="Slug (facultatif)"
              value={values.slug}
              onChange={event => update('slug', event.target.value)}
              maxLength={120}
              pattern="[a-z0-9-]+"
              title="Utilisez uniquement des lettres minuscules, chiffres et tirets."
            />
            <Input
              label="URL de l’image (facultatif)"
              type="url"
              value={values.image}
              onChange={event => update('image', event.target.value)}
            />
            <Input
              label="Icône (facultatif)"
              value={values.icon}
              onChange={event => update('icon', event.target.value)}
              maxLength={100}
            />
            <label className="block text-body-sm font-medium">
              Catégorie parente
              <select
                className={`${inputClassName} mt-2`}
                value={values.parentId}
                onChange={event => update('parentId', event.target.value)}
                disabled={categoriesLoading || Boolean(categoriesError)}
              >
                <option value="">Aucune (catégorie racine)</option>
                {categories
                  .filter(option => option.id !== category?.id)
                  .map(option => (
                    <option key={option.id} value={option.id} disabled={!option.isActive}>
                      {option.name}
                      {!option.isActive ? ' (inactive)' : ''}
                    </option>
                  ))}
              </select>
            </label>
            <Input
              label="Ordre d’affichage"
              type="number"
              value={values.sortOrder}
              onChange={event => update('sortOrder', event.target.value)}
              step="1"
              required
            />
          </div>
          <Textarea
            label="Description (facultatif)"
            value={values.description}
            onChange={event => update('description', event.target.value)}
            required={Boolean(category?.description)}
            maxLength={2000}
          />
          {category?.description && (
            <p className="text-caption text-muted-foreground">
              Le service actuel ne permet pas d’effacer une description existante.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
              Annuler
            </Button>
            <Button type="submit" loading={pending} disabled={Boolean(categoriesError)}>
              {category ? 'Enregistrer les modifications' : 'Créer la catégorie'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const listQuery = useQuery({
    queryKey: ['admin', 'catalog', 'categories', page, search, statusFilter],
    queryFn: () =>
      categoriesService.listAdmin({
        page,
        limit: 20,
        search: search || undefined,
        isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
      }),
  });
  const parentCategoriesQuery = useQuery({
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
    enabled: showCreateForm || Boolean(editingCategory),
  });

  const refreshCategoryData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'categories'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'category'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'categories'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'products'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'product'] }),
    ]);
  };
  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof categoriesService.create>[0]) =>
      categoriesService.create(input),
    onSuccess: async () => {
      setShowCreateForm(false);
      setPage(1);
      await refreshCategoryData();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: Parameters<typeof categoriesService.update>[1];
    }) => categoriesService.update(id, input),
    onSuccess: async () => {
      setEditingCategory(null);
      await refreshCategoryData();
    },
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      isActive ? categoriesService.activate(id) : categoriesService.deactivate(id),
    onSuccess: refreshCategoryData,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => categoriesService.delete(id),
    onSuccess: refreshCategoryData,
  });

  const mutationError =
    createMutation.error || updateMutation.error || statusMutation.error || deleteMutation.error;
  const categories = listQuery.data?.data ?? [];
  const allCategories = parentCategoriesQuery.data ?? [];

  const toPayload = (values: CategoryFormValues) => ({
    name: values.name.trim(),
    slug: values.slug.trim() || undefined,
    description: values.description.trim() || undefined,
    image: values.image.trim() || null,
    icon: values.icon.trim() || null,
    parentId: values.parentId || null,
    sortOrder: Number(values.sortOrder),
  });
  const toCreatePayload = (values: CategoryFormValues) => ({
    name: values.name.trim(),
    slug: values.slug.trim() || undefined,
    description: values.description.trim() || undefined,
    image: values.image.trim() || undefined,
    icon: values.icon.trim() || undefined,
    parentId: values.parentId || undefined,
    sortOrder: Number(values.sortOrder),
    isActive: true,
  });

  const confirmDelete = (category: Category) => {
    if (window.confirm(`Supprimer la catégorie « ${category.name} » ?`)) {
      deleteMutation.mutate(category.id);
    }
  };

  if (listQuery.isLoading) {
    return (
      <p className="py-16 text-center text-muted-foreground" role="status">
        Chargement des catégories…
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
          <h1 className="font-heading text-heading-xl text-black-deep">Gestion des catégories</h1>
          <p className="mt-1 text-body-sm text-muted-foreground">
            Organisez les catégories, leur hiérarchie et leur visibilité dans le catalogue.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingCategory(null);
            setShowCreateForm(true);
          }}
          disabled={showCreateForm || Boolean(editingCategory)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nouvelle catégorie
        </Button>
      </div>

      {mutationError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(mutationError).message}</AlertDescription>
        </Alert>
      )}

      {showCreateForm && (
        <CategoryForm
          key="new-category"
          categories={allCategories}
          categoriesLoading={parentCategoriesQuery.isLoading}
          categoriesError={parentCategoriesQuery.error}
          onRetryCategories={() => void parentCategoriesQuery.refetch()}
          pending={createMutation.isPending}
          onCancel={() => setShowCreateForm(false)}
          onSave={values => createMutation.mutate(toCreatePayload(values))}
        />
      )}
      {editingCategory && (
        <CategoryForm
          key={editingCategory.id}
          category={editingCategory}
          categories={allCategories}
          categoriesLoading={parentCategoriesQuery.isLoading}
          categoriesError={parentCategoriesQuery.error}
          onRetryCategories={() => void parentCategoriesQuery.refetch()}
          pending={updateMutation.isPending}
          onCancel={() => setEditingCategory(null)}
          onSave={values => {
            const input = toPayload(values);
            const { parentId, ...inputWithoutParent } = input;
            updateMutation.mutate({
              id: editingCategory.id,
              input:
                values.parentId === editingCategory.parentId
                  ? inputWithoutParent
                  : { ...inputWithoutParent, parentId },
            });
          }}
        />
      )}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <CardTitle>Catégories</CardTitle>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              label="Rechercher"
              placeholder="Nom, slug ou description…"
              value={search}
              onChange={event => {
                setSearch(event.target.value.trimStart());
                setPage(1);
              }}
            />
            <label className="block text-body-sm font-medium">
              Visibilité
              <select
                className={`${inputClassName} mt-2 sm:w-44`}
                value={statusFilter}
                onChange={event => {
                  setStatusFilter(event.target.value as typeof statusFilter);
                  setPage(1);
                }}
              >
                <option value="all">Toutes</option>
                <option value="active">Actives</option>
                <option value="inactive">Inactives</option>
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
          {categories.length ? (
            <div className="space-y-3">
              {categories.map(category => {
                const hasProducts = (category._count?.products ?? 0) > 0;
                const hasChildren = (category._count?.children ?? 0) > 0;
                return (
                  <Card key={category.id}>
                    <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="rounded-lg bg-primary/10 p-2 text-primary">
                          <Tag className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium">{category.name}</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            /{category.slug} · {category.parentName || 'Catégorie racine'}
                          </p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {category._count?.products ?? 0} produit(s) ·{' '}
                            {category._count?.children ?? 0} sous-catégorie(s)
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <span
                          className={`rounded-full px-2.5 py-1 text-caption font-medium ${
                            category.isActive
                              ? 'bg-success/10 text-success'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {category.isActive ? 'Active' : 'Inactive'}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={showCreateForm || Boolean(editingCategory)}
                          onClick={() => setEditingCategory(category)}
                        >
                          Modifier
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          loading={
                            statusMutation.isPending && statusMutation.variables?.id === category.id
                          }
                          disabled={statusMutation.isPending || deleteMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({ id: category.id, isActive: !category.isActive })
                          }
                        >
                          {category.isActive ? 'Désactiver' : 'Activer'}
                        </Button>
                        <div>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={
                              hasProducts ||
                              hasChildren ||
                              deleteMutation.isPending ||
                              statusMutation.isPending
                            }
                            loading={
                              deleteMutation.isPending && deleteMutation.variables === category.id
                            }
                            onClick={() => confirmDelete(category)}
                            title={
                              hasProducts || hasChildren
                                ? 'La catégorie doit être vide pour être supprimée.'
                                : undefined
                            }
                          >
                            Supprimer
                          </Button>
                          {(hasProducts || hasChildren) && (
                            <p className="mt-1 max-w-48 text-right text-caption text-muted-foreground">
                              Suppression indisponible : catégorie non vide.
                            </p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {(listQuery.data?.meta.totalPages ?? 0) > 1 && (
                <nav
                  className="flex items-center justify-center gap-3 pt-3"
                  aria-label="Pagination des catégories"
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
              <Tag className="h-10 w-10 text-primary" aria-hidden="true" />
              <h2 className="mt-4 font-heading text-heading-md">Aucune catégorie trouvée</h2>
              <p className="mt-2 text-body-sm text-muted-foreground">
                Les catégories correspondant à vos filtres apparaîtront ici.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
