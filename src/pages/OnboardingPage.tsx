import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Flame, Loader2, MapPin, Sparkles, Utensils } from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';

const FOOD_OPTIONS = ['Momos', 'Burgers', 'Biryani', 'Pizza', 'Rolls'];

export const OnboardingPage: React.FC = () => {
  const {
    campuses,
    selectedCampus,
    profile,
    isAuthenticated,
    authLoading,
    completeOnboarding,
  } = useSmartMatch();
  const navigate = useNavigate();

  const [campusId, setCampusId] = useState(profile.campusId || selectedCampus.id);
  const [hostel, setHostel] = useState(profile.hostel && profile.hostel !== 'Campus Hostel' ? profile.hostel : '');
  const [year, setYear] = useState(profile.year || '1st Year · B.Tech');
  const [preferredBudget, setPreferredBudget] = useState(profile.preferredBudget || 220);
  const [vegOnly, setVegOnly] = useState(profile.vegOnly || false);
  const [favoriteCategories, setFavoriteCategories] = useState<string[]>(
    profile.favoriteCategories?.length ? profile.favoriteCategories : ['Momos', 'Burgers']
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/auth/login', { replace: true });
    } else if (!authLoading && isAuthenticated && profile.onboardingCompleted) {
      navigate('/dashboard', { replace: true });
    }
  }, [authLoading, isAuthenticated, profile.onboardingCompleted, navigate]);

  const toggleCategory = (cat: string) => {
    setFavoriteCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!campusId) {
      setError('Please select your campus zone.');
      return;
    }
    if (hostel.trim().length < 2) {
      setError('Please enter your hostel or block name.');
      return;
    }

    setSubmitting(true);
    const ok = await completeOnboarding({
      campusId,
      hostel: hostel.trim(),
      year: year.trim() || '1st Year · B.Tech',
      preferredBudget: Number(preferredBudget) || 220,
      vegOnly,
      favoriteCategories: favoriteCategories.length > 0 ? favoriteCategories : ['Momos'],
    });
    setSubmitting(false);

    if (ok) {
      navigate('/dashboard', { replace: true });
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F8FA] px-4 py-10 sm:px-6">
      <div className="w-full max-w-2xl rounded-[2rem] border border-[#E9E9EB] bg-white p-7 shadow-xl sm:p-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FC8019] text-white">
              <Flame className="h-5 w-5" />
            </span>
            <span className="font-['Plus_Jakarta_Sans'] text-lg font-extrabold text-[#282C3F]">
              Swiggy <span className="text-[#FC8019]">SmartMatch</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/10 px-3 py-1 text-xs font-bold text-[#FC8019]">
            <Sparkles className="h-3.5 w-3.5" />
            First-time Setup
          </span>
        </div>

        <h1 className="mt-6 font-['Plus_Jakarta_Sans'] text-3xl font-extrabold tracking-tight text-[#282C3F]">
          Set up your campus vibe, {profile.name.split(' ')[0] || 'foodie'}!
        </h1>
        <p className="mt-2 text-sm text-[#686B78]">
          Tell us where you order from and what you crave so SmartMatch can find your best food squads.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-[#E43B4B]/25 bg-[#E43B4B]/10 px-4 py-3 text-xs font-medium text-[#B81F2F]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-7 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="onboard-campus" className="block text-xs font-bold text-[#282C3F]">
                Campus &amp; Drop Zone
              </label>
              <div className="relative mt-1.5">
                <MapPin className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#FC8019]" />
                <select
                  id="onboard-campus"
                  value={campusId}
                  onChange={(e) => setCampusId(e.target.value)}
                  disabled={submitting}
                  className="w-full rounded-full border border-[#E9E9EB] bg-[#F7F8FA] py-3 pr-4 pl-10 text-sm text-[#282C3F] focus:border-[#FC8019] focus:bg-white focus:outline-none"
                >
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="onboard-hostel" className="block text-xs font-bold text-[#282C3F]">
                Hostel / Block / Room
              </label>
              <input
                id="onboard-hostel"
                type="text"
                placeholder="e.g. Hostel A · Room 312"
                value={hostel}
                onChange={(e) => setHostel(e.target.value)}
                disabled={submitting}
                className="mt-1.5 w-full rounded-full border border-[#E9E9EB] bg-[#F7F8FA] px-5 py-3 text-sm text-[#282C3F] placeholder-[#686B78] focus:border-[#FC8019] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="onboard-year" className="block text-xs font-bold text-[#282C3F]">
                Year / Program
              </label>
              <input
                id="onboard-year"
                type="text"
                placeholder="e.g. 2nd Year · B.Tech"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                disabled={submitting}
                className="mt-1.5 w-full rounded-full border border-[#E9E9EB] bg-[#F7F8FA] px-5 py-3 text-sm text-[#282C3F] placeholder-[#686B78] focus:border-[#FC8019] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="onboard-budget" className="block text-xs font-bold text-[#282C3F]">
                Typical Budget per Order (₹{preferredBudget})
              </label>
              <input
                id="onboard-budget"
                type="range"
                min={100}
                max={600}
                step={20}
                value={preferredBudget}
                onChange={(e) => setPreferredBudget(Number(e.target.value))}
                disabled={submitting}
                className="mt-4 w-full accent-[#FC8019]"
              />
            </div>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#282C3F]">
              <Utensils className="h-3.5 w-3.5 text-[#FC8019]" />
              Favorite Cravings
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {FOOD_OPTIONS.map((cat) => {
                const selected = favoriteCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    disabled={submitting}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-[#FC8019] bg-[#FC8019] text-white'
                        : 'border-[#E9E9EB] bg-white text-[#282C3F] hover:border-[#FC8019]/50'
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#E9E9EB] bg-[#F7F8FA] px-4 py-3">
            <div>
              <p className="text-xs font-bold text-[#282C3F]">Pure Veg Preference</p>
              <p className="text-[11px] text-[#686B78]">Prioritize vegetarian-friendly squads and menus</p>
            </div>
            <input
              type="checkbox"
              checked={vegOnly}
              onChange={(e) => setVegOnly(e.target.checked)}
              className="h-4 w-4 accent-[#FC8019]"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#FC8019] py-3.5 text-sm font-bold text-white shadow-md shadow-[#FC8019]/20 transition-all hover:bg-[#E26E0F] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving your preferences...</span>
              </>
            ) : (
              <>
                <span>Save &amp; Enter SmartMatch</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
