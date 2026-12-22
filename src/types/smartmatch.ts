export type DropStatus =
  | 'Matching Live'
  | 'Almost There'
  | 'Group Confirmed'
  | 'Matching Failed'
  | 'Finding Alternatives';

export interface Campus {
  id: string;
  institution: string;
  zone: string;
  label: string;
  gateNote: string;
  activeDropsCount: number;
  activeStudentsCount: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  category: string;
  description: string;
  price: number;
  isVeg: boolean;
  isBestseller?: boolean;
  tags: string[];
  caloriesLabel?: string;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  primaryCategory: string;
  image: string;
  rating: number;
  ratingCount: string;
  deliveryMinutes: number;
  priceForOne: number;
  distanceKm: number;
  offerHeadline: string;
  campusDemandLabel: 'Very High' | 'High' | 'Moderate' | 'Low';
  activeMatchingStudents: number;
  groupSavingsAvg: number;
  isBudgetFriendly?: boolean;
  menu: MenuItem[];
}

export interface DropParticipant {
  id: string;
  name: string;
  hostel: string;
  initials: string;
  orderSummary: string;
  itemTotal: number;
  joinedAtLabel: string;
  isCurrentUser?: boolean;
}

export interface FoodDrop {
  id: string;
  title: string;
  restaurantId: string;
  restaurantName: string;
  foodCategory: string;
  image: string;
  campusId: string;
  hostelZone: string;
  currentParticipants: number;
  requiredParticipants: number;
  remainingSeconds: number;
  initialSeconds: number;
  status: DropStatus;
  benefitLabel: string;
  deliveryFeeSolo: number;
  deliveryFeeGroup: number;
  groupDiscountPercent: number;
  budgetCap: number;
  minCartValue: number;
  participants: DropParticipant[];
  isUserJoined?: boolean;
  userConfirmed?: boolean;
  note?: string;
}

export interface AlternativeRecommendation {
  restaurantId: string;
  sourceRestaurantId: string;
  similarityScore: number;
  reasons: string[];
  matchedDishPairs: {
    originalItemId: string;
    originalItemName: string;
    suggestedItemId: string;
    suggestedItemName: string;
    priceDelta: number;
  }[];
  activeDropId?: string;
}

export interface CartItem {
  item: MenuItem;
  restaurantId: string;
  restaurantName: string;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  restaurantName: string;
  campusLabel: string;
  orderMode: 'group' | 'individual';
  dropTitle?: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  groupDiscount: number;
  confirmedSavings: number;
  totalPayable: number;
  paymentMethod: string;
  etaMinutes: number;
}

export interface StudentProfile {
  isLoggedIn: boolean;
  name: string;
  email: string;
  campusId?: string;
  hostel: string;
  year: string;
  preferredBudget: number;
  vegOnly: boolean;
  favoriteCategories: string[];
  totalSaved: number;
  ordersCompleted: number;
  onboardingCompleted?: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}
