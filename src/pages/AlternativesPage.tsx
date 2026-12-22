import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, ArrowRight, Check, Info, X } from 'lucide-react';
import { BURGER_HOUSE_ALTERNATIVES } from '../data/mockData';
import { useSmartMatch } from '../context/SmartMatchContext';
import { restaurantsApi } from '../services/api';
import { AlternativeRecommendation, Restaurant } from '../types/smartmatch';
import { AlternativeRestaurantCard } from '../components/AlternativeRestaurantCard';

export const AlternativesPage: React.FC = () => {
  const {
    restaurants,
    cart,
    cartRestaurant,
    selectedCampus,
    switchCartToRestaurant,
    profile,
    backendConnected,
  } = useSmartMatch();
  const navigate = useNavigate();

  const [alternatives, setAlternatives] = useState<AlternativeRecommendation[]>(
    BURGER_HOUSE_ALTERNATIVES
  );
  const [pendingSwitch, setPendingSwitch] = useState<{
    alt: AlternativeRecommendation;
    restaurant: Restaurant;
  } | null>(null);

  const sourceRestaurant =
    cartRestaurant || restaurants.find((r) => r.id === 'burger-house') || restaurants[0];

  useEffect(() => {
    if (!backendConnected || !sourceRestaurant) return;
    let cancelled = false;
    restaurantsApi
      .getAlternatives(sourceRestaurant.id, {
        campusId: selectedCampus.id,
        vegOnly: profile.vegOnly,
        maxBudget: profile.preferredBudget,
      })
      .then((res) => {
        if (!cancelled && res.alternatives.length > 0) {
          setAlternatives(res.alternatives);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [backendConnected, sourceRestaurant, selectedCampus.id, profile.vegOnly, profile.preferredBudget]);

  const handleConfirmSwitch = () => {
    if (!pendingSwitch) return;
    switchCartToRestaurant(
      pendingSwitch.restaurant,
      pendingSwitch.alt.matchedDishPairs.map((pair) => ({
        originalItemId: pair.originalItemId,
        suggestedItemId: pair.suggestedItemId,
      })),
      pendingSwitch.alt.activeDropId
    );
    const targetDropId = pendingSwitch.alt.activeDropId;
    setPendingSwitch(null);
    if (targetDropId) {
      navigate(`/match/${targetDropId}`);
    } else {
      navigate('/checkout');
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#E9E9EB] bg-[#F7F7F7] p-6 sm:p-8">
        <p className="text-xs font-semibold text-[#FC8019]">
          Smart Restaurant Alternatives
        </p>
        <h1 className="mt-2 max-w-3xl font-['Plus_Jakarta_Sans'] text-2xl font-extrabold tracking-tight text-[#282C3F] sm:text-3xl">
          Looks like Burger House isn&apos;t getting the squad together right now.
        </h1>
        <p className="mt-2 text-sm text-[#3D4152] sm:text-base">
          No stress. We&apos;ve found some alternatives for you.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E9E9EB] pt-4 text-xs text-[#686B78]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#282C3F]">
            <Info className="h-3.5 w-3.5 text-[#FC8019]" />
            Preserving your preferences:
          </span>
          <span>Budget under ₹{profile.preferredBudget}</span>
          <span aria-hidden="true">·</span>
          <span>Crispy burgers &amp; fries</span>
          <span aria-hidden="true">·</span>
          <span>{profile.vegOnly ? 'Veg only' : 'Veg & Non-veg options'}</span>
        </div>
      </section>

      {/* Current Cart Preservation Bar */}
      {cart.length > 0 && (
        <section className="mt-6 flex flex-col justify-between gap-4 rounded-xl border border-[#E9E9EB] bg-white px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-[#686B78]">
              Your current saved cravings ({sourceRestaurant?.name || cart[0].restaurantName})
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[#282C3F]">
              {cart.map((c) => `${c.quantity}× ${c.item.name}`).join(' · ')}
            </p>
          </div>
          <Link
            to="/checkout?mode=individual"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#3D4152] hover:text-[#FC8019]"
          >
            <span>Keep Burger House &amp; order solo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      )}

      {/* 3 Alternative Restaurant Cards */}
      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {alternatives.map((alt) => {
          const restaurant = restaurants.find((r) => r.id === alt.restaurantId);
          if (!restaurant) return null;
          return (
            <AlternativeRestaurantCard
              key={alt.restaurantId}
              alternative={alt}
              restaurant={restaurant}
              onSwitch={(a, r) => setPendingSwitch({ alt: a, restaurant: r })}
            />
          );
        })}
      </section>

      {/* Switch Confirmation Modal */}
      {pendingSwitch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#282C3F]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="switch-modal-title"
        >
          <div className="animate-pop-in w-full max-w-lg overflow-hidden rounded-2xl border border-[#E9E9EB] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E9E9EB] bg-[#F7F7F7] px-6 py-4">
              <div>
                <p className="text-xs font-semibold text-[#FC8019]">
                  Confirm Restaurant Switch
                </p>
                <h2
                  id="switch-modal-title"
                  className="mt-0.5 font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]"
                >
                  Switch to {pendingSwitch.restaurant.name}?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingSwitch(null)}
                aria-label="Close confirmation modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#686B78] hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6">
              <p className="text-xs leading-relaxed text-[#3D4152]">
                We matched your existing food preferences so you don&apos;t have to rebuild your cart from scratch:
              </p>

              <div className="mt-4 space-y-2.5">
                {pendingSwitch.alt.matchedDishPairs.slice(0, 3).map((pair) => (
                  <div
                    key={pair.originalItemId}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#E9E9EB] bg-[#F7F7F7] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[#686B78] line-through">
                        {pair.originalItemName}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-[#282C3F]">
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#48C479]" />
                        <span className="truncate">{pair.suggestedItemName}</span>
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-[#1B7A43] tabular-nums">
                      {pair.priceDelta < 0
                        ? `-₹${Math.abs(pair.priceDelta)}`
                        : pair.priceDelta === 0
                        ? '₹0 diff'
                        : `+₹${pair.priceDelta}`}
                    </span>
                  </div>
                ))}
              </div>

              <p className="mt-4 text-xs text-[#686B78]">
                {pendingSwitch.restaurant.activeMatchingStudents} students are ordering nearby right now · Estimated delivery in {pendingSwitch.restaurant.deliveryMinutes} mins.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#E9E9EB] bg-[#F7F7F7] px-6 py-4">
              <button
                type="button"
                onClick={() => setPendingSwitch(null)}
                className="rounded-lg border border-[#E9E9EB] bg-white px-4 py-2 text-xs font-semibold text-[#3D4152]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSwitch}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC8019] px-5 py-2 text-xs font-semibold text-white hover:bg-[#E26E0F]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Confirm &amp; Switch Cart</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
