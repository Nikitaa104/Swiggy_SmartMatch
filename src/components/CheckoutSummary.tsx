import React from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import { FoodDrop } from '../types/smartmatch';

interface CheckoutSummaryProps {
  subtotal: number;
  orderMode: 'group' | 'individual';
  drop?: FoodDrop | null;
}

export const CheckoutSummary: React.FC<CheckoutSummaryProps> = ({
  subtotal,
  orderMode,
  drop,
}) => {
  const isGroupConfirmed =
    orderMode === 'group' && drop && drop.status === 'Group Confirmed';
  const soloDelivery = 49;
  const deliveryFee =
    orderMode === 'group' ? (drop ? drop.deliveryFeeGroup : 12) : soloDelivery;
  const platformFee = 6;
  const discountRate = orderMode === 'group' ? (drop ? drop.groupDiscountPercent : 15) : 0;
  const groupDiscount = Math.round((subtotal * discountRate) / 100);
  const deliverySaved = orderMode === 'group' ? Math.max(0, soloDelivery - deliveryFee) : 0;
  const totalSavings = groupDiscount + deliverySaved;
  const finalPayable = Math.max(0, subtotal + deliveryFee + platformFee - groupDiscount);

  return (
    <div className="rounded-xl border border-[#E9E9EB] bg-white p-5">
      <h3 className="font-['Plus_Jakarta_Sans'] text-base font-bold text-[#282C3F]">
        Bill Summary
      </h3>

      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex items-center justify-between text-[#3D4152]">
          <dt>Item total</dt>
          <dd className="font-medium tabular-nums">₹{subtotal}</dd>
        </div>

        <div className="flex items-center justify-between text-[#3D4152]">
          <dt>
            Delivery fee{' '}
            {orderMode === 'group' && (
              <span className="text-xs text-[#686B78]">(squad split)</span>
            )}
          </dt>
          <dd className="tabular-nums">
            {orderMode === 'group' && deliverySaved > 0 && (
              <span className="mr-1.5 text-xs text-[#686B78] line-through">
                ₹{soloDelivery}
              </span>
            )}
            <span className={deliveryFee === 0 ? 'font-semibold text-[#1B7A43]' : 'font-medium'}>
              {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
            </span>
          </dd>
        </div>

        <div className="flex items-center justify-between text-[#3D4152]">
          <dt>Platform fee</dt>
          <dd className="font-medium tabular-nums">₹{platformFee}</dd>
        </div>

        {orderMode === 'group' && (
          <div className="flex items-center justify-between text-[#1B7A43]">
            <dt className="flex items-center gap-1.5 font-medium">
              <span>
                {isGroupConfirmed ? 'Confirmed group benefit' : 'Estimated group discount'} ({discountRate}%)
              </span>
            </dt>
            <dd className="font-semibold tabular-nums">-₹{groupDiscount}</dd>
          </div>
        )}
      </dl>

      <div className="mt-4 border-t border-[#E9E9EB] pt-4">
        <div className="flex items-center justify-between">
          <span className="font-['Plus_Jakarta_Sans'] text-base font-bold text-[#282C3F]">
            To Pay
          </span>
          <span className="font-['Plus_Jakarta_Sans'] text-lg font-extrabold text-[#282C3F] tabular-nums">
            ₹{finalPayable}
          </span>
        </div>
      </div>

      {orderMode === 'group' ? (
        <div
          className={`mt-4 flex items-start gap-2.5 rounded-lg p-3 text-xs ${
            isGroupConfirmed
              ? 'bg-[#48C479]/12 text-[#1B7A43]'
              : 'bg-[#FC8019]/10 text-[#9F4704]'
          }`}
        >
          {isGroupConfirmed ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B7A43]" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C25A06]" />
          )}
          <div className="leading-relaxed">
            <span className="font-semibold tabular-nums">
              {isGroupConfirmed
                ? `Confirmed savings of ₹${totalSavings}`
                : `Estimated savings of ₹${totalSavings}`}
            </span>{' '}
            {isGroupConfirmed
              ? '— locked in with your confirmed squad!'
              : '— final discount applies once your squad hits the minimum size. You are never charged just for joining.'}
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-lg bg-[#F7F7F7] p-3 text-xs text-[#686B78]">
          Ordering solo skips the matching wait. Switch to an active campus drop to split delivery and save up to ₹70.
        </p>
      )}
    </div>
  );
};
