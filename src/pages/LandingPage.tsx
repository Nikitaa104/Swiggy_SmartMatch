import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Flame,
  LifeBuoy,
  MapPin,
  Menu,
  MessageSquareOff,
  Receipt,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../data/mockData';
import { useSmartMatch } from '../context/SmartMatchContext';

const HOW_IT_WORKS = [
  {
    num: '01',
    title: 'Pick your vibe',
    desc: 'Choose your restaurant, budget and food preferences.',
    icon: UtensilsCrossed,
  },
  {
    num: '02',
    title: 'Find your squad',
    desc: 'SmartMatch discovers compatible students.',
    icon: Users,
  },
  {
    num: '03',
    title: 'Build your cart',
    desc: 'Everyone gets their own individual cart.',
    icon: ShoppingBag,
  },
  {
    num: '04',
    title: 'Get that food!',
    desc: 'Review your order and proceed with checkout.',
    icon: Sparkles,
  },
];

const PROBLEMS = [
  {
    title: 'Hungry but alone?',
    desc: "Your food plans shouldn't depend on everyone's schedule.",
    icon: Clock,
    tag: 'Late-night cravings',
  },
  {
    title: 'Delivery charges again?',
    desc: 'Small orders can make delivery feel expensive.',
    icon: Receipt,
    tag: 'Solo checkout pain',
  },
  {
    title: 'Group planning chaos?',
    desc: '20 messages later, nobody has ordered anything.',
    icon: MessageSquareOff,
    tag: 'Hostel chat fatigue',
  },
];

