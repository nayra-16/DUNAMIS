import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import {
  userService,
  type AdminUserCreateInput,
  type AdminUserUpdateInput,
} from '@/services/user.service';
import type { UserRole, UserStatus } from '@/types/user';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, Users } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

const roleLabels: Record<UserRole, string> = {
  CLIENT: 'Client',
  ADMIN: 'Administrateur',
  DIRECTION: 'Direction',
  CONSEILLER: 'Conseiller',
  COMMERCIAL: 'Commercial',
  STOCK_MANAGER: 'Gestionnaire de stock',
  RELAY_AGENT: 'Agent relais',
  DELIVERY_AGENT: 'Agent de livraison',
  TECHNICIAN: 'Technicien',
  TECH_LEAD: 'Responsable technique',
  LOGISTICS_MANAGER: 'Responsable logistique',
  ACCOUNTANT: 'Comptable',
};

const statusLabels: Record<UserStatus, string> = {
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  PENDING_VERIFICATION: 'Vérification en attente',
  DELETED: 'Supprimé',
};

const statusTransitions: Partial<Record<UserStatus, UserStatus[]>> = {
  ACTIVE: ['SUSPENDED'],
  SUSPENDED: ['ACTIVE'],
  PENDING_VERIFICATION: ['ACTIVE', 'SUSPENDED'],
};

const inputClassName = 'h-11 w-full rounded-md border border-input bg-background px-3 text-body-sm';

interface ProfileForm {
  firstName: string;
  lastName: string;
  phone: string;
}

interface CreateForm extends ProfileForm {
  email: string;
  password: string;
  role: UserRole;
}

