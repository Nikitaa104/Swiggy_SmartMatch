import {
  Campus,
  DemandLevel,
  GroupParticipant,
  MatchingSession,
  MenuItem,
  Order,
  OrderMode,
  ParticipantStatus,
  Restaurant,
  SessionStatus,
  User,
} from '@prisma/client';

export type FrontendDropStatus =
  | 'Matching Live'
  | 'Almost There'
  | 'Group Confirmed'
  | 'Matching Failed'
  | 'Finding Alternatives';

export type FrontendDemandLabel = 'Very High' | 'High' | 'Moderate' | 'Low';

export function mapDemandLevel(level: DemandLevel): FrontendDemandLabel {
  switch (level) {
    case 'VERY_HIGH':
      return 'Very High';
    case 'HIGH':
      return 'High';
    case 'MODERATE':
      return 'Moderate';
    case 'LOW':
      return 'Low';
  }
}

export function mapSessionStatus(status: SessionStatus): FrontendDropStatus {
  switch (status) {
    case 'MATCHING_LIVE':
      return 'Matching Live';
    case 'ALMOST_THERE':
      return 'Almost There';
    case 'CONFIRMING':
    case 'GROUP_CONFIRMED':
      return 'Group Confirmed';
    case 'EXPIRED':
    case 'MATCHING_FAILED':
    case 'CANCELLED':
      return 'Matching Failed';
    case 'FINDING_ALTERNATIVES':
      return 'Finding Alternatives';
  }
}

export function formatRelativeJoinedLabel(joinedAt: Date): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - joinedAt.getTime()) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function mapCampus(campus: Campus) {
  return {
    id: campus.slug,
    dbId: campus.id,
    institution: campus.institution,
    zone: campus.zone,
    label: campus.label,
    gateNote: campus.gateNote,
    activeDropsCount: campus.activeDropsCount,
    activeStudentsCount: campus.activeStudentsCount,
  };
}

export function mapMenuItem(item: MenuItem, restaurantSlug: string) {
  return {
    id: item.slug,
    dbId: item.id,
    restaurantId: restaurantSlug,
    name: item.name,
    category: item.category,
    description: item.description,
    price: Number(item.price),
    isVeg: item.isVeg,
    isBestseller: item.isBestseller,
    tags: item.tags,
    caloriesLabel: item.caloriesLabel ?? undefined,
    isAvailable: item.isAvailable,
  };
}

export function mapRestaurant(restaurant: Restaurant & { menuItems: MenuItem[] }) {
  return {
    id: restaurant.slug,
    dbId: restaurant.id,
    name: restaurant.name,
    cuisine: restaurant.cuisine,
    primaryCategory: restaurant.primaryCategory,
    image: restaurant.image,
    rating: Number(restaurant.rating),
    ratingCount: restaurant.ratingCount,
    deliveryMinutes: restaurant.deliveryMinutes,
    priceForOne: Number(restaurant.priceForOne),
    distanceKm: Number(restaurant.distanceKm),
    offerHeadline: restaurant.offerHeadline,
    campusDemandLabel: mapDemandLevel(restaurant.campusDemandLabel),
    activeMatchingStudents: restaurant.activeMatchingStudents,
    groupSavingsAvg: Number(restaurant.groupSavingsAvg),
    isBudgetFriendly: restaurant.isBudgetFriendly,
    isAvailable: restaurant.isAvailable,
    menu: restaurant.menuItems.map((m) => mapMenuItem(m, restaurant.slug)),
  };
}

type SessionWithRelations = MatchingSession & {
  restaurant: Restaurant;
  campus: Campus;
  participants: (GroupParticipant & { user: User })[];
};

export function mapSessionToFoodDrop(session: SessionWithRelations, currentUserId?: string) {
  const activeParticipants = session.participants.filter(
    (p) => p.status === ParticipantStatus.JOINED || p.status === ParticipantStatus.CONFIRMED
  );

  const remainingSeconds =
    session.status === 'GROUP_CONFIRMED' ||
    session.status === 'EXPIRED' ||
    session.status === 'MATCHING_FAILED' ||
    session.status === 'CANCELLED'
      ? 0
      : Math.max(0, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000));

  const currentUserParticipant = currentUserId
    ? activeParticipants.find((p) => p.userId === currentUserId)
    : undefined;

  return {
    id: session.slug,
    dbId: session.id,
    title: session.title,
    restaurantId: session.restaurant.slug,
    restaurantName: session.restaurant.name,
    foodCategory: session.restaurant.primaryCategory,
    image: session.restaurant.image,
    campusId: session.campus.slug,
    hostelZone: session.hostelZone,
    currentParticipants: activeParticipants.length,
    requiredParticipants: session.requiredParticipants,
    remainingSeconds,
    initialSeconds: session.initialSeconds,
    status: mapSessionStatus(session.status),
    backendStatus: session.status,
    benefitLabel: session.benefitLabel,
    deliveryFeeSolo: Number(session.deliveryFeeSolo),
    deliveryFeeGroup: Number(session.deliveryFeeGroup),
    groupDiscountPercent: session.groupDiscountPercent,
    budgetCap: Number(session.budgetCap),
    minCartValue: Number(session.minCartValue),
    note: session.note ?? undefined,
    isUserJoined: Boolean(currentUserParticipant),
    userConfirmed: currentUserParticipant?.status === ParticipantStatus.CONFIRMED,
    confirmedCount: activeParticipants.filter((p) => p.status === ParticipantStatus.CONFIRMED).length,
    participants: activeParticipants.map((p) => {
      const isSelf = Boolean(currentUserId && p.userId === currentUserId);
      return {
        id: p.id,
        userId: p.userId,
        name: isSelf ? `${p.user.name} (You)` : p.user.name,
        hostel: p.user.hostel,
        initials: getInitials(p.user.name),
        orderSummary: p.orderSummary,
        itemTotal: Number(p.itemTotal),
        joinedAtLabel: formatRelativeJoinedLabel(p.joinedAt),
        isCurrentUser: isSelf,
        confirmed: p.status === ParticipantStatus.CONFIRMED,
      };
    }),
  };
}

export function mapUserToProfile(user: User & { campus?: Campus | null }) {
  return {
    id: user.id,
    isLoggedIn: true,
    name: user.name,
    email: user.email,
    role: user.role,
    campusId: user.campus?.slug,
    hostel: user.hostel,
    year: user.year,
    preferredBudget: Number(user.preferredBudget),
    vegOnly: user.vegOnly,
    favoriteCategories: user.favoriteCategories,
    totalSaved: Number(user.totalSaved),
    ordersCompleted: user.ordersCompleted,
    onboardingCompleted: user.onboardingCompleted,
  };
}

export function mapOrderToRecord(
  order: Order & {
    restaurant: Restaurant;
    campus: Campus;
    session?: MatchingSession | null;
  }
) {
  return {
    id: order.orderCode,
    dbId: order.id,
    createdAt: order.createdAt.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    restaurantName: order.restaurant.name,
    campusLabel: order.campus.label,
    orderMode: order.orderMode === OrderMode.GROUP ? ('group' as const) : ('individual' as const),
    dropTitle: order.session?.title,
    items: order.itemsSnapshot,
    subtotal: Number(order.subtotal),
    deliveryFee: Number(order.deliveryFee),
    platformFee: Number(order.platformFee),
    groupDiscount: Number(order.groupDiscount),
    confirmedSavings: Number(order.confirmedSavings),
    totalPayable: Number(order.totalPayable),
    paymentMethod: order.paymentMethod,
    etaMinutes: order.etaMinutes,
  };
}
