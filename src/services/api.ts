import {
  AlternativeRecommendation,
  Campus,
  CartItem,
  FoodDrop,
  OrderRecord,
  Restaurant,
  StudentProfile,
} from '../types/smartmatch';

// Authentication uses HTTP-only cookies (smartmatch_token) via credentials: 'include'.
// These helpers remain as no-op shims for backward compatibility with existing callers.
export function getStoredToken(): string | null {
  return null;
}

export function setStoredToken(_token: string | null): void {
  // No-op: HTTP-only cookie is managed by the backend
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  const response = await fetch(path, {
    ...options,
    credentials: 'include',
    headers,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.success === false) {
    if (response.status === 401 && unauthorizedHandler && !path.startsWith('/api/auth/login')) {
      unauthorizedHandler();
    }
    const message = payload?.error?.message || `Request failed (${response.status})`;
    const code = payload?.error?.code || 'API_ERROR';
    throw new ApiError(message, response.status, code);
  }

  return payload.data as T;
}

export const authApi = {
  register(body: {
    name: string;
    email: string;
    password: string;
    campusId?: string;
    hostel?: string;
    year?: string;
    preferredBudget?: number;
  }) {
    return request<{ token: string; user: StudentProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  login(body: { email: string; password: string }) {
    return request<{ token: string; user: StudentProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  logout() {
    return request<{ loggedOut: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  },
  forgotPassword(email: string) {
    return request<{
      accepted: boolean;
      emailConfigured: boolean;
      message: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },
  resetPassword(token: string, password: string) {
    return request<{ reset: boolean }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    });
  },
  completeOnboarding(body: {
    campusId: string;
    hostel: string;
    year?: string;
    preferredBudget?: number;
    vegOnly?: boolean;
    favoriteCategories?: string[];
  }) {
    return request<{ user: StudentProfile }>('/api/auth/onboarding', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  changePassword(currentPassword: string, newPassword: string) {
    return request<{ changed: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
  me() {
    return request<{ user: StudentProfile }>('/api/auth/me');
  },
  updateProfile(partial: Partial<StudentProfile> & { campusId?: string }) {
    return request<{ user: StudentProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(partial),
    });
  },
};

export const campusesApi = {
  list() {
    return request<{ campuses: Campus[] }>('/api/campuses');
  },
};

export const restaurantsApi = {
  list(params?: { category?: string; query?: string; maxBudget?: number; vegOnly?: boolean }) {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.query) qs.set('query', params.query);
    if (params?.maxBudget) qs.set('maxBudget', String(params.maxBudget));
    if (params?.vegOnly) qs.set('vegOnly', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ restaurants: Restaurant[] }>(`/api/restaurants${suffix}`);
  },
  getAlternatives(slug: string, params?: { campusId?: string; vegOnly?: boolean; maxBudget?: number }) {
    const qs = new URLSearchParams();
    if (params?.campusId) qs.set('campusId', params.campusId);
    if (params?.vegOnly) qs.set('vegOnly', 'true');
    if (params?.maxBudget) qs.set('maxBudget', String(params.maxBudget));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ alternatives: AlternativeRecommendation[] }>(
      `/api/restaurants/${slug}/alternatives${suffix}`
    );
  },
  switchWithConsent(body: {
    targetRestaurantSlug: string;
    itemMappings: { originalItemId: string; suggestedItemId: string }[];
    targetDropSlug?: string;
    sourceSessionSlug?: string;
  }) {
    return request<{ cart: unknown }>('/api/restaurants/switch', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
};

export const sessionsApi = {
  list(params?: { campusId?: string; restaurantId?: string; category?: string }) {
    const qs = new URLSearchParams();
    if (params?.campusId) qs.set('campusId', params.campusId);
    if (params?.restaurantId) qs.set('restaurantId', params.restaurantId);
    if (params?.category) qs.set('category', params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ sessions: FoodDrop[] }>(`/api/sessions${suffix}`);
  },
  get(slug: string) {
    return request<{ session: FoodDrop }>(`/api/sessions/${slug}`);
  },
  create(body: {
    title: string;
    restaurantId: string;
    campusId?: string;
    requiredParticipants: number;
    budgetCap: number;
    durationMinutes: number;
  }) {
    return request<{ session: FoodDrop }>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  join(slug: string) {
    return request<{ session: FoodDrop }>(`/api/sessions/${slug}/join`, {
      method: 'POST',
    });
  },
  leave(slug: string) {
    return request<{ session: FoodDrop }>(`/api/sessions/${slug}/leave`, {
      method: 'POST',
    });
  },
  confirm(slug: string) {
    return request<{ session: FoodDrop }>(`/api/sessions/${slug}/confirm`, {
      method: 'POST',
    });
  },
  extend(slug: string, extraSeconds = 240) {
    return request<{ session: FoodDrop }>(`/api/sessions/${slug}/extend`, {
      method: 'POST',
      body: JSON.stringify({ extraSeconds }),
    });
  },
  markFindingAlternatives(slug: string) {
    return request<{ session: FoodDrop }>(`/api/sessions/${slug}/finding-alternatives`, {
      method: 'POST',
    });
  },
  getRescue(slug: string) {
    return request<{
      sessionSlug: string;
      message: string;
      compatibleGroups: { drop: FoodDrop; compatibilityScore: number; reasons: string[] }[];
      alternativeRestaurants: AlternativeRecommendation[];
    }>(`/api/sessions/${slug}/rescue`);
  },
  cancelRescue(slug: string) {
    return request<{ cancelled: boolean; feeCharged: number; message: string }>(
      `/api/sessions/${slug}/rescue/cancel`,
      { method: 'POST' }
    );
  },
};

export const cartApi = {
  get() {
    return request<{
      items: CartItem[];
      restaurantId: string | null;
      sessionId: string | null;
      subtotal: number;
    }>('/api/cart');
  },
  addItem(body: {
    restaurantId: string;
    menuItemId: string;
    quantity?: number;
    replaceExisting?: boolean;
  }) {
    return request<{
      conflict: boolean;
      cart: {
        items: CartItem[];
        restaurantId: string | null;
        sessionId: string | null;
        subtotal: number;
      };
    }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  updateQuantity(menuItemSlug: string, delta: number) {
    return request<{
      items: CartItem[];
      restaurantId: string | null;
      sessionId: string | null;
      subtotal: number;
    }>(`/api/cart/items/${menuItemSlug}`, {
      method: 'PATCH',
      body: JSON.stringify({ delta }),
    });
  },
  clear() {
    return request<{
      items: CartItem[];
      restaurantId: string | null;
      sessionId: string | null;
      subtotal: number;
    }>('/api/cart', {
      method: 'DELETE',
    });
  },
};

export const ordersApi = {
  list() {
    return request<{ orders: OrderRecord[] }>('/api/orders');
  },
  placeOrder(body: {
    mode: 'group' | 'individual';
    paymentMethod: string;
    sessionSlug?: string;
    idempotencyKey?: string;
  }) {
    return request<{ order: OrderRecord }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
};
