import { DemandLevel, ParticipantStatus, PrismaClient, SessionStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  syncCampusLocation,
  syncRestaurantLocation,
  syncSessionLocation,
} from '../server/services/geospatialService.js';

const prisma = new PrismaClient();

const IMAGE_ASSETS = {
  heroFeast: '/src/assets/images/hero_campus_feast_1797862015552.jpg',
  momos: '/src/assets/images/food_momos_1797862012976.jpg',
  burgers: '/src/assets/images/food_burgers_1797862015251.jpg',
  biryani: '/src/assets/images/food_biryani_1797862017042.jpg',
  pizza: '/src/assets/images/food_pizza_1797862014771.jpg',
  rolls: '/src/assets/images/food_rolls_bowls_1797862016121.jpg',
};

async function main() {
  console.log('Seeding Swiggy SmartMatch database...');

  // 1. Campuses (with campus-approved delivery-zone coordinates)
  const campusData = [
    {
      slug: 'oist-hostel-a',
      institution: 'OIST Bhopal',
      zone: 'Hostel A',
      label: 'OIST Bhopal | Hostel A',
      gateNote: 'Drop point: Hostel A Main Gate Bench',
      latitude: 23.2491,
      longitude: 77.5021,
      activeDropsCount: 5,
      activeStudentsCount: 28,
    },
    {
      slug: 'oist-hostel-b',
      institution: 'OIST Bhopal',
      zone: 'Hostel B',
      label: 'OIST Bhopal | Hostel B',
      gateNote: 'Drop point: Hostel B Courtyard Steps',
      latitude: 23.2504,
      longitude: 77.5036,
      activeDropsCount: 3,
      activeStudentsCount: 19,
    },
    {
      slug: 'oist-library',
      institution: 'OIST Bhopal',
      zone: 'Central Library',
      label: 'OIST Bhopal | Central Library',
      gateNote: 'Drop point: Library North Canteen Lane',
      latitude: 23.2478,
      longitude: 77.5011,
      activeDropsCount: 2,
      activeStudentsCount: 14,
    },
    {
      slug: 'manit-h4',
      institution: 'MANIT Bhopal',
      zone: 'Hostel 4',
      label: 'MANIT Bhopal | Hostel 4',
      gateNote: 'Drop point: H4 Guard Cabin',
      latitude: 23.2146,
      longitude: 77.4088,
      activeDropsCount: 4,
      activeStudentsCount: 34,
    },
  ];

  const campuses: Record<string, { id: string; slug: string; zone: string; latitude: number; longitude: number }> = {};
  for (const c of campusData) {
    const rec = await prisma.campus.upsert({
      where: { slug: c.slug },
      update: c,
      create: c,
    });
    await syncCampusLocation(rec.id, c.latitude, c.longitude);
    campuses[c.slug] = { id: rec.id, slug: rec.slug, zone: rec.zone, latitude: c.latitude, longitude: c.longitude };
  }

  // 2. Restaurants + Menu Items
  const restaurantsData = [
    {
      slug: 'momo-junction',
      name: 'Momo Junction',
      cuisine: 'Tibetan, Chinese, Fast Food',
      primaryCategory: 'Momos',
      image: IMAGE_ASSETS.momos,
      rating: 4.5,
      ratingCount: '2.4K+',
      deliveryMinutes: 24,
      priceForOne: 160,
      distanceKm: 1.4,
      offerHeadline: '₹0 delivery + 20% off with 4 students',
      campusDemandLabel: DemandLevel.VERY_HIGH,
      activeMatchingStudents: 9,
      groupSavingsAvg: 68,
      isBudgetFriendly: true,
      menu: [
        {
          slug: 'mj-1',
          name: 'Tandoori Paneer Momos (8 pcs)',
          category: 'Momos',
          description: 'Smoky marinated paneer dumplings tossed in tandoori masala with mint & fiery red dip.',
          price: 159,
          isVeg: true,
          isBestseller: true,
          tags: ['spicy', 'momos', 'paneer', 'shareable'],
        },
        {
          slug: 'mj-2',
          name: 'Classic Steamed Veg Momos (8 pcs)',
          category: 'Momos',
          description: 'Soft hand-pleated dumplings stuffed with cabbage, carrot, spring onion, and ginger.',
          price: 109,
          isVeg: true,
          isBestseller: true,
          tags: ['budget', 'momos', 'light'],
        },
        {
          slug: 'mj-3',
          name: 'Kurkure Chicken Momos (6 pcs)',
          category: 'Momos',
          description: 'Extra-crunchy cornflake crusted momos with juicy minced chicken filling.',
          price: 169,
          isVeg: false,
          isBestseller: false,
          tags: ['crispy', 'momos', 'chicken'],
        },
        {
          slug: 'mj-4',
          name: 'Schezwan Cheese Momos (6 pcs)',
          category: 'Momos',
          description: 'Pan-tossed in garlic schezwan glaze and topped with warm cheddar drizzle.',
          price: 179,
          isVeg: true,
          isBestseller: false,
          tags: ['cheesy', 'spicy', 'momos'],
        },
      ],
    },
    {
      slug: 'burger-house',
      name: 'Burger House',
      cuisine: 'Burgers, Fries, Beverages',
      primaryCategory: 'Burgers',
      image: IMAGE_ASSETS.burgers,
      rating: 4.3,
      ratingCount: '1.8K+',
      deliveryMinutes: 29,
      priceForOne: 195,
      distanceKm: 2.1,
      offerHeadline: 'Free fries on group orders of 4+',
      campusDemandLabel: DemandLevel.LOW,
      activeMatchingStudents: 1,
      groupSavingsAvg: 55,
      isBudgetFriendly: true,
      menu: [
        {
          slug: 'bh-1',
          name: 'Crispy Double Cheese Burger',
          category: 'Burgers',
          description: 'Two golden crunchy patties layered with cheddar slice, iceberg lettuce, and smoky house mayo.',
          price: 179,
          isVeg: true,
          isBestseller: true,
          tags: ['crispy', 'cheesy', 'burger'],
        },
        {
          slug: 'bh-2',
          name: 'Classic Chicken Crunch Burger',
          category: 'Burgers',
          description: 'Buttermilk spiced crispy chicken fillet with pickled jalapenos on a toasted sesame bun.',
          price: 199,
          isVeg: false,
          isBestseller: true,
          tags: ['crispy', 'chicken', 'burger'],
        },
        {
          slug: 'bh-3',
          name: 'Peri-Peri Loaded Fries',
          category: 'Sides',
          description: 'Thick-cut skin-on fries dusted with tangy peri-peri spice and cheese sauce.',
          price: 119,
          isVeg: true,
          isBestseller: false,
          tags: ['spicy', 'fries', 'budget'],
        },
        {
          slug: 'bh-4',
          name: 'Hazelnut Cold Coffee',
          category: 'Beverages',
          description: 'Chilled espresso blend with roasted hazelnut syrup and milk foam.',
          price: 109,
          isVeg: true,
          isBestseller: false,
          tags: ['cold', 'coffee', 'budget'],
        },
      ],
    },
    {
      slug: 'grill-shack',
      name: 'Grill Shack Burgers',
      cuisine: 'American Burgers, Shakes, Wraps',
      primaryCategory: 'Burgers',
      image: IMAGE_ASSETS.burgers,
      rating: 4.6,
      ratingCount: '3.1K+',
      deliveryMinutes: 25,
      priceForOne: 185,
      distanceKm: 1.7,
      offerHeadline: '15% off + ₹12 split delivery for squads',
      campusDemandLabel: DemandLevel.VERY_HIGH,
      activeMatchingStudents: 6,
      groupSavingsAvg: 74,
      isBudgetFriendly: true,
      menu: [
        {
          slug: 'gs-1',
          name: 'Smoked Double Cheddar Burger',
          category: 'Burgers',
          description: 'Char-grilled twin veg patties, molten cheddar, caramelised onions, and chipotle aioli.',
          price: 169,
          isVeg: true,
          isBestseller: true,
          tags: ['crispy', 'cheesy', 'burger'],
        },
        {
          slug: 'gs-2',
          name: 'Nashville Hot Chicken Burger',
          category: 'Burgers',
          description: 'Crispy fried chicken coated in spiced chili oil with crisp slaw on brioche.',
          price: 195,
          isVeg: false,
          isBestseller: true,
          tags: ['crispy', 'chicken', 'burger', 'spicy'],
        },
        {
          slug: 'gs-3',
          name: 'Masala Crinkle Fries',
          category: 'Sides',
          description: 'Golden crinkle-cut fries tossed in house chaat & peri-peri dust.',
          price: 99,
          isVeg: true,
          isBestseller: false,
          tags: ['spicy', 'fries', 'budget'],
        },
        {
          slug: 'gs-4',
          name: 'Classic Thick Cold Coffee',
          category: 'Beverages',
          description: 'Creamy campus-favourite blended cold coffee with dark cocoa dusting.',
          price: 99,
          isVeg: true,
          isBestseller: false,
          tags: ['cold', 'coffee', 'budget'],
        },
      ],
    },
    {
      slug: 'urban-patty',
      name: 'Urban Patty Co.',
      cuisine: 'Smash Burgers, Fries, Combos',
      primaryCategory: 'Burgers',
      image: IMAGE_ASSETS.burgers,
      rating: 4.4,
      ratingCount: '1.5K+',
      deliveryMinutes: 27,
      priceForOne: 175,
      distanceKm: 1.9,
      offerHeadline: 'Flat ₹45 off on orders above ₹160 in squads',
      campusDemandLabel: DemandLevel.HIGH,
      activeMatchingStudents: 4,
      groupSavingsAvg: 62,
      isBudgetFriendly: true,
      menu: [
        {
          slug: 'up-1',
          name: 'Ultimate Cheese Burst Patty',
          category: 'Burgers',
          description: 'Molten cheese-stuffed crispy patty, crisp greens, tomato, and garlic mayo.',
          price: 165,
          isVeg: true,
          isBestseller: true,
          tags: ['cheesy', 'burger', 'budget'],
        },
        {
          slug: 'up-2',
          name: 'Crunchy Herb Chicken Burger',
          category: 'Burgers',
          description: 'Herb-crusted chicken fillet with tangy house slaw and toasted butter bun.',
          price: 185,
          isVeg: false,
          isBestseller: false,
          tags: ['crispy', 'chicken', 'burger'],
        },
        {
          slug: 'up-3',
          name: 'Cajun Spice Fries',
          category: 'Sides',
          description: 'Crunchy Cajun-seasoned fries served with jalapeño cheese dip.',
          price: 105,
          isVeg: true,
          isBestseller: false,
          tags: ['spicy', 'fries'],
        },
      ],
    },
    {
      slug: 'crunch-box',
      name: 'Crunch Box Kitchen',
      cuisine: 'Burgers, Loaded Boxes, Sides',
      primaryCategory: 'Burgers',
      image: IMAGE_ASSETS.rolls,
      rating: 4.3,
      ratingCount: '980+',
      deliveryMinutes: 22,
      priceForOne: 150,
      distanceKm: 1.2,
      offerHeadline: 'Zero delivery fee on 3+ hostel mates',
      campusDemandLabel: DemandLevel.HIGH,
      activeMatchingStudents: 5,
      groupSavingsAvg: 58,
      isBudgetFriendly: true,
      menu: [
        {
          slug: 'cb-1',
          name: 'Crispy Aloo & Cheese Stack',
          category: 'Burgers',
          description: 'Student favourite double-decker aloo crisp burger with cheese and mint mayo.',
          price: 139,
          isVeg: true,
          isBestseller: true,
          tags: ['budget', 'crispy', 'burger'],
        },
        {
          slug: 'cb-2',
          name: 'Zesty Chicken Fillet Burger',
          category: 'Burgers',
          description: 'Golden battered chicken breast patty with pepper mayo and crisp lettuce.',
          price: 175,
          isVeg: false,
          isBestseller: false,
          tags: ['crispy', 'chicken', 'burger'],
        },
        {
          slug: 'cb-3',
          name: 'Cheesy Peri Fries Bowl',
          category: 'Sides',
          description: 'Generous shareable bowl of peri-peri fries topped with warm cheese sauce.',
          price: 110,
          isVeg: true,
          isBestseller: false,
          tags: ['fries', 'cheesy', 'budget'],
        },
      ],
    },
    {
      slug: 'nizam-biryani',
      name: 'Nizam Dum Biryani',
      cuisine: 'Hyderabadi Biryani, Kebabs',
      primaryCategory: 'Biryani',
      image: IMAGE_ASSETS.biryani,
      rating: 4.6,
      ratingCount: '4.2K+',
      deliveryMinutes: 30,
      priceForOne: 210,
      distanceKm: 2.4,
      offerHeadline: '25% squad discount on Handi combos',
      campusDemandLabel: DemandLevel.VERY_HIGH,
      activeMatchingStudents: 7,
      groupSavingsAvg: 85,
      isBudgetFriendly: false,
      menu: [
        {
          slug: 'nb-1',
          name: 'Hyderabadi Chicken Dum Biryani',
          category: 'Biryani',
          description: 'Slow-cooked saffron basmati layered with spiced chicken, served with mirchi salan & raita.',
          price: 229,
          isVeg: false,
          isBestseller: true,
          tags: ['biryani', 'chicken', 'filling'],
        },
        {
          slug: 'nb-2',
          name: 'Smoky Subz Paneer Biryani',
          category: 'Biryani',
          description: 'Charred paneer tikka and roasted vegetables sealed under fragrant dum rice.',
          price: 199,
          isVeg: true,
          isBestseller: true,
          tags: ['biryani', 'paneer', 'filling'],
        },
        {
          slug: 'nb-3',
          name: 'Double Masala Egg Biryani',
          category: 'Biryani',
          description: 'Two roasted masala eggs nestled in caramelized onion saffron rice.',
          price: 169,
          isVeg: false,
          isBestseller: false,
          tags: ['biryani', 'budget'],
        },
      ],
    },
    {
      slug: 'oven-craft',
      name: 'Oven Craft Pizza',
      cuisine: 'Artisan Pizza, Garlic Bread',
      primaryCategory: 'Pizza',
      image: IMAGE_ASSETS.pizza,
      rating: 4.5,
      ratingCount: '2.9K+',
      deliveryMinutes: 28,
      priceForOne: 220,
      distanceKm: 2.0,
      offerHeadline: 'Split 10" pizzas & save ₹90/head',
      campusDemandLabel: DemandLevel.HIGH,
      activeMatchingStudents: 5,
      groupSavingsAvg: 92,
      isBudgetFriendly: false,
      menu: [
        {
          slug: 'oc-1',
          name: 'Charred Paneer Tikka Pizza (10")',
          category: 'Pizza',
          description: 'Hand-stretched sourdough crust, smoky paneer cubes, sweet corn, red paprika, fresh basil.',
          price: 259,
          isVeg: true,
          isBestseller: true,
          tags: ['pizza', 'paneer', 'shareable'],
        },
        {
          slug: 'oc-2',
          name: 'Classic Margherita Burst (10")',
          category: 'Pizza',
          description: 'San Marzano style tomato sauce, mozzarella fior di latte, oregano, and basil oil.',
          price: 209,
          isVeg: true,
          isBestseller: false,
          tags: ['pizza', 'cheesy', 'budget'],
        },
        {
          slug: 'oc-3',
          name: 'Peri-Peri Garlic Breadsticks',
          category: 'Sides',
          description: 'Warm baked pull-apart garlic bread topped with mozzarella and chili flakes.',
          price: 129,
          isVeg: true,
          isBestseller: false,
          tags: ['sides', 'cheesy', 'budget'],
        },
      ],
    },
    {
      slug: 'kathi-nation',
      name: 'Kathi Nation Rolls',
      cuisine: 'Rolls, North Indian Bowls',
      primaryCategory: 'Rolls',
      image: IMAGE_ASSETS.rolls,
      rating: 4.4,
      ratingCount: '1.9K+',
      deliveryMinutes: 21,
      priceForOne: 145,
      distanceKm: 1.1,
      offerHeadline: 'Free delivery on late-night drops',
      campusDemandLabel: DemandLevel.HIGH,
      activeMatchingStudents: 6,
      groupSavingsAvg: 52,
      isBudgetFriendly: true,
      menu: [
        {
          slug: 'kn-1',
          name: 'Double Paneer Tikka Roll',
          category: 'Rolls',
          description: 'Flaky laccha paratha loaded with smoky paneer tikka, pickled onions, and mint chutney.',
          price: 149,
          isVeg: true,
          isBestseller: true,
          tags: ['rolls', 'paneer', 'budget'],
        },
        {
          slug: 'kn-2',
          name: 'Achari Chicken Kathi Roll',
          category: 'Rolls',
          description: 'Tender spiced chicken wrapped in crisp egg-brushed paratha with tangy onion slaw.',
          price: 165,
          isVeg: false,
          isBestseller: true,
          tags: ['rolls', 'chicken', 'spicy'],
        },
        {
          slug: 'kn-3',
          name: 'Masala Lemonade Cooler',
          category: 'Beverages',
          description: 'Refreshing chilled nimbu soda spiced with roasted cumin and fresh mint.',
          price: 69,
          isVeg: true,
          isBestseller: false,
          tags: ['cold', 'budget'],
        },
      ],
    },
  ];

  const restaurants: Record<string, { id: string; slug: string }> = {};
  const restaurantCoords: Record<string, [number, number]> = {
    'momo-junction': [23.2552, 77.4921],
    'burger-house': [23.2581, 77.4884],
    'grill-shack': [23.2548, 77.4935],
    'urban-patty': [23.2564, 77.4910],
    'crunch-box': [23.2525, 77.4962],
    'nizam-biryani': [23.2610, 77.4860],
    'oven-craft': [23.2572, 77.4898],
    'kathi-nation': [23.2519, 77.4974],
  };
  for (const r of restaurantsData) {
    const { menu, ...restFields } = r;
    const [latitude, longitude] = restaurantCoords[restFields.slug] ?? [23.255, 77.495];
    const rec = await prisma.restaurant.upsert({
      where: { slug: restFields.slug },
      update: { ...restFields, latitude, longitude },
      create: { ...restFields, latitude, longitude },
    });
    await syncRestaurantLocation(rec.id, latitude, longitude);
    restaurants[restFields.slug] = rec;

    for (const item of menu) {
      await prisma.menuItem.upsert({
        where: { slug: item.slug },
        update: { ...item, restaurantId: rec.id },
        create: { ...item, restaurantId: rec.id },
      });
    }
  }

  // 3. Demo Users
  const passwordHash = await bcrypt.hash('password123', 10);
  const demoUsers = [
    {
      email: 'nikita.p@oistcampus.edu.in',
      name: 'Nikita Pandey',
      campusSlug: 'oist-hostel-a',
      hostel: 'Hostel A · Room 312',
      year: '3rd Year · B.Tech CSE',
      preferredBudget: 220,
      favoriteCategories: ['Momos', 'Burgers', 'Rolls'],
      totalSaved: 642,
      ordersCompleted: 11,
    },
    {
      email: 'aarav.v@oistcampus.edu.in',
      name: 'Aarav Verma',
      campusSlug: 'oist-hostel-a',
      hostel: 'Hostel A · Room 204',
      year: '2nd Year · B.Tech ECE',
      preferredBudget: 200,
      favoriteCategories: ['Momos', 'Burgers'],
      totalSaved: 320,
      ordersCompleted: 6,
    },
    {
      email: 'riya.t@oistcampus.edu.in',
      name: 'Riya Tiwari',
      campusSlug: 'oist-hostel-a',
      hostel: 'Hostel A · Room 118',
      year: '3rd Year · B.Tech IT',
      preferredBudget: 210,
      favoriteCategories: ['Momos', 'Pizza'],
      totalSaved: 410,
      ordersCompleted: 8,
    },
    {
      email: 'karan.m@oistcampus.edu.in',
      name: 'Karan Mehta',
      campusSlug: 'oist-hostel-a',
      hostel: 'Hostel A · Room 309',
      year: '1st Year · B.Tech CSE',
      preferredBudget: 190,
      favoriteCategories: ['Momos', 'Biryani'],
      totalSaved: 180,
      ordersCompleted: 3,
    },
    {
      email: 'siddharth.j@oistcampus.edu.in',
      name: 'Siddharth Joshi',
      campusSlug: 'oist-hostel-a',
      hostel: 'Hostel A · Room 402',
      year: '4th Year · B.Tech ME',
      preferredBudget: 250,
      favoriteCategories: ['Burgers'],
      totalSaved: 510,
      ordersCompleted: 9,
    },
    {
      email: 'neha.r@oistcampus.edu.in',
      name: 'Neha Rajput',
      campusSlug: 'oist-hostel-a',
      hostel: 'Hostel A · Room 112',
      year: '2nd Year · B.Tech CSE',
      preferredBudget: 230,
      favoriteCategories: ['Burgers', 'Rolls'],
      totalSaved: 260,
      ordersCompleted: 5,
    },
    {
      email: 'dev.p@oistcampus.edu.in',
      name: 'Dev Patel',
      campusSlug: 'oist-hostel-a',
      hostel: 'Hostel A · Room 215',
      year: '3rd Year · B.Tech CSE',
      preferredBudget: 240,
      favoriteCategories: ['Burgers'],
      totalSaved: 195,
      ordersCompleted: 4,
    },
    {
      email: 'kabir.m@oistcampus.edu.in',
      name: 'Kabir Malhotra',
      campusSlug: 'oist-hostel-b',
      hostel: 'Hostel B · Room 407',
      year: '2nd Year · B.Tech CSE',
      preferredBudget: 180,
      favoriteCategories: ['Rolls'],
      totalSaved: 140,
      ordersCompleted: 2,
    },
  ];

  const users: Record<string, { id: string; email: string }> = {};
  for (const u of demoUsers) {
    const { campusSlug, ...userFields } = u;
    const rec = await prisma.user.upsert({
      where: { email: userFields.email },
      update: {
        ...userFields,
        campusId: campuses[campusSlug].id,
        onboardingCompleted: true,
        onboardingCompletedAt: new Date(),
      },
      create: {
        ...userFields,
        passwordHash,
        campusId: campuses[campusSlug].id,
        onboardingCompleted: true,
        onboardingCompletedAt: new Date(),
      },
    });
    users[userFields.email] = rec;
  }

  // 4. Initial Matching Sessions
  const now = Date.now();
  const sessionsData = [
    {
      slug: 'drop-momo-night',
      title: 'Momo Night – Hostel A',
      restaurantSlug: 'momo-junction',
      campusSlug: 'oist-hostel-a',
      creatorEmail: 'aarav.v@oistcampus.edu.in',
      requiredParticipants: 4,
      status: SessionStatus.ALMOST_THERE,
      expiresAt: new Date(now + 180 * 1000),
      initialSeconds: 300,
      benefitLabel: '₹0 delivery + 20% off',
      deliveryFeeSolo: 49,
      deliveryFeeGroup: 0,
      groupDiscountPercent: 20,
      budgetCap: 200,
      minCartValue: 120,
      note: 'One more foodie and you are in!',
      participants: [
        { email: 'aarav.v@oistcampus.edu.in', orderSummary: 'Tandoori Paneer Momos (8 pcs)', itemTotal: 159 },
        { email: 'riya.t@oistcampus.edu.in', orderSummary: 'Schezwan Cheese Momos (6 pcs)', itemTotal: 179 },
        { email: 'karan.m@oistcampus.edu.in', orderSummary: 'Kurkure Chicken Momos (6 pcs)', itemTotal: 169 },
      ],
    },
    {
      slug: 'drop-burger-evening',
      title: 'Evening Burger Drop',
      restaurantSlug: 'burger-house',
      campusSlug: 'oist-hostel-a',
      creatorEmail: 'siddharth.j@oistcampus.edu.in',
      requiredParticipants: 4,
      status: SessionStatus.ALMOST_THERE,
      expiresAt: new Date(now + 180 * 1000),
      initialSeconds: 300,
      benefitLabel: 'Free fries + ₹37 delivery saved',
      deliveryFeeSolo: 49,
      deliveryFeeGroup: 12,
      groupDiscountPercent: 15,
      budgetCap: 250,
      minCartValue: 150,
      note: 'One more foodie and we are locked in.',
      participants: [
        { email: 'siddharth.j@oistcampus.edu.in', orderSummary: 'Classic Chicken Crunch Burger', itemTotal: 199 },
        { email: 'neha.r@oistcampus.edu.in', orderSummary: 'Crispy Double Cheese Burger', itemTotal: 179 },
        { email: 'dev.p@oistcampus.edu.in', orderSummary: 'Peri-Peri Loaded Fries + Cold Coffee', itemTotal: 228 },
      ],
    },
    {
      slug: 'drop-grill-shack',
      title: 'Late Study Burger Run',
      restaurantSlug: 'grill-shack',
      campusSlug: 'oist-hostel-a',
      creatorEmail: 'aarav.v@oistcampus.edu.in',
      requiredParticipants: 4,
      status: SessionStatus.MATCHING_LIVE,
      expiresAt: new Date(now + 265 * 1000),
      initialSeconds: 360,
      benefitLabel: '15% off + ₹12 split delivery',
      deliveryFeeSolo: 49,
      deliveryFeeGroup: 12,
      groupDiscountPercent: 15,
      budgetCap: 200,
      minCartValue: 140,
      note: 'Fresh burgers straight to the study hall gate.',
      participants: [
        { email: 'aarav.v@oistcampus.edu.in', orderSummary: 'Smoked Double Cheddar Burger', itemTotal: 169 },
        { email: 'neha.r@oistcampus.edu.in', orderSummary: 'Nashville Hot Chicken Burger', itemTotal: 195 },
      ],
    },
    {
      slug: 'drop-rolls-midnight',
      title: 'Hostel B Roll Raid',
      restaurantSlug: 'kathi-nation',
      campusSlug: 'oist-hostel-b',
      creatorEmail: 'kabir.m@oistcampus.edu.in',
      requiredParticipants: 4,
      status: SessionStatus.MATCHING_FAILED,
      expiresAt: new Date(now - 60 * 1000),
      initialSeconds: 240,
      benefitLabel: '₹0 delivery on 4 rolls',
      deliveryFeeSolo: 42,
      deliveryFeeGroup: 0,
      groupDiscountPercent: 15,
      budgetCap: 180,
      minCartValue: 120,
      note: 'Timer expired — Rescue plan ready so nobody stays hungry.',
      participants: [
        { email: 'kabir.m@oistcampus.edu.in', orderSummary: 'Double Paneer Tikka Roll', itemTotal: 149 },
      ],
    },
  ];

  for (const s of sessionsData) {
    const existing = await prisma.matchingSession.findUnique({ where: { slug: s.slug } });
    if (!existing) {
      const created = await prisma.matchingSession.create({
        data: {
          slug: s.slug,
          title: s.title,
          restaurantId: restaurants[s.restaurantSlug].id,
          campusId: campuses[s.campusSlug].id,
          hostelZone: campuses[s.campusSlug].zone,
          creatorId: users[s.creatorEmail].id,
          requiredParticipants: s.requiredParticipants,
          currentParticipants: s.participants.length,
          status: s.status,
          expiresAt: s.expiresAt,
          initialSeconds: s.initialSeconds,
          benefitLabel: s.benefitLabel,
          deliveryFeeSolo: s.deliveryFeeSolo,
          deliveryFeeGroup: s.deliveryFeeGroup,
          groupDiscountPercent: s.groupDiscountPercent,
          budgetCap: s.budgetCap,
          minCartValue: s.minCartValue,
          latitude: campuses[s.campusSlug].latitude,
          longitude: campuses[s.campusSlug].longitude,
          note: s.note,
        },
      });
      await syncSessionLocation(
        created.id,
        campuses[s.campusSlug].latitude,
        campuses[s.campusSlug].longitude
      );

      for (const p of s.participants) {
        await prisma.groupParticipant.create({
          data: {
            sessionId: created.id,
            userId: users[p.email].id,
            status: ParticipantStatus.JOINED,
            orderSummary: p.orderSummary,
            itemTotal: p.itemTotal,
          },
        });
      }
    }
  }

  // 5. Give Nikita a default cart for Burger House if she doesn't have one
  const nikita = users['nikita.p@oistcampus.edu.in'];
  const existingNikitaCart = await prisma.cart.findUnique({ where: { userId: nikita.id } });
  if (!existingNikitaCart) {
    const bh = restaurants['burger-house'];
    const bh1 = await prisma.menuItem.findUnique({ where: { slug: 'bh-1' } });
    const bh3 = await prisma.menuItem.findUnique({ where: { slug: 'bh-3' } });
    if (bh1 && bh3) {
      await prisma.cart.create({
        data: {
          userId: nikita.id,
          restaurantId: bh.id,
          items: {
            create: [
              { menuItemId: bh1.id, quantity: 1, unitPrice: bh1.price },
              { menuItemId: bh3.id, quantity: 1, unitPrice: bh3.price },
            ],
          },
        },
      });
    }
  }

  console.log('✅ Swiggy SmartMatch database seeded successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
