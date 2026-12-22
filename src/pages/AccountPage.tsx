import React, { useState } from 'react';
import { LogIn, LogOut, RotateCcw, User } from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';
import { CampusSelector } from '../components/CampusSelector';

const ALL_CRAVINGS = ['Momos', 'Burgers', 'Biryani', 'Pizza', 'Rolls'];

export const AccountPage: React.FC = () => {
  const {
    campuses,
    selectedCampus,
    profile,
    orders,
    updateProfile,
    toggleSignIn,
    loginWithCredentials,
    registerStudentAccount,
    resetDemoState,
  } = useSmartMatch();

  const [budget, setBudget] = useState(profile.preferredBudget);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('nikita.p@oistcampus.edu.in');
  const [password, setPassword] = useState('password123');
  const [name, setName] = useState('');
  const [hostel, setHostel] = useState('Hostel A · Room 312');
  const [campusId, setCampusId] = useState(selectedCampus.id);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    if (authMode === 'login') {
      await loginWithCredentials(email, password);
    } else {
      await registerStudentAccount({
        name,
        email,
        password,
        campusId,
        hostel,
      });
    }
    setAuthSubmitting(false);
  };

  const toggleCategory = (cat: string) => {
    const exists = profile.favoriteCategories.includes(cat);
    const next = exists
      ? profile.favoriteCategories.filter((c) => c !== cat)
      : [...profile.favoriteCategories, cat];
    updateProfile({ favoriteCategories: next });
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9E9EB] pb-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FC8019]/15 text-[#FC8019]">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h1 className="font-['Plus_Jakarta_Sans'] text-2xl font-bold text-[#282C3F]">
              {profile.isLoggedIn ? profile.name : 'Guest Student'}
            </h1>
            <p className="text-xs text-[#686B78]">
              {profile.isLoggedIn
                ? `${profile.year} · ${profile.hostel}`
                : 'Sign in to sync your hostel drop preferences'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleSignIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E9EB] bg-white px-4 py-2 text-xs font-semibold text-[#282C3F] hover:bg-[#F7F7F7]"
          >
            {profile.isLoggedIn ? (
              <>
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5 text-[#FC8019]" />
                <span>Sign in</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={resetDemoState}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#686B78] hover:text-[#282C3F]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset demo</span>
          </button>
        </div>
      </div>

      {/* Simple Summary Numbers */}
      {!profile.isLoggedIn && (
        <section className="mt-6 rounded-xl border border-[#FC8019]/30 bg-[#FC8019]/5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
                {authMode === 'login' ? 'Sign in to SmartMatch' : 'Create Student Account'}
              </h2>
              <p className="text-xs text-[#686B78]">
                Sync your campus drops, individual cart, and order history.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAuthMode((m) => (m === 'login' ? 'register' : 'login'))}
              className="text-xs font-semibold text-[#FC8019] hover:underline"
            >
              {authMode === 'login' ? 'New student? Register' : 'Already registered? Sign in'}
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {authMode === 'register' && (
              <>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2 text-sm text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={hostel}
                  onChange={(e) => setHostel(e.target.value)}
                  placeholder="Hostel & Room (e.g. Hostel A · Room 312)"
                  className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2 text-sm text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
                />
                <select
                  value={campusId}
                  onChange={(e) => setCampusId(e.target.value)}
                  className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2 text-sm text-[#282C3F] focus:border-[#FC8019] focus:outline-none sm:col-span-2"
                >
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </>
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Campus email"
              className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2 text-sm text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2 text-sm text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
            />
            <div className="flex items-center gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={authSubmitting}
                className="rounded-lg bg-[#FC8019] px-5 py-2 text-xs font-semibold text-white hover:bg-[#E26E0F] disabled:opacity-60"
              >
                {authSubmitting
                  ? 'Please wait...'
                  : authMode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
              </button>
              {authMode === 'login' && (
                <span className="text-[11px] text-[#686B78]">
                  Demo: nikita.p@oistcampus.edu.in / password123
                </span>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E9E9EB] bg-[#F7F7F7] p-5">
          <p className="text-xs font-medium text-[#686B78]">Total campus savings</p>
          <p className="mt-1 font-['Plus_Jakarta_Sans'] text-2xl font-extrabold text-[#1B7A43] tabular-nums">
            ₹{profile.totalSaved}
          </p>
        </div>
        <div className="rounded-xl border border-[#E9E9EB] bg-[#F7F7F7] p-5">
          <p className="text-xs font-medium text-[#686B78]">Squad orders completed</p>
          <p className="mt-1 font-['Plus_Jakarta_Sans'] text-2xl font-extrabold text-[#282C3F] tabular-nums">
            {profile.ordersCompleted}
          </p>
        </div>
        <div className="rounded-xl border border-[#E9E9EB] bg-[#F7F7F7] p-5">
          <p className="text-xs font-medium text-[#686B78]">Preferred per-meal cap</p>
          <p className="mt-1 font-['Plus_Jakarta_Sans'] text-2xl font-extrabold text-[#FC8019] tabular-nums">
            ₹{profile.preferredBudget}
          </p>
        </div>
      </section>

      {/* Preferences */}
      <section className="mt-8 rounded-xl border border-[#E9E9EB] bg-white p-6">
        <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
          SmartMatch preferences
        </h2>
        <p className="mt-1 text-xs text-[#686B78]">
          Used to match compatible drops and preserve your tastes when switching restaurants.
        </p>

        <div className="mt-6 space-y-6">
          <div>
            <p className="mb-2 text-xs font-semibold text-[#282C3F]">
              Primary campus &amp; hostel drop point
            </p>
            <CampusSelector />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="budget-slider" className="font-semibold text-[#282C3F]">
                Maximum meal budget
              </label>
              <span className="font-bold text-[#FC8019] tabular-nums">₹{budget}</span>
            </div>
            <input
              id="budget-slider"
              type="range"
              min={120}
              max={400}
              step={10}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              onMouseUp={() => updateProfile({ preferredBudget: budget })}
              onTouchEnd={() => updateProfile({ preferredBudget: budget })}
              className="mt-2 w-full accent-[#FC8019]"
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#282C3F]">
              Favourite craving categories
            </p>
            <div className="flex flex-wrap gap-2">
              {ALL_CRAVINGS.map((cat) => {
                const active = profile.favoriteCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#FC8019] bg-[#FC8019]/10 text-[#C25A06]'
                        : 'border-[#E9E9EB] bg-white text-[#3D4152] hover:bg-[#F7F7F7]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#282C3F]">
            <input
              type="checkbox"
              checked={profile.vegOnly}
              onChange={(e) => updateProfile({ vegOnly: e.target.checked })}
              className="h-4 w-4 accent-[#1B7A43]"
            />
            <span>Prefer vegetarian-only suggestions during SmartMatch switching</span>
          </label>
        </div>
      </section>

      {/* Recent Orders */}
      <section className="mt-8 rounded-xl border border-[#E9E9EB] bg-white p-6">
        <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
          Recent SmartMatch orders
        </h2>
        {orders.length === 0 ? (
          <p className="mt-3 text-sm text-[#686B78]">
            No orders placed in this session yet. Complete a simulated checkout to see your receipt history here.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#E9E9EB]">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div>
                  <p className="text-sm font-bold text-[#282C3F]">
                    {order.restaurantName}{' '}
                    <span className="font-normal text-[#686B78]">
                      · #{order.id}
                    </span>
                  </p>
                  <p className="text-xs text-[#686B78]">
                    {order.orderMode === 'group' ? 'Group Drop' : 'Individual Order'} ·{' '}
                    {order.createdAt} · {order.campusLabel}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-[#282C3F] tabular-nums">
                    ₹{order.totalPayable}
                  </p>
                  {order.confirmedSavings > 0 && (
                    <p className="text-xs font-semibold text-[#1B7A43] tabular-nums">
                      Saved ₹{order.confirmedSavings}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};
