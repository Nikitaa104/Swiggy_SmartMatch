import React from 'react';
import { ArrowRight, LifeBuoy } from 'lucide-react';
import { FoodDrop } from '../types/smartmatch';
import { FoodImage } from './FoodImage';
import { GroupStatusBadge } from './GroupStatusBadge';
import { MatchingTimer } from './MatchingTimer';
import { ParticipantProgress } from './ParticipantProgress';

interface FoodDropCardProps {
  drop: FoodDrop;
  onAction: (drop: FoodDrop) => void;
  onRescue?: (drop: FoodDrop) => void;
}

export const FoodDropCard: React.FC<FoodDropCardProps> = ({
  drop,
  onAction,
  onRescue,
}) => {
  const isFailed = drop.status === 'Matching Failed';
  const isConfirmed = drop.status === 'Group Confirmed';
  const deliverySaved = Math.max(0, drop.deliveryFeeSolo - drop.deliveryFeeGroup);

  const buttonLabel = isFailed
    ? 'View Rescue Options'
    : drop.isUserJoined
    ? 'Open Squad'
    : isConfirmed
    ? 'View Confirmed Squad'
    : 'Join Group';

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E9E9EB] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F7F7F7]">
        <FoodImage
          src={drop.image}
          alt={drop.restaurantName}
          fallbackLabel={drop.restaurantName}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
        <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between gap-2 text-xs font-medium text-white">
          <span className="truncate">{drop.benefitLabel}</span>
          <span className="shrink-0 tabular-nums">Save ₹{deliverySaved}+</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-['Plus_Jakarta_Sans'] text-base font-bold text-[#282C3F]">
              {drop.title}
            </h3>
            <p className="mt-0.5 truncate text-xs text-[#686B78]">
              {drop.restaurantName} · {drop.foodCategory} · {drop.hostelZone}
            </p>
          </div>
          <MatchingTimer remainingSeconds={drop.remainingSeconds} />
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <GroupStatusBadge status={drop.status} />
          <span className="text-xs text-[#686B78] tabular-nums">
            Under ₹{drop.budgetCap}
          </span>
        </div>

        <div className="mt-4">
          <ParticipantProgress
            current={drop.currentParticipants}
            required={drop.requiredParticipants}
          />
        </div>

        {drop.note && (
          <p className="mt-3 text-xs leading-relaxed text-[#3D4152]">
            {drop.note}
          </p>
        )}

        <div className="mt-auto pt-4">
          {isFailed && onRescue ? (
            <button
              type="button"
              onClick={() => onRescue(drop)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E43B4B]/30 bg-[#E43B4B]/8 px-4 py-2.5 text-sm font-semibold text-[#B81F2F] transition-colors hover:bg-[#E43B4B]/14"
            >
              <LifeBuoy className="h-4 w-4 shrink-0" />
              <span>{buttonLabel}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAction(drop)}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                drop.isUserJoined
                  ? 'border border-[#FC8019] bg-[#FC8019]/10 text-[#C25A06] hover:bg-[#FC8019]/15'
                  : isConfirmed
                  ? 'border border-[#48C479]/40 bg-[#48C479]/10 text-[#1B7A43] hover:bg-[#48C479]/18'
                  : 'bg-[#FC8019] text-white hover:bg-[#E26E0F]'
              }`}
            >
              <span>{buttonLabel}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
