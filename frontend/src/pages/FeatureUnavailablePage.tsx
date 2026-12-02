import { Button } from '@/components/ui/Button';
import { ArrowLeft, Construction } from 'lucide-react';
import { Link } from 'react-router-dom';

interface FeatureUnavailablePageProps {
  feature: string;
}

export function FeatureUnavailablePage({ feature }: FeatureUnavailablePageProps) {
  return (
    <div className="container-dunamis flex min-h-[55vh] items-center justify-center py-16">
      <section
        className="w-full max-w-2xl rounded-2xl border border-border bg-surface px-6 py-10 text-center shadow-md sm:px-10"
        aria-labelledby="feature-unavailable-title"
      >
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Construction className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-primary">
          Section en préparation
        </p>
        <h1
          id="feature-unavailable-title"
          className="font-heading text-2xl font-semibold text-black-deep sm:text-3xl"
        >
          {feature}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-body-md text-muted-foreground">
          Cette fonctionnalité n’est pas encore disponible. Aucun contenu de démonstration ni
          donnée fictive n’est affiché dans cette section.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Retour à l’accueil
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/catalog">Voir le catalogue</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
