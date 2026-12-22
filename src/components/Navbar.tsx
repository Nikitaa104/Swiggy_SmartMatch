import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/drops', label: 'Food Drops' },
  { to: '/alternatives', label: 'Alternatives' },
  { to: '/account', label: 'Account' },
];

export const Navbar: React.FC = () => {
  const { cartCount, cartSubtotal } = useSmartMatch();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-[#E9E9EB] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <Link
          to="/"
          className="shrink-0 whitespace-nowrap font-['Plus_Jakarta_Sans'] text-xl font-extrabold tracking-tight text-[#282C3F] transition-colors hover:text-[#FC8019]"
        >
          Swiggy <span className="text-[#FC8019]">SmartMatch</span>
        </Link>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((link) => {
            const isActive =
              link.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(link.to);
            return (
              <NavLink
                key={link.to}
                to={link.to}
                className={`relative shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[#FC8019]'
                    : 'text-[#3D4152] hover:text-[#282C3F]'
                }`}
              >
                {link.label}
                {isActive && (
                  <span
                    className="absolute right-0 -bottom-[21px] left-0 h-[2px] bg-[#FC8019]"
                    aria-hidden="true"
                  />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/checkout"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#FC8019] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E26E0F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC8019]"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span className="tabular-nums">
              {cartCount > 0 ? `Cart (${cartCount}) · ₹${cartSubtotal}` : 'Cart'}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E9E9EB] text-[#282C3F] transition-colors hover:bg-[#F7F7F7] md:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#E9E9EB] bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => {
              const isActive =
                link.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#FC8019]/10 text-[#FC8019]'
                      : 'text-[#3D4152] hover:bg-[#F7F7F7]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
};
