import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { relaysAdminService } from '@/services/relays.admin.service';
import type {
  AdminRelayPoint,
  RelayPointInput,
  RelayPointUpdateInput,
  RelayStatus,
} from '@/types/relays';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, MapPin, Plus } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

interface RelayForm {
  name: string;
  code: string;
  address: string;
  commune: string;
  city: string;
  latitude: string;
  longitude: string;
  phone: string;
  email: string;
  openingHours: string;
  capacity: string;
  managerName: string;
  managerPhone: string;
}

const blankForm: RelayForm = {
  name: '',
  code: '',
  address: '',
  commune: '',
  city: '',
  latitude: '',
  longitude: '',
  phone: '',
  email: '',
  openingHours: '',
  capacity: '',
  managerName: '',
  managerPhone: '',
};

const statusLabels: Record<RelayStatus, string> = {
  PENDING_SETUP: 'Installation en attente',
  ACTIVE: 'Actif',
  INACTIVE: 'Inactif',
  MAINTENANCE: 'Maintenance',
  FULL: 'Complet',
};

const inputClassName = 'h-11 w-full rounded-md border border-input bg-background px-3 text-body-sm';

function formFromRelay(relay: AdminRelayPoint): RelayForm {
  return {
    name: relay.name,
    code: relay.code,
    address: relay.address,
    commune: relay.commune,
    city: relay.city,
    latitude: relay.latitude === null ? '' : String(relay.latitude),
    longitude: relay.longitude === null ? '' : String(relay.longitude),
    phone: relay.phone ?? '',
    email: relay.email ?? '',
    openingHours: relay.openingHours ? JSON.stringify(relay.openingHours, null, 2) : '',
    capacity: String(relay.capacity),
    managerName: relay.managerName ?? '',
    managerPhone: relay.managerPhone ?? '',
  };
}

function optionalNumber(value: string): number | undefined {
  return value.trim() ? Number(value) : undefined;
}

function relayInput(form: RelayForm): Omit<RelayPointInput, 'code'> {
  let openingHours: Record<string, unknown> | undefined;
  if (form.openingHours.trim()) {
    const parsed: unknown = JSON.parse(form.openingHours);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('Les horaires doivent être un objet JSON.');
    }
    openingHours = Object.fromEntries(Object.entries(parsed));
  }

  const capacity = Number(form.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
    throw new Error('La capacité doit être un nombre entier entre 1 et 10 000.');
  }

  const common = {
    name: form.name.trim(),
    address: form.address.trim(),
    commune: form.commune.trim(),
    city: form.city.trim(),
    latitude: optionalNumber(form.latitude),
    longitude: optionalNumber(form.longitude),
    phone: form.phone.trim() || undefined,
    email: form.email.trim() || undefined,
    openingHours,
    capacity,
    managerName: form.managerName.trim() || undefined,
    managerPhone: form.managerPhone.trim() || undefined,
  };
  return common;
}

