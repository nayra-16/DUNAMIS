import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { stockService } from '@/services/stock.service';
import type { InventoryStatus, StockInventory } from '@/types/stock';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const inventoryStatusLabels: Record<InventoryStatus, string> = {
  OK: 'Disponible',
  LOW: 'Stock faible',
  OUT: 'Épuisé',
  OVERSTOCK: 'Surstock',
};

const inputClassName = 'h-11 w-full rounded-md border border-input bg-background px-3 text-body-sm';

export function InventoryPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const productId = searchParams.get('productId') ?? '';
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<InventoryStatus | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedInventory, setSelectedInventory] = useState<StockInventory | null>(null);
  const [newQuantity, setNewQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const inventoryQuery = useQuery({
    queryKey: ['stock', 'inventories', page, status, search, productId],
    queryFn: () =>
      stockService.listInventories({
        page,
        limit: 20,
        search: search || undefined,
        status: status || undefined,
        productId: productId || undefined,
      }),
  });
  const summaryQuery = useQuery({
    queryKey: ['stock', 'summary'],
    queryFn: () => stockService.getSummary(),
  });
  const alertsQuery = useQuery({
    queryKey: ['stock', 'alerts'],
    queryFn: () => stockService.getLowStockAlerts(),
  });

  const adjustmentMutation = useMutation({
    mutationFn: () => {
      if (!selectedInventory || newQuantity === '' || !reason.trim()) {
        throw new Error('Sélectionnez un inventaire et indiquez la quantité ainsi que le motif.');
      }
      return stockService.adjust({
        inventoryId: selectedInventory.id,
        newQuantity: Number(newQuantity),
        reason: reason.trim(),
      });
    },
    onSuccess: async () => {
      setSuccessMessage('L’ajustement du stock a été enregistré.');
      setSelectedInventory(null);
      setNewQuantity('');
      setReason('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['stock'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] }),
      ]);
    },
  });

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const submitAdjustment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      !selectedInventory ||
      !window.confirm(
        `Confirmer l’ajustement du stock de « ${selectedInventory.productName ?? selectedInventory.productSku ?? 'ce produit'} » ?`
      )
    ) {
      return;
    }
    setSuccessMessage(null);
    adjustmentMutation.mutate();
  };

  const inventories = inventoryQuery.data?.data ?? [];
  const alerts = alertsQuery.data ?? [];
  const summary = summaryQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-heading-xl text-black-deep">Gestion des stocks</h1>
        <p className="mt-1 text-body-sm text-muted-foreground">
          Consultez les quantités disponibles et enregistrez les ajustements avec leur motif.
        </p>
      </div>

      {successMessage && (
        <Alert variant="success">
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      )}
      {adjustmentMutation.isError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(adjustmentMutation.error).message}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          ['Produits', summary?.totalProducts],
          ['Quantité disponible', summary?.totalAvailable],
          ['Stocks faibles', summary?.lowStockCount],
          ['Ruptures', summary?.outOfStockCount],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="p-5">
              <p className="text-caption text-muted-foreground">{label}</p>
              <p className="mt-1 font-heading text-heading-lg font-bold text-black-deep">
                {summaryQuery.isLoading ? '…' : summaryQuery.isError ? '—' : value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {(summaryQuery.isError || alertsQuery.isError) && (
        <div className="space-y-3">
          {summaryQuery.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Résumé du stock : {normalizeApiError(summaryQuery.error).message}
              </AlertDescription>
            </Alert>
          )}
          {alertsQuery.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Alertes : {normalizeApiError(alertsQuery.error).message}
              </AlertDescription>
            </Alert>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (summaryQuery.isError) void summaryQuery.refetch();
              if (alertsQuery.isError) void alertsQuery.refetch();
            }}
          >
            Réessayer
          </Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" aria-hidden="true" />
            Alertes de stock
          </CardTitle>
        </CardHeader>
        <CardContent>
          {alertsQuery.isLoading ? (
            <p className="py-4 text-center text-muted-foreground" role="status">
              Chargement des alertes...
            </p>
          ) : alertsQuery.isError ? (
            <p className="text-body-sm text-muted-foreground">
              Les alertes ne peuvent pas être chargées.
            </p>
          ) : alerts.length ? (
            <div className="space-y-3">
              {alerts.map(alert => (
                <div
                  key={alert.inventory.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning/5 p-3"
                >
                  <div>
                    <p className="font-medium text-body-sm">
                      {alert.inventory.productName ?? alert.inventory.productSku ?? 'Produit'}
                    </p>
                    <p className="text-caption text-muted-foreground">
                      {alert.message} · Disponible : {alert.inventory.availableQty}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedInventory(alert.inventory);
                      setNewQuantity(String(alert.inventory.quantity));
                      adjustmentMutation.reset();
                    }}
                  >
                    Ajuster
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-center text-muted-foreground">Aucune alerte de stock.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Inventaires</CardTitle>
          <label className="w-full text-body-sm sm:w-64">
            Filtrer par statut
            <select
              className={`${inputClassName} mt-2`}
              value={status}
              onChange={event => {
                setStatus(event.target.value as InventoryStatus | '');
                setPage(1);
              }}
            >
              <option value="">Tous les statuts</option>
              {(Object.keys(inventoryStatusLabels) as InventoryStatus[]).map(itemStatus => (
                <option key={itemStatus} value={itemStatus}>
                  {inventoryStatusLabels[itemStatus]}
                </option>
              ))}
            </select>
          </label>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitSearch} className="mb-5 flex flex-col gap-3 sm:flex-row">
            <input
              className={inputClassName}
              aria-label="Rechercher un produit ou SKU"
              placeholder="Nom, référence ou SKU"
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
            />
            <Button type="submit">Rechercher</Button>
          </form>

          {inventoryQuery.isLoading ? (
            <p className="py-12 text-center text-muted-foreground" role="status">
              Chargement des inventaires...
            </p>
          ) : inventoryQuery.isError ? (
            <div className="space-y-3">
              <Alert variant="destructive">
                <AlertDescription>
                  {normalizeApiError(inventoryQuery.error).message}
                </AlertDescription>
              </Alert>
              <Button type="button" variant="outline" onClick={() => void inventoryQuery.refetch()}>
                Réessayer
              </Button>
            </div>
          ) : inventories.length ? (
            <div className="space-y-3">
              {inventories.map(inventory => (
                <Card key={inventory.id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="rounded-lg bg-primary/10 p-2 text-primary">
                        <Package className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium">
                          {inventory.productName ?? inventory.productSku ?? inventory.productId}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {inventory.productReference ?? inventory.productSku ?? ''}
                          {inventory.variantName ? ` · ${inventory.variantName}` : ''}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {inventoryStatusLabels[inventory.status]}
                          {inventory.location ? ` · ${inventory.location}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      <div className="text-sm sm:text-right">
                        <p>En stock : {inventory.quantity}</p>
                        <p className="text-muted-foreground">
                          Réservé : {inventory.reservedQty} · Disponible : {inventory.availableQty}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedInventory(inventory);
                          setNewQuantity(String(inventory.quantity));
                          setSuccessMessage(null);
                          adjustmentMutation.reset();
                        }}
                      >
                        Ajuster
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {(inventoryQuery.data?.meta.totalPages ?? 0) > 1 && (
                <nav
                  className="flex items-center justify-center gap-3 pt-3"
                  aria-label="Pagination des inventaires"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Page précédente"
                    disabled={page <= 1}
                    onClick={() => setPage(current => current - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="text-sm">
                    Page {page} / {inventoryQuery.data?.meta.totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Page suivante"
                    disabled={page >= (inventoryQuery.data?.meta.totalPages ?? 0)}
                    onClick={() => setPage(current => current + 1)}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </nav>
              )}
            </div>
          ) : (
            <p className="py-12 text-center text-muted-foreground">
              Aucun inventaire ne correspond à ces filtres.
            </p>
          )}
        </CardContent>
      </Card>

      {selectedInventory && (
        <Card>
          <CardHeader>
            <CardTitle>
              Ajuster le stock —{' '}
              {selectedInventory.productName ?? selectedInventory.productSku ?? 'Produit'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitAdjustment} className="grid gap-4 sm:grid-cols-2">
              <label className="text-body-sm font-medium">
                Nouvelle quantité
                <input
                  className={`${inputClassName} mt-2`}
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={newQuantity}
                  onChange={event => setNewQuantity(event.target.value)}
                  disabled={adjustmentMutation.isPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Motif (minimum 5 caractères)
                <input
                  className={`${inputClassName} mt-2`}
                  required
                  minLength={5}
                  maxLength={500}
                  value={reason}
                  onChange={event => setReason(event.target.value)}
                  disabled={adjustmentMutation.isPending}
                />
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <Button
                  type="submit"
                  loading={adjustmentMutation.isPending}
                  disabled={newQuantity === '' || reason.trim().length < 5}
                >
                  Enregistrer l’ajustement
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={adjustmentMutation.isPending}
                  onClick={() => {
                    setSelectedInventory(null);
                    setNewQuantity('');
                    setReason('');
                  }}
                >
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
