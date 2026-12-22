import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  LifeBuoy,
  ShieldCheck,
  ShoppingBag,
  UserPlus,
} from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';
import { FoodImage } from '../components/FoodImage';
import { GroupStatusBadge } from '../components/GroupStatusBadge';
import { MatchingTimer } from '../components/MatchingTimer';
import { ParticipantProgress } from '../components/ParticipantProgress';
import { CartSummary } from '../components/CartSummary';
import { GroupRescueModal } from '../components/GroupRescueModal';

export const GroupMatchingPage: React.FC = () => {
  const { dropId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const {
    drops,
    cart,
    cartSubtotal,
    updateCartQuantity,
    joinDrop,
    leaveDrop,
    confirmUserParticipation,
    simulateParticipantJoin,
    simulateDropExpire,
    markDropFindingAlternatives,
    restartDropMatching,
  } = useSmartMatch();

  const drop =
    drops.find((d) => d.id === dropId) ||
    drops.find((d) => d.id === 'drop-burger-evening') ||
    drops[0];

  const [rescueOpen, setRescueOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('rescue') === '1' || drop?.status === 'Matching Failed') {
      if (searchParams.get('rescue') === '1') {
        setRescueOpen(true);
      }
    }
  }, [searchParams, drop?.status]);

  if (!drop) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="font-['Plus_Jakarta_Sans'] text-2xl font-bold text-[#282C3F]">
          Food drop not found
        </h1>
        <Link
          to="/drops"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Browse Active Drops
        </Link>
      </main>
    );
  }

  const isConfirmed = drop.status === 'Group Confirmed';
  const isFailed = drop.status === 'Matching Failed';
  const remainingSpots = Math.max(0, drop.requiredParticipants - drop.currentParticipants);
  const deliverySaved = Math.max(0, drop.deliveryFeeSolo - drop.deliveryFeeGroup);
  const estDiscount = Math.round((cartSubtotal * drop.groupDiscountPercent) / 100);
  const estTotalSavings = deliverySaved + estDiscount;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back navigation */}
      <Link
        to="/drops"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#686B78] transition-colors hover:text-[#282C3F]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Food Drops</span>
      </Link>

      {/* Main Split Layout */}
      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Live Group Formation Panel */}
        <div className="space-y-6 lg:col-span-7">
          <section className="overflow-hidden rounded-2xl border border-[#E9E9EB] bg-white">
            <div className="relative h-48 w-full bg-[#F7F7F7]">
              <FoodImage
                src={drop.image}
                alt={drop.restaurantName}
                fallbackLabel={drop.restaurantName}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
              <div className="absolute right-5 bottom-4 left-5 flex flex-wrap items-end justify-between gap-3 text-white">
                <div>
                  <p className="text-xs font-medium text-white/85">
                    {drop.restaurantName} · {drop.hostelZone}
                  </p>
                  <h1 className="mt-0.5 font-['Plus_Jakarta_Sans'] text-2xl font-extrabold">
                    {drop.title}
                  </h1>
                </div>
                <span className="text-xs font-semibold text-white/95">
                  {drop.benefitLabel}
                </span>
              </div>
            </div>

            <div className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9E9EB] pb-5">
                <div className="space-y-2">
                  <GroupStatusBadge status={drop.status} />
                  <p className="text-xs text-[#686B78]">
                    {isConfirmed
                      ? 'The gang is eating good tonight. Confirm your cart to lock checkout.'
                      : isFailed
                      ? 'No worries — nobody was charged. Choose a backup option below.'
                      : remainingSpots === 1
                      ? 'Your squad is almost complete! One more foodie and we are locked in.'
                      : `Minimum ${drop.requiredParticipants} students needed to unlock full squad benefits.`}
                  </p>
                </div>

                {!isConfirmed && (
                  <MatchingTimer remainingSeconds={drop.remainingSeconds} size="lg" />
                )}
              </div>

              {/* Participant Progress */}
              <div className="mt-5">
                <ParticipantProgress
                  current={drop.currentParticipants}
                  required={drop.requiredParticipants}
                />
              </div>

              {/* State Transition Callout: Confirmed */}
              {isConfirmed && (
                <div className="animate-pop-in mt-6 rounded-xl border border-[#48C479]/40 bg-[#48C479]/10 p-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1B7A43]" />
                    <div className="flex-1">
                      <h2 className="font-['Plus_Jakarta_Sans'] text-base font-bold text-[#1B7A43]">
                        Group Confirmed — Savings Unlocked!
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#282C3F]">
                        You reached {drop.currentParticipants}/{drop.requiredParticipants} students. Review your individual cart and confirm your spot before heading to checkout.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2.5">
                        {!drop.userConfirmed ? (
                          <button
                            type="button"
                            onClick={() => confirmUserParticipation(drop.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B7A43] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#145D33]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Confirm My Cart</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B7A43]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#1B7A43]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Spot Confirmed
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => navigate(`/checkout?mode=group&dropId=${drop.id}`)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E26E0F]"
                        >
                          <span>Proceed to Group Checkout</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* State Transition Callout: Failed */}
              {isFailed && (
                <div className="animate-fade-in mt-6 rounded-xl border border-[#E43B4B]/35 bg-[#E43B4B]/8 p-5">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B81F2F]" />
                    <div className="flex-1">
                      <h2 className="font-['Plus_Jakarta_Sans'] text-base font-bold text-[#B81F2F]">
                        Countdown expired — Smart Group Rescue ready
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#282C3F]">
                        Your food squad stopped at {drop.currentParticipants}/{drop.requiredParticipants} students. Zero charges were made.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRescueOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E26E0F]"
                        >
                          <LifeBuoy className="h-3.5 w-3.5" />
                          <span>Open Rescue Options</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/checkout?mode=individual')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E9EB] bg-white px-4 py-2 text-xs font-semibold text-[#282C3F]"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>Order Individually</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            leaveDrop(drop.id);
                            navigate('/drops');
                          }}
                          className="rounded-lg px-3 py-2 text-xs font-semibold text-[#686B78] hover:text-[#B81F2F]"
                        >
                          Cancel free
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Zero Charge Trust Note */}
              <div className="mt-5 flex items-center gap-2 rounded-lg bg-[#F7F7F7] px-3.5 py-2.5 text-xs text-[#3D4152]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#1B7A43]" />
                <span>
                  Joining a matching session is free. You only pay after reviewing your cart and confirming checkout.
                </span>
              </div>

              {/* Primary Join / Leave / Alternatives Actions */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {!drop.isUserJoined && !isFailed && (
                  <button
                    type="button"
                    onClick={() => joinDrop(drop.id)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E26E0F]"
                  >
                    <span>Join This Food Drop</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}

                {drop.isUserJoined && !isConfirmed && !isFailed && (
                  <button
                    type="button"
                    onClick={() => leaveDrop(drop.id)}
                    className="rounded-lg border border-[#E9E9EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#3D4152] hover:bg-[#F7F7F7]"
                  >
                    Leave Session (No fee)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    markDropFindingAlternatives(drop.id);
                    navigate('/alternatives');
                  }}
                  className="rounded-lg border border-[#E9E9EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#282C3F] transition-colors hover:border-[#FC8019] hover:text-[#FC8019]"
                >
                  See Smart Alternatives
                </button>
              </div>
            </div>
          </section>

          {/* Squad Members List */}
          <section className="rounded-2xl border border-[#E9E9EB] bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-['Plus_Jakarta_Sans'] text-base font-bold text-[#282C3F]">
                Students in this squad
              </h2>
              <span className="text-xs font-semibold text-[#686B78] tabular-nums">
                {drop.participants.length} joined
              </span>
            </div>

            <ul className="mt-4 divide-y divide-[#E9E9EB]">
              {drop.participants.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        member.isCurrentUser
                          ? 'bg-[#FC8019] text-white'
                          : 'bg-[#F7F7F7] text-[#282C3F]'
                      }`}
                    >
                      {member.initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#282C3F]">
                        {member.name}
                      </p>
                      <p className="truncate text-xs text-[#686B78]">
                        {member.hostel} · {member.orderSummary}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-bold text-[#282C3F] tabular-nums">
                      ₹{member.itemTotal}
                    </p>
                    <p className="text-[11px] text-[#686B78]">
                      {member.joinedAtLabel}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Right: Individual Cart, Savings & Interactive Simulation Controls */}
        <aside className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#E9E9EB] bg-[#F7F7F7] p-5">
            <p className="text-xs font-semibold text-[#686B78]">
              {isConfirmed ? 'Confirmed Group Savings' : 'Estimated Group Savings'}
            </p>
            <p className="mt-1 font-['Plus_Jakarta_Sans'] text-3xl font-extrabold text-[#1B7A43] tabular-nums">
              ₹{estTotalSavings}
            </p>
            <p className="mt-1 text-xs text-[#3D4152] tabular-nums">
              ₹{deliverySaved} delivery split + ₹{estDiscount} ({drop.groupDiscountPercent}% squad discount)
            </p>
            <Link
              to={`/checkout?mode=${isConfirmed ? 'group' : 'individual'}&dropId=${drop.id}`}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#282C3F] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3D4152]"
            >
              <span>Review Cart &amp; Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <CartSummary
            items={cart}
            restaurantName={drop.restaurantName}
            onUpdateQty={updateCartQuantity}
          />

          {/* Interactive Demo Controls for Prototype Walkthrough */}
          <div className="rounded-2xl border border-[#E9E9EB] bg-white p-5">
            <h3 className="font-['Plus_Jakarta_Sans'] text-sm font-bold text-[#282C3F]">
              Live matching preview controls
            </h3>
            <p className="mt-1 text-xs text-[#686B78]">
              Simulate hostel activity to preview confirmation and Group Rescue flows.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => simulateParticipantJoin(drop.id)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#48C479]/50 bg-[#48C479]/10 px-3.5 py-2.5 text-xs font-semibold text-[#1B7A43] transition-colors hover:bg-[#48C479]/18"
              >
                <UserPlus className="h-4 w-4" />
                <span>Simulate Student Joining (+1)</span>
              </button>

              <button
                type="button"
                onClick={() => simulateDropExpire(drop.id)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E43B4B]/35 bg-[#E43B4B]/8 px-3.5 py-2.5 text-xs font-semibold text-[#B81F2F] transition-colors hover:bg-[#E43B4B]/14"
              >
                <Clock className="h-4 w-4" />
                <span>Simulate Countdown Expiry &amp; Rescue</span>
              </button>

              <button
                type="button"
                onClick={() => restartDropMatching(drop.id)}
                className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#3D4152] transition-colors hover:bg-[#F7F7F7]"
              >
                Extend Timer (+4 mins)
              </button>
            </div>
          </div>
        </aside>
      </div>

      <GroupRescueModal
        drop={drop}
        isOpen={rescueOpen}
        onClose={() => setRescueOpen(false)}
        onFindActiveGroup={() => {
          const other = drops.find(
            (d) =>
              d.id !== drop.id &&
              (d.status === 'Almost There' || d.status === 'Matching Live')
          );
          setRescueOpen(false);
          if (other) {
            joinDrop(other.id);
            navigate(`/match/${other.id}`);
          } else {
            navigate('/drops');
          }
        }}
        onSuggestRestaurant={() => {
          setRescueOpen(false);
          navigate('/alternatives');
        }}
        onExploreCampusDemand={() => {
          setRescueOpen(false);
          navigate('/drops');
        }}
        onContinueIndividual={() => {
          setRescueOpen(false);
          navigate('/checkout?mode=individual');
        }}
        onCancelFree={() => {
          leaveDrop(drop.id);
          setRescueOpen(false);
          navigate('/drops');
        }}
      />
    </main>
  );
};
