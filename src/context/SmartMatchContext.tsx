import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CAMPUSES,
  DEFAULT_PROFILE,
  INITIAL_DROPS,
  RESTAURANTS,
} from '../data/mockData';
import {
  authApi,
  campusesApi,
  cartApi,
  getStoredToken,
  ordersApi,
  restaurantsApi,
  sessionsApi,
  setUnauthorizedHandler,
} from '../services/api';
import { getSocket, reconnectSocketWithToken } from '../services/socket';
import {
  Campus,
  CartItem,
  DropParticipant,
  FoodDrop,
  MenuItem,
  OrderRecord,
  Restaurant,
  StudentProfile,
  ToastMessage,
} from '../types/smartmatch';

const STORAGE_KEY = 'swiggy_smartmatch_demo_v1';

interface PersistedState {
  campusId: string;
  cart: CartItem[];
  activeDropId: string | null;
  orders: OrderRecord[];
  profile: StudentProfile;
}

interface SmartMatchContextValue {
  campuses: Campus[];
  selectedCampus: Campus;
  setCampusById: (campusId: string) => void;
  restaurants: Restaurant[];
  drops: FoodDrop[];
  cart: CartItem[];
  cartRestaurant: Restaurant | null;
  cartSubtotal: number;
  cartCount: number;
  activeDropId: string | null;
  activeDrop: FoodDrop | null;
  orders: OrderRecord[];
  profile: StudentProfile;
  isAuthenticated: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  toasts: ToastMessage[];
  backendConnected: boolean;
  dismissToast: (id: string) => void;
  addToast: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
  addToCart: (item: MenuItem, restaurant: Restaurant, replaceExisting?: boolean) => boolean;
  updateCartQuantity: (itemId: string, delta: number) => void;
  clearCart: () => void;
  switchCartToRestaurant: (
    targetRestaurant: Restaurant,
    itemMappings: { originalItemId: string; suggestedItemId: string }[],
    targetDropId?: string
  ) => void;
  joinDrop: (dropId: string) => void;
  leaveDrop: (dropId: string) => void;
  createDrop: (payload: {
    title: string;
    restaurantId: string;
    requiredParticipants: number;
    budgetCap: number;
    durationMinutes: number;
  }) => FoodDrop;
  confirmUserParticipation: (dropId: string) => void;
  simulateParticipantJoin: (dropId: string) => void;
  simulateDropExpire: (dropId: string) => void;
  markDropFindingAlternatives: (dropId: string) => void;
  restartDropMatching: (dropId: string) => void;
  placeOrder: (payload: { mode: 'group' | 'individual'; paymentMethod: string; drop?: FoodDrop | null }) => OrderRecord;
  updateProfile: (partial: Partial<StudentProfile>) => void;
  toggleSignIn: () => void;
  loginWithCredentials: (email: string, password: string) => Promise<boolean>;
  registerStudentAccount: (payload: {
    name: string;
    email: string;
    password: string;
    campusId?: string;
    hostel?: string;
    year?: string;
    preferredBudget?: number;
  }) => Promise<boolean>;
  completeOnboarding: (payload: {
    campusId: string;
    hostel: string;
    year?: string;
    preferredBudget?: number;
    vegOnly?: boolean;
    favoriteCategories?: string[];
  }) => Promise<boolean>;
  logoutAccount: () => void;
  setActiveDropId: (id: string | null) => void;
  resetDemoState: () => void;
}

const SmartMatchContext = createContext<SmartMatchContextValue | undefined>(undefined);

