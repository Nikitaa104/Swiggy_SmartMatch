import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { FOOD_CATEGORIES } from '../data/mockData';
import { useSmartMatch } from '../context/SmartMatchContext';
import { CampusSelector } from '../components/CampusSelector';
import { SearchBar } from '../components/SearchBar';
import { FoodImage } from '../components/FoodImage';
import { FoodDropCard } from '../components/FoodDropCard';
import { RestaurantCard } from '../components/RestaurantCard';
import { RestaurantMenuModal } from '../components/RestaurantMenuModal';
import { CreateDropModal } from '../components/CreateDropModal';
import { FoodDrop, Restaurant } from '../types/smartmatch';

export const DashboardPage: React.FC = () => {
  const { selectedCampus, drops, restaurants, profile, joinDrop } = useSmartMatch();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [budgetOnly, setBudgetOnly] = useState(false);
  const [menuRestaurant, setMenuRestaurant] = useState<Restaurant | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createRestId, setCreateRestId] = useState<string | undefined>(undefined);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredDrops = useMemo(() => {
    return drops.filter((drop) => {
      const matchesCategory =
        selectedCategory === 'all' || drop.foodCategory === selectedCategory;
      const matchesQuery =
        !normalizedQuery ||
        drop.title.toLowerCase().includes(normalizedQuery) ||
        drop.restaurantName.toLowerCase().includes(normalizedQuery) ||
        drop.foodCategory.toLowerCase().includes(normalizedQuery);
      const matchesBudget = !budgetOnly || drop.budgetCap <= 200;
      return matchesCategory && matchesQuery && matchesBudget;
    });
  }, [drops, selectedCategory, normalizedQuery, budgetOnly]);

  const filteredRestaurants = useMemo(() => {
    return restaurants.filter((rest) => {
      const matchesCategory =
        selectedCategory === 'all' || rest.primaryCategory === selectedCategory;
      const matchesQuery =
        !normalizedQuery ||
        rest.name.toLowerCase().includes(normalizedQuery) ||
        rest.cuisine.toLowerCase().includes(normalizedQuery) ||
        rest.menu.some((m) => m.name.toLowerCase().includes(normalizedQuery));
      const matchesBudget = !budgetOnly || rest.priceForOne <= profile.preferredBudget;
      return matchesCategory && matchesQuery && matchesBudget;
    });
  }, [restaurants, selectedCategory, normalizedQuery, budgetOnly, profile.preferredBudget]);

  const personalisedPicks = useMemo(
    () =>
      restaurants
        .filter((r) => profile.favoriteCategories.includes(r.primaryCategory))
        .slice(0, 3),
    [restaurants, profile.favoriteCategories]
  );

  const handleDropAction = (drop: FoodDrop) => {
    if (!drop.isUserJoined && drop.status !== 'Group Confirmed') {
      joinDrop(drop.id);
    }
    navigate(`/match/${drop.id}`);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Greeting & Search Header */}
      <section className="flex flex-col gap-6 border-b border-[#E9E9EB] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <CampusSelector compact />
            <span className="text-xs text-[#686B78]">
              {selectedCampus.gateNote}
            </span>
          </div>
          <h1 className="font-['Plus_Jakarta_Sans'] text-2xl font-extrabold tracking-tight text-[#282C3F] sm:text-3xl">
            Hey, hungry human! What&apos;s the plan today?
          </h1>
          <p className="mt-1.5 text-sm text-[#686B78]">
            Your budget, your rules. {selectedCampus.activeDropsCount} squads are matching right now.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center lg:w-auto">
          <SearchBar
            value={query}
            onChange={setQuery}
            className="w-full sm:w-80"
          />
          <button
            type="button"
            onClick={() => {
              setCreateRestId(undefined);
              setCreateModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#FC8019] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E26E0F]"
          >
            <Plus className="h-4 w-4" />
            <span>Start a Drop</span>
          </button>
        </div>
      </section>

      {/* Popular Campus Food Categories */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
            Browse by craving
          </h2>
          <button
            type="button"
            onClick={() => setBudgetOnly((prev) => !prev)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              budgetOnly
                ? 'border-[#FC8019] bg-[#FC8019]/10 text-[#C25A06]'
                : 'border-[#E9E9EB] bg-white text-[#3D4152] hover:bg-[#F7F7F7]'
            }`}
          >
            {budgetOnly ? `Under ₹${profile.preferredBudget}: On` : 'Low budget, high cravings?'}
          </button>
        </div>

        <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto pb-2">
          {FOOD_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`group flex w-28 shrink-0 flex-col items-center rounded-xl border p-2 transition-all ${
                  isActive
                    ? 'border-[#FC8019] bg-[#FC8019]/8'
                    : 'border-[#E9E9EB] bg-white hover:border-[#282C3F]/25'
                }`}
              >
                <div className="aspect-square w-full overflow-hidden rounded-lg bg-[#F7F7F7]">
                  <FoodImage
                    src={cat.image}
                    alt={cat.name}
                    fallbackLabel={cat.name}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <span
                  className={`mt-2 truncate text-xs font-semibold ${
                    isActive ? 'text-[#C25A06]' : 'text-[#282C3F]'
                  }`}
                >
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Food Drops */}
      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-['Plus_Jakarta_Sans'] text-xl font-bold text-[#282C3F]">
              Active Food Drops
            </h2>
            <p className="mt-0.5 text-xs text-[#686B78]">
              Your food squad is waiting! Tap any live session to review your cart.
            </p>
          </div>
          <Link
            to="/drops"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#FC8019] hover:text-[#E26E0F]"
          >
            <span>Open full Food Drops board</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {filteredDrops.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[#E9E9EB] bg-[#F7F7F7] p-8 text-center">
            <p className="text-sm font-semibold text-[#282C3F]">
              No matching food drops for those filters.
            </p>
            <p className="mt-1 text-xs text-[#686B78]">
              Try resetting your search or start a fresh drop for {selectedCampus.zone}.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory('all');
                  setBudgetOnly(false);
                }}
                className="rounded-lg border border-[#E9E9EB] bg-white px-4 py-2 text-xs font-semibold text-[#282C3F]"
              >
                Reset filters
              </button>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white"
              >
                Create Drop
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredDrops.slice(0, 3).map((drop) => (
              <FoodDropCard
                key={drop.id}
                drop={drop}
                onAction={handleDropAction}
                onRescue={(d) => navigate(`/match/${d.id}?rescue=1`)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recommended Restaurants */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-['Plus_Jakarta_Sans'] text-xl font-bold text-[#282C3F]">
              Recommended restaurants
            </h2>
            <p className="mt-0.5 text-xs text-[#686B78] tabular-nums">
              {filteredRestaurants.length} kitchens delivering to {selectedCampus.label}
            </p>
          </div>
          <Link
            to="/alternatives"
            className="text-xs font-semibold text-[#FC8019] hover:text-[#E26E0F]"
          >
            See Burger House alternatives
          </Link>
        </div>

        {filteredRestaurants.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[#E9E9EB] bg-[#F7F7F7] p-8 text-center">
            <p className="text-sm font-semibold text-[#282C3F]">
              No restaurants match &ldquo;{query}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('all');
                setBudgetOnly(false);
              }}
              className="mt-3 rounded-lg bg-[#282C3F] px-4 py-2 text-xs font-semibold text-white"
            >
              Show all restaurants
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredRestaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                onSelect={(r) => setMenuRestaurant(r)}
                onStartDrop={(r) => {
                  setCreateRestId(r.id);
                  setCreateModalOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Personalised Campus Recommendations */}
      <section className="mt-12 border-t border-[#E9E9EB] pt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-['Plus_Jakarta_Sans'] text-xl font-bold text-[#282C3F]">
              Picked for your usual cravings
            </h2>
            <p className="mt-0.5 text-xs text-[#686B78]">
              Based on your campus favourites: {profile.favoriteCategories.join(', ')}
            </p>
          </div>
          <Link
            to="/account"
            className="text-xs font-semibold text-[#3D4152] hover:text-[#FC8019]"
          >
            Update preferences
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {personalisedPicks.map((pick) => (
            <button
              key={pick.id}
              type="button"
              onClick={() => setMenuRestaurant(pick)}
              className="flex items-center gap-4 rounded-xl border border-[#E9E9EB] bg-white p-3.5 text-left transition-all hover:border-[#FC8019]/50 hover:shadow-sm"
            >
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F7F7F7]">
                <FoodImage
                  src={pick.image}
                  alt={pick.name}
                  fallbackLabel={pick.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate font-['Plus_Jakarta_Sans'] text-sm font-bold text-[#282C3F]">
                  {pick.name}
                </p>
                <p className="mt-0.5 text-xs text-[#686B78]">
                  {pick.deliveryMinutes} mins · ₹{pick.priceForOne} avg
                </p>
                <p className="mt-1.5 text-xs font-semibold text-[#1B7A43] tabular-nums">
                  Avg. ₹{pick.groupSavingsAvg} saved per drop
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <RestaurantMenuModal
        restaurant={menuRestaurant}
        onClose={() => setMenuRestaurant(null)}
        onStartDrop={(r) => {
          setCreateRestId(r.id);
          setCreateModalOpen(true);
        }}
      />

      <CreateDropModal
        isOpen={createModalOpen}
        initialRestaurantId={createRestId}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(drop) => navigate(`/match/${drop.id}`)}
      />
    </main>
  );
};
