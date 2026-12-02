import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

const legalPages: Record<string, { title: string; description: string; content: string }> = {
  about: {
    title: 'À propos de DUNAMIS',
    description: 'Notre mission, nos valeurs et notre histoire',
    content: `
      <h3 className="font-heading text-heading-md mt-6 mb-3">Notre mission</h3>
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        DUNAMIS a pour mission de faciliter l'achat de produits de qualité grâce au numérique,
        tout en offrant au client une solution complète de livraison, de suivi, de retour,
        de réparation, de garantie et d'assistance.
      </p>
      <h3 className="font-heading text-heading-md mt-6 mb-3">Nos valeurs</h3>
      <ul className="list-disc list-inside space-y-2 text-body-md text-gray-600 dark:text-gray-400">
        <li><strong>Confiance :</strong> Transparence totale sur les produits, prix et services</li>
        <li><strong>Proximité :</strong> Réseau AFRICARELAY dans les 13 communes du Grand Lomé</li>
        <li><strong>Qualité :</strong> Produits sélectionnés, garanties réelles, SAV structuré</li>
        <li><strong>Innovation :</strong> Paiement Mobile Money, suivi temps réel, plateforme moderne</li>
      </ul>
    `,
  },
  contact: {
    title: 'Contactez-nous',
    description: 'Notre équipe est à votre écoute',
    content: `
      <div className="grid md:grid-cols-2 gap-6 mt-6">
        <div>
          <h3 className="font-heading text-heading-sm mb-3">Informations de contact</h3>
          <address className="not-italic space-y-3 text-body-md text-gray-600 dark:text-gray-400">
            <p><strong>Adresse :</strong> Lomé, Togo</p>
            <p><strong>Téléphone :</strong> +228 XX XX XX XX</p>
            <p><strong>Email :</strong> contact@dunamis.tg</p>
            <p><strong>Service client :</strong> 24/7</p>
          </address>
        </div>
        <div>
          <h3 className="font-heading text-heading-sm mb-3">Horaires d'ouverture</h3>
          <ul className="space-y-2 text-body-md text-gray-600 dark:text-gray-400">
            <li>Lundi - Vendredi : 8h00 - 19h00</li>
            <li>Samedi : 9h00 - 17h00</li>
            <li>Dimanche : Fermé (support en ligne disponible)</li>
          </ul>
        </div>
      </div>
    `,
  },
  terms: {
    title: 'Conditions Générales de Vente',
    description: 'Conditions régissant les ventes sur DUNAMIS',
    content: `
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        Les présentes Conditions Générales de Vente (CGV) régissent les relations contractuelles
        entre DUNAMIS et tout client effectuant un achat sur la plateforme.
      </p>
      <h3 className="font-heading text-heading-md mt-6 mb-3">1. Objet</h3>
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        Les CGV s'appliquent à toutes les commandes passées sur le site dunamis.tg.
      </p>
      <h3 className="font-heading text-heading-md mt-6 mb-3">2. Produits</h3>
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        Les produits sont décrits avec la plus grande exactitude possible. Les photographies
        sont non contractuelles.
      </p>
      <h3 className="font-heading text-heading-md mt-6 mb-3">3. Prix</h3>
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        Les prix sont indiqués en Francs CFA (FCFA), toutes taxes comprises (TTC).
      </p>
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4 mt-6">
        <em>Version complète disponible au téléchargement.</em>
      </p>
    `,
  },
  privacy: {
    title: 'Politique de Confidentialité',
    description: 'Comment nous protégeons vos données personnelles',
    content: `
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        DUNAMIS accorde une importance primordiale à la protection de vos données personnelles.
      </p>
      <h3 className="font-heading text-heading-md mt-6 mb-3">Données collectées</h3>
      <ul className="list-disc list-inside space-y-2 text-body-md text-gray-600 dark:text-gray-400">
        <li>Informations d'identification (nom, email, téléphone)</li>
        <li>Adresses de livraison</li>
        <li>Historique des commandes</li>
        <li>Données de navigation (cookies)</li>
      </ul>
      <h3 className="font-heading text-heading-md mt-6 mb-3">Vos droits</h3>
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        Conformément à la loi, vous disposez d'un droit d'accès, de rectification,
        d'effacement et de portabilité de vos données.
      </p>
    `,
  },
  delivery: {
    title: 'Livraison',
    description: 'Modes, délais et tarifs de livraison',
    content: `
      <h3 className="font-heading text-heading-md mt-6 mb-3">Modes de livraison</h3>
      <ul className="list-disc list-inside space-y-2 text-body-md text-gray-600 dark:text-gray-400 mb-6">
        <li><strong>Livraison à domicile :</strong> 2 500 FCFA (tarif indicatif)</li>
        <li><strong>Retrait en point relais AFRICARELAY :</strong> 1 000 - 1 500 FCFA selon distance</li>
      </ul>
      <h3 className="font-heading text-heading-md mt-6 mb-3">Délais</h3>
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        Grand Lomé : 24-48h après confirmation du paiement.
        Autres régions : 3-5 jours ouvrés.
      </p>
    `,
  },
  returns: {
    title: 'Retours et Remboursements',
    description: 'Politique de retour selon les catégories de produits',
    content: `
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        Les conditions de retour varient selon la catégorie de produit, conformément
        à notre politique commerciale et aux garanties applicables.
      </p>
      <h3 className="font-heading text-heading-md mt-6 mb-3">Par catégorie</h3>
      <ul className="list-disc list-inside space-y-2 text-body-md text-gray-600 dark:text-gray-400">
        <li><strong>Électronique :</strong> 1 an garantie, diagnostic préalable</li>
        <li><strong>Électroménager :</strong> Retour sous 24h si dysfonctionnement, 2 ans garantie</li>
        <li><strong>Textiles :</strong> Essai à domicile, retour immédiat si non-convenance</li>
        <li><strong>Meubles :</strong> Retour sous 24h selon conditions, 6 mois garantie</li>
      </ul>
    `,
  },
  warranty: {
    title: 'Garanties',
    description: 'Durées et conditions de garantie par catégorie',
    content: `
      <p className="text-body-md text-gray-600 dark:text-gray-400 mb-4">
        Les durées de garantie sont des orientations du promoteur et doivent être
        validées par les contrats fournisseurs et les CGV.
      </p>
      <table className="w-full text-left mt-6">
        <thead>
          <tr className="border-b border-border">
            <th className="pb-2 font-medium">Catégorie</th>
            <th className="pb-2 font-medium">Garantie</th>
            <th className="pb-2 font-medium">Particularités</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          <tr><td className="py-2">Électronique portable</td><td className="py-2">1 an</td><td className="py-2">Diagnostic préalable</td></tr>
          <tr><td className="py-2">Électroménager</td><td className="py-2">2 ans</td><td className="py-2">Installation équipe spécialisée</td></tr>
          <tr><td className="py-2">Textiles</td><td className="py-2">3 mois</td><td className="py-2">Essai à domicile</td></tr>
          <tr><td className="py-2">Meubles</td><td className="py-2">6 mois</td><td className="py-2">Conditions à définir</td></tr>
        </tbody>
      </table>
    `,
  },
  help: {
    title: "Centre d'Aide",
    description: 'Réponses aux questions fréquentes',
    content: `
      <div className="space-y-6 mt-6">
        <details className="group border border-border rounded-lg overflow-hidden">
          <summary className="p-4 flex items-center justify-between cursor-pointer font-medium bg-muted">
            Comment passer commande ?
            <ChevronRight className="h-5 w-5 transition-transform group-open:rotate-90" />
          </summary>
          <div className="p-4 border-t border-border text-gray-600 dark:text-gray-400">
            <p className="mb-2">1. Parcourez le catalogue et ajoutez des produits au panier</p>
            <p className="mb-2">2. Allez au panier et vérifiez votre commande</p>
            <p className="mb-2">3. Choisissez votre mode de livraison (domicile ou point relais)</p>
            <p>4. Payez par Mobile Money ou carte bancaire</p>
          </div>
        </details>
        <details className="group border border-border rounded-lg overflow-hidden">
          <summary className="p-4 flex items-center justify-between cursor-pointer font-medium bg-muted">
            Quels sont les modes de paiement acceptés ?
            <ChevronRight className="h-5 w-5 transition-transform group-open:rotate-90" />
          </summary>
          <div className="p-4 border-t border-border text-gray-600 dark:text-gray-400">
            <p>Mobile Money : TMoney, Flooz</p>
            <p>Carte bancaire : Visa, Mastercard (via Stripe)</p>
          </div>
        </details>
        <details className="group border border-border rounded-lg overflow-hidden">
          <summary className="p-4 flex items-center justify-between cursor-pointer font-medium bg-muted">
            Comment suivre ma commande ?
            <ChevronRight className="h-5 w-5 transition-transform group-open:rotate-90" />
          </summary>
          <div className="p-4 border-t border-border text-gray-600 dark:text-gray-400">
            <p>Utilisez la page de suivi avec votre référence de commande ou votre numéro de suivi.</p>
          </div>
        </details>
      </div>
    `,
  },
};

export function LegalPage() {
  const { type } = useParams<{ type: string }>();
  const page = type && legalPages[type] ? legalPages[type] : legalPages.about;

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="container-dunamis max-w-3xl">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-primary hover:text-gold-dark mb-8"
        >
          <ArrowLeft className="h-5 w-5" />
          Retour à l'accueil
        </Link>
        <Card>
          <CardHeader>
            <CardTitle className="text-heading-xl">{page.title}</CardTitle>
            <CardDescription>
              {type === 'contact'
                ? 'Coordonnées et horaires en cours de confirmation'
                : 'Contenu en cours de validation'}
            </CardDescription>
          </CardHeader>
          <CardContent className="prose prose-gray dark:prose-invert max-w-none">
            <p className="text-body-md text-gray-600 dark:text-gray-400">
              Les informations de cette page seront publiées après validation par DUNAMIS.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