function loadPersistedState(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

export const SmartMatchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialPersisted = useMemo(() => loadPersistedState(), []);

  const [campuses, setCampuses] = useState<Campus[]>(CAMPUSES);
  const [restaurants, setRestaurants] = useState<Restaurant[]>(RESTAURANTS);
  const [campusId, setCampusId] = useState<string>(initialPersisted.campusId || CAMPUSES[0].id);
  const [drops, setDrops] = useState<FoodDrop[]>(INITIAL_DROPS);
  const [cart, setCart] = useState<CartItem[]>(() => {
    if (initialPersisted.cart && initialPersisted.cart.length > 0) {
      return initialPersisted.cart;
    }
    const burgerHouse = RESTAURANTS.find((r) => r.id === 'burger-house')!;
    return [
      {
        item: burgerHouse.menu[0],
        restaurantId: burgerHouse.id,
        restaurantName: burgerHouse.name,
        quantity: 1,
      },
      {
        item: burgerHouse.menu[2],
        restaurantId: burgerHouse.id,
        restaurantName: burgerHouse.name,
        quantity: 1,
      },
    ];
  });
  const [activeDropId, setActiveDropId] = useState<string | null>(initialPersisted.activeDropId ?? 'drop-burger-evening');
  const [orders, setOrders] = useState<OrderRecord[]>(initialPersisted.orders || []);
  const [profile, setProfile] = useState<StudentProfile>(() => ({
    ...DEFAULT_PROFILE,
    isLoggedIn: false,
  }));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const clearAuthError = useCallback(() => setAuthError(null), []);

  const selectedCampus = useMemo(
    () => campuses.find((c) => c.id === campusId) || campuses[0],
    [campuses, campusId]
  );

  const activeDrop = useMemo(
    () => (activeDropId ? drops.find((d) => d.id === activeDropId) || null : null),
    [drops, activeDropId]
  );

  const cartRestaurant = useMemo(() => {
    if (cart.length === 0) return null;
    return restaurants.find((r) => r.id === cart[0].restaurantId) || null;
  }, [cart, restaurants]);

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [cart]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  useEffect(() => {
    try {
      const payload: PersistedState = {
        campusId,
        cart,
        activeDropId,
        orders,
        profile,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [campusId, cart, activeDropId, orders, profile]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const hydrateAuthenticatedData = useCallback(async () => {
    try {
      const [meRes, cartRes, ordersRes, sessionsRes] = await Promise.all([
        authApi.me(),
        cartApi.get(),
        ordersApi.list(),
        sessionsApi.list(),
      ]);
      setProfile({ ...meRes.user, isLoggedIn: true });
      if (cartRes.items) {
        setCart(cartRes.items);
      }
      setOrders(ordersRes.orders);
      setDrops(sessionsRes.sessions);
    } catch {
      setProfile((prev) => ({ ...prev, isLoggedIn: false }));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setProfile((prev) => ({ ...prev, isLoggedIn: false }));
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Bootstrap from backend API
  useEffect(() => {
    let cancelled = false;
    async function bootstrapFromBackend() {
      try {
        const [campRes, restRes, sessRes] = await Promise.all([
          campusesApi.list(),
          restaurantsApi.list(),
          sessionsApi.list(),
        ]);
        if (cancelled) return;
        if (campRes.campuses.length > 0) setCampuses(campRes.campuses);
        if (restRes.restaurants.length > 0) setRestaurants(restRes.restaurants);
        if (sessRes.sessions.length > 0) setDrops(sessRes.sessions);
        setBackendConnected(true);
        await hydrateAuthenticatedData();
      } catch {
        if (!cancelled) {
          setBackendConnected(false);
        }
      }
    }
    void bootstrapFromBackend();
    return () => {
      cancelled = true;
    };
  }, [hydrateAuthenticatedData]);

  // Real-time Socket.IO subscription
  useEffect(() => {
    if (!backendConnected) return;
    const socket = getSocket();
    socket.emit('campus:subscribe', campusId);
    if (activeDropId) {
      socket.emit('session:subscribe', activeDropId);
    }

    const upsertDrop = (incoming: FoodDrop) => {
      setDrops((prev) => {
        const exists = prev.some((d) => d.id === incoming.id);
        if (!exists) return [incoming, ...prev];
        return prev.map((d) => (d.id === incoming.id ? { ...d, ...incoming } : d));
      });
    };

    const handleSessionCreated = (incoming: FoodDrop) => {
      upsertDrop(incoming);
    };

    const handleSessionUpdated = (incoming: FoodDrop) => {
      if (incoming && incoming.id) {
        upsertDrop(incoming);
      }
    };

    const handleSessionConfirming = (incoming: FoodDrop) => {
      upsertDrop(incoming);
      addToast('Squad capacity reached!', `${incoming.title} is ready for cart confirmation.`, 'success');
    };

    const handleSessionConfirmed = (incoming: FoodDrop) => {
      upsertDrop(incoming);
      addToast('Squad complete!', `${incoming.title} is now Group Confirmed.`, 'success');
    };

    const handleSessionExpired = (incoming: FoodDrop) => {
      upsertDrop(incoming);
      addToast('Countdown ended', 'Smart Group Rescue is ready with backup options.', 'warning');
    };

    socket.on('session:created', handleSessionCreated);
    socket.on('session:updated', handleSessionUpdated);
    socket.on('session:confirming', handleSessionConfirming);
    socket.on('session:confirmed', handleSessionConfirmed);
    socket.on('session:expired', handleSessionExpired);

    return () => {
      socket.emit('campus:unsubscribe', campusId);
      if (activeDropId) socket.emit('session:unsubscribe', activeDropId);
      socket.off('session:created', handleSessionCreated);
      socket.off('session:updated', handleSessionUpdated);
      socket.off('session:confirming', handleSessionConfirming);
      socket.off('session:confirmed', handleSessionConfirmed);
      socket.off('session:expired', handleSessionExpired);
    };
  }, [backendConnected, campusId, activeDropId, addToast]);

  // Live countdown ticker for active drops (synced with server expiresAt)
  useEffect(() => {
    const interval = window.setInterval(() => {
      setDrops((prev) =>
        prev.map((drop) => {
          if (drop.status === 'Group Confirmed' || drop.status === 'Matching Failed') {
            return drop;
          }
          if (drop.remainingSeconds <= 0) {
            return {
              ...drop,
              remainingSeconds: 0,
              status:
                drop.currentParticipants >= drop.requiredParticipants
                  ? 'Group Confirmed'
                  : 'Matching Failed',
            };
          }
          return {
            ...drop,
            remainingSeconds: drop.remainingSeconds - 1,
          };
        })
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const setCampusById = useCallback(
    (nextId: string) => {
      const found = campuses.find((c) => c.id === nextId);
      if (!found) return;
      setCampusId(found.id);
      addToast('Location updated', `Showing live drops near ${found.label}`, 'success');
      if (backendConnected && profile.isLoggedIn) {
        void authApi.updateProfile({ campusId: found.id }).catch(() => {});
      }
    },
    [campuses, addToast, backendConnected]
  );

  const addToCart = useCallback(
    (item: MenuItem, restaurant: Restaurant, replaceExisting = false): boolean => {
      if (cart.length > 0 && cart[0].restaurantId !== restaurant.id && !replaceExisting) {
        return false;
      }
      setCart((prev) => {
        const base = prev.length > 0 && prev[0].restaurantId !== restaurant.id ? [] : prev;
        const existing = base.find((e) => e.item.id === item.id);
        if (existing) {
          return base.map((e) =>
            e.item.id === item.id ? { ...e, quantity: e.quantity + 1 } : e
          );
        }
        return [
          ...base,
          {
            item,
            restaurantId: restaurant.id,
            restaurantName: restaurant.name,
            quantity: 1,
          },
        ];
      });
      addToast('Added to cart', `${item.name} from ${restaurant.name}`, 'success');

      if (backendConnected && profile.isLoggedIn) {
        void cartApi
          .addItem({
            restaurantId: restaurant.id,
            menuItemId: item.id,
            quantity: 1,
            replaceExisting,
          })
          .then((res) => {
            if (!res.conflict && res.cart) setCart(res.cart.items);
          })
          .catch(() => {});
      }
      return true;
    },
    [cart, addToast, backendConnected]
  );

  const updateCartQuantity = useCallback(
    (itemId: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((entry) =>
            entry.item.id === itemId
              ? { ...entry, quantity: entry.quantity + delta }
              : entry
          )
          .filter((entry) => entry.quantity > 0)
      );
      if (backendConnected && profile.isLoggedIn) {
        void cartApi
          .updateQuantity(itemId, delta)
          .then((res) => setCart(res.items))
          .catch(() => {});
      }
    },
    [backendConnected]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    if (backendConnected && profile.isLoggedIn) {
      void cartApi.clear().catch(() => {});
    }
  }, [backendConnected]);

  const switchCartToRestaurant = useCallback(
    (
      targetRestaurant: Restaurant,
      itemMappings: { originalItemId: string; suggestedItemId: string }[],
      targetDropId?: string
    ) => {
      const newItems: CartItem[] = [];
      cart.forEach((entry) => {
        const mapping = itemMappings.find((m) => m.originalItemId === entry.item.id);
        const targetItem = mapping
          ? targetRestaurant.menu.find((i) => i.id === mapping.suggestedItemId)
          : targetRestaurant.menu[0];
        if (targetItem) {
          const existing = newItems.find((n) => n.item.id === targetItem.id);
          if (existing) {
            existing.quantity += entry.quantity;
          } else {
            newItems.push({
              item: targetItem,
              restaurantId: targetRestaurant.id,
              restaurantName: targetRestaurant.name,
              quantity: entry.quantity,
            });
          }
        }
      });

      if (newItems.length === 0 && targetRestaurant.menu[0]) {
        newItems.push({
          item: targetRestaurant.menu[0],
          restaurantId: targetRestaurant.id,
          restaurantName: targetRestaurant.name,
          quantity: 1,
        });
      }

      setCart(newItems);
      if (targetDropId) {
        setActiveDropId(targetDropId);
      }
      addToast(
        `Switched to ${targetRestaurant.name}`,
        `Preferences preserved with ${newItems.length} matched item${newItems.length > 1 ? 's' : ''}.`,
        'success'
      );

      if (backendConnected && profile.isLoggedIn) {
        void restaurantsApi
          .switchWithConsent({
            targetRestaurantSlug: targetRestaurant.id,
            itemMappings,
            targetDropSlug: targetDropId,
            sourceSessionSlug: activeDropId ?? undefined,
          })
          .catch(() => {});
      }
    },
    [cart, addToast, backendConnected, activeDropId]
  );

  const joinDrop = useCallback(
    (dropId: string) => {
      const target = drops.find((d) => d.id === dropId);
      if (!target) return;

      if (backendConnected && profile.isLoggedIn) {
        void sessionsApi
          .join(dropId)
          .then(({ session }) => {
            setDrops((prev) => prev.map((d) => (d.id === dropId ? session : d)));
            setActiveDropId(dropId);
            void cartApi.get().then((c) => setCart(c.items)).catch(() => {});
            addToast(
              `Joined ${target.title}`,
              'No charge until the group locks in and you confirm checkout.',
              'success'
            );
          })
          .catch((err) => {
            addToast('Could not join squad', err.message || 'Please try again.', 'warning');
          });
        return;
      }

      const userSummary =
        cart.length > 0 && cart[0].restaurantId === target.restaurantId
          ? cart.map((c) => c.item.name).join(', ')
          : restaurants.find((r) => r.id === target.restaurantId)?.menu[0]?.name || 'Combo meal';

      const userTotal =
        cart.length > 0 && cart[0].restaurantId === target.restaurantId
          ? cartSubtotal
          : restaurants.find((r) => r.id === target.restaurantId)?.menu[0]?.price || target.minCartValue;

      setDrops((prev) =>
        prev.map((d) => {
          if (d.id !== dropId) return d;
          if (d.isUserJoined) return d;
          const nextCount = Math.min(d.requiredParticipants + 2, d.currentParticipants + 1);
          const nextStatus =
            nextCount >= d.requiredParticipants
              ? 'Group Confirmed'
              : nextCount === d.requiredParticipants - 1
              ? 'Almost There'
              : d.status;
          const userParticipant: DropParticipant = {
            id: 'user-self',
            name: `${profile.name} (You)`,
            hostel: profile.hostel,
            initials: profile.name
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase(),
            orderSummary: userSummary,
            itemTotal: userTotal,
            joinedAtLabel: 'Just now',
            isCurrentUser: true,
          };
          return {
            ...d,
            currentParticipants: nextCount,
            status: nextStatus,
            isUserJoined: true,
            participants: [...d.participants, userParticipant],
          };
        })
      );

      setActiveDropId(dropId);
      const rest = restaurants.find((r) => r.id === target.restaurantId);
      if (rest && (cart.length === 0 || cart[0].restaurantId !== rest.id)) {
        setCart([
          {
            item: rest.menu[0],
            restaurantId: rest.id,
            restaurantName: rest.name,
            quantity: 1,
          },
        ]);
      }

      addToast(
        `Joined ${target.title}`,
        'No charge until the group locks in and you confirm checkout.',
        'success'
      );
    },
    [drops, cart, cartSubtotal, profile, addToast, backendConnected, restaurants]
  );

  const leaveDrop = useCallback(
    (dropId: string) => {
      if (backendConnected && profile.isLoggedIn) {
        void sessionsApi
          .leave(dropId)
          .then(({ session }) => {
            setDrops((prev) => prev.map((d) => (d.id === dropId ? session : d)));
            addToast('Left the matching session', 'Zero cancellation fee charged.', 'info');
          })
          .catch((err) => {
            addToast('Could not leave session', err.message, 'warning');
          });
        return;
      }

      setDrops((prev) =>
        prev.map((d) => {
          if (d.id !== dropId || !d.isUserJoined) return d;
          const filtered = d.participants.filter((p) => !p.isCurrentUser);
          const nextCount = Math.max(0, filtered.length);
          const nextStatus =
            d.remainingSeconds === 0
              ? 'Matching Failed'
              : nextCount >= d.requiredParticipants
              ? 'Group Confirmed'
              : nextCount >= d.requiredParticipants - 1
              ? 'Almost There'
              : 'Matching Live';
          return {
            ...d,
            isUserJoined: false,
            userConfirmed: false,
            participants: filtered,
            currentParticipants: nextCount,
            status: nextStatus,
          };
        })
      );
      addToast('Left the matching session', 'Zero cancellation fee charged.', 'info');
    },
    [addToast, backendConnected]
  );

  const createDrop = useCallback(
    (payload: {
      title: string;
      restaurantId: string;
      requiredParticipants: number;
      budgetCap: number;
      durationMinutes: number;
    }): FoodDrop => {
      const rest = restaurants.find((r) => r.id === payload.restaurantId) || restaurants[0];
      const tempId = `drop-${Date.now()}`;
      const newDrop: FoodDrop = {
        id: tempId,
        title: payload.title.trim() || `${rest.name} Squad Drop`,
        restaurantId: rest.id,
        restaurantName: rest.name,
        foodCategory: rest.primaryCategory,
        image: rest.image,
        campusId: selectedCampus.id,
        hostelZone: selectedCampus.zone,
        currentParticipants: 1,
        requiredParticipants: payload.requiredParticipants,
        remainingSeconds: payload.durationMinutes * 60,
        initialSeconds: payload.durationMinutes * 60,
        status: 'Matching Live',
        benefitLabel: rest.offerHeadline,
        deliveryFeeSolo: 49,
        deliveryFeeGroup: 12,
        groupDiscountPercent: 18,
        budgetCap: payload.budgetCap,
        minCartValue: 120,
        isUserJoined: true,
        participants: [
          {
            id: 'user-self',
            name: `${profile.name} (You)`,
            hostel: profile.hostel,
            initials: profile.name
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase(),
            orderSummary:
              cart.length > 0 && cart[0].restaurantId === rest.id
                ? cart.map((c) => c.item.name).join(', ')
                : rest.menu[0].name,
            itemTotal:
              cart.length > 0 && cart[0].restaurantId === rest.id
                ? cartSubtotal
                : rest.menu[0].price,
            joinedAtLabel: 'Just now',
            isCurrentUser: true,
          },
        ],
      };

      setDrops((prev) => [newDrop, ...prev]);
      setActiveDropId(newDrop.id);
      if (cart.length === 0 || cart[0].restaurantId !== rest.id) {
        setCart([
          {
            item: rest.menu[0],
            restaurantId: rest.id,
            restaurantName: rest.name,
            quantity: 1,
          },
        ]);
      }

      if (backendConnected && profile.isLoggedIn) {
        void sessionsApi
          .create({
            ...payload,
            campusId: selectedCampus.id,
          })
          .then(({ session }) => {
            setDrops((prev) => prev.map((d) => (d.id === tempId ? session : d)));
            setActiveDropId(session.id);
            addToast('Food Drop is live!', `Shared with students in ${selectedCampus.zone}.`, 'success');
          })
          .catch((err) => {
            addToast('Failed to save drop', err.message, 'warning');
          });
      } else {
        addToast('Food Drop is live!', `Shared with students in ${selectedCampus.zone}.`, 'success');
      }

      return newDrop;
    },
    [selectedCampus, profile, cart, cartSubtotal, addToast, backendConnected, restaurants]
  );

  const confirmUserParticipation = useCallback(
    (dropId: string) => {
      if (backendConnected && profile.isLoggedIn) {
        void sessionsApi
          .confirm(dropId)
          .then(({ session }) => {
            setDrops((prev) => prev.map((d) => (d.id === dropId ? session : d)));
            addToast('Spot locked in!', 'Your cart is confirmed for this squad drop.', 'success');
          })
          .catch((err) => {
            addToast('Could not confirm spot', err.message, 'warning');
          });
        return;
      }

      setDrops((prev) =>
        prev.map((d) => (d.id === dropId ? { ...d, userConfirmed: true } : d))
      );
      addToast('Spot locked in!', 'Your cart is confirmed for this squad drop.', 'success');
    },
    [addToast, backendConnected]
  );

  const simulateParticipantJoin = useCallback(
    (dropId: string) => {
      const sampleNames = [
        { name: 'Rohan Desai', hostel: 'Hostel A · Room 408', initials: 'RD' },
        { name: 'Sneha Jain', hostel: 'Hostel A · Room 211', initials: 'SJ' },
        { name: 'Aditya Rao', hostel: 'Hostel B · Room 104', initials: 'AR' },
        { name: 'Priya Menon', hostel: 'Hostel A · Room 317', initials: 'PM' },
      ];
      setDrops((prev) =>
        prev.map((d) => {
          if (d.id !== dropId) return d;
          const rest = restaurants.find((r) => r.id === d.restaurantId);
          const pick = sampleNames[d.participants.length % sampleNames.length];
          const dish = rest?.menu[d.participants.length % (rest?.menu.length || 1)];
          const nextParticipants = [
            ...d.participants,
            {
              id: `sim-${Date.now()}`,
              name: pick.name,
              hostel: pick.hostel,
              initials: pick.initials,
              orderSummary: dish?.name || 'Popular Campus Combo',
              itemTotal: dish?.price || 159,
              joinedAtLabel: 'Just now',
            },
          ];
          const nextCount = nextParticipants.length;
          const nextStatus =
            nextCount >= d.requiredParticipants
              ? 'Group Confirmed'
              : nextCount === d.requiredParticipants - 1
              ? 'Almost There'
              : 'Matching Live';
          return {
            ...d,
            participants: nextParticipants,
            currentParticipants: nextCount,
            status: nextStatus,
          };
        })
      );
      const target = drops.find((d) => d.id === dropId);
      if (target && target.currentParticipants + 1 >= target.requiredParticipants) {
        addToast('Squad complete!', `${target.title} is now Group Confirmed.`, 'success');
      } else {
        addToast('New student joined!', 'You are one step closer to unlocking group savings.', 'info');
      }
    },
    [drops, addToast, restaurants]
  );

  const simulateDropExpire = useCallback(
    (dropId: string) => {
      setDrops((prev) =>
        prev.map((d) =>
          d.id === dropId
            ? {
                ...d,
                remainingSeconds: 0,
                status: 'Matching Failed',
              }
            : d
        )
      );
      addToast(
        'Countdown ended',
        'Smart Group Rescue is ready with backup options.',
        'warning'
      );
    },
    [addToast]
  );

  const markDropFindingAlternatives = useCallback(
    (dropId: string) => {
      setDrops((prev) =>
        prev.map((d) =>
          d.id === dropId ? { ...d, status: 'Finding Alternatives' } : d
        )
      );
      if (backendConnected && profile.isLoggedIn) {
        void sessionsApi.markFindingAlternatives(dropId).catch(() => {});
      }
      addToast('Scanning nearby squads', 'Checking compatible restaurants with live demand.', 'info');
    },
    [addToast, backendConnected]
  );

  const restartDropMatching = useCallback(
    (dropId: string) => {
      if (backendConnected && profile.isLoggedIn) {
        void sessionsApi
          .extend(dropId, 240)
          .then(({ session }) => {
            setDrops((prev) => prev.map((d) => (d.id === dropId ? session : d)));
            addToast('Matching timer extended', '4 fresh minutes added for your squad.', 'success');
          })
          .catch(() => {});
        return;
      }

      setDrops((prev) =>
        prev.map((d) =>
          d.id === dropId
            ? {
                ...d,
                remainingSeconds: 240,
                initialSeconds: 240,
                status:
                  d.currentParticipants >= d.requiredParticipants - 1
                    ? 'Almost There'
                    : 'Matching Live',
              }
            : d
        )
      );
      addToast('Matching timer extended', '4 fresh minutes added for your squad.', 'success');
    },
    [addToast, backendConnected]
  );

  const placeOrder = useCallback(
    ({
      mode,
      paymentMethod,
      drop,
    }: {
      mode: 'group' | 'individual';
      paymentMethod: string;
      drop?: FoodDrop | null;
    }): OrderRecord => {
      const rest = cartRestaurant || restaurants[0];
      const deliveryFee =
        mode === 'group' ? (drop ? drop.deliveryFeeGroup : 12) : 49;
      const platformFee = 6;
      const groupDiscount =
        mode === 'group'
          ? Math.round((cartSubtotal * (drop ? drop.groupDiscountPercent : 15)) / 100)
          : 0;
      const deliverySaved = mode === 'group' ? Math.max(0, 49 - deliveryFee) : 0;
      const confirmedSavings = groupDiscount + deliverySaved;
      const totalPayable = Math.max(0, cartSubtotal + deliveryFee + platformFee - groupDiscount);

      const newOrder: OrderRecord = {
        id: `SM-${Math.floor(100000 + Math.random() * 899999)}`,
        createdAt: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        restaurantName: rest.name,
        campusLabel: selectedCampus.label,
        orderMode: mode,
        dropTitle: mode === 'group' ? drop?.title : undefined,
        items: [...cart],
        subtotal: cartSubtotal,
        deliveryFee,
        platformFee,
        groupDiscount,
        confirmedSavings,
        totalPayable,
        paymentMethod,
        etaMinutes: rest.deliveryMinutes + (mode === 'group' ? 2 : 0),
      };

      if (backendConnected && profile.isLoggedIn) {
        const idempotencyKey = `order-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        void ordersApi
          .placeOrder({
            mode,
            paymentMethod,
            sessionSlug: drop?.id,
            idempotencyKey,
          })
          .then(({ order }) => {
            setOrders((prev) => [order, ...prev.filter((o) => o.id !== newOrder.id)]);
            setProfile((prev) => ({
              ...prev,
              totalSaved: prev.totalSaved + order.confirmedSavings,
              ordersCompleted: prev.ordersCompleted + 1,
            }));
            addToast(
              'Order confirmed!',
              `#${order.id} · Estimated delivery in ${order.etaMinutes} mins.`,
              'success'
            );
          })
          .catch((err) => {
            addToast('Checkout issue', err.message, 'warning');
          });
      } else {
        setOrders((prev) => [newOrder, ...prev]);
        setProfile((prev) => ({
          ...prev,
          totalSaved: prev.totalSaved + confirmedSavings,
          ordersCompleted: prev.ordersCompleted + 1,
        }));
        addToast(
          'Order confirmed!',
          `#${newOrder.id} · Estimated delivery in ${newOrder.etaMinutes} mins.`,
          'success'
        );
      }

      return newOrder;
    },
    [cart, cartRestaurant, cartSubtotal, selectedCampus.label, addToast, backendConnected, restaurants]
  );

  const updateProfile = useCallback(
    (partial: Partial<StudentProfile>) => {
      setProfile((prev) => ({ ...prev, ...partial }));
      if (backendConnected && profile.isLoggedIn) {
        void authApi
          .updateProfile({
            name: partial.name,
            hostel: partial.hostel,
            year: partial.year,
            preferredBudget: partial.preferredBudget,
            vegOnly: partial.vegOnly,
            favoriteCategories: partial.favoriteCategories,
          })
          .then(({ user }) => setProfile({ ...user, isLoggedIn: true }))
          .catch(() => {});
      }
      addToast('Preferences saved', 'Your campus feed is updated.', 'success');
    },
    [addToast, backendConnected]
  );

  const loginWithCredentials = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      try {
        const res = await authApi.login({ email, password });
        setProfile({ ...res.user, isLoggedIn: true });
        reconnectSocketWithToken();
        await hydrateAuthenticatedData();
        addToast(`Welcome back, ${res.user.name.split(' ')[0]}!`, `Synced with ${selectedCampus.label}`, 'success');
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Invalid credentials';
        setAuthError(message);
        addToast('Sign in failed', message, 'error');
        return false;
      }
    },
    [addToast, hydrateAuthenticatedData, selectedCampus.label]
  );

  const registerStudentAccount = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      campusId?: string;
      hostel?: string;
      year?: string;
      preferredBudget?: number;
    }): Promise<boolean> => {
      setAuthError(null);
      try {
        const res = await authApi.register(payload);
        setProfile({ ...res.user, isLoggedIn: true });
        reconnectSocketWithToken();
        await hydrateAuthenticatedData();
        addToast(`Welcome, ${res.user.name.split(' ')[0]}!`, 'Account created! Complete your campus setup.', 'success');
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Registration failed';
        setAuthError(message);
        addToast('Registration failed', message, 'error');
        return false;
      }
    },
    [addToast, hydrateAuthenticatedData]
  );

  const completeOnboarding = useCallback(
    async (payload: {
      campusId: string;
      hostel: string;
      year?: string;
      preferredBudget?: number;
      vegOnly?: boolean;
      favoriteCategories?: string[];
    }): Promise<boolean> => {
      setAuthError(null);
      try {
        const res = await authApi.completeOnboarding(payload);
        setProfile({ ...res.user, isLoggedIn: true });
        setCampusId(payload.campusId);
        addToast('Onboarding complete!', 'Your campus food squad feed is ready.', 'success');
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not save onboarding details';
        setAuthError(message);
        addToast('Onboarding failed', message, 'error');
        return false;
      }
    },
    [addToast]
  );

  const logoutAccount = useCallback(() => {
    void authApi.logout().catch(() => {});
    reconnectSocketWithToken();
    setProfile({ ...DEFAULT_PROFILE, isLoggedIn: false });
    addToast('Signed out', 'Browse freely anytime.', 'info');
  }, [addToast]);

  const toggleSignIn = useCallback(() => {
    if (profile.isLoggedIn) {
      logoutAccount();
    } else if (backendConnected) {
      void loginWithCredentials('nikita.p@oistcampus.edu.in', 'password123');
    } else {
      setProfile((prev) => ({ ...prev, isLoggedIn: true }));
    }
  }, [profile.isLoggedIn, logoutAccount, backendConnected, loginWithCredentials]);

  const resetDemoState = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setDrops(INITIAL_DROPS);
    setCampusId(CAMPUSES[0].id);
    const burgerHouse = RESTAURANTS.find((r) => r.id === 'burger-house')!;
    setCart([
      {
        item: burgerHouse.menu[0],
        restaurantId: burgerHouse.id,
        restaurantName: burgerHouse.name,
        quantity: 1,
      },
      {
        item: burgerHouse.menu[2],
        restaurantId: burgerHouse.id,
        restaurantName: burgerHouse.name,
        quantity: 1,
      },
    ]);
    setActiveDropId('drop-burger-evening');
    setOrders([]);
    setProfile(DEFAULT_PROFILE);
    addToast('Demo reset', 'All live food drops and cart restored.', 'info');
  }, [addToast]);

  const value: SmartMatchContextValue = {
    campuses,
    selectedCampus,
    setCampusById,
    restaurants,
    drops,
    cart,
    cartRestaurant,
    cartSubtotal,
    cartCount,
    activeDropId,
    activeDrop,
    orders,
    profile,
    isAuthenticated: profile.isLoggedIn,
    authLoading,
    authError,
    clearAuthError,
    toasts,
    backendConnected,
    dismissToast,
    addToast,
    addToCart,
    updateCartQuantity,
    clearCart,
    switchCartToRestaurant,
    joinDrop,
    leaveDrop,
    createDrop,
    confirmUserParticipation,
    simulateParticipantJoin,
    simulateDropExpire,
    markDropFindingAlternatives,
    restartDropMatching,
    placeOrder,
    updateProfile,
    toggleSignIn,
    loginWithCredentials,
    registerStudentAccount,
    completeOnboarding,
    logoutAccount,
    setActiveDropId,
    resetDemoState,
  };

  return (
    <SmartMatchContext.Provider value={value}>
      {children}
    </SmartMatchContext.Provider>
  );
};

export function useSmartMatch() {
  const ctx = useContext(SmartMatchContext);
  if (!ctx) {
    throw new Error('useSmartMatch must be used inside SmartMatchProvider');
  }
  return ctx;
}
