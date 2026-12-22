import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';
import { FoodDrop } from '../types/smartmatch';

interface CreateDropModalProps {
  isOpen: boolean;
  initialRestaurantId?: string;
  onClose: () => void;
  onCreated: (drop: FoodDrop) => void;
}

export const CreateDropModal: React.FC<CreateDropModalProps> = ({
  isOpen,
  initialRestaurantId,
  onClose,
  onCreated,
}) => {
  const { restaurants, selectedCampus, createDrop } = useSmartMatch();
  const [restaurantId, setRestaurantId] = useState(
    initialRestaurantId || restaurants[0].id
  );
  const [title, setTitle] = useState('');
  const [requiredParticipants, setRequiredParticipants] = useState(4);
  const [budgetCap, setBudgetCap] = useState(200);
  const [durationMinutes, setDurationMinutes] = useState(5);

  useEffect(() => {
    if (isOpen) {
      const targetId = initialRestaurantId || restaurants[0].id;
      const targetRest = restaurants.find((r) => r.id === targetId) || restaurants[0];
      setRestaurantId(targetRest.id);
      setTitle(`${targetRest.primaryCategory} Drop – ${selectedCampus.zone}`);
    }
  }, [isOpen, initialRestaurantId, restaurants, selectedCampus.zone]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const drop = createDrop({
      title,
      restaurantId,
      requiredParticipants,
      budgetCap,
      durationMinutes,
    });
    onCreated(drop);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#282C3F]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-drop-title"
    >
      <form
        onSubmit={handleSubmit}
        className="animate-pop-in w-full max-w-md overflow-hidden rounded-2xl border border-[#E9E9EB] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E9E9EB] px-6 py-4">
          <div>
            <h2
              id="create-drop-title"
              className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]"
            >
              Start a Campus Food Drop
            </h2>
            <p className="text-xs text-[#686B78]">
              Visible to students near {selectedCampus.label}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#686B78] hover:bg-[#F7F7F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <label
              htmlFor="drop-title"
              className="block text-xs font-semibold text-[#282C3F]"
            >
              Group drop name
            </label>
            <input
              id="drop-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Late Night Momo Run"
              className="mt-1.5 w-full rounded-lg border border-[#E9E9EB] px-3.5 py-2.5 text-sm text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="drop-restaurant"
              className="block text-xs font-semibold text-[#282C3F]"
            >
              Restaurant
            </label>
            <select
              id="drop-restaurant"
              value={restaurantId}
              onChange={(e) => setRestaurantId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2.5 text-sm text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {r.primaryCategory} (₹{r.priceForOne} avg)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="drop-size"
                className="block text-xs font-semibold text-[#282C3F]"
              >
                Squad size
              </label>
              <select
                id="drop-size"
                value={requiredParticipants}
                onChange={(e) => setRequiredParticipants(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E9E9EB] bg-white px-2.5 py-2 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
              >
                <option value={3}>3 students</option>
                <option value={4}>4 students</option>
                <option value={5}>5 students</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="drop-budget"
                className="block text-xs font-semibold text-[#282C3F]"
              >
                Max budget
              </label>
              <select
                id="drop-budget"
                value={budgetCap}
                onChange={(e) => setBudgetCap(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E9E9EB] bg-white px-2.5 py-2 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
              >
                <option value={150}>₹150</option>
                <option value={200}>₹200</option>
                <option value={250}>₹250</option>
                <option value={300}>₹300</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="drop-window"
                className="block text-xs font-semibold text-[#282C3F]"
              >
                Timer
              </label>
              <select
                id="drop-window"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E9E9EB] bg-white px-2.5 py-2 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
              >
                <option value={3}>3 min</option>
                <option value={5}>5 min</option>
                <option value={8}>8 min</option>
              </select>
            </div>
          </div>

          <p className="rounded-lg bg-[#F7F7F7] px-3.5 py-2.5 text-xs text-[#3D4152]">
            No payment is taken when creating a drop. Everyone confirms their own cart once the squad fills up.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E9E9EB] bg-[#F7F7F7] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E9E9EB] bg-white px-4 py-2 text-sm font-semibold text-[#3D4152] hover:bg-[#F7F7F7]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#FC8019] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E26E0F]"
          >
            Launch Drop
          </button>
        </div>
      </form>
    </div>
  );
};
