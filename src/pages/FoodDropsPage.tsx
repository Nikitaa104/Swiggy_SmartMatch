import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, RotateCcw } from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';
import { DropStatus, FoodDrop } from '../types/smartmatch';
import { FoodDropCard } from '../components/FoodDropCard';
import { CreateDropModal } from '../components/CreateDropModal';
import { GroupRescueModal } from '../components/GroupRescueModal';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { CampusSelector } from '../components/CampusSelector';

const STATUS_FILTERS: Array<'All' | DropStatus> = [
  'All',
  'Almost There',
  'Matching Live',
  'Group Confirmed',
  'Finding Alternatives',
  'Matching Failed',
];

export const FoodDropsPage: React.FC = () => {
  const {
    drops,
    restaurants,
    selectedCampus,
    joinDrop,
    leaveDrop,
    addToast,
  } = useSmartMatch();
  const navigate = useNavigate();

  const [restaurantFilter, setRestaurantFilter] = useState('all');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [budgetFilter, setBudgetFilter] = useState<'all' | '180' | '220' | '300'>('all');
  const [statusFilter, setStatusFilter] = useState<'All' | DropStatus>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [rescueDrop, setRescueDrop] = useState<FoodDrop | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const uniqueZones = useMemo(
    () => Array.from(new Set(drops.map((d) => d.hostelZone))),
    [drops]
  );

  const filteredDrops = useMemo(() => {
    return drops.filter((d) => {
      const okRest = restaurantFilter === 'all' || d.restaurantId === restaurantFilter;
      const okZone = zoneFilter === 'all' || d.hostelZone === zoneFilter;
      const okBudget = budgetFilter === 'all' || d.budgetCap <= Number(budgetFilter);
      const okStatus = statusFilter === 'All' || d.status === statusFilter;
      return okRest && okZone && okBudget && okStatus;
    });
  }, [drops, restaurantFilter, zoneFilter, budgetFilter, statusFilter]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    window.setTimeout(() => {
      setIsRefreshing(false);
      addToast('Drops refreshed', `Showing latest activity around ${selectedCampus.institution}.`, 'info');
    }, 550);
  };

  const resetFilters = () => {
    setRestaurantFilter('all');
    setZoneFilter('all');
    setBudgetFilter('all');
    setStatusFilter('All');
  };

  const handleDropAction = (drop: FoodDrop) => {
    if (!drop.isUserJoined && drop.status !== 'Group Confirmed') {
      joinDrop(drop.id);
    }
    navigate(`/match/${drop.id}`);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-[#E9E9EB] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#FC8019]">
            Live group ordering · {selectedCampus.label}
          </p>
          <h1 className="mt-1 font-['Plus_Jakarta_Sans'] text-3xl font-extrabold tracking-tight text-[#282C3F]">
            Campus Food Drops
          </h1>
          <p className="mt-1.5 text-sm text-[#686B78]">
            Let&apos;s make this food drop happen. Join a squad or launch your own — zero charge until locked in.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <CampusSelector compact />
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#3D4152] transition-colors hover:bg-[#F7F7F7]"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E26E0F]"
          >
            <Plus className="h-4 w-4" />
            <span>Create New Group</span>
          </button>
        </div>
      </div>

      {/* Interactive Status Filter Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto rounded-lg bg-[#F7F7F7] p-1">
          {STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-white text-[#282C3F] shadow-sm'
                    : 'text-[#686B78] hover:text-[#282C3F]'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-medium text-[#686B78] tabular-nums">
          {filteredDrops.length} drop{filteredDrops.length !== 1 ? 's' : ''} shown
        </span>
      </div>

      {/* Secondary Filters: Restaurant, Budget, Hostel Zone */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <select
          aria-label="Filter by restaurant"
          value={restaurantFilter}
          onChange={(e) => setRestaurantFilter(e.target.value)}
          className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2.5 text-xs font-medium text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
        >
          <option value="all">All restaurants</option>
          {restaurants.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by budget"
          value={budgetFilter}
          onChange={(e) => setBudgetFilter(e.target.value as 'all' | '180' | '220' | '300')}
          className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2.5 text-xs font-medium text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
        >
          <option value="all">Any budget</option>
          <option value="180">Under ₹180</option>
          <option value="220">Under ₹220</option>
          <option value="300">Under ₹300</option>
        </select>

        <select
          aria-label="Filter by campus or hostel zone"
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="rounded-lg border border-[#E9E9EB] bg-white px-3.5 py-2.5 text-xs font-medium text-[#282C3F] focus:border-[#FC8019] focus:outline-none"
        >
          <option value="all">All hostel zones</option>
          {uniqueZones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
      </div>

      {/* Drops Grid */}
      <div className="mt-8">
        {isRefreshing ? (
          <LoadingSkeleton count={6} variant="drop" />
        ) : filteredDrops.length === 0 ? (
          <div className="rounded-2xl border border-[#E9E9EB] bg-[#F7F7F7] p-12 text-center">
            <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#282C3F]">
              No group? No worries. We&apos;ve got backup.
            </h2>
            <p className="mt-1.5 text-sm text-[#686B78]">
              No drops match your current filters. Reset filters or launch a squad in under 10 seconds.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-[#E9E9EB] bg-white px-4 py-2.5 text-sm font-semibold text-[#282C3F] hover:bg-white/80"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={() => navigate('/alternatives')}
                className="rounded-lg border border-[#FC8019]/40 bg-[#FC8019]/10 px-4 py-2.5 text-sm font-semibold text-[#C25A06]"
              >
                Explore smart alternatives
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="rounded-lg bg-[#FC8019] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E26E0F]"
              >
                Create New Group
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredDrops.map((drop) => (
              <FoodDropCard
                key={drop.id}
                drop={drop}
                onAction={handleDropAction}
                onRescue={(d) => setRescueDrop(d)}
              />
            ))}
          </div>
        )}
      </div>

      <CreateDropModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(drop) => navigate(`/match/${drop.id}`)}
      />

      <GroupRescueModal
        drop={rescueDrop}
        isOpen={Boolean(rescueDrop)}
        onClose={() => setRescueDrop(null)}
        onFindActiveGroup={() => {
          const active = drops.find(
            (d) => d.status === 'Almost There' || d.status === 'Matching Live'
          );
          setRescueDrop(null);
          if (active) {
            joinDrop(active.id);
            navigate(`/match/${active.id}`);
          } else {
            resetFilters();
          }
        }}
        onSuggestRestaurant={() => {
          setRescueDrop(null);
          navigate('/alternatives');
        }}
        onExploreCampusDemand={() => {
          setRescueDrop(null);
          setZoneFilter('all');
          setStatusFilter('Matching Live');
        }}
        onContinueIndividual={() => {
          setRescueDrop(null);
          navigate('/checkout?mode=individual');
        }}
        onCancelFree={() => {
          if (rescueDrop) leaveDrop(rescueDrop.id);
          setRescueDrop(null);
        }}
      />
    </main>
  );
};