const emptyCreateForm: CreateForm = {
  email: '',
  password: '',
  firstName: '',
  lastName: '',
  phone: '',
  role: 'DELIVERY_AGENT',
};

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [selectedId, setSelectedId] = useState('');
  const [profile, setProfile] = useState<ProfileForm>({ firstName: '', lastName: '', phone: '' });
  const [nextStatus, setNextStatus] = useState<UserStatus | ''>('');
  const [statusReason, setStatusReason] = useState('');
  const [nextRole, setNextRole] = useState<UserRole | ''>('');
  const [roleReason, setRoleReason] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [createForm, setCreateForm] = useState<CreateForm>(emptyCreateForm);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['users', 'admin', page, search, roleFilter, statusFilter],
    queryFn: () =>
      userService.listUsers({
        page,
        limit: 20,
        search: search || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      }),
  });
  const detailQuery = useQuery({
    queryKey: ['users', 'admin', 'detail', selectedId],
    queryFn: () => userService.getAdminUser(selectedId),
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    const selected = detailQuery.data;
    if (!selected) return;
    setProfile({
      firstName: selected.firstName,
      lastName: selected.lastName,
      phone: selected.phone ?? '',
    });
    setNextStatus(statusTransitions[selected.status]?.[0] ?? '');
    setNextRole(selected.role);
    setStatusReason('');
    setRoleReason('');
    setDeleteReason('');
  }, [detailQuery.data]);

  const refreshUsers = async (id?: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['users', 'admin'] }),
      id
        ? queryClient.invalidateQueries({ queryKey: ['users', 'admin', 'detail', id] })
        : Promise.resolve(),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (input: AdminUserCreateInput) => userService.createAdminUser(input),
    onSuccess: async created => {
      setIsCreateOpen(false);
      setCreateForm(emptyCreateForm);
      setSuccessMessage(`Le compte de ${created.firstName} ${created.lastName} a été créé.`);
      setPage(1);
      setSearch('');
      setSearchInput('');
      setRoleFilter('');
      setStatusFilter('');
      await refreshUsers();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AdminUserUpdateInput }) =>
      userService.updateAdminUser(id, input),
    onSuccess: async updated => {
      setSuccessMessage('Les informations du compte ont été mises à jour.');
      await refreshUsers(updated.id);
    },
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: UserStatus; reason: string }) =>
      userService.updateAdminUserStatus(id, { status, reason }),
    onSuccess: async updated => {
      setSuccessMessage(`Le statut du compte est maintenant « ${statusLabels[updated.status]} ».`);
      setNextStatus(statusTransitions[updated.status]?.[0] ?? '');
      setStatusReason('');
      await refreshUsers(updated.id);
    },
  });
  const roleMutation = useMutation({
    mutationFn: ({ id, role, reason }: { id: string; role: UserRole; reason: string }) =>
      userService.updateAdminUserRole(id, { role, reason }),
    onSuccess: async updated => {
      setSuccessMessage(`Le rôle du compte est maintenant « ${roleLabels[updated.role]} ».`);
      setRoleReason('');
      await refreshUsers(updated.id);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      userService.deleteAdminUser(id, reason),
    onSuccess: async () => {
      setSuccessMessage('Le compte a été désactivé et supprimé (suppression logique).');
      setSelectedId('');
      await refreshUsers();
    },
  });

  const operationError =
    createMutation.error ||
    updateMutation.error ||
    statusMutation.error ||
    roleMutation.error ||
    deleteMutation.error;
  const selected = detailQuery.data;
  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    statusMutation.isPending ||
    roleMutation.isPending ||
    deleteMutation.isPending;

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const submitProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    updateMutation.mutate({
      id: selected.id,
      input: {
        firstName: profile.firstName.trim(),
        lastName: profile.lastName.trim(),
        phone: profile.phone.trim() || null,
      },
    });
  };

  const submitCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input: AdminUserCreateInput = {
      email: createForm.email.trim(),
      password: createForm.password,
      firstName: createForm.firstName.trim(),
      lastName: createForm.lastName.trim(),
      phone: createForm.phone.trim() || undefined,
      role: createForm.role,
      status: 'ACTIVE',
    };
    createMutation.mutate(input);
  };

  if (listQuery.isLoading) {
    return (
      <p className="py-16 text-center text-muted-foreground" role="status">
        Chargement des utilisateurs...
      </p>
    );
  }

  if (listQuery.isError) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(listQuery.error).message}</AlertDescription>
        </Alert>
        <Button type="button" variant="outline" onClick={() => void listQuery.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  if (!listQuery.data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          La réponse du serveur ne contient pas la liste des utilisateurs.
        </AlertDescription>
      </Alert>
    );
  }

  const users = listQuery.data.data;
  const totalPages = listQuery.data.meta.totalPages;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-heading-xl text-black-deep">Gestion des utilisateurs</h1>
          <p className="mt-1 text-body-sm text-muted-foreground">
            Consultez les comptes et gérez les profils, rôles et statuts selon les autorisations.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setIsCreateOpen(value => !value);
            setSuccessMessage(null);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {isCreateOpen ? 'Fermer' : 'Créer un compte'}
        </Button>
      </div>

      {operationError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(operationError).message}</AlertDescription>
        </Alert>
      )}
      {successMessage && (
        <Alert variant="success">
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      )}

      {isCreateOpen && (
        <Card>
          <CardHeader>
            <CardTitle>Créer un compte professionnel</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitCreate} className="grid gap-4 sm:grid-cols-2">
              <label className="text-body-sm">
                Adresse e-mail
                <input
                  className={`${inputClassName} mt-2`}
                  type="email"
                  required
                  autoComplete="email"
                  value={createForm.email}
                  onChange={event =>
                    setCreateForm(current => ({ ...current, email: event.target.value }))
                  }
                />
              </label>
              <label className="text-body-sm">
                Mot de passe initial
                <input
                  className={`${inputClassName} mt-2`}
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={createForm.password}
                  onChange={event =>
                    setCreateForm(current => ({ ...current, password: event.target.value }))
                  }
                />
              </label>
              <label className="text-body-sm">
                Prénom
                <input
                  className={`${inputClassName} mt-2`}
                  required
                  maxLength={50}
                  value={createForm.firstName}
                  onChange={event =>
                    setCreateForm(current => ({ ...current, firstName: event.target.value }))
                  }
                />
              </label>
              <label className="text-body-sm">
                Nom
                <input
                  className={`${inputClassName} mt-2`}
                  required
                  maxLength={50}
                  value={createForm.lastName}
                  onChange={event =>
                    setCreateForm(current => ({ ...current, lastName: event.target.value }))
                  }
                />
              </label>
              <label className="text-body-sm">
                Téléphone
                <input
                  className={`${inputClassName} mt-2`}
                  type="tel"
                  value={createForm.phone}
                  onChange={event =>
                    setCreateForm(current => ({ ...current, phone: event.target.value }))
                  }
                />
              </label>
              <label className="text-body-sm">
                Rôle
                <select
                  className={`${inputClassName} mt-2`}
                  value={createForm.role}
                  onChange={event =>
                    setCreateForm(current => ({ ...current, role: event.target.value as UserRole }))
                  }
                >
                  {Object.entries(roleLabels)
                    .filter(([role]) => role !== 'CLIENT')
                    .map(([role, label]) => (
                      <option key={role} value={role}>
                        {label}
                      </option>
                    ))}
                </select>
              </label>
              <p className="text-caption text-muted-foreground sm:col-span-2">
                Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule,
                un chiffre et un caractère spécial. Transmettez-le au titulaire par un canal
                sécurisé.
              </p>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" loading={createMutation.isPending}>
                  Créer le compte
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={createMutation.isPending}
                  onClick={() => {
                    setCreateForm(emptyCreateForm);
                    setIsCreateOpen(false);
                  }}
                >
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Comptes ({listQuery.data.meta.total})</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitSearch} className="mb-5 grid gap-3 sm:grid-cols-4">
            <input
              className={inputClassName}
              aria-label="Rechercher un utilisateur"
              placeholder="Nom, e-mail ou téléphone"
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
            />
            <select
              className={inputClassName}
              aria-label="Filtrer par rôle"
              value={roleFilter}
              onChange={event => {
                setRoleFilter(event.target.value as UserRole | '');
                setPage(1);
              }}
            >
              <option value="">Tous les rôles</option>
              {Object.entries(roleLabels).map(([role, label]) => (
                <option key={role} value={role}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className={inputClassName}
              aria-label="Filtrer par statut"
              value={statusFilter}
              onChange={event => {
                setStatusFilter(event.target.value as UserStatus | '');
                setPage(1);
              }}
            >
              <option value="">Tous les statuts</option>
              {Object.entries(statusLabels).map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </select>
            <Button type="submit">Rechercher</Button>
          </form>

          {users.length ? (
            <div className="space-y-3">
              {users.map(account => (
                <Card key={account.id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="rounded-lg bg-primary/10 p-2 text-primary">
                        <Users className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium">
                          {account.firstName} {account.lastName}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">{account.email}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {roleLabels[account.role]} · {statusLabels[account.status]}
                          {account._count ? ` · ${account._count.orders} commande(s)` : ''}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-expanded={selectedId === account.id}
                      onClick={() => {
                        setSelectedId(current => (current === account.id ? '' : account.id));
                        setSuccessMessage(null);
                      }}
                    >
                      {selectedId === account.id ? 'Fermer' : 'Gérer le compte'}
                    </Button>
                  </CardContent>
                </Card>
              ))}
              {totalPages > 1 && (
                <nav
                  className="flex items-center justify-center gap-3 pt-3"
                  aria-label="Pagination des utilisateurs"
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
            <p className="py-12 text-center text-muted-foreground">Aucun utilisateur trouvé.</p>
          )}
        </CardContent>
      </Card>

      {selectedId && (
        <Card>
          <CardHeader>
            <CardTitle>
              {detailQuery.isLoading
                ? 'Chargement du compte...'
                : selected
                  ? `${selected.firstName} ${selected.lastName}`
                  : 'Détail du compte'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {detailQuery.isError ? (
              <div className="space-y-3">
                <Alert variant="destructive">
                  <AlertDescription>
                    {normalizeApiError(detailQuery.error).message}
                  </AlertDescription>
                </Alert>
                <Button type="button" variant="outline" onClick={() => void detailQuery.refetch()}>
                  Réessayer
                </Button>
              </div>
            ) : selected ? (
              <div className="space-y-6">
                <div className="grid gap-2 text-body-sm sm:grid-cols-2">
                  <p>E-mail : {selected.email}</p>
                  <p>Téléphone : {selected.phone || 'Non renseigné'}</p>
                  <p>Rôle : {roleLabels[selected.role]}</p>
                  <p>Statut : {statusLabels[selected.status]}</p>
                  <p>Adresse e-mail vérifiée : {selected.emailVerified ? 'Oui' : 'Non'}</p>
                  <p>
                    Dernière connexion :{' '}
                    {selected.lastLoginAt
                      ? new Date(selected.lastLoginAt).toLocaleString('fr-FR')
                      : 'Aucune'}
                  </p>
                </div>

                <form onSubmit={submitProfile} className="grid gap-3 sm:grid-cols-3">
                  <label className="text-body-sm">
                    Prénom
                    <input
                      className={`${inputClassName} mt-2`}
                      required
                      maxLength={50}
                      value={profile.firstName}
                      onChange={event =>
                        setProfile(current => ({ ...current, firstName: event.target.value }))
                      }
                    />
                  </label>
                  <label className="text-body-sm">
                    Nom
                    <input
                      className={`${inputClassName} mt-2`}
                      required
                      maxLength={50}
                      value={profile.lastName}
                      onChange={event =>
                        setProfile(current => ({ ...current, lastName: event.target.value }))
                      }
                    />
                  </label>
                  <label className="text-body-sm">
                    Téléphone
                    <input
                      className={`${inputClassName} mt-2`}
                      type="tel"
                      value={profile.phone}
                      onChange={event =>
                        setProfile(current => ({ ...current, phone: event.target.value }))
                      }
                    />
                  </label>
                  <div className="sm:col-span-3">
                    <Button type="submit" loading={updateMutation.isPending} disabled={isPending}>
                      Enregistrer le profil
                    </Button>
                  </div>
                </form>

                <div className="grid gap-4 lg:grid-cols-2">
                  <form
                    className="space-y-3"
                    onSubmit={event => {
                      event.preventDefault();
                      if (nextStatus && statusReason.trim().length >= 5) {
                        statusMutation.mutate({
                          id: selected.id,
                          status: nextStatus,
                          reason: statusReason.trim(),
                        });
                      }
                    }}
                  >
                    <label className="block text-body-sm">
                      Nouveau statut
                      <select
                        className={`${inputClassName} mt-2`}
                        value={nextStatus}
                        disabled={
                          !statusTransitions[selected.status]?.length ||
                          isPending ||
                          selected.id === currentUser?.id
                        }
                        onChange={event => setNextStatus(event.target.value as UserStatus | '')}
                      >
                        {(statusTransitions[selected.status] ?? []).map(status => (
                          <option key={status} value={status}>
                            {statusLabels[status]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-body-sm">
                      Motif (minimum 5 caractères)
                      <input
                        className={`${inputClassName} mt-2`}
                        required
                        minLength={5}
                        value={statusReason}
                        onChange={event => setStatusReason(event.target.value)}
                      />
                    </label>
                    <Button
                      type="submit"
                      loading={statusMutation.isPending}
                      disabled={isPending || !nextStatus || selected.id === currentUser?.id}
                    >
                      Mettre à jour le statut
                    </Button>
                  </form>

                  <form
                    className="space-y-3"
                    onSubmit={event => {
                      event.preventDefault();
                      if (nextRole && roleReason.trim().length >= 5 && nextRole !== selected.role) {
                        roleMutation.mutate({
                          id: selected.id,
                          role: nextRole,
                          reason: roleReason.trim(),
                        });
                      }
                    }}
                  >
                    <label className="block text-body-sm">
                      Nouveau rôle
                      <select
                        className={`${inputClassName} mt-2`}
                        value={nextRole}
                        disabled={isPending || selected.id === currentUser?.id}
                        onChange={event => setNextRole(event.target.value as UserRole)}
                      >
                        {Object.entries(roleLabels).map(([role, label]) => (
                          <option key={role} value={role}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-body-sm">
                      Motif (minimum 5 caractères)
                      <input
                        className={`${inputClassName} mt-2`}
                        required
                        minLength={5}
                        value={roleReason}
                        onChange={event => setRoleReason(event.target.value)}
                      />
                    </label>
                    <Button
                      type="submit"
                      loading={roleMutation.isPending}
                      disabled={isPending || !nextRole || nextRole === selected.role}
                    >
                      Mettre à jour le rôle
                    </Button>
                  </form>
                </div>

                {selected.status !== 'DELETED' && selected.id !== currentUser?.id && (
                  <div className="space-y-3 border-t border-border pt-4">
                    <label className="block text-body-sm">
                      Motif de suppression (minimum 5 caractères)
                      <input
                        className={`${inputClassName} mt-2`}
                        minLength={5}
                        value={deleteReason}
                        onChange={event => setDeleteReason(event.target.value)}
                      />
                    </label>
                    <Button
                      type="button"
                      variant="destructive"
                      loading={deleteMutation.isPending}
                      disabled={isPending || deleteReason.trim().length < 5}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Supprimer le compte de ${selected.firstName} ${selected.lastName} ? Cette action est une suppression logique.`
                          )
                        ) {
                          deleteMutation.mutate({
                            id: selected.id,
                            reason: deleteReason.trim(),
                          });
                        }
                      }}
                    >
                      Supprimer le compte
                    </Button>
                  </div>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
