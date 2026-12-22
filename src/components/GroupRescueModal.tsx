import React from 'react';
import {
  ArrowRight,
  Compass,
  LifeBuoy,
  MapPin,
  RefreshCw,
  ShoppingBag,
  X,
  XCircle,
} from 'lucide-react';
import { FoodDrop } from '../types/smartmatch';

interface GroupRescueModalProps {
  drop: FoodDrop | null;
  isOpen: boolean;
  onClose: () => void;
  onFindActiveGroup: () => void;
  onSuggestRestaurant: () => void;
  onExploreCampusDemand: () => void;
  onContinueIndividual: () => void;
  onCancelFree: () => void;
}

export const GroupRescueModal: React.FC<GroupRescueModalProps> = ({
  drop,
  isOpen,
  onClose,
  onFindActiveGroup,
  onSuggestRestaurant,
  onExploreCampusDemand,
  onContinueIndividual,
  onCancelFree,
}) => {
  if (!isOpen || !drop) return null;

  const actions = [
    {
      id: 'find-group',
      icon: RefreshCw,
      title: 'Find another compatible active group',
      description: 'Jump into a squad that already has 2–3 students locked in.',
      cta: 'Match now',
      highlight: true,
      onClick: onFindActiveGroup,
    },
    {
      id: 'suggest-rest',
      icon: Compass,
      title: 'Suggest another restaurant',
      description: `See similar kitchens to ${drop.restaurantName} with live campus demand.`,
      cta: 'See 3 picks',
      highlight: false,
      onClick: onSuggestRestaurant,
    },
    {
      id: 'explore-demand',
      icon: MapPin,
      title: 'Explore nearby campus demand',
      description: 'Check what Hostel B and Central Library students are ordering right now.',
      cta: 'Browse demand',
      highlight: false,
      onClick: onExploreCampusDemand,
    },
    {
      id: 'solo-order',
      icon: ShoppingBag,
      title: 'Continue with an individual order',
      description: 'Keep your exact cart and get it delivered solo right away.',
      cta: 'Order solo',
      highlight: false,
      onClick: onContinueIndividual,
    },
    {
      id: 'cancel-free',
      icon: XCircle,
      title: 'Cancel without being charged',
      description: 'No holding charge, no penalty — you only pay when you confirm.',
      cta: 'Leave free',
      highlight: false,
      onClick: onCancelFree,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#282C3F]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rescue-modal-title"
    >
      <div className="animate-pop-in relative w-full max-w-xl overflow-hidden rounded-2xl border border-[#E9E9EB] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E9E9EB] bg-[#F7F7F7] px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FC8019]/15 text-[#FC8019]">
              <LifeBuoy className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#C25A06]">
                Smart Group Rescue
              </p>
              <h2
                id="rescue-modal-title"
                className="mt-0.5 font-['Plus_Jakarta_Sans'] text-lg font-bold leading-snug text-[#282C3F]"
              >
                Your food squad couldn&apos;t complete the group. But we&apos;ve got a backup plan!
              </h2>
              <p className="mt-1 text-xs text-[#686B78]">
                {drop.title} ended at {drop.currentParticipants}/{drop.requiredParticipants} students. Zero charges applied.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rescue modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#686B78] transition-colors hover:bg-white hover:text-[#282C3F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-2.5 overflow-y-auto p-6">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={action.onClick}
                className={`group flex w-full items-center justify-between gap-4 rounded-xl border p-3.5 text-left transition-all ${
                  action.highlight
                    ? 'border-[#FC8019] bg-[#FC8019]/6 hover:bg-[#FC8019]/12'
                    : 'border-[#E9E9EB] bg-white hover:border-[#282C3F]/25 hover:bg-[#F7F7F7]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      action.highlight
                        ? 'bg-[#FC8019] text-white'
                        : 'bg-[#F7F7F7] text-[#3D4152] group-hover:bg-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#282C3F]">
                      {action.title}
                    </div>
                    <div className="mt-0.5 text-xs text-[#686B78]">
                      {action.description}
                    </div>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold ${
                    action.highlight ? 'text-[#FC8019]' : 'text-[#3D4152]'
                  }`}
                >
                  <span>{action.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
