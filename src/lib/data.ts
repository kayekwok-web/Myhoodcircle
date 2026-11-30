import { defaultRecurrenceEndDate } from "@/lib/recurrence";
import type { Activity, Category, Coupon, Organisation } from "@/lib/types";

export const categories: Category[] = [
  { id: "cat-sport", name: "Sports & games", slug: "sports-games" },
  { id: "cat-music", name: "Music & performance", slug: "music-performance" },
  { id: "cat-arts", name: "Arts & crafts", slug: "arts-crafts" },
  { id: "cat-markets", name: "Markets & festivals", slug: "markets-festivals" },
  { id: "cat-family", name: "Kids & family", slug: "kids-family" },
  { id: "cat-nature", name: "Walks & outdoors", slug: "walks-outdoors" },
  { id: "cat-community", name: "Community & volunteering", slug: "community-volunteering" },
  { id: "cat-food", name: "Food & drink", slug: "food-drink" },
  { id: "cat-education", name: "Workshops & learning", slug: "workshops-learning" },
  { id: "cat-other", name: "Other", slug: "other" },
];

export const organisations: Organisation[] = [
  {
    id: "org-cromer",
    name: "Cromer Carnival Committee",
    email: "info@cromercarnival.example",
  },
  {
    id: "org-greening",
    name: "Greening Wymondham",
    email: "hello@greeningwymondham.example",
  },
  {
    id: "org-artclub",
    name: "Wymondham Community Arts",
    email: "arts@wymondham.example",
  },
  {
    id: "org-football",
    name: "Norfolk Junior Football",
    email: "coach@njf.example",
  },
];

