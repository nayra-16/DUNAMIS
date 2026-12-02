import { Button } from '@/components/ui/Button';
import { ProductCard } from '@/components/product/ProductCard';
import {
  useBestSellers,
  useCategoryTree,
  useFeaturedProducts,
  useNewProducts,
  usePromotions,
} from '@/hooks/useCatalog';
import type { CategoryTree, Product } from '@/types/catalog';
import { formatPrice, isProductOnPromotion } from '@/utils/product';
import {
  ArrowRight,
  Award,
  Headphones,
  MapPin,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import appliancesImage from '@/assets/homepage/category-appliances.png';
import electronicsImage from '@/assets/homepage/category-electronics.png';
import furnitureImage from '@/assets/homepage/category-furniture.png';
import localImage from '@/assets/homepage/category-local.png';
import professionalImage from '@/assets/homepage/category-professional.png';
import textilesImage from '@/assets/homepage/category-textiles.png';
import heroImage from '@/assets/homepage/hero-art.png';
import bestSellersImage from '@/assets/homepage/promo-best-sellers.png';
import discountsImage from '@/assets/homepage/promo-discounts.png';
import newArrivalsImage from '@/assets/homepage/promo-new-arrivals.png';
import relayStoreImage from '@/assets/homepage/relay-store.png';

const categories = [
  { slug: 'electromenager', image: appliancesImage },
  { slug: 'electronique', image: electronicsImage },
  { slug: 'professionnel', image: professionalImage },
  { slug: 'textiles', image: textilesImage },
  { slug: 'meubles', image: furnitureImage },
  { slug: 'locaux', image: localImage },
];

const promotionalSections = [
  {
    title: 'Nos meilleures ventes',
    action: 'Voir la sélection',
    href: '/catalog?isBestSeller=true',
    image: bestSellersImage,
    imageAlt: '',
    theme: 'dark',
  },
  {
    title: 'Nos promotions',
    action: 'Découvrir',
    href: '/catalog?promo=true',
    image: discountsImage,
    imageAlt: '',
    theme: 'light',
  },
  {
    title: 'Nouveautés',
    action: 'Voir les nouveautés',
    href: '/catalog?isNew=true',
    image: newArrivalsImage,
    imageAlt: '',
    theme: 'dark',
  },
];

const benefits = [
  {
    icon: ShieldCheck,
    title: 'Paiement sécurisé',
    description: 'Mobile Money & carte bancaire',
  },
  { icon: Truck, title: 'Livraison à domicile', description: 'ou en point relais' },
  { icon: RotateCcw, title: 'Retours faciles', description: 'sous conditions' },
  { icon: Headphones, title: 'Service client réactif', description: 'à votre écoute' },
  { icon: Award, title: 'Garantie et SAV', description: 'pour votre tranquillité' },
];

export function HomePage() {
  const categoriesQuery = useCategoryTree();
  const bestSellersQuery = useBestSellers();
  const promotionsQuery = usePromotions();
  const newProductsQuery = useNewProducts();
  const featuredProductsQuery = useFeaturedProducts();
  const categoryItems =
    categoriesQuery.data?.slice(0, 6).map((category: CategoryTree) => {
      const visual = categories.find(item => item.slug === category.slug);
      return {
        ...category,
        image: category.image || visual?.image,
      };
    }) ?? [];
  const collections: Array<{
    title: string;
    products: Product[] | undefined;
    isLoading: boolean;
    isError: boolean;
  }> = [
    {
      title: 'Nos meilleures ventes',
      products: bestSellersQuery.data,
      isLoading: bestSellersQuery.isLoading,
      isError: bestSellersQuery.isError,
    },
    {
      title: 'Nos promotions',
      products: promotionsQuery.data?.data,
      isLoading: promotionsQuery.isLoading,
      isError: promotionsQuery.isError,
    },
    {
      title: 'Nouveautés',
      products: newProductsQuery.data,
      isLoading: newProductsQuery.isLoading,
      isError: newProductsQuery.isError,
    },
  ];

  return (
    <div className="bg-white pb-4">
      <div className="mx-auto max-w-[1500px] px-4 pt-3 sm:px-6 2xl:px-0">
        <section
          aria-labelledby="home-hero-title"
          className="relative isolate flex min-h-[270px] items-center overflow-hidden rounded-2xl bg-[#080706] sm:min-h-[308px]"
        >
          <img
            src={heroImage}
            alt=""
            className="absolute inset-y-0 right-0 h-full w-[68%] object-cover object-left sm:w-[57%] sm:object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#080706] via-[#080706]/95 via-[35%] to-transparent to-[78%] sm:to-[58%]" />
          <div className="absolute right-5 top-5 z-10 hidden h-[82px] w-[132px] flex-col items-center justify-center rounded-xl border-2 border-[#f4c450] bg-[#080706] text-[#f4c450] sm:flex">
            <span className="text-sm font-semibold">Boutique</span>
            <span className="font-heading text-xl font-bold">DUNAMIS</span>
          </div>
          <div className="relative z-10 max-w-[780px] px-6 py-8 sm:px-10 lg:px-14">
            <p className="mb-4 inline-flex rounded-full bg-[#f7be48] px-3 py-1 text-xs font-bold uppercase tracking-wide text-black sm:text-sm">
              Bienvenue chez DUNAMIS
            </p>
            <h1
              id="home-hero-title"
              className="font-heading text-[2rem] font-semibold leading-[1.13] text-white sm:text-[2.45rem] lg:text-[2.6rem]"
            >
              Vivez une expérience
              <br className="hidden sm:block" /> d’achat unique avec{' '}
              <span className="text-[#f4c450]">DUNAMIS</span>
            </h1>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-white sm:text-lg">
              <span>Qualité</span>
              <span className="text-[#f4c450]" aria-hidden="true">
                •
              </span>
              <span>Confiance</span>
              <span className="text-[#f4c450]" aria-hidden="true">
                •
              </span>
              <span>Proximité</span>
            </p>
            <Button asChild size="lg" className="mt-6 rounded-xl bg-[#f5bd49] px-6 text-black">
              <Link to="/catalog">
                Découvrir la boutique
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>

        <section aria-label="Catégories de produits" className="mt-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
            {categoryItems.map(category => (
              <Link
                key={category.id}
                to={`/catalog/${category.slug}`}
                className="group overflow-hidden rounded-xl border border-[#efe5d8] bg-[#fffaf4] transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {category.image ? (
                  <img
                    src={category.image}
                    alt={category.name}
                    className="h-[78px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="h-[78px] bg-[#f5f1ea]" aria-hidden="true" />
                )}
                <span className="flex min-h-[40px] items-center justify-center px-2 py-1 text-center text-[13px] font-semibold leading-tight text-black-deep">
                  {category.name}
                </span>
              </Link>
            ))}
            {categoriesQuery.isLoading && (
              <p className="col-span-2 py-5 text-center text-sm text-muted-foreground sm:col-span-3 lg:col-span-6">
                Chargement des catégories...
              </p>
            )}
            {categoriesQuery.isError && (
              <p className="col-span-2 py-5 text-center text-sm text-destructive sm:col-span-3 lg:col-span-6">
                Les catégories sont temporairement indisponibles.
              </p>
            )}
            {categoriesQuery.isSuccess && categoryItems.length === 0 && (
              <p className="col-span-2 py-5 text-center text-sm text-muted-foreground sm:col-span-3 lg:col-span-6">
                Aucune catégorie disponible pour le moment.
              </p>
            )}
            <Link
              to="/catalog"
              className="group flex min-h-[120px] flex-col items-center justify-center rounded-xl border border-[#efe5d8] bg-[#fffaf4] px-3 py-3 text-center transition-colors hover:bg-[#f8f0e5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#e6a51e] text-black transition-transform group-hover:translate-x-1">
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[13px] font-semibold leading-tight text-black-deep">
                Voir toutes
                <br />
                les catégories
              </span>
            </Link>
          </div>
        </section>

        <section aria-label="Sélections de la boutique" className="mt-4">
          <div className="grid gap-3 md:grid-cols-3">
            {promotionalSections.map((section, index) => {
              const collection = collections[index];
              const products = collection?.products ?? [];
              return (
              <Link
                key={section.title}
                to={section.href}
                className={`group relative flex min-h-[150px] items-center overflow-hidden rounded-2xl border border-[#eee2d2] ${
                  section.theme === 'dark'
                    ? 'bg-[#090807] text-white'
                    : 'bg-[#fbf3e8] text-black-deep'
                }`}
              >
                <img
                  src={section.image}
                  alt={section.imageAlt}
                  className="absolute inset-y-0 right-0 h-full w-[48%] object-cover"
                />
                {section.title === 'Nos promotions' && products.length > 0 && (
                  <span className="absolute right-3 top-3 z-20 rounded-full bg-[#080706] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#f4c450]">
                    En cours
                  </span>
                )}
                <div
                  className={`absolute inset-y-0 right-[35%] w-20 ${
                    section.theme === 'dark'
                      ? 'bg-gradient-to-r from-[#090807] to-transparent'
                      : 'bg-gradient-to-r from-[#fbf3e8] to-transparent'
                  }`}
                />
                <div className="relative z-10 max-w-[62%] px-5 py-5 sm:px-6">
                  <h2 className="font-heading text-lg font-bold leading-tight sm:text-xl">
                    {section.title}
                  </h2>
                  <p
                    className={`mt-1 max-w-[220px] text-sm leading-snug ${
                      section.theme === 'dark' ? 'text-white/90' : 'text-black/85'
                    }`}
                  >
                    {collection?.isLoading
                      ? 'Chargement de la sélection...'
                      : collection?.isError
                        ? 'Cette sélection est temporairement indisponible.'
                        : products.length > 0
                          ? products
                              .slice(0, 2)
                              .map(product =>
                                `${product.name} — ${formatPrice(
                                  isProductOnPromotion(product)
                                    ? product.promoPrice!
                                    : product.basePrice
                                )}`
                              )
                              .join(' • ')
                          : 'Aucun produit disponible dans cette sélection.'}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#f4bc45] px-4 py-2 text-xs font-bold text-black transition-transform group-hover:translate-x-1">
                    {section.action}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
              );
            })}
          </div>
        </section>

        <section aria-label="Produits mis en avant" className="mt-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-heading text-heading-lg text-black-deep">Produits mis en avant</h2>
          <Link
            to="/catalog?isFeatured=true"
            className="text-sm font-semibold text-primary hover:underline"
          >
            Voir tout
          </Link>
        </div>
        {featuredProductsQuery.isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Chargement des produits...
          </p>
        ) : featuredProductsQuery.isError ? (
          <p className="py-6 text-center text-sm text-destructive">
            Les produits mis en avant sont temporairement indisponibles.
          </p>
        ) : featuredProductsQuery.data?.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProductsQuery.data.map(product => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Aucun produit mis en avant pour le moment.
          </p>
        )}
        </section>

        <section
          aria-labelledby="relay-title"
          className="mt-4 overflow-hidden rounded-2xl border border-[#f1e4d3] bg-[#fffaf3]"
        >
          <div className="grid items-center gap-4 p-4 sm:p-5 lg:grid-cols-[1.2fr_2fr_auto_190px] lg:gap-5 lg:p-0">
            <div className="flex items-center gap-3 lg:py-4 lg:pl-8">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#dc9b20] text-white">
                <MapPin className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h2 id="relay-title" className="font-heading text-2xl font-bold text-black-deep">
                  AFRICA<span className="text-[#d89518]">RELAY</span>
                </h2>
                <p className="text-sm leading-tight text-black-deep">
                  Retirez vos commandes près de chez vous.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-y border-[#f1e4d3] py-3 sm:grid-cols-3 sm:border-y-0 sm:py-0">
              <div className="flex items-center gap-2 text-sm font-medium text-black-deep">
                <MapPin className="h-5 w-5 shrink-0 text-[#d89518]" aria-hidden="true" />
                Points relais
              </div>
              <div className="flex items-center gap-2 text-sm font-medium text-black-deep">
                <PackageCheck className="h-5 w-5 shrink-0 text-[#d89518]" aria-hidden="true" />
                Retrait sécurisé
              </div>
              <div className="flex items-center gap-2 text-sm font-medium text-black-deep">
                <Truck className="h-5 w-5 shrink-0 text-[#d89518]" aria-hidden="true" />
                Suivi de livraison
              </div>
            </div>

            <Button asChild className="whitespace-nowrap rounded-full bg-[#e8a522] px-5 text-black">
              <Link to="/relays">
                Trouver un point relais
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>

            <img
              src={relayStoreImage}
              alt="Point relais AFRICARELAY"
              className="h-24 w-full rounded-lg object-cover lg:h-full lg:min-h-[96px] lg:rounded-none"
            />
          </div>
        </section>

        <section
          aria-label="Les avantages de la boutique"
          className="mt-4 rounded-2xl bg-[#080706] px-4 py-5 text-white sm:px-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-0">
            {benefits.map((benefit, index) => (
              <div
                key={benefit.title}
                className={`flex items-center gap-3 ${
                  index > 0 ? 'lg:border-l lg:border-[#d7a93e] lg:pl-5' : ''
                }`}
              >
                <benefit.icon
                  className="h-6 w-6 shrink-0 text-[#f4c450]"
                  aria-hidden="true"
                />
                <p className="text-sm leading-snug">
                  <span className="block font-semibold">{benefit.title}</span>
                  <span className="text-white/85">{benefit.description}</span>
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
