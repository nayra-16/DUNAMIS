import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { checkoutService } from '@/services/orders.service';
import type { RelayPoint } from '@/types/orders';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle,
  Clock,
  MapPin,
  MapPin as MapPinIcon,
  Navigation,
  Search,
  Shield,
  Truck,
} from 'lucide-react';
import { useState } from 'react';

export function RelayLocatorPage() {
  const [selectedCommune, setSelectedCommune] = useState('Toutes');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const relaysQuery = useQuery({
    queryKey: ['relays', 'locator'],
    queryFn: () => checkoutService.searchRelays(),
  });
  const relays = relaysQuery.data ?? [];
  const communes = [
    'Toutes',
    ...Array.from(new Set(relays.map(relay => relay.commune))).sort((a, b) =>
      a.localeCompare(b, 'fr')
    ),
  ];

  const filteredRelays = relays.filter(relay => {
    const matchesCommune = selectedCommune === 'Toutes' || relay.commune === selectedCommune;
    const search = searchQuery.trim().toLocaleLowerCase('fr');
    const matchesSearch = [relay.name, relay.address, relay.commune, relay.city].some(value =>
      value.toLocaleLowerCase('fr').includes(search)
    );
    return matchesCommune && matchesSearch;
  });

  const availableCapacity = relays.reduce((total, relay) => total + relay.availableCapacity, 0);
  const coveredCommunes = new Set(relays.map(relay => relay.commune)).size;
  const relaysWithPhone = relays.filter(relay => relay.phone).length;
  const selectedRelay: RelayPoint | undefined = filteredRelays[0];

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container-dunamis">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-heading text-heading-xl text-black-deep">
            Points relais AFRICARELAY
          </h1>
          <p className="text-body-md text-gray-600 dark:text-gray-400 mt-1">
            Consultez les points relais disponibles pour retirer vos colis
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="p-4 text-center">
              <MapPin className="h-8 w-8 mx-auto text-primary mb-2" />
              <p className="font-heading text-heading-lg text-black-deep">
                {relaysQuery.isLoading ? '…' : relaysQuery.isError ? '—' : relays.length}
              </p>
              <p className="text-caption text-muted-foreground">Points avec retrait disponible</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <CheckCircle className="h-8 w-8 mx-auto text-success mb-2" />
              <p className="font-heading text-heading-lg text-black-deep">
                {relaysQuery.isLoading ? '…' : relaysQuery.isError ? '—' : availableCapacity}
              </p>
              <p className="text-caption text-muted-foreground">Places disponibles</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <Clock className="h-8 w-8 mx-auto text-warning mb-2" />
              <p className="font-heading text-heading-lg text-black-deep">
                {relaysQuery.isLoading ? '…' : relaysQuery.isError ? '—' : relaysWithPhone}
              </p>
              <p className="text-caption text-muted-foreground">Relais avec téléphone</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <Shield className="h-8 w-8 mx-auto text-info mb-2" />
              <p className="font-heading text-heading-lg text-black-deep">
                {relaysQuery.isLoading ? '…' : relaysQuery.isError ? '—' : coveredCommunes}
              </p>
              <p className="text-caption text-muted-foreground">Communes couvertes</p>
            </CardContent>
          </Card>
        </div>

        {relaysQuery.isError && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>
              {relaysQuery.error instanceof Error
                ? relaysQuery.error.message
                : 'Les points relais ne sont pas disponibles pour le moment.'}
            </AlertDescription>
            <Button
              type="button"
              variant="outline"
              className="mt-3"
              onClick={() => void relaysQuery.refetch()}
            >
              Réessayer
            </Button>
          </Alert>
        )}

        {/* Search & Filters */}
        <Card className="mb-6">
          <CardContent className="p-5">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Rechercher un point relais..."
                  aria-label="Rechercher un point relais"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-11"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {communes.map(commune => (
                  <Button
                    key={commune}
                    variant={selectedCommune === commune ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCommune(commune)}
                  >
                    {commune}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* View Toggle */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-body-sm text-muted-foreground">
            {filteredRelays.length} point(s) relais trouvé(s)
          </p>
          <div className="flex bg-muted rounded-lg p-1">
            <Button
              variant={viewMode === 'list' ? 'primary' : 'ghost'}
              size="icon"
              aria-label="Afficher les relais en liste"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
            >
              <MapPin className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'map' ? 'primary' : 'ghost'}
              size="icon"
              aria-label="Afficher la carte du premier relais"
              aria-pressed={viewMode === 'map'}
              onClick={() => setViewMode('map')}
            >
              <MapPinIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Results */}
        {relaysQuery.isLoading ? (
          <p className="py-12 text-center text-muted-foreground" role="status">
            Chargement des points relais...
          </p>
        ) : filteredRelays.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              Aucun point relais disponible pour cette recherche.
            </CardContent>
          </Card>
        ) : viewMode === 'list' ? (
          <div className="space-y-4">
            {filteredRelays.map(relay => (
              <Card key={relay.id} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-heading text-heading-md text-black-deep">
                          {relay.name}
                        </h3>
                        <span className="px-2 py-1 rounded-full text-caption font-medium bg-success/10 text-success">
                          Retrait disponible
                        </span>
                      </div>
                      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-1">
                        {relay.address}
                      </p>
                      <p className="text-body-sm text-muted-foreground">Commune: {relay.commune}</p>
                      <div className="flex flex-wrap items-center gap-4 mt-2 text-body-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4" /> {relay.availableCapacity} place(s)
                          disponible(s)
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 lg:flex-row">
                      {relay.phone && (
                        <a
                          className="text-body-sm text-muted-foreground"
                          href={`tel:${relay.phone}`}
                        >
                          Tél: {relay.phone}
                        </a>
                      )}
                      <Button size="sm" asChild>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            `${relay.name}, ${relay.address}, ${relay.commune}, ${relay.city}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Navigation className="h-4 w-4 mr-1" /> Itinéraire
                        </a>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : selectedRelay ? (
          <Card className="h-[500px]">
            <CardContent className="p-0 h-full">
              <iframe
                title={`Carte de localisation de ${selectedRelay.name}`}
                src={`https://www.google.com/maps?q=${encodeURIComponent(
                  `${selectedRelay.name}, ${selectedRelay.address}, ${selectedRelay.commune}, ${selectedRelay.city}`
                )}&output=embed`}
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </CardContent>
          </Card>
        ) : null}

        {/* Info */}
        <Card className="mt-8 border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <h3 className="font-heading text-heading-sm text-primary mb-3 flex items-center gap-2">
              <Truck className="h-5 w-5" />
              Comment retirer votre colis
            </h3>
            <ol className="list-decimal list-inside space-y-2 text-body-md text-gray-600 dark:text-gray-400">
              <li>Commandez sur DUNAMIS et choisissez "Retrait en point relais"</li>
              <li>Sélectionnez le point relais AFRICARELAY le plus proche</li>
              <li>Vous recevez un SMS/Email avec votre code de retrait unique</li>
              <li>Présentez-vous au point relais avec votre code et une pièce d'identité</li>
              <li>Récupérez votre colis en quelques minutes</li>
            </ol>
            <p className="text-body-sm text-muted-foreground mt-4">
              <strong>Important :</strong> Seuls les points actifs disposant de capacité de retrait
              sont affichés. Les informations proviennent du service des points relais.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
