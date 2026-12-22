import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';
import { CartSummary } from '../components/CartSummary';
import { CheckoutSummary } from '../components/CheckoutSummary';
import { OrderRecord } from '../types/smartmatch';

const PAYMENT_OPTIONS = [
  { id: 'UPI (GPay / PhonePe)', label: 'UPI · Instant', detail: 'Fastest for splitting later' },
  { id: 'Swiggy Money', label: 'Swiggy Money', detail: 'Instant refund if a squad drops' },
  { id: 'Cash on Delivery', label: 'Cash on Delivery', detail: 'Pay at hostel gate drop point' },
];

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    cart,
    cartRestaurant,
    cartSubtotal,
    updateCartQuantity,
    clearCart,
    drops,
    selectedCampus,
    placeOrder,
  } = useSmartMatch();

  const initialMode =
    searchParams.get('mode') === 'individual' ? 'individual' : 'group';
  const dropParam = searchParams.get('dropId');

  const [orderMode, setOrderMode] = useState<'group' | 'individual'>(initialMode);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_OPTIONS[0].id);
  const [isPlacing, setIsPlacing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const matchedDrop = useMemo(() => {
    if (dropParam) {
      return drops.find((d) => d.id === dropParam) || null;
    }
    if (cartRestaurant) {
      return drops.find((d) => d.restaurantId === cartRestaurant.id) || null;
    }
    return drops.find((d) => d.isUserJoined) || null;
  }, [dropParam, drops, cartRestaurant]);

  const handlePlaceOrder = () => {
    if (cart.length === 0) return;
    setIsPlacing(true);
    window.setTimeout(() => {
      const receipt = placeOrder({
        mode: orderMode,
        paymentMethod,
        drop: matchedDrop,
      });
      setIsPlacing(false);
      setConfirmedOrder(receipt);
    }, 600);
  };

  if (confirmedOrder) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="animate-pop-in rounded-2xl border border-[#48C479]/40 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#48C479]/15 text-[#1B7A43]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <p className="mt-4 text-xs font-semibold text-[#1B7A43]">
            Order #{confirmedOrder.id} Confirmed
          </p>
          <h1 className="mt-1 font-['Plus_Jakarta_Sans'] text-2xl font-extrabold text-[#282C3F]">
            The gang is eating good tonight!
          </h1>
          <p className="mt-2 text-sm text-[#3D4152]">
            {confirmedOrder.restaurantName} is preparing your{' '}
            {confirmedOrder.orderMode === 'group' ? 'group drop order' : 'individual order'}.
            Estimated arrival in{' '}
            <span className="font-semibold tabular-nums">
              {confirmedOrder.etaMinutes} minutes
            </span>
            .
          </p>

          <div className="mt-6 rounded-xl border border-[#E9E9EB] bg-[#F7F7F7] p-5 text-left text-xs">
            <div className="flex justify-between py-1 text-[#3D4152]">
              <span>Drop location</span>
              <span className="font-semibold text-[#282C3F]">
                {confirmedOrder.campusLabel}
              </span>
            </div>
            <div className="flex justify-between py-1 text-[#3D4152]">
              <span>Payment method</span>
              <span className="font-semibold text-[#282C3F]">
                {confirmedOrder.paymentMethod} (Simulated)
              </span>
            </div>
            <div className="flex justify-between py-1 text-[#3D4152]">
              <span>Item total</span>
              <span className="font-semibold tabular-nums">₹{confirmedOrder.subtotal}</span>
            </div>
            <div className="flex justify-between py-1 text-[#3D4152]">
              <span>Delivery fee</span>
              <span className="font-semibold tabular-nums">
                {confirmedOrder.deliveryFee === 0
                  ? 'FREE'
                  : `₹${confirmedOrder.deliveryFee}`}
              </span>
            </div>
            {confirmedOrder.confirmedSavings > 0 && (
              <div className="flex justify-between py-1 font-semibold text-[#1B7A43]">
                <span>Confirmed squad savings</span>
                <span className="tabular-nums">₹{confirmedOrder.confirmedSavings}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-[#E9E9EB] pt-2.5 text-sm font-bold text-[#282C3F]">
              <span>Total Paid</span>
              <span className="tabular-nums">₹{confirmedOrder.totalPayable}</span>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/dashboard"
              className="rounded-lg bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E26E0F]"
            >
              Back to Dashboard
            </Link>
            <Link
              to="/drops"
              className="rounded-lg border border-[#E9E9EB] bg-white px-5 py-2.5 text-sm font-semibold text-[#282C3F] hover:bg-[#F7F7F7]"
            >
              Browse More Drops
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#686B78] hover:text-[#282C3F]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Continue exploring</span>
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-[#E9E9EB] pb-5">
        <div>
          <h1 className="font-['Plus_Jakarta_Sans'] text-2xl font-extrabold tracking-tight text-[#282C3F] sm:text-3xl">
            Cart &amp; Checkout
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#686B78]">
            <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
            <span>
              Delivering to {selectedCampus.label} · {selectedCampus.gateNote}
            </span>
          </p>
        </div>

        {/* Mode toggle */}
        <div className="inline-flex items-center gap-1 rounded-lg bg-[#F7F7F7] p-1">
          <button
            type="button"
            onClick={() => setOrderMode('group')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              orderMode === 'group'
                ? 'bg-white text-[#282C3F] shadow-sm'
                : 'text-[#686B78] hover:text-[#282C3F]'
            }`}
          >
            Group Drop Order
          </button>
          <button
            type="button"
            onClick={() => setOrderMode('individual')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              orderMode === 'individual'
                ? 'bg-white text-[#282C3F] shadow-sm'
                : 'text-[#686B78] hover:text-[#282C3F]'
            }`}
          >
            Individual Order
          </button>
        </div>
      </div>

      {cart.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#E9E9EB] bg-[#F7F7F7] p-12 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#686B78]" />
          <h2 className="mt-3 font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
            Your cart is empty right now
          </h2>
          <p className="mt-1 text-sm text-[#686B78]">
            Explore campus favourites or jump into a live food drop.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/drops"
              className="rounded-lg bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E26E0F]"
            >
              Browse Food Drops
            </Link>
            <Link
              to="/dashboard"
              className="rounded-lg border border-[#E9E9EB] bg-white px-5 py-2.5 text-sm font-semibold text-[#282C3F]"
            >
              Explore Restaurants
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Cart Items & Payment */}
          <div className="space-y-6 lg:col-span-7">
            <CartSummary
              items={cart}
              restaurantName={cartRestaurant?.name}
              onUpdateQty={updateCartQuantity}
              onClear={clearCart}
            />

            <section className="rounded-xl border border-[#E9E9EB] bg-white p-5">
              <h2 className="font-['Plus_Jakarta_Sans'] text-base font-bold text-[#282C3F]">
                Select payment method
              </h2>
              <p className="mt-0.5 text-xs text-[#686B78]">
                Simulated checkout — no real payment is processed in this prototype.
              </p>

              <div className="mt-4 space-y-2.5">
                {PAYMENT_OPTIONS.map((opt) => {
                  const selected = paymentMethod === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                        selected
                          ? 'border-[#FC8019] bg-[#FC8019]/6'
                          : 'border-[#E9E9EB] hover:bg-[#F7F7F7]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="payment-method"
                          checked={selected}
                          onChange={() => setPaymentMethod(opt.id)}
                          className="accent-[#FC8019]"
                        />
                        <div>
                          <div className="text-sm font-semibold text-[#282C3F]">
                            {opt.label}
                          </div>
                          <div className="text-xs text-[#686B78]">{opt.detail}</div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right: Bill Summary & Place Order CTA */}
          <aside className="space-y-4 lg:col-span-5">
            <CheckoutSummary
              subtotal={cartSubtotal}
              orderMode={orderMode}
              drop={matchedDrop}
            />

            <button
              type="button"
              disabled={isPlacing}
              onClick={handlePlaceOrder}
              className="w-full rounded-xl bg-[#FC8019] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#E26E0F] disabled:opacity-70"
            >
              {isPlacing
                ? 'Confirming your order...'
                : orderMode === 'group'
                ? 'Confirm & Place Group Order'
                : 'Place Individual Order'}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#686B78]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1B7A43]" />
              Zero charge for unconfirmed drops · Instant cancellation option
            </p>
          </aside>
        </div>
      )}
    </main>
  );
};