export function RelaysPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<RelayStatus | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState<RelayForm>(blankForm);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['relays', 'admin', page, statusFilter, search],
    queryFn: () =>
      relaysAdminService.list({
        page,
        limit: 20,
        status: statusFilter || undefined,
        search: search || undefined,
      }),
  });
  const detailQuery = useQuery({
    queryKey: ['relays', 'admin', 'detail', selectedId],
    queryFn: () => relaysAdminService.getById(selectedId),
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    if (detailQuery.data && isFormOpen) {
      setForm(formFromRelay(detailQuery.data));
    }
  }, [detailQuery.data, isFormOpen]);

  const refreshRelayData = async (id?: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['relays', 'admin'] }),
      queryClient.invalidateQueries({ queryKey: ['relays', 'locator'] }),
      queryClient.invalidateQueries({ queryKey: ['checkout', 'relays'] }),
    ]);
    if (id) {
      await queryClient.invalidateQueries({ queryKey: ['relays', 'admin', 'detail', id] });
    }
  };

  const createMutation = useMutation({
    mutationFn: (input: RelayPointInput) => relaysAdminService.create(input),
    onSuccess: async relay => {
      setSuccessMessage(`Le point relais ${relay.name} a été créé.`);
      setIsFormOpen(false);
      setForm(blankForm);
      await refreshRelayData();
    },
  });
  const updateMutation = useMutation({
    mutationFn: (input: RelayPointUpdateInput) => {
      if (!selectedId) throw new Error('Sélectionnez un point relais à modifier.');
      return relaysAdminService.update(selectedId, input);
    },
    onSuccess: async relay => {
      setSuccessMessage(`Le point relais ${relay.name} a été mis à jour.`);
      setIsFormOpen(false);
      setSelectedId('');
      await refreshRelayData(relay.id);
    },
  });
  const activeMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      relaysAdminService.setActive(id, active),
    onSuccess: async relay => {
      setSuccessMessage(
        `Le point relais ${relay.name} a été ${relay.isActive ? 'activé' : 'désactivé'}.`
      );
      await refreshRelayData(relay.id);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await relaysAdminService.delete(id);
      return id;
    },
    onSuccess: async deletedId => {
      setSuccessMessage('Le point relais a été supprimé.');
      if (selectedId === deletedId) {
        setSelectedId('');
        setIsFormOpen(false);
      }
      await refreshRelayData();
    },
  });

  const operationError =
    createMutation.error || updateMutation.error || activeMutation.error || deleteMutation.error;
  const mutationPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    activeMutation.isPending ||
    deleteMutation.isPending;
  const relays = listQuery.data?.data ?? [];
  const totalPages = listQuery.data?.meta.totalPages ?? 0;

  const beginCreate = () => {
    setSelectedId('');
    setForm(blankForm);
    setFormError(null);
    setSuccessMessage(null);
    setIsFormOpen(true);
  };

  const beginEdit = (relay: AdminRelayPoint) => {
    setSelectedId(relay.id);
    setForm(formFromRelay(relay));
    setFormError(null);
    setSuccessMessage(null);
    setIsFormOpen(true);
  };

  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);
    try {
      const input = relayInput(form);
      if (selectedId) {
        updateMutation.mutate(input);
      } else {
        createMutation.mutate({
          ...input,
          code: form.code.trim().toUpperCase(),
        });
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Vérifiez les données saisies.');
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const updateField = (field: keyof RelayForm, value: string) => {
    setForm(current => ({ ...current, [field]: value }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-heading-xl text-black-deep">
            Gestion des points relais
          </h1>
          <p className="mt-1 text-body-sm text-muted-foreground">
            Consultez et maintenez les informations réelles des points AFRICARELAY.
          </p>
        </div>
        <Button type="button" onClick={beginCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ajouter un point relais
        </Button>
      </div>

      {operationError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(operationError).message}</AlertDescription>
        </Alert>
      )}
      {formError && (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      {successMessage && (
        <Alert variant="success">
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Points relais</CardTitle>
          <label className="w-full text-body-sm sm:w-64">
            Filtrer par statut
            <select
              className={`${inputClassName} mt-2`}
              value={statusFilter}
              onChange={event => {
                setStatusFilter(event.target.value as RelayStatus | '');
                setPage(1);
              }}
            >
              <option value="">Tous les statuts</option>
              {(Object.keys(statusLabels) as RelayStatus[]).map(status => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
          </label>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitSearch} className="mb-5 flex flex-col gap-3 sm:flex-row">
            <input
              className={inputClassName}
              aria-label="Rechercher un point relais"
              placeholder="Nom, code, commune ou adresse"
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
            />
            <Button type="submit">Rechercher</Button>
          </form>

          {listQuery.isLoading ? (
            <p className="py-12 text-center text-muted-foreground" role="status">
              Chargement des points relais...
            </p>
          ) : listQuery.isError ? (
            <div className="space-y-3">
              <Alert variant="destructive">
                <AlertDescription>{normalizeApiError(listQuery.error).message}</AlertDescription>
              </Alert>
              <Button type="button" variant="outline" onClick={() => void listQuery.refetch()}>
                Réessayer
              </Button>
            </div>
          ) : relays.length ? (
            <div className="space-y-3">
              {relays.map(relay => (
                <Card key={relay.id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="rounded-lg bg-primary/10 p-2 text-primary">
                        <MapPin className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium">{relay.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {relay.code} · {relay.address}, {relay.commune}, {relay.city}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {statusLabels[relay.status]} · Places disponibles :{' '}
                          {relay.availableCapacity}
                          {relay.phone ? ` · ${relay.phone}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={mutationPending}
                        onClick={() => beginEdit(relay)}
                      >
                        Modifier
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={mutationPending}
                        loading={activeMutation.isPending}
                        onClick={() =>
                          activeMutation.mutate({ id: relay.id, active: !relay.isActive })
                        }
                      >
                        {relay.isActive ? 'Désactiver' : 'Activer'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={mutationPending}
                        loading={deleteMutation.isPending}
                        onClick={() => {
                          if (window.confirm(`Supprimer le point relais « ${relay.name} » ?`)) {
                            deleteMutation.mutate(relay.id);
                          }
                        }}
                      >
                        Supprimer
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {totalPages > 1 && (
                <nav
                  className="flex items-center justify-center gap-3 pt-3"
                  aria-label="Pagination des points relais"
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
                    Page {page} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Page suivante"
                    disabled={page >= totalPages}
                    onClick={() => setPage(current => current + 1)}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </nav>
              )}
            </div>
          ) : (
            <p className="py-12 text-center text-muted-foreground">
              Aucun point relais ne correspond à ces filtres.
            </p>
          )}
        </CardContent>
      </Card>

      {isFormOpen && (
        <Card>
          <CardHeader>
            <CardTitle>
              {selectedId ? 'Modifier le point relais' : 'Ajouter un point relais'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedId && detailQuery.isLoading && (
              <p className="mb-4 text-body-sm text-muted-foreground" role="status">
                Chargement des informations complètes...
              </p>
            )}
            {selectedId && detailQuery.isError && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{normalizeApiError(detailQuery.error).message}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2">
              <label className="text-body-sm font-medium">
                Nom
                <input
                  className={`${inputClassName} mt-2`}
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.name}
                  onChange={event => updateField('name', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Code
                <input
                  className={`${inputClassName} mt-2`}
                  required={!selectedId}
                  minLength={3}
                  maxLength={20}
                  pattern="[A-Z0-9_-]+"
                  value={form.code}
                  onChange={event => updateField('code', event.target.value.toUpperCase())}
                  disabled={Boolean(selectedId) || mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium sm:col-span-2">
                Adresse
                <input
                  className={`${inputClassName} mt-2`}
                  required
                  minLength={5}
                  maxLength={200}
                  value={form.address}
                  onChange={event => updateField('address', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Commune
                <input
                  className={`${inputClassName} mt-2`}
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.commune}
                  onChange={event => updateField('commune', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Ville
                <input
                  className={`${inputClassName} mt-2`}
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.city}
                  onChange={event => updateField('city', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Capacité totale
                <input
                  className={`${inputClassName} mt-2`}
                  type="number"
                  min="1"
                  max="10000"
                  step="1"
                  required
                  value={form.capacity}
                  onChange={event => updateField('capacity', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Téléphone
                <input
                  className={`${inputClassName} mt-2`}
                  maxLength={20}
                  value={form.phone}
                  onChange={event => updateField('phone', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                E-mail
                <input
                  className={`${inputClassName} mt-2`}
                  type="email"
                  maxLength={100}
                  value={form.email}
                  onChange={event => updateField('email', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Latitude (optionnelle)
                <input
                  className={`${inputClassName} mt-2`}
                  type="number"
                  min="-90"
                  max="90"
                  step="any"
                  value={form.latitude}
                  onChange={event => updateField('latitude', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Longitude (optionnelle)
                <input
                  className={`${inputClassName} mt-2`}
                  type="number"
                  min="-180"
                  max="180"
                  step="any"
                  value={form.longitude}
                  onChange={event => updateField('longitude', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Responsable (optionnel)
                <input
                  className={`${inputClassName} mt-2`}
                  maxLength={100}
                  value={form.managerName}
                  onChange={event => updateField('managerName', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium">
                Téléphone du responsable (optionnel)
                <input
                  className={`${inputClassName} mt-2`}
                  maxLength={20}
                  value={form.managerPhone}
                  onChange={event => updateField('managerPhone', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <label className="text-body-sm font-medium sm:col-span-2">
                Horaires d’ouverture (JSON optionnel)
                <textarea
                  className="mt-2 min-h-24 w-full rounded-md border border-input bg-background p-3 text-body-sm"
                  value={form.openingHours}
                  onChange={event => updateField('openingHours', event.target.value)}
                  disabled={mutationPending}
                />
              </label>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button
                  type="submit"
                  loading={createMutation.isPending || updateMutation.isPending}
                  disabled={Boolean(selectedId && detailQuery.isError)}
                >
                  {selectedId ? 'Enregistrer les modifications' : 'Créer le point relais'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={mutationPending}
                  onClick={() => {
                    setIsFormOpen(false);
                    setSelectedId('');
                    setForm(blankForm);
                    setFormError(null);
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
