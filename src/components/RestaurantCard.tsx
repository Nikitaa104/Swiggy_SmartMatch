import React from 'react';
import { Clock, Star, Users } from 'lucide-react';
import { Restaurant } from '../types/smartmatch';
import { FoodImage } from './FoodImage';

interface RestaurantCardProps {
  restaurant: Restaurant;
  onSelect: (restaurant: Restaurant) => void;
  onStartDrop: (restaurant: Restaurant) => void;
}

export const RestaurantCard: React.FC<RestaurantCardProps> = ({
  restaurant,
  onSelect,
  onStartDrop,
}) => {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E9E9EB] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(restaurant)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F7F7] text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#FC8019]"
      >
        <FoodImage
          src={restaurant.image}
          alt={restaurant.name}
          fallbackLabel={restaurant.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
        <p className="absolute right-3 bottom-2.5 left-3 truncate text-xs font-semibold text-white">
          {restaurant.offerHeadline}
        </p>
      </button>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate font-['Plus_Jakarta_Sans'] text-base font-bold text-[#282C3F]">
            {restaurant.name}
          </h3>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#1B7A43] tabular-nums">
            <Star className="h-3.5 w-3.5 fill-[#48C479] text-[#48C479]" />
            {restaurant.rating}
          </span>
        </div>

        <p className="mt-0.5 truncate text-xs text-[#686B78]">
          {restaurant.cuisine}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#3D4152] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#686B78]" />
            {restaurant.deliveryMinutes} mins
          </span>
          <span aria-hidden="true" className="text-[#D4D5D9]">
            ·
          </span>
          <span>₹{restaurant.priceForOne} for one</span>
          <span aria-hidden="true" className="text-[#D4D5D9]">
            ·
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-[#FC8019]" />
            {restaurant.activeMatchingStudents} ordering
          </span>
        </div>

        <div className="mt-auto flex items-center gap-2 pt-4">
          <button
            type="button"
            onClick={() => onSelect(restaurant)}
            className="flex-1 whitespace-nowrap rounded-lg border border-[#E9E9EB] bg-white px-3 py-2 text-xs font-semibold text-[#282C3F] transition-colors hover:bg-[#F7F7F7]"
          >
            View Menu
          </button>
          <button
            type="button"
            onClick={() => onStartDrop(restaurant)}
            className="flex-1 whitespace-nowrap rounded-lg bg-[#282C3F] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3D4152]"
          >
            Start Drop
          </button>
        </div>
      </div>
    </article>
  );
};
