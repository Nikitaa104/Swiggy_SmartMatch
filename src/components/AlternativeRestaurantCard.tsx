import React from 'react';
import { ArrowLeftRight, Check, Clock, Users } from 'lucide-react';
import { AlternativeRecommendation, Restaurant } from '../types/smartmatch';
import { FoodImage } from './FoodImage';
import { SmartMatchScore } from './SmartMatchScore';

interface AlternativeRestaurantCardProps {
  alternative: AlternativeRecommendation;
  restaurant: Restaurant;
  onSwitch: (alternative: AlternativeRecommendation, restaurant: Restaurant) => void;
}

export const AlternativeRestaurantCard: React.FC<AlternativeRestaurantCardProps> = ({
  alternative,
  restaurant,
  onSwitch,
}) => {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E9E9EB] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F7F7]">
        <FoodImage
          src={restaurant.image}
          alt={restaurant.name}
          fallbackLabel={restaurant.name}
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
        <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between text-xs font-medium text-white">
          <span>Demand: {restaurant.campusDemandLabel}</span>
          <span className="tabular-nums">Avg. ₹{restaurant.groupSavingsAvg} saved</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
              {restaurant.name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-[#686B78]">
              {restaurant.cuisine}
            </p>
          </div>
          <SmartMatchScore score={alternative.similarityScore} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#3D4152] tabular-nums">
          <span>₹{restaurant.priceForOne} avg</span>
          <span aria-hidden="true" className="text-[#D4D5D9]">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#686B78]" />
            {restaurant.deliveryMinutes} mins
          </span>
          <span aria-hidden="true" className="text-[#D4D5D9]">·</span>
          <span className="inline-flex items-center gap-1 text-[#C25A06]">
            <Users className="h-3.5 w-3.5" />
            {restaurant.activeMatchingStudents} students active
          </span>
        </div>

        <div className="mt-4 border-t border-[#E9E9EB] pt-3.5">
          <p className="text-xs font-semibold text-[#282C3F]">
            Why we&apos;re recommending this?
          </p>
          <ul className="mt-2 space-y-1.5">
            {alternative.reasons.map((reason) => (
              <li
                key={reason}
                className="flex items-start gap-2 text-xs leading-relaxed text-[#3D4152]"
              >
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#48C479]" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 border-t border-[#E9E9EB] pt-3.5">
          <p className="text-xs font-semibold text-[#686B78]">
            Matched dishes for your cart
          </p>
          <div className="mt-2 space-y-1.5">
            {alternative.matchedDishPairs.slice(0, 2).map((pair) => (
              <div
                key={pair.originalItemId}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="truncate text-[#282C3F]">
                  {pair.suggestedItemName}
                </span>
                <span className="shrink-0 font-semibold text-[#1B7A43] tabular-nums">
                  {pair.priceDelta < 0
                    ? `₹${Math.abs(pair.priceDelta)} less`
                    : pair.priceDelta === 0
                    ? 'Same price'
                    : `+₹${pair.priceDelta}`}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-auto pt-5">
          <button
            type="button"
            onClick={() => onSwitch(alternative, restaurant)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#FC8019] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E26E0F]"
          >
            <ArrowLeftRight className="h-4 w-4 shrink-0" />
            <span>Switch Restaurant</span>
          </button>
        </div>
      </div>
    </article>
  );
};