function iso(dayOffset: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export const activities: Activity[] = [
  {
    id: "act-cromer-carnival",
    slug: "cromer-carnival",
    name: "Cromer Carnival",
    organisationId: "org-cromer",
    organisationName: "Cromer Carnival Committee",
    categoryIds: ["cat-community", "cat-family", "cat-music"],
    keywords: [
      "Parade",
      "Live Band",
      "Food Stalls",
      "Face Painting",
      "Bouncy Castle",
    ],
    tags: ["family", "outdoor", "parking", "pushchair", "dogs_welcome"],
    ageMin: 0,
    ageMax: 99,
    ageRules: [
      { kind: "free", minAge: 0, maxAge: 99, note: "Street programme free" },
    ],
    places: [
      {
        id: "p-main",
        name: "Main Entrance",
        type: "entrance",
        lat: 52.9314,
        lng: 1.3018,
        address: "Cromer Pier approach",
        postcode: "NR27 9HE",
        primary: true,
      },
      {
        id: "p-park-a",
        name: "Car Park A",
        type: "parking",
        lat: 52.9298,
        lng: 1.2989,
        note: "Closest to town centre",
      },
      {
        id: "p-park-b",
        name: "Car Park B",
        type: "parking",
        lat: 52.9289,
        lng: 1.3052,
      },
      {
        id: "p-overflow",
        name: "Event Overflow Car Park",
        type: "parking",
        lat: 52.9265,
        lng: 1.295,
        note: "Shuttle connects to Main Entrance",
      },
      {
        id: "p-shuttle",
        name: "Shuttle Bus Pick-up",
        type: "shuttle",
        lat: 52.9268,
        lng: 1.2954,
        time: "Every 15 minutes",
      },
      {
        id: "p-parade-start",
        name: "Parade Start",
        type: "parade_start",
        lat: 52.9301,
        lng: 1.2958,
        time: "2:00 pm",
      },
      {
        id: "p-parade-finish",
        name: "Parade Finish",
        type: "parade_finish",
        lat: 52.9316,
        lng: 1.3012,
        time: "Approx 3:15 pm",
      },
      {
        id: "p-toilets",
        name: "Public Toilets",
        type: "toilet",
        lat: 52.931,
        lng: 1.3005,
      },
      {
        id: "p-meet",
        name: "Meeting Point",
        type: "meeting",
        lat: 52.9312,
        lng: 1.3014,
        note: "Beside the pier gates",
      },
    ],
    links: [
      {
        id: "l1",
        type: "event_website",
        url: "https://example.com/cromer-carnival",
      },
      {
        id: "l2",
        type: "event_map",
        url: "https://example.com/cromer-carnival/map",
      },
      {
        id: "l3",
        type: "more_info",
        label: "Accessibility notes",
        url: "https://example.com/cromer-carnival/access",
      },
    ],
    occurrences: [
      {
        id: "occ-carnival",
        startsAt: iso(3, 10, 0),
        endsAt: iso(3, 17, 0),
      },
    ],
    published: true,
    status: "published",
  },
  {
    id: "act-tree-trail",
    couponId: "cpn-3",
    slug: "greening-wymondham-tree-trail",
    name: "Greening Wymondham Tree Trail",
    organisationId: "org-greening",
    organisationName: "Greening Wymondham",
    categoryIds: ["cat-nature", "cat-family", "cat-education"],
    keywords: ["Tree Trail", "Alder", "Oak", "Walking"],
    tags: ["family", "outdoor", "free", "walking_independently", "dogs_welcome"],
    suitableForText: "Self-guided — follow organiser map for suggested order",
    ageMin: 0,
    ageMax: 99,
    ageRules: [{ kind: "free", minAge: 0, maxAge: 99 }],
    places: [
      {
        id: "t1",
        name: "Alder",
        type: "trail",
        lat: 52.5718,
        lng: 1.1139,
        address: "QE Memorial Garden",
        postcode: "NR18 0PH",
        primary: true,
      },
      {
        id: "t2",
        name: "Oak",
        type: "trail",
        lat: 52.5724,
        lng: 1.1162,
        address: "Market Place green",
      },
      {
        id: "t3",
        name: "Beech",
        type: "trail",
        lat: 52.5699,
        lng: 1.1181,
        address: "Abbey precinct",
      },
      {
        id: "t4",
        name: "Birch",
        type: "trail",
        lat: 52.5688,
        lng: 1.1124,
        address: "Fairland",
      },
      {
        id: "t5",
        name: "Cherry",
        type: "trail",
        lat: 52.5731,
        lng: 1.1195,
        address: "Ketts Park edge",
      },
      {
        id: "t6",
        name: "Rowan",
        type: "trail",
        lat: 52.5705,
        lng: 1.1098,
        address: "Cemetery Road",
      },
      {
        id: "t7",
        name: "Holly",
        type: "trail",
        lat: 52.5742,
        lng: 1.1144,
        address: "Toll's Meadow",
      },
      {
        id: "t8",
        name: "Willow",
        type: "trail",
        lat: 52.5679,
        lng: 1.1202,
        address: "River Tiffey path",
      },
      {
        id: "t9",
        name: "Hawthorn",
        type: "trail",
        lat: 52.5711,
        lng: 1.1218,
        address: "Lizard path",
      },
      {
        id: "t10",
        name: "Pine",
        type: "trail",
        lat: 52.575,
        lng: 1.1112,
        address: "Station Approach",
      },
    ],
    links: [
      {
        id: "lt1",
        type: "event_website",
        url: "https://example.com/greening-wymondham/tree-trail",
      },
      {
        id: "lt2",
        type: "event_map",
        url: "https://example.com/greening-wymondham/tree-trail/map",
      },
    ],
    occurrences: [
      {
        id: "occ-trail",
        startsAt: iso(0, 8, 0),
        endsAt: iso(60, 18, 0),
      },
    ],
    published: true,
    status: "published",
  },
  {
    id: "act-saturday-art",
    slug: "saturday-art-club",
    name: "Saturday Art Club",
    organisationId: "org-artclub",
    organisationName: "Wymondham Community Arts",
    categoryIds: ["cat-arts", "cat-family"],
    keywords: ["Crafts", "Painting", "Storytelling"],
    tags: ["family", "indoor", "quiet"],
    sendAccess: "welcome",
    suitableForText: "Parent must stay",
    ageMin: 3,
    ageMax: 8,
    ageRules: [
      { kind: "not_admitted", minAge: 0, maxAge: 2 },
      { kind: "price", minAge: 3, maxAge: 8, amount: 5, currency: "GBP" },
      { kind: "not_admitted", minAge: 9, maxAge: 99 },
    ],
    places: [
      {
        id: "art-main",
        name: "Community Arts Room",
        type: "entrance",
        lat: 52.5709,
        lng: 1.1148,
        address: "Town Green Centre",
        postcode: "NR18 0AY",
        primary: true,
      },
      {
        id: "art-park",
        name: "Centre Car Park",
        type: "parking",
        lat: 52.5712,
        lng: 1.1155,
      },
    ],
    links: [
      {
        id: "la1",
        type: "event_website",
        url: "https://example.com/wymondham-arts/saturday-club",
      },
      {
        id: "la2",
        type: "booking",
        url: "https://example.com/wymondham-arts/book",
      },
    ],
    recurrence: { kind: "every", interval: 1, unit: "week" },
    recurrenceEndsOn: defaultRecurrenceEndDate(),
    recurrenceExceptions: ["2026-12-25"],
    occurrences: [
      {
        id: "occ-art-1",
        startsAt: iso(getNextSaturdayOffset(), 10, 0),
        endsAt: iso(getNextSaturdayOffset(), 11, 30),
      },
      {
        id: "occ-art-2",
        startsAt: iso(getNextSaturdayOffset() + 7, 10, 0),
        endsAt: iso(getNextSaturdayOffset() + 7, 11, 30),
      },
    ],
    published: true,
    status: "published",
  },
  {
    id: "act-junior-football",
    slug: "junior-football-coaching",
    name: "Junior Football Coaching",
    organisationId: "org-football",
    organisationName: "Norfolk Junior Football",
    categoryIds: ["cat-sport", "cat-family"],
    keywords: ["Football", "Outdoor Coaching"],
    tags: ["family", "outdoor", "walking_independently"],
    suitableForText: "Child must walk independently",
    ageMin: 5,
    ageMax: 10,
    ageRules: [
      { kind: "not_admitted", minAge: 0, maxAge: 4 },
      {
        kind: "price",
        minAge: 5,
        maxAge: 10,
        amount: 8,
        currency: "GBP",
        note: "Per session",
      },
    ],
    places: [
      {
        id: "fb-pitch",
        name: "Ketts Park Pitch 2",
        type: "meeting",
        lat: 52.5738,
        lng: 1.1201,
        address: "Ketts Park",
        postcode: "NR18 0WQ",
        primary: true,
      },
      {
        id: "fb-park",
        name: "Ketts Park Car Park",
        type: "parking",
        lat: 52.5741,
        lng: 1.1192,
      },
      {
        id: "fb-toilet",
        name: "Changing facilities",
        type: "toilet",
        lat: 52.5736,
        lng: 1.1196,
      },
    ],
    links: [
      {
        id: "lf1",
        type: "booking",
        url: "https://example.com/njf/book",
      },
      {
        id: "lf2",
        type: "event_website",
        url: "https://example.com/njf",
      },
    ],
    recurrence: { kind: "every", interval: 1, unit: "week" },
    recurrenceEndsOn: defaultRecurrenceEndDate(),
    occurrences: [
      {
        id: "occ-fb",
        startsAt: iso(getNextSaturdayOffset(), 9, 0),
        endsAt: iso(getNextSaturdayOffset(), 10, 0),
      },
    ],
    published: true,
    status: "published",
  },
  {
    id: "act-senior-walk",
    couponId: "cpn-1",
    slug: "gentle-norfolk-walk",
    name: "Gentle Norfolk Walk",
    organisationId: "org-greening",
    organisationName: "Greening Wymondham",
    categoryIds: ["cat-nature", "cat-community"],
    keywords: ["Walking", "Wildlife"],
    tags: ["outdoor", "free", "quiet"],
    ageSpecial: ["60+", "65+"],
    ageMin: 60,
    ageRules: [{ kind: "free", minAge: 60, maxAge: 99 }],
    places: [
      {
        id: "sw-meet",
        name: "Meeting Point",
        type: "meeting",
        lat: 52.5701,
        lng: 1.1168,
        address: "Market Cross",
        primary: true,
      },
      {
        id: "sw-finish",
        name: "Finish — Café stop",
        type: "other",
        lat: 52.5695,
        lng: 1.1142,
        note: "Optional tea afterwards",
      },
    ],
    links: [
      {
        id: "ls1",
        type: "more_info",
        url: "https://example.com/gentle-walk",
      },
    ],
    recurrence: {
      kind: "nth_weekday",
      nth: "first",
      weekday: "thursday",
    },
    recurrenceEndsOn: defaultRecurrenceEndDate(),
    occurrences: [
      {
        id: "occ-walk",
        startsAt: iso(0, 15, 0),
        endsAt: iso(0, 16, 30),
      },
    ],
    published: true,
    status: "published",
  },
  {
    id: "act-market",
    slug: "wymondham-makers-market",
    name: "Wymondham Makers Market",
    organisationId: "org-artclub",
    organisationName: "Wymondham Community Arts",
    categoryIds: ["cat-markets", "cat-food", "cat-community"],
    keywords: ["Food Stalls", "Crafts", "Live Music"],
    tags: ["family", "outdoor", "free", "pushchair", "dogs_welcome"],
    ageMin: 0,
    ageMax: 99,
    ageRules: [{ kind: "free", minAge: 0, maxAge: 99 }],
    places: [
      {
        id: "m-main",
        name: "Market Place",
        type: "entrance",
        lat: 52.5706,
        lng: 1.1159,
        primary: true,
      },
      {
        id: "m-park",
        name: "Short-stay parking",
        type: "parking",
        lat: 52.5715,
        lng: 1.1172,
      },
    ],
    links: [
      {
        id: "lm1",
        type: "event_website",
        url: "https://example.com/makers-market",
      },
    ],
    recurrence: {
      kind: "nth_weekday",
      nth: "third",
      weekday: "saturday",
    },
    recurrenceEndsOn: defaultRecurrenceEndDate(),
    occurrences: [
      {
        id: "occ-market",
        startsAt: iso(getNextSaturdayOffset() + 14, 9, 0),
        endsAt: iso(getNextSaturdayOffset() + 14, 14, 0),
      },
    ],
    published: true,
    status: "published",
  },
];

export const coupons: Coupon[] = [
  {
    id: "cpn-1",
    slug: "hot-chocolate-for-1",
    organiserSlug: "market-cross-cafe",
    title: "Hot chocolate for £1",
    merchantName: "Market Cross Café",
    offer: "Any size hot chocolate for £1 with MHC coupon",
    validUntil: "2026-12-31",
    distanceMiles: 0.2,
    activityId: "act-senior-walk",
  },
  {
    id: "cpn-3",
    slug: "10-off-trail-maps",
    organiserSlug: "wymondham-heritage",
    title: "10% off trail maps",
    merchantName: "Wymondham Heritage",
    offer: "Show MHC for 10% off printed Tree Trail maps",
    validUntil: "2026-11-30",
    distanceMiles: 0.4,
    activityId: "act-tree-trail",
  },
];

export function getActivityByIdOrSlug(idOrSlug: string): Activity | undefined {
  return activities.find((a) => a.id === idOrSlug || a.slug === idOrSlug);
}

export function activityPath(activity: Activity): string {
  return `/activities/${activity.slug}`;
}

export function categoryName(id: string): string {
  return categories.find((c) => c.id === id)?.name ?? "Other";
}

function getNextSaturdayOffset(): number {
  const day = new Date().getDay();
  return day === 6 ? 0 : (6 - day + 7) % 7 || 7;
}

export function getCouponByIdOrSlug(idOrSlug: string): Coupon | undefined {
  return coupons.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
}

export function couponPath(coupon: Coupon): string {
  return `/coupons/${coupon.slug}`;
}
