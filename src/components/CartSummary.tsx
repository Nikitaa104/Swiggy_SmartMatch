import React from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { CartItem } from '../types/smartmatch';

interface CartSummaryProps {
  items: CartItem[];
  restaurantName?: string;
  onUpdateQty: (itemId: string, delta: number) => void;
  onClear?: () => void;
  compact?: boolean;
}

export const CartSummary: React.FC<CartSummaryProps> = ({
  items,
  restaurantName,
  onUpdateQty,
  onClear,
  compact = false,
}) => {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-[#E9E9EB] bg-[#F7F7F7] p-6 text-center">
        <p className="text-sm font-semibold text-[#282C3F]">Your cart is empty</p>
        <p className="mt-1 text-xs text-[#686B78]">
          Cravings hitting? Add a dish from any campus restaurant to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#E9E9EB] bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-[#E9E9EB] px-4 py-3">
        <div className="min-w-0">
          <h3 className="truncate font-['Plus_Jakarta_Sans'] text-sm font-bold text-[#282C3F]">
            {restaurantName || items[0].restaurantName}
          </h3>
          <p className="text-xs text-[#686B78] tabular-nums">
            {items.reduce((acc, i) => acc + i.quantity, 0)} item
            {items.reduce((acc, i) => acc + i.quantity, 0) > 1 ? 's' : ''} in your order
          </p>
        </div>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#686B78] transition-colors hover:bg-[#F7F7F7] hover:text-[#B81F2F]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <ul className="divide-y divide-[#E9E9EB]">
        {items.map((entry) => (
          <li
            key={entry.item.id}
            className={`flex items-center justify-between gap-3 ${
              compact ? 'px-4 py-3' : 'px-4 py-3.5'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  aria-label={entry.item.isVeg ? 'Vegetarian' : 'Non-vegetarian'}
                  className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[2px] border ${
                    entry.item.isVeg ? 'border-[#1B7A43]' : 'border-[#B81F2F]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      entry.item.isVeg ? 'bg-[#1B7A43]' : 'bg-[#B81F2F]'
                    }`}
                  />
                </span>
                <span className="truncate text-sm font-medium text-[#282C3F]">
                  {entry.item.name}
                </span>
              </div>
              <p className="mt-0.5 pl-5.5 text-xs text-[#686B78] tabular-nums">
                ₹{entry.item.price} each
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <div className="inline-flex items-center rounded-lg border border-[#E9E9EB] bg-white">
                <button
                  type="button"
                  onClick={() => onUpdateQty(entry.item.id, -1)}
                  aria-label={`Decrease quantity of ${entry.item.name}`}
                  className="flex h-7 w-7 items-center justify-center text-[#3D4152] transition-colors hover:bg-[#F7F7F7]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center text-xs font-bold text-[#1B7A43] tabular-nums">
                  {entry.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(entry.item.id, 1)}
                  aria-label={`Increase quantity of ${entry.item.name}`}
                  className="flex h-7 w-7 items-center justify-center text-[#1B7A43] transition-colors hover:bg-[#F7F7F7]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="w-12 text-right text-sm font-semibold text-[#282C3F] tabular-nums">
                ₹{entry.item.price * entry.quantity}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
