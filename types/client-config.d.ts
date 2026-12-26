export type CurrencyCode = "GBP" | "DKK" | "USD";
export type SurfaceMode = "titanium" | "obsidian";

export interface NavLinkItem {
  label: string;
  href: string;
}

export interface PackSizeOption {
  label: string;
  multiplier: number;
}

export interface ProductVariant {
  size: string;
  price: number;
}

export interface CatalogProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  img: string;
  note: string;
  origin: string;
  url: string;
  externalUseOnly: boolean;
}

export interface FeaturedProduct {
  id: string;
  name: string;
  cat: string;
  price: number;
  perCup: number;
  externalUseOnly: boolean;
  variants: ProductVariant[];
  blurb: string;
  img: string;
}

export interface AlchemistItem {
  id: string;
  name: string;
  price: number;
  servings: number;
  perCup: number;
  rgb: [number, number, number];
  powder: string;
  scores: [number, number, number];
  note: string;
  img: string;
  externalUseOnly: boolean;
}

export interface SimpleProductItem {
  id: string;
  name: string;
  price: number;
  img: string;
  externalUseOnly: boolean;
}

export interface ScrollStoryChapter {
  at: number;
  eyebrow: string;
  num: string;
  title: string;
  body: string;
  img: string;
  productName: string;
  productSub: string;
  externalUseOnly: boolean;
}

export interface SeasonEventConfig {
  id: string;
  month: string;
  short: string;
  title: string;
  sub: string;
  hint: string;
  cta: string;
  toastOnOpen: string;
  toastOnClose: string;
}

export interface RegionConfig {
  id: string;
  name: string;
  short: string;
  nx: number;
  ny: number;
  rx: number;
  ry: number;
}

export interface Stage3DModelConfig {
  key: "rainbow" | "tower" | "jar";
  tabLabel: string;
  brand: string;
  spec: string;
  title: string;
  note: string;
  price: number;
  currency: CurrencyCode;
  material: string;
  layeredLabel: string;
  externalUseOnly: boolean;
  palette?: string[];
}

export interface CommercialOfferConfig {
  enabled: boolean;
  eyebrow: string;
  headline: string;
  introFeeText: string;
  termsText: string;
  legalMarker: "PROPOSED, requires UK solicitor review";
  dataMarker: "EXAMPLE DATA";
  selfServeCtaLabel: string;
  selfServeCtaHref: string;
  complianceNote: string;
}

