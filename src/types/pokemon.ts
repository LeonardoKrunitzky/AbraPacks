export type AppLanguage = 'pt' | 'en' | 'ja';

export type RarityTier =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'holo'
  | 'ultra'
  | 'illustration'
  | 'secret';

export type FoilVariant = 'normal' | 'reverse' | 'holo' | 'ultra' | 'illustration' | 'secret';

export interface ExchangeRates {
  usdToBrl: number;
  eurToBrl: number;
  date: string;
  source: 'frankfurter-v2' | 'fallback';
}

export interface CardPriceInfo {
  originalAmount: number;
  originalCurrency: 'USD' | 'EUR';
  source: 'tcgplayer' | 'cardmarket';
  variantUsed: string;
  updatedAt?: string;
}

export interface SetTheme {
  id: string;
  accent: string;
  secondary: string;
  glow: string;
  packBg: string;
  tagline: string;
}

export interface ExpansionSummary {
  id: string;
  name: string;
  logo?: string;
  symbol?: string;
  totalCards: number;
  officialCards: number;
  releaseDate?: string;
  releaseYear: number;
  serieName?: string;
  featured?: boolean;
  availableLangs: AppLanguage[];
  primaryLang: AppLanguage;
  theme: SetTheme;
}

export interface CardAttack {
  cost?: string[];
  name: string;
  effect?: string;
  damage?: string | number;
}

export interface CardAbility {
  type: string;
  name: string;
  effect: string;
}

export interface PulledCard {
  instanceId: string;
  id: string;
  localId: string;
  name: string;
  image: string;
  rarity: string;
  rarityTier: RarityTier;
  foil: FoilVariant;
  isHit: boolean;
  isNew?: boolean;
  slotIndex: number;
  setId: string;
  setName: string;
  setSymbol?: string;
  setLogo?: string;
  setTotalCards?: number;
  cardLang: AppLanguage;
  price?: CardPriceInfo | null;
  category?: string;
  hp?: number;
  types?: string[];
  stage?: string;
  illustrator?: string;
  description?: string;
  attacks?: CardAttack[];
  abilities?: CardAbility[];
  weaknesses?: Array<{ type: string; value?: string }>;
  resistances?: Array<{ type: string; value?: string }>;
  retreat?: number;
}

export interface CollectionEntry {
  key: string; // `${id}:${foil}`
  card: PulledCard;
  count: number;
  firstPulledAt: number;
  lastPulledAt: number;
}

export interface CollectionStats {
  packsOpened: number;
  totalCards: number;
  uniqueCards: number;
  hitsCount: number;
  secretCount: number;
  godPacks: number;
  totalValueBrl: number;
  uniqueValueBrl: number;
  pricedCardsCount: number;
}
