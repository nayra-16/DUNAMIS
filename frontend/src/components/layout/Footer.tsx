import {
  Award,
  Facebook,
  Headphones,
  Instagram,
  RotateCcw,
  Shield,
  Truck,
  Twitter,
  Youtube,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const footerLinks = {
  entreprise: [
    { label: 'À propos', href: '/legal/about' },
    { label: 'Nos catégories', href: '/catalog' },
    { label: 'Nos produits', href: '/catalog' },
    { label: 'AFRICARELAY', href: '/relays' },
    { label: 'Contact', href: '/legal/contact' },
  ],
  assistance: [
    { label: 'Assistance', href: '/legal/help' },
    { label: 'Conditions générales', href: '/legal/terms' },
    { label: 'Confidentialité', href: '/legal/privacy' },
    { label: 'Livraison', href: '/legal/delivery' },
    { label: 'Retours et remboursements', href: '/legal/returns' },
    { label: 'Garanties', href: '/legal/warranty' },
  ],
  services: [
    { label: 'Paiement sécurisé', href: '/legal/payment-security' },
    { label: 'Livraison à domicile', href: '/legal/home-delivery' },
    { label: 'Retrait en point relais', href: '/relays' },
    { label: 'Retours faciles', href: '/legal/easy-returns' },
    { label: 'Service client', href: '/legal/customer-service' },
    { label: 'Garantie et SAV', href: '/legal/warranty-sav' },
  ],
};

const socialLinks = [
  { icon: Facebook, href: 'https://facebook.com/dunamis', label: 'Facebook' },
  { icon: Twitter, href: 'https://twitter.com/dunamis', label: 'Twitter' },
  { icon: Instagram, href: 'https://instagram.com/dunamis', label: 'Instagram' },
  { icon: Youtube, href: 'https://youtube.com/dunamis', label: 'YouTube' },
];

const advantages = [
  { icon: Shield, title: 'Paiement sécurisé', description: 'Transactions protégées' },
  { icon: Truck, title: 'Livraison flexible', description: 'Domicile ou point relais' },
  { icon: RotateCcw, title: 'Retours faciles', description: 'Sous conditions' },
  { icon: Headphones, title: 'Service client', description: 'Réactif et disponible' },
  { icon: Award, title: 'Garantie et SAV', description: 'Produits garantis' },
];

export function Footer() {
  return (
    <footer className="bg-black-deep text-white">
      <div className="container-dunamis py-12 lg:py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2 lg:col-span-1">
            <Link to="/" className="flex items-center gap-3 mb-6" aria-label="DUNAMIS - Accueil">
              <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center overflow-hidden">
                <svg
                  className="w-full h-full text-gold-champagne"
                  fill="currentColor"
                  viewBox="0 0 100 100"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    stroke="currentColor"
                    strokeWidth="2"
                    fill="none"
                  />
                  <path
                    d="M50 15 C35 15 25 30 25 45 C25 55 35 65 50 65 C65 65 75 55 75 45 C75 30 65 15 50 15"
                    stroke="currentColor"
                    strokeWidth="2"
                    fill="none"
                  />
                  <path
                    d="M35 45 Q40 35 50 35 Q60 35 65 45"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                  />
                  <path
                    d="M35 55 Q40 65 50 65 Q60 65 65 55"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                  />
                  <circle cx="50" cy="50" r="8" fill="currentColor" />
                </svg>
              </div>
              <span className="font-heading text-heading-md">DUNAMIS</span>
            </Link>
            <p className="text-body-sm text-gray-400 mb-6">
              Acheter en toute confiance, recevoir simplement, et être accompagné après l'achat.
            </p>
            <div className="flex gap-4">
              {socialLinks.map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-gray-400 hover:text-gold-champagne hover:bg-white/20 transition-all"
                  aria-label={label}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {/* Entreprise */}
          <nav aria-label="Entreprise">
            <h3 className="font-heading text-heading-sm mb-4">Entreprise</h3>
            <ul className="space-y-3">
              {footerLinks.entreprise.map(link => (
                <li key={link.label}>
                  <Link
                    to={link.href}
                    className="text-body-sm text-gray-300 hover:text-gold-champagne transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Assistance */}
          <nav aria-label="Assistance">
            <h3 className="font-heading text-heading-sm mb-4">Assistance</h3>
            <ul className="space-y-3">
              {footerLinks.assistance.map(link => (
                <li key={link.label}>
                  <Link
                    to={link.href}
                    className="text-body-sm text-gray-300 hover:text-gold-champagne transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Services */}
          <nav aria-label="Services">
            <h3 className="font-heading text-heading-sm mb-4">Nos services</h3>
            <ul className="space-y-3">
              {footerLinks.services.map(link => (
                <li key={link.label}>
                  <Link
                    to={link.href}
                    className="text-body-sm text-gray-300 hover:text-gold-champagne transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div>
            <h3 className="font-heading text-heading-sm mb-4">Contact</h3>
            <p className="text-body-sm text-gray-300">
              Les coordonnées seront ajoutées après confirmation.
            </p>
          </div>
        </div>

        {/* Advantages */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6 mb-12 pb-8 border-b border-gray-800">
          {advantages.map(advantage => (
            <div key={advantage.title} className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <advantage.icon className="h-5 w-5 text-gold-champagne" aria-hidden="true" />
              </div>
              <div>
                <h4 className="font-medium text-body-sm">{advantage.title}</h4>
                <p className="text-caption text-gray-400">{advantage.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-caption text-gray-500">
          <p>&copy; {new Date().getFullYear()} DUNAMIS. Tous droits réservés.</p>
          <div className="flex items-center gap-6">
            <Link to="/legal/terms" className="hover:text-gold-champagne transition-colors">
              CGV
            </Link>
            <Link to="/legal/privacy" className="hover:text-gold-champagne transition-colors">
              Confidentialité
            </Link>
            <Link to="/legal/cookies" className="hover:text-gold-champagne transition-colors">
              Cookies
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