export interface ClientConfig {
  schemaVersion: string;
  configId: string;
  isExampleData: boolean;
  dataLabel: string;
  brand: {
    name: string;
    shortName: string;
    domain: string;
    storeUrl: string;
    tagline: string;
    announcement: string;
    categoryPlural: string;
    hubKicker: string;
    hubTitle: string;
    hubDescription: string;
    hubBadge: string;
    hubThumb: string;
  };
  theme: {
    shopAccent: string;
    ctaGold: "#C9A96E";
    defaultSurface: SurfaceMode;
    darkSurface: "#0D0E10";
    darkRaised: "#14161A";
    lightSurface: "#F4F5F7";
    lightRaised: "#FFFFFF";
  };
  locale: {
    language: "en-GB";
    currency: CurrencyCode;
    freeDeliveryThreshold: number;
    countryName: string;
    regionCode: string;
  };
  nav: NavLinkItem[];
  catalog: {
    sourceUrl: string;
    defaultPackLabel: string;
    packSizes: PackSizeOption[];
    categoriesOrder: string[];
  };
  storefront: {
    eyebrow: string;
    headline: string;
    lead: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
    collectionHeading: string;
    featuredProducts: FeaturedProduct[];
  };
  orbit: {
    eyebrow: string;
    allLabel: string;
    searchPlaceholder: string;
    footerNote: string;
  };
  stream: {
    eyebrow: string;
    headline: string;
    lead: string;
    gridHeading: string;
    footerNote: string;
  };
  scrollStory: {
    subtitle: string;
    bundleTitle: string;
    bundlePrice: number;
    perServingPrice: number;
    perServingUnit: string;
    spoonImg: string;
    stageFrames: Array<{ src: string; alt: string }>;
    actorImages: Array<{ id: string; src: string; alt: string }>;
    chapters: ScrollStoryChapter[];
  };
  alchemist: {
    kicker: string;
    title: string;
    emptyLabel: string;
    benchmarkLabel: string;
    benchmarkPrice: number;
    unitLabel: string;
    annualServings: number;
    maxIngredients: number;
    meters: [string, string, string];
    defaultSelectedIds: string[];
    presets: Array<{ requireIds: string[]; title: string }>;
    fallbackTitles: [string, string, string];
    items: AlchemistItem[];
  };
  seasons: {
    kicker: string;
    title: string;
    stageBg: string;
    props: {
      egg: string;
      vault: string;
      star: string;
      lotus: string;
      balloon: string;
      cauldron: string;
    };
    products: SimpleProductItem[];
    events: SeasonEventConfig[];
  };
  regionalDrop: {
    editionLabel: string;
    mapImg: string;
    santaImg: string;
    bowImg: string;
    batteryImg: string;
    initialDeliveredCount: number;
    regions: RegionConfig[];
    products: SimpleProductItem[];
    modes: {
      xmas: { label: string; badgeKicker: string; hint: string; cta: string };
      val: { label: string; badgeKicker: string; badgeSub: string; hint: string; cta: string };
      ny: { label: string; badgeKicker: string; hint: string; cta: string };
    };
  };
  stage3d: {
    kicker: string;
    title: string;
    models: Stage3DModelConfig[];
  };
  ideas100: {
    kicker: string;
    title: string;
    searchPlaceholder: string;
    stageBg: string;
    props: { egg: string; vault: string; lotus: string };
    tokens: {
      BRAND: string;
      DOMAIN: string;
      CATEGORY_PLURAL: string;
      CURRENCY: string;
      SKU_1: string;
      SKU_2: string;
      SKU_3: string;
      SKU_4: string;
      SKU_5: string;
      SKU_6: string;
    };
    products: SimpleProductItem[];
    defaultShortlist: number[];
  };
  simsWorld?: SimsWorldConfig;
  commercialOffer: CommercialOfferConfig;
}

export interface SimsWorldPackTier {
  id: string;
  label: string;
  weightLabel: string;
  caseMultiplier: number;
  tradeDiscountPct: number;
  venueMarkupPct: number;
  servingsPerCase: number;
}

export interface SimsWorldStation {
  id: string;
  code: string;
  label: string;
  subtitle: string;
  zone: "A" | "B";
  accent: string;
  categories: string[];
  x: number;
  y: number;
  counterType: "hero-bar" | "back-shelf" | "prep-island" | "impulse-wall" | "zone-b-bay";
}

export interface SimsWorldPendingExternalSku {
  id: string;
  name: string;
  category: string;
  price: number;
  packLabel: string;
  note: string;
  externalUseOnly: true;
  cutoutPending: true;
  complianceLabel: "EXTERNAL USE ONLY - NOT A FOOD";
  stockStatus: "in-stock" | "out-of-stock";
}

export interface SimsWorldVenue {
  id: string;
  code: string;
  shortLabel: string;
  title: string;
  kicker: string;
  summary: string;
  avgMonthlyCovers: number;
  defaultCadence: "weekly" | "fortnightly" | "monthly";
  defaultPackTierId: string;
  hasZoneB: boolean;
  allergenNotice: string;
  euAdvisorNote: string;
  stations: SimsWorldStation[];
  pendingExternalSkus?: SimsWorldPendingExternalSku[];
}

export interface SimsWorldConfig {
  eyebrow: string;
  title: string;
  subtitle: string;
  defaultSurface: SurfaceMode;
  vatRatePct: number;
  packTiers: SimsWorldPackTier[];
  venues: SimsWorldVenue[];
}

