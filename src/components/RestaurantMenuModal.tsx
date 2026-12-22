import React, { useState } from 'react';
import { ArrowRight, Minus, Plus, Star, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MenuItem, Restaurant } from '../types/smartmatch';
import { useSmartMatch } from '../context/SmartMatchContext';
import { FoodImage } from './FoodImage';

interface RestaurantMenuModalProps {
  restaurant: Restaurant | null;
  onClose: () => void;
  onStartDrop: (restaurant: Restaurant) => void;
}

export const RestaurantMenuModal: React.FC<RestaurantMenuModalProps> = ({
  restaurant,
  onClose,
  onStartDrop,
}) => {
  const { cart, addToCart, updateCartQuantity } = useSmartMatch();
  const navigate = useNavigate();
  const [vegOnly, setVegOnly] = useState(false);
  const [pendingItem, setPendingItem] = useState<MenuItem | null>(null);

  if (!restaurant) return null;

  const visibleMenu = vegOnly
    ? restaurant.menu.filter((item) => item.isVeg)
    : restaurant.menu;

  const getItemQty = (itemId: string) =>
    cart.find((c) => c.item.id === itemId)?.quantity || 0;

  const handleAdd = (item: MenuItem) => {
    const added = addToCart(item, restaurant, false);
    if (!added) {
      setPendingItem(item);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#282C3F]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-modal-title"
    >
      <div className="animate-pop-in flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E9E9EB] bg-white shadow-2xl">
        <div className="relative h-44 w-full shrink-0 bg-[#F7F7F7]">
          <FoodImage
            src={restaurant.image}
            alt={restaurant.name}
            fallbackLabel={restaurant.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#282C3F] shadow-sm transition-colors hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute right-5 bottom-4 left-5 flex flex-wrap items-end justify-between gap-2 text-white">
            <div>
              <h2
                id="menu-modal-title"
                className="font-['Plus_Jakarta_Sans'] text-xl font-bold"
              >
                {restaurant.name}
              </h2>
              <p className="text-xs text-white/85">
                {restaurant.cuisine} · {restaurant.deliveryMinutes} mins · {restaurant.distanceKm} km
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-bold text-[#1B7A43] tabular-nums">
              <Star className="h-3.5 w-3.5 fill-[#48C479] text-[#48C479]" />
              {restaurant.rating} ({restaurant.ratingCount})
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-[#E9E9EB] bg-[#F7F7F7] px-5 py-3">
          <p className="text-xs font-semibold text-[#C25A06]">
            {restaurant.offerHeadline}
          </p>
          <button
            type="button"
            onClick={() => setVegOnly((prev) => !prev)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              vegOnly
                ? 'border-[#1B7A43] bg-[#48C479]/15 text-[#1B7A43]'
                : 'border-[#E9E9EB] bg-white text-[#3D4152] hover:bg-white/80'
            }`}
          >
            <span>{vegOnly ? 'Veg Only: On' : 'Veg Only'}</span>
          </button>
        </div>

        <div className="flex-1 divide-y divide-[#E9E9EB] overflow-y-auto px-5">
          {visibleMenu.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#282C3F]">
                No matching veg dishes right now.
              </p>
              <button
                type="button"
                onClick={() => setVegOnly(false)}
                className="mt-2 text-xs font-semibold text-[#FC8019] hover:underline"
              >
                Show full menu
              </button>
            </div>
          ) : (
            visibleMenu.map((item) => {
              const qty = getItemQty(item.id);
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 py-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[2px] border ${
                          item.isVeg ? 'border-[#1B7A43]' : 'border-[#B81F2F]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            item.isVeg ? 'bg-[#1B7A43]' : 'bg-[#B81F2F]'
                          }`}
                        />
                      </span>
                      <h3 className="text-sm font-semibold text-[#282C3F]">
                        {item.name}
                      </h3>
                      {item.isBestseller && (
                        <span className="text-xs font-semibold text-[#C25A06]">
                          · Bestseller
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-bold text-[#282C3F] tabular-nums">
                      ₹{item.price}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#686B78]">
                      {item.description}
                    </p>
                  </div>

                  <div className="shrink-0 pt-1">
                    {qty > 0 ? (
                      <div className="inline-flex items-center rounded-lg border border-[#48C479] bg-white shadow-sm">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, -1)}
                          aria-label={`Remove one ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#1B7A43] hover:bg-[#F7F7F7]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-[#1B7A43] tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, 1)}
                          aria-label={`Add one more ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#1B7A43] hover:bg-[#F7F7F7]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAdd(item)}
                        className="rounded-lg border border-[#E9E9EB] bg-white px-4 py-1.5 text-xs font-bold text-[#1B7A43] shadow-sm transition-colors hover:border-[#48C479] hover:bg-[#48C479]/8"
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E9E9EB] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartDrop(restaurant);
            }}
            className="rounded-lg border border-[#282C3F]/20 px-4 py-2 text-xs font-semibold text-[#282C3F] transition-colors hover:bg-[#F7F7F7]"
          >
            Start Group Drop
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/checkout');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E26E0F]"
          >
            <span>Go to Checkout</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Confirm cart replacement prompt */}
        {pendingItem && (
          <div className="border-t border-[#FC8019]/30 bg-[#FC8019]/8 px-5 py-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#282C3F]">
                Replace your current items from{' '}
                <span className="font-semibold">{cart[0]?.restaurantName}</span> with{' '}
                <span className="font-semibold">{restaurant.name}</span>?
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingItem(null)}
                  className="rounded-lg border border-[#E9E9EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#3D4152]"
                >
                  Keep Current
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addToCart(pendingItem, restaurant, true);
                    setPendingItem(null);
                  }}
                  className="rounded-lg bg-[#FC8019] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E26E0F]"
                >
                  Replace Cart
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
