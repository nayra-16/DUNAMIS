import brandLogo from '@/assets/homepage/brand-logo.png';
import { useAuth } from '@/hooks/useAuth';
import { useCart } from '@/hooks/useCart';
import { useCategoryTree } from '@/hooks/useCatalog';
import type { CategoryTree } from '@/types/catalog';
import {
  Headphones,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

function flattenCategories(categories: CategoryTree[]): CategoryTree[] {
  return categories.flatMap(category => [category, ...flattenCategories(category.children)]);
}

const serviceItems = [
  { icon: Truck, label: 'Livraison partout au Togo' },
  { icon: ShieldCheck, label: 'Paiement sécurisé' },
  { icon: Headphones, label: 'Service client' },
  { icon: MapPin, label: 'Suivez votre commande', href: '/tracking' },
];

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { isAuthenticated, user } = useAuth();
  const cartQuery = useCart();
  const categoriesQuery = useCategoryTree();
  const navigate = useNavigate();
  const categories = [
    { id: 'all', label: 'Toutes les catégories', href: '/catalog' },
    ...(categoriesQuery.data ? flattenCategories(categoriesQuery.data) : []).map(category => ({
      id: category.id,
      label: category.name,
      href: `/catalog/${encodeURIComponent(category.slug)}`,
    })),
  ];
  const accountHref =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'CLIENT' ? '/account' : '/';
  const cartHref = user?.role === 'CLIENT' ? '/account/cart' : '/cart';

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const query = String(formData.get('q') ?? '').trim();
    if (query) {
      navigate(`/search?q=${encodeURIComponent(query)}`);
      setSearchOpen(false);
    }
  };

  const searchForm = (id: string, mobile = false) => (
    <form
      role="search"
      onSubmit={handleSearch}
      className={`relative flex w-full items-center overflow-hidden rounded-full border border-[#d8d1c6] bg-[#fffaf4] ${
        mobile ? 'h-10' : 'h-11'
      }`}
    >
      <label htmlFor={id} className="sr-only">
        Rechercher un produit
      </label>
      <input
        id={id}
        name="q"
        type="search"
        placeholder="Rechercher un produit..."
        className="h-full min-w-0 flex-1 bg-transparent px-4 text-sm text-black outline-none placeholder:text-gray-500"
        autoComplete="off"
      />
      <button
        type="submit"
        className="flex h-full w-14 shrink-0 items-center justify-center bg-[#d99417] text-white transition-colors hover:bg-[#bd7b0b]"
        aria-label="Rechercher"
      >
        <Search className="h-5 w-5" aria-hidden="true" />
      </button>
    </form>
  );

  return (
    <header className="sticky top-0 z-50">
      <div className="bg-[#080706] text-white">
        <div className="mx-auto grid max-w-[1500px] grid-cols-2 gap-x-3 gap-y-1 px-4 py-2 text-[10px] sm:grid-cols-4 sm:px-6 sm:text-xs 2xl:px-0">
          {serviceItems.map(({ icon: Icon, label, href }) => {
            const content = (
              <>
                <Icon className="h-4 w-4 shrink-0 text-[#f4c450]" aria-hidden="true" />
                <span>{label}</span>
              </>
            );

            return href ? (
              <Link
                key={label}
                to={href}
                className="flex items-center justify-center gap-2 whitespace-nowrap hover:text-[#f4c450]"
              >
                {content}
              </Link>
            ) : (
              <div key={label} className="flex items-center justify-center gap-2 whitespace-nowrap">
                {content}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1500px] items-center gap-2 px-3 sm:h-[82px] sm:px-6 lg:h-[100px] 2xl:px-0">
          <button
            type="button"
            className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg text-black hover:bg-[#f5f1ea] lg:hidden"
            onClick={() => setMobileMenuOpen(open => !open)}
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="shrink-0" aria-label="DUNAMIS - Accueil">
            <img
              src={brandLogo}
              alt="DUNAMIS — Achetez. Recevez. Profitez."
              className="w-[150px] sm:w-[200px] lg:w-[280px] xl:w-[330px]"
            />
          </Link>

          <div className="mx-3 hidden min-w-0 flex-1 md:block">{searchForm('header-search')}</div>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
            <button
              type="button"
              className="flex h-[40px] w-[40px] items-center justify-center rounded-lg text-black hover:bg-[#f5f1ea] md:hidden"
              onClick={() => setSearchOpen(open => !open)}
              aria-label={searchOpen ? 'Fermer la recherche' : 'Ouvrir la recherche'}
              aria-expanded={searchOpen}
              aria-controls="mobile-search"
            >
              <Search className="h-5 w-5" aria-hidden="true" />
            </button>

            <Link
              to={isAuthenticated ? accountHref : '/login'}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-black transition-colors hover:bg-[#f5f1ea] sm:px-3"
            >
              <UserRound className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="hidden text-sm leading-tight sm:block">
                <span className="block font-semibold">Mon compte</span>
                <span className="text-xs text-gray-600">
                  {isAuthenticated ? 'Mon espace' : 'Se connecter'}
                </span>
              </span>
            </Link>

            <span className="hidden h-10 border-l border-gray-300 sm:block" aria-hidden="true" />

            <Link
              to={cartHref}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-black transition-colors hover:bg-[#f5f1ea] sm:px-3"
              aria-label={`Mon panier${cartQuery.data?.cart.itemCount ? `, ${cartQuery.data.cart.itemCount} article(s)` : ''}`}
            >
              <ShoppingCart className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="hidden text-sm font-semibold sm:block">Mon panier</span>
              {(cartQuery.data?.cart.itemCount ?? 0) > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d99417] px-1 text-xs font-semibold text-white">
                  {cartQuery.data?.cart.itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {searchOpen && (
          <div id="mobile-search" className="border-t border-gray-100 px-4 py-3 md:hidden">
            {searchForm('mobile-search-input', true)}
          </div>
        )}

        {mobileMenuOpen && (
          <nav
            id="mobile-navigation"
            className="border-t border-gray-100 bg-white px-4 py-3 lg:hidden"
            aria-label="Navigation mobile"
          >
            <div className="grid gap-1 sm:grid-cols-2">
              {categories.map(category => (
                <Link
                  key={category.id}
                  to={category.href}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-black hover:bg-[#f5f1ea]"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {category.label}
                </Link>
              ))}
              <Link
                to="/relays"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#bd7b0b] hover:bg-[#f5f1ea]"
                onClick={() => setMobileMenuOpen(false)}
              >
                AFRICARELAY
              </Link>
              <Link
                to="/tracking"
                className="rounded-lg px-3 py-2 text-sm font-medium text-black hover:bg-[#f5f1ea]"
                onClick={() => setMobileMenuOpen(false)}
              >
                Suivre ma commande
              </Link>
            </div>
          </nav>
        )}
      </div>

      <nav className="hidden bg-[#080706] text-white lg:block" aria-label="Navigation principale">
        <div className="mx-auto flex h-[50px] max-w-[1500px] items-center overflow-x-auto px-4 sm:px-6 2xl:px-0">
          {categories.map((category, index) => (
            <Link
              key={category.id}
              to={category.href}
              className={`flex h-full shrink-0 items-center whitespace-nowrap px-4 text-[13px] transition-colors hover:text-[#f4c450] ${
                index === 0
                  ? 'bg-[#e6a51e] font-semibold text-black hover:text-black'
                  : 'text-white'
              }`}
            >
              {category.label}
            </Link>
          ))}
          <Link
            to="/relays"
            className="ml-auto flex h-full shrink-0 items-center gap-2 border-l border-white/10 px-5 font-semibold text-[#f4c450] hover:bg-white/5"
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            AFRICARELAY
          </Link>
        </div>
      </nav>
    </header>
  );
}
