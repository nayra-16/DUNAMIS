import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import { addressService } from '@/services/address.service';
import type { CreateAddressInput, UserAddress } from '@/types/orders';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, MapPin, Plus, Star, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

const blankAddress = (firstName = '', lastName = '', phone = ''): CreateAddressInput => ({
  label: 'Domicile',
  firstName,
  lastName,
  phone,
  line1: '',
  line2: '',
  neighborhood: '',
  deliveryInstructions: '',
  city: '',
  commune: '',
  region: '',
  country: 'TG',
  isDefault: false,
});

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'La demande a échoué.';
}

export function AddressesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const addressesQuery = useQuery({
    queryKey: ['account', 'addresses', user?.id],
    queryFn: addressService.list,
  });
  const [form, setForm] = useState<CreateAddressInput>(() =>
    blankAddress(user?.firstName, user?.lastName, user?.phone ?? '')
  );
  const [editing, setEditing] = useState<UserAddress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingAddressAction, setPendingAddressAction] = useState<{
    id: string;
    action: 'default' | 'delete';
  } | null>(null);

  useEffect(() => {
    setForm(current => ({
      ...current,
      firstName: current.firstName || user?.firstName || '',
      lastName: current.lastName || user?.lastName || '',
      phone: current.phone || user?.phone || '',
    }));
  }, [user?.firstName, user?.lastName, user?.phone]);

  const addresses = addressesQuery.data ?? [];
  const updateField = (field: keyof CreateAddressInput, value: string | boolean) => {
    setForm(current => ({ ...current, [field]: value }));
  };

  const resetForm = () => {
    setEditing(null);
    setForm(blankAddress(user?.firstName, user?.lastName, user?.phone ?? ''));
    setError(null);
  };

  const refreshAddresses = async () => {
    await queryClient.invalidateQueries({ queryKey: ['account', 'addresses', user?.id] });
    await queryClient.invalidateQueries({ queryKey: ['checkout', 'addresses', user?.id] });
  };

  const saveAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      if (editing) {
        await addressService.update(editing.id, form);
      } else {
        await addressService.create(form);
      }
      await refreshAddresses();
      resetForm();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  const beginEdit = (address: UserAddress) => {
    setEditing(address);
    setForm({
      label: address.label,
      firstName: address.firstName,
      lastName: address.lastName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2 ?? '',
      neighborhood: address.neighborhood ?? '',
      deliveryInstructions: address.deliveryInstructions ?? '',
      city: address.city,
      commune: address.commune,
      region: address.region,
      country: address.country,
      isDefault: address.isDefault,
    });
    setError(null);
  };

  const setDefault = async (address: UserAddress) => {
    if (pendingAddressAction) return;
    setError(null);
    setPendingAddressAction({ id: address.id, action: 'default' });
    try {
      await addressService.setDefault(address.id);
      await refreshAddresses();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setPendingAddressAction(null);
    }
  };

  const deleteAddress = async (address: UserAddress) => {
    if (pendingAddressAction) return;
    if (!window.confirm(`Supprimer l’adresse « ${address.label} » ?`)) return;
    setError(null);
    setPendingAddressAction({ id: address.id, action: 'delete' });
    try {
      await addressService.remove(address.id);
      await refreshAddresses();
      if (editing?.id === address.id) resetForm();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setPendingAddressAction(null);
    }
  };

  if (addressesQuery.isLoading) {
    return (
      <p className="container-dunamis py-16 text-center" role="status">
        Chargement des adresses…
      </p>
    );
  }

  return (
    <div className="container-dunamis space-y-6 py-8">
      <div>
        <h1 className="font-heading text-heading-xl text-black-deep">Mes adresses</h1>
        <p className="mt-1 text-muted-foreground">Gérez vos adresses de livraison au Togo.</p>
      </div>
      {(error || addressesQuery.isError) && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error ?? getErrorMessage(addressesQuery.error)}</AlertDescription>
        </Alert>
      )}
      {addressesQuery.isError && (
        <Button type="button" variant="outline" onClick={() => void addressesQuery.refetch()}>
          Réessayer
        </Button>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
        <section className="space-y-4" aria-label="Adresses enregistrées">
          {addressesQuery.isSuccess && addresses.length === 0 && (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Aucune adresse enregistrée.
              </CardContent>
            </Card>
          )}
          {addresses.map(address => (
            <Card key={address.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-3">
                    <MapPin className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        {address.label}
                        {address.isDefault ? ' · Par défaut' : ''}
                      </p>
                      <p className="text-sm">
                        {address.firstName} {address.lastName} · {address.phone}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {address.line1}
                        {address.neighborhood ? `, ${address.neighborhood}` : ''}, {address.commune}
                        , {address.city}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={Boolean(pendingAddressAction)}
                    onClick={() => beginEdit(address)}
                  >
                    Modifier
                  </Button>
                  {!address.isDefault && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={Boolean(pendingAddressAction)}
                      loading={
                        pendingAddressAction?.id === address.id &&
                        pendingAddressAction.action === 'default'
                      }
                      onClick={() => void setDefault(address)}
                    >
                      <Star className="mr-1 h-4 w-4" aria-hidden="true" /> Définir par défaut
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={Boolean(pendingAddressAction)}
                    loading={
                      pendingAddressAction?.id === address.id &&
                      pendingAddressAction.action === 'delete'
                    }
                    onClick={() => void deleteAddress(address)}
                  >
                    <Trash2 className="mr-1 h-4 w-4" aria-hidden="true" /> Supprimer
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {!editing && <Plus className="h-5 w-5" aria-hidden="true" />}
              {editing ? 'Modifier une adresse' : 'Ajouter une adresse'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={event => void saveAddress(event)} className="space-y-4">
              <Input
                label="Nom de l’adresse"
                required
                maxLength={50}
                value={form.label}
                onChange={event => updateField('label', event.target.value)}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Prénom du destinataire"
                  required
                  value={form.firstName}
                  onChange={event => updateField('firstName', event.target.value)}
                />
                <Input
                  label="Nom du destinataire"
                  required
                  value={form.lastName}
                  onChange={event => updateField('lastName', event.target.value)}
                />
              </div>
              <Input
                label="Téléphone"
                type="tel"
                required
                placeholder="+228 XX XX XX XX"
                value={form.phone}
                onChange={event => updateField('phone', event.target.value)}
              />
              <Input
                label="Adresse"
                required
                maxLength={200}
                value={form.line1}
                onChange={event => updateField('line1', event.target.value)}
              />
              <Input
                label="Complément d’adresse (optionnel)"
                maxLength={200}
                value={form.line2 ?? ''}
                onChange={event => updateField('line2', event.target.value)}
              />
              <Input
                label="Quartier"
                required
                maxLength={100}
                value={form.neighborhood}
                onChange={event => updateField('neighborhood', event.target.value)}
              />
              <Textarea
                label="Instructions de livraison (optionnel)"
                maxLength={500}
                value={form.deliveryInstructions ?? ''}
                onChange={event => updateField('deliveryInstructions', event.target.value)}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Ville"
                  required
                  value={form.city}
                  onChange={event => updateField('city', event.target.value)}
                />
                <Input
                  label="Commune"
                  required
                  value={form.commune}
                  onChange={event => updateField('commune', event.target.value)}
                />
              </div>
              <Input
                label="Région"
                required
                value={form.region}
                onChange={event => updateField('region', event.target.value)}
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={event => updateField('isDefault', event.target.checked)}
                />
                Définir comme adresse par défaut
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" loading={isSaving}>
                  {editing ? 'Enregistrer' : 'Ajouter l’adresse'}
                </Button>
                {editing && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Annuler
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