const FEATURES = [
  {
    title: 'Smart Matching',
    desc: 'Match students using restaurant preferences, delivery location, budget and ordering time.',
    icon: Users,
    badge: 'Location + Budget + Timing',
  },
  {
    title: 'Smart Group Rescue',
    desc: "If a group doesn't fill up, help students find another compatible group or an alternative.",
    icon: LifeBuoy,
    badge: 'Zero stranded orders',
  },
  {
    title: 'Smart Restaurant Alternatives',
    desc: "Suggest compatible restaurants when the original restaurant doesn't have enough matching participants.",
    icon: Store,
    badge: 'Instant pivot options',
  },
];

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useSmartMatch();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<'privacy' | 'contact' | null>(null);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#282C3F]">
      {/* Sticky Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E9E9EB] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: SmartMatch logo and branding */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FC8019] text-white shadow-sm">
              <Flame className="h-5 w-5" />
            </span>
            <span className="font-['Plus_Jakarta_Sans'] text-xl font-extrabold tracking-tight text-[#282C3F]">
              Swiggy <span className="text-[#FC8019]">SmartMatch</span>
            </span>
          </Link>

          {/* Center: Section links */}
          <nav aria-label="Landing navigation" className="hidden items-center gap-8 md:flex">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="text-sm font-medium text-[#282C3F] transition-colors hover:text-[#FC8019]"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why-smartmatch')}
              className="text-sm font-medium text-[#282C3F] transition-colors hover:text-[#FC8019]"
            >
              Why SmartMatch?
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="text-sm font-medium text-[#282C3F] transition-colors hover:text-[#FC8019]"
            >
              About
            </button>
          </nav>

          {/* Right: Sign In + Get Started */}
          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-full bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#E26E0F]"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/auth/login"
                  className="rounded-full px-4 py-2 text-sm font-semibold text-[#282C3F] transition-colors hover:bg-[#F7F8FA] hover:text-[#FC8019]"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth/register"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#E26E0F]"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E9EB] bg-white text-[#282C3F] md:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E9E9EB] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#282C3F] hover:bg-[#F7F8FA]"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('why-smartmatch')}
                className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#282C3F] hover:bg-[#F7F8FA]"
              >
                Why SmartMatch?
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('about')}
                className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#282C3F] hover:bg-[#F7F8FA]"
              >
                About
              </button>
              <div className="mt-2 flex flex-col gap-2 border-t border-[#E9E9EB] pt-3">
                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FC8019] px-5 py-3 text-sm font-bold text-white"
                  >
                    <span>Open Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/auth/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex items-center justify-center rounded-full border border-[#E9E9EB] px-5 py-2.5 text-sm font-semibold text-[#282C3F]"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/auth/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white"
                    >
                      <span>Get Started</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section
          className="relative overflow-hidden bg-white"
          style={{
            backgroundColor: '#FFFFFF',
            backgroundImage:
              'url("https://media.dealstreetasia.com/uploads/2023/05/swiggy.jpg?fit=985%2C544")',
            backgroundSize: 'cover',
            backgroundPosition: 'center right',
            backgroundRepeat: 'no-repeat',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/50"
          />
          <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
            {/* Left Column */}
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#FC8019]/10 px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#FC8019]">
                <MapPin className="h-3.5 w-3.5" />
                Campus Group Food Ordering
              </span>

              <h1 className="mt-5 font-['Plus_Jakarta_Sans'] text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[1.08] tracking-tight text-[#282C3F]">
                Your cravings called.{' '}
                <span className="text-[#FC8019]">They want a squad.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#686B78] sm:text-lg">
                Find your food people, match your cravings and make group ordering ridiculously easy. Good food, better plans.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/auth/register'}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FC8019] px-7 py-3.5 text-sm font-bold text-white shadow-md shadow-[#FC8019]/20 transition-all hover:-translate-y-0.5 hover:bg-[#E26E0F]"
                >
                  <span>Find Your Food Squad</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => scrollToSection('how-it-works')}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E9E9EB] bg-white px-6 py-3.5 text-sm font-semibold text-[#282C3F] transition-colors hover:border-[#282C3F]/30 hover:bg-[#F7F8FA]"
                >
                  <span>See How It Works</span>
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-6 border-t border-[#E9E9EB] pt-6 text-xs font-medium text-[#686B78]">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#48C479]" />
                  Individual carts for everyone
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#FC8019]" />
                  Smart group rescue built-in
                </span>
              </div>
            </div>

            {/* Right Column: Food Photography Composition + 2 Floating SmartMatch Cards */}
            <div className="relative lg:col-span-6">
              <div className="grid grid-cols-12 gap-3 sm:gap-4">
                <div className="col-span-7 overflow-hidden rounded-3xl bg-[#F7F8FA] shadow-lg">
                  <img
                    src={IMAGE_ASSETS.heroFeast}
                    alt="Burgers, fries, and campus food feast"
                    className="h-64 w-full object-cover sm:h-80"
                  />
                </div>
                <div className="col-span-5 flex flex-col gap-3 sm:gap-4">
                  <div className="overflow-hidden rounded-2xl bg-[#F7F8FA] shadow-md">
                    <img
                      src={IMAGE_ASSETS.momos}
                      alt="Steamed and crispy momos"
                      className="h-30 w-full object-cover sm:h-38"
                    />
                  </div>
                  <div className="overflow-hidden rounded-2xl bg-[#F7F8FA] shadow-md">
                    <img
                      src={IMAGE_ASSETS.pizza}
                      alt="Wood-fired cheesy pizza"
                      className="h-30 w-full object-cover sm:h-38"
                    />
                  </div>
                </div>
              </div>

              {/* Floating Card 1: Squad Alert */}
              <div className="animate-float-slow mt-4 rounded-2xl border border-[#E9E9EB] bg-white p-4 shadow-lg sm:absolute sm:-bottom-5 sm:-left-4 sm:mt-0 sm:w-64">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#FC8019]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FC8019]" />
                    Squad Alert!
                  </span>
                  <span className="text-[11px] font-semibold text-[#48C479]">Live</span>
                </div>
                <p className="mt-2 font-['Plus_Jakarta_Sans'] text-sm font-bold text-[#282C3F]">
                  Momos craving detected.
                </p>
                <p className="mt-0.5 text-xs text-[#686B78]">
                  3 students nearby · 2 spots left
                </p>
                <Link
                  to={isAuthenticated ? '/drops' : '/auth/register'}
                  className="mt-3 inline-flex w-full items-center justify-center rounded-full bg-[#FC8019] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#E26E0F]"
                >
                  Join Squad
                </Link>
              </div>

              {/* Floating Card 2: SmartMatch Found */}
              <div className="animate-float-slow-delayed mt-3 rounded-2xl border border-[#E9E9EB] bg-white p-4 shadow-lg sm:absolute sm:-top-5 sm:-right-3 sm:mt-0 sm:w-64">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#48C479]">
                  SmartMatch found you!
                </p>
                <div className="mt-2 space-y-1 text-xs">
                  <p className="flex justify-between gap-2">
                    <span className="text-[#686B78]">Restaurant</span>
                    <span className="font-bold text-[#282C3F]">Wow! Momo</span>
                  </p>
                  <p className="flex justify-between gap-2">
                    <span className="text-[#686B78]">Budget</span>
                    <span className="font-semibold text-[#282C3F]">₹150–₹200</span>
                  </p>
                  <p className="flex justify-between gap-2">
                    <span className="text-[#686B78]">Compatibility</span>
                    <span className="font-bold text-[#48C479]">High</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem Section */}
        <section id="why-smartmatch" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FC8019]">
              Why SmartMatch?
            </span>
            <h2 className="mt-2 font-['Plus_Jakarta_Sans'] text-3xl font-extrabold tracking-tight text-[#282C3F] sm:text-4xl">
              We&apos;ve all been there...
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {PROBLEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group rounded-3xl border border-[#E9E9EB] bg-white p-7 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#FC8019]/40 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FC8019]/10 text-[#FC8019] transition-colors group-hover:bg-[#FC8019] group-hover:text-white">
                      <Icon className="h-6 w-6" />
                    </span>
                    <span className="rounded-full bg-[#F7F8FA] px-3 py-1 text-[11px] font-semibold text-[#686B78]">
                      {item.tag}
                    </span>
                  </div>
                  <h3 className="mt-6 font-['Plus_Jakarta_Sans'] text-xl font-bold text-[#282C3F]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#686B78]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="relative overflow-hidden bg-white py-16 lg:py-20"
          style={{
            backgroundColor: '#FFFFFF',
            backgroundImage:
              'url("https://media.assettype.com/freepressjournal/2025-05-09/izlm4dmm/EDB41968-99C0-4BAB-880D-35E63081D732.jpeg?auto=format%2Ccompress&ogImage=true&rect=0%2C0%2C3900%2C2194&w=1200")',
            backgroundSize: 'contain',
            backgroundPosition: 'right center',
            backgroundRepeat: 'no-repeat',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/88 to-white/65"
          />
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FC8019]">
                How It Works
              </span>
              <h2 className="mt-2 font-['Plus_Jakarta_Sans'] text-3xl font-extrabold tracking-tight text-[#282C3F] sm:text-4xl">
                Four steps. Zero food drama.
              </h2>
            </div>

            <div className="relative mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {/* Connecting line on desktop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-11 right-16 left-16 hidden h-0.5 border-t-2 border-dashed border-[#FC8019]/35 lg:block"
              />

              {HOW_IT_WORKS.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="relative flex flex-col rounded-3xl border border-[#E9E9EB] bg-[#F7F8FA] p-6 transition-all hover:bg-white hover:shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FC8019] text-white shadow-sm">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-['Plus_Jakarta_Sans'] text-2xl font-extrabold text-[#FC8019]/30">
                        {step.num}
                      </span>
                    </div>
                    <h3 className="mt-5 font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#686B78]">{step.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SmartMatch Features */}
        <section
          id="about"
          className="relative overflow-hidden bg-[#F7F8FA] py-16 lg:py-20"
          style={{
            backgroundColor: '#F7F8FA',
            backgroundImage: 'url("https://i.cdn.newsbytesapp.com/images/l62520260105164122.jpeg")',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#F7F8FA]/82"
          />
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#FC8019]">
                About SmartMatch
              </span>
              <h2 className="mt-2 font-['Plus_Jakarta_Sans'] text-3xl font-extrabold tracking-tight text-[#282C3F] sm:text-4xl">
                Not just another food ordering app.
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#686B78]">
              Built for hostel nights, library cravings, and spontaneous campus food drops.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-3xl border border-[#E9E9EB] bg-white p-7 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="inline-flex items-center gap-2 rounded-full bg-[#FC8019]/10 px-3 py-1 text-xs font-bold text-[#FC8019]">
                    <Icon className="h-3.5 w-3.5" />
                    <span>{feat.badge}</span>
                  </div>
                  <h3 className="mt-5 font-['Plus_Jakarta_Sans'] text-xl font-bold text-[#282C3F]">
                    {feat.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#686B78]">{feat.desc}</p>
                </div>
              );
            })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
          <div className="overflow-hidden rounded-[2rem] bg-[#FC8019] px-6 py-14 text-center text-white shadow-xl sm:px-12">
            <h2 className="font-['Plus_Jakarta_Sans'] text-3xl font-extrabold tracking-tight sm:text-4xl">
              Your food squad is waiting.
            </h2>
            <p className="mt-3 text-base font-medium text-white/90 sm:text-lg">
              Less planning. More munching.
            </p>
            <div className="mt-8">
              <Link
                to={isAuthenticated ? '/dashboard' : '/auth/register'}
                className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-extrabold text-[#FC8019] shadow-md transition-transform hover:-translate-y-0.5 hover:bg-[#F7F8FA]"
              >
                <span>Let&apos;s Find My Squad</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Landing Footer */}
      <footer className="border-t border-[#E9E9EB] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FC8019] text-white">
                <Flame className="h-4 w-4" />
              </span>
              <span className="font-['Plus_Jakarta_Sans'] text-lg font-extrabold text-[#282C3F]">
                Swiggy <span className="text-[#FC8019]">SmartMatch</span>
              </span>
            </div>
            <p className="mt-2 text-xs text-[#686B78]">
              © {new Date().getFullYear()} Swiggy SmartMatch. All rights reserved.
            </p>
          </div>

          <nav aria-label="Landing footer navigation" className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[#686B78]">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#FC8019]"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-[#FC8019]"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="hover:text-[#FC8019]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('contact')}
              className="hover:text-[#FC8019]"
            >
              Contact
            </button>
          </nav>
        </div>
      </footer>

      {/* In-page Modal for Privacy Policy & Contact (no fake external links) */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
                {infoModal === 'privacy' ? 'Privacy Policy' : 'Contact SmartMatch'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="rounded-full p-1.5 text-[#686B78] hover:bg-[#F7F8FA]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#686B78]">
              {infoModal === 'privacy'
                ? 'SmartMatch stores only your campus preferences, order history, and encrypted session credentials. Your individual cart and Swiggy account connection remain private and under your control.'
                : 'Need help with campus drops or your account? Reach out to your campus SmartMatch coordinator or use the Account page once signed in.'}
            </p>
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="mt-5 w-full rounded-full bg-[#FC8019] py-2.5 text-sm font-bold text-white hover:bg-[#E26E0F]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
