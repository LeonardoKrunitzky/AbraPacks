import TCGdex, { Query } from '@tcgdex/sdk';
import type {
  CardModel as SdkCard,
  CardResumeModel as SdkCardResume,
  SetResumeModel as SdkSetResume,
} from '@tcgdex/sdk';
import type {
  AppLanguage,
  CardPriceInfo,
  ExpansionSummary,
  FoilVariant,
  PulledCard,
  RarityTier,
  SetTheme,
} from '../types/pokemon';
import { extractCardPrice, getExchangeRates } from './pricing';

const FEATURED_THEMES: Record<string, SetTheme> = {
  'sv03.5': {
    id: 'sv03.5',
    accent: '#ff4757',
    secondary: '#ffd166',
    glow: 'rgba(255, 71, 87, 0.45)',
    packBg: 'linear-gradient(155deg, #2b0f1b 0%, #7a142c 38%, #c92a42 68%, #260d18 100%)',
    tagline: 'Clássicos de Kanto',
  },
  'sv08.5': {
    id: 'sv08.5',
    accent: '#c084fc',
    secondary: '#38bdf8',
    glow: 'rgba(192, 132, 252, 0.48)',
    packBg: 'linear-gradient(155deg, #1b1035 0%, #5b21b6 38%, #0ea5e9 74%, #1e1138 100%)',
    tagline: 'Cristais Terastal',
  },
  'me01': {
    id: 'me01',
    accent: '#22d3ee',
    secondary: '#f43f5e',
    glow: 'rgba(34, 211, 238, 0.45)',
    packBg: 'linear-gradient(155deg, #0b1c2c 0%, #0e7490 42%, #be123c 78%, #0f172a 100%)',
    tagline: 'Era Megaevolução',
  },
  'me02.5': {
    id: 'me02.5',
    accent: '#f59e0b',
    secondary: '#ec4899',
    glow: 'rgba(245, 158, 11, 0.46)',
    packBg: 'linear-gradient(155deg, #221407 0%, #b45309 40%, #9d174d 78%, #180c14 100%)',
    tagline: 'Heróis Excelsos',
  },
  'swsh12.5': {
    id: 'swsh12.5',
    accent: '#fbbf24',
    secondary: '#818cf8',
    glow: 'rgba(251, 191, 36, 0.45)',
    packBg: 'linear-gradient(155deg, #1c1408 0%, #92400e 38%, #4338ca 75%, #111026 100%)',
    tagline: 'Galeria de Galar',
  },
  'base1': {
    id: 'base1',
    accent: '#facc15',
    secondary: '#3b82f6',
    glow: 'rgba(250, 204, 21, 0.46)',
    packBg: 'linear-gradient(155deg, #1e1805 0%, #a16207 40%, #1d4ed8 76%, #0b1630 100%)',
    tagline: 'Clássico 1999 • EN',
  },
  'SV8a': {
    id: 'SV8a',
    accent: '#e879f9',
    secondary: '#38bdf8',
    glow: 'rgba(232, 121, 249, 0.46)',
    packBg: 'linear-gradient(155deg, #1d0c2e 0%, #86198f 40%, #0284c7 78%, #10162b 100%)',
    tagline: 'Terastal Festival • JP',
  },
  'S12a': {
    id: 'S12a',
    accent: '#fbbf24',
    secondary: '#a855f7',
    glow: 'rgba(251, 191, 36, 0.45)',
    packBg: 'linear-gradient(155deg, #1b1407 0%, #b45309 38%, #6d28d9 78%, #0e0a1f 100%)',
    tagline: 'VSTAR Universe • JP',
  },
  'SV2a': {
    id: 'SV2a',
    accent: '#fb7185',
    secondary: '#fde047',
    glow: 'rgba(251, 113, 133, 0.45)',
    packBg: 'linear-gradient(155deg, #290e19 0%, #be123c 42%, #ca8a04 78%, #1a0b12 100%)',
    tagline: 'Pokémon 151 • JP',
  },
  'SV4a': {
    id: 'SV4a',
    accent: '#2dd4bf',
    secondary: '#f472b6',
    glow: 'rgba(45, 212, 191, 0.44)',
    packBg: 'linear-gradient(155deg, #062120 0%, #0f766e 42%, #be185d 78%, #120b1f 100%)',
    tagline: 'Shiny Treasure ex • JP',
  },
  'sv04.5': {
    id: 'sv04.5',
    accent: '#34d399',
    secondary: '#a78bfa',
    glow: 'rgba(52, 211, 153, 0.45)',
    packBg: 'linear-gradient(155deg, #06211e 0%, #0f766e 40%, #6d28d9 76%, #0c1326 100%)',
    tagline: 'Brilhantes de Paldea',
  },
  'sv03': {
    id: 'sv03',
    accent: '#fb923c',
    secondary: '#ef4444',
    glow: 'rgba(251, 146, 60, 0.46)',
    packBg: 'linear-gradient(155deg, #1f0e08 0%, #9a3412 42%, #dc2626 75%, #1c0b09 100%)',
    tagline: 'Chamas de Obsidiana',
  },
  'sv06': {
    id: 'sv06',
    accent: '#2dd4bf',
    secondary: '#fb7185',
    glow: 'rgba(45, 212, 191, 0.42)',
    packBg: 'linear-gradient(155deg, #0b1f22 0%, #115e59 42%, #be123c 78%, #140f1d 100%)',
    tagline: 'Mistério de Kitakami',
  },
  'swsh7': {
    id: 'swsh7',
    accent: '#38bdf8',
    secondary: '#4ade80',
    glow: 'rgba(56, 189, 248, 0.44)',
    packBg: 'linear-gradient(155deg, #091c2b 0%, #0369a1 42%, #15803d 76%, #0a1924 100%)',
    tagline: 'Dragões dos Céus',
  },
  'sv01': {
    id: 'sv01',
    accent: '#f43f5e',
    secondary: '#8b5cf6',
    glow: 'rgba(244, 63, 94, 0.44)',
    packBg: 'linear-gradient(155deg, #240c1a 0%, #be123c 42%, #6d28d9 78%, #120b24 100%)',
    tagline: 'Início em Paldea',
  },
};

const FEATURED_ORDER = [
  'sv03.5',
  'sv08.5',
  'me01',
  'me02.5',
  'swsh12.5',
  'base1',
  'SV8a',
  'S12a',
  'SV2a',
  'SV4a',
  'sv04.5',
  'sv03',
  'sv06',
  'swsh7',
  'sv01',
];

// Sets that exist as empty stubs in PT on TCGdex and should advertise EN as primary
const KNOWN_EMPTY_PT_SETS = new Set(['base1', 'base2', 'base3', 'base4', 'base5', 'gym1', 'gym2']);

const FALLBACK_PALETTES: Array<Omit<SetTheme, 'id' | 'tagline'>> = [
  {
    accent: '#60a5fa',
    secondary: '#a855f7',
    glow: 'rgba(96, 165, 250, 0.42)',
    packBg: 'linear-gradient(155deg, #0b1429 0%, #1d4ed8 42%, #7e22ce 78%, #100c24 100%)',
  },
  {
    accent: '#fb7185',
    secondary: '#f59e0b',
    glow: 'rgba(251, 113, 133, 0.42)',
    packBg: 'linear-gradient(155deg, #240c15 0%, #be123c 42%, #d97706 78%, #1f1108 100%)',
  },
  {
    accent: '#34d399',
    secondary: '#22d3ee',
    glow: 'rgba(52, 211, 153, 0.42)',
    packBg: 'linear-gradient(155deg, #071e1a 0%, #047857 42%, #0e7490 78%, #071821 100%)',
  },
  {
    accent: '#f472b6',
    secondary: '#818cf8',
    glow: 'rgba(244, 114, 182, 0.42)',
    packBg: 'linear-gradient(155deg, #240c1f 0%, #9d174d 42%, #4f46e5 78%, #110d29 100%)',
  },
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function getSetTheme(setId?: string): SetTheme {
  const safeId = String(setId || 'default');
  if (FEATURED_THEMES[safeId]) {
    return FEATURED_THEMES[safeId];
  }
  const palette = FALLBACK_PALETTES[hashString(safeId) % FALLBACK_PALETTES.length];
  return {
    id: safeId,
    ...palette,
    tagline: 'Simulador Fan-Made',
  };
}

export function getLanguageChain(preferred: AppLanguage): AppLanguage[] {
  if (preferred === 'pt') return ['pt', 'en', 'ja'];
  if (preferred === 'en') return ['en', 'ja'];
  return ['ja'];
}

export function languageBadgeLabel(lang: AppLanguage): string {
  switch (lang) {
    case 'pt':
      return 'PT-BR';
    case 'en':
      return 'EN';
    case 'ja':
      return 'JP';
  }
}

export function languageFullName(lang: AppLanguage): string {
  switch (lang) {
    case 'pt':
      return 'Português';
    case 'en':
      return 'Inglês';
    case 'ja':
      return 'Japonês';
  }
}

export function formatAssetUrl(baseUrl?: string, ext: 'webp' | 'png' = 'webp'): string | undefined {
  if (!baseUrl) return undefined;
  if (/\.(webp|png|jpg|jpeg)$/i.test(baseUrl)) return baseUrl;
  return `${baseUrl}.${ext}`;
}

export function formatCardImageUrl(card: {
  image?: string;
  getImageURL?: (q?: 'low' | 'high', e?: 'webp' | 'png' | 'jpg') => string;
}): string {
  if (typeof card.getImageURL === 'function' && card.image) {
    return card.getImageURL('high', 'webp');
  }
  if (!card.image) return '';
  if (/\.(webp|png|jpg)$/i.test(card.image)) return card.image;
  return `${card.image}/high.webp`;
}

export function classifyRarity(rarityRaw?: string): RarityTier {
  const r = (rarityRaw ?? '').toLowerCase().trim();
  if (!r || r === 'none') return 'common';

  if (
    r.includes('hiper') ||
    r.includes('hyper') ||
    r.includes('secreta') ||
    r.includes('secret') ||
    r.includes('crown') ||
    r.includes('mega hiper') ||
    r.includes('mega hyper') ||
    r.includes('rgb') ||
    r.includes('pikachu rare') ||
    r.includes('shining')
  ) {
    return 'secret';
  }

  if (
    r.includes('ilustração') ||
    r.includes('illustration') ||
    r.includes('arte completa') ||
    r.includes('full art') ||
    r.includes('character rare') ||
    r.includes('character super rare') ||
    r.includes('three star') ||
    r.includes('two star') ||
    r.includes('one star')
  ) {
    return 'illustration';
  }

  if (
    r.includes('ultra') ||
    r.includes('dupla') ||
    r.includes('double') ||
    r.includes('triple') ||
    r.includes('vmax') ||
    r.includes('vstar') ||
    r.includes('holo v') ||
    r.includes('ace spec') ||
    r.includes('shiny') ||
    r.includes('brilhante') ||
    r.includes('radiante') ||
    r.includes('radiant') ||
    r.includes('incríveis') ||
    r.includes('amazing') ||
    r.includes('mega attack') ||
    r.includes('futuristic') ||
    r.includes('legend') ||
    r.includes('prime') ||
    r.includes('lv.x') ||
    r.includes('four diamond')
  ) {
    return 'ultra';
  }

  if (r.includes('rara holo') || r.includes('holo rare') || r.includes('rare holo') || r.includes('three diamond')) {
    return 'holo';
  }

  if (r === 'rara' || r === 'rare' || r.includes('preto e branco') || r.includes('black white')) {
    return 'rare';
  }

  if (r.includes('incomum') || r.includes('uncommon') || r.includes('two diamond')) {
    return 'uncommon';
  }

  return 'common';
}

export function isHitTier(tier: RarityTier): boolean {
  return tier === 'ultra' || tier === 'illustration' || tier === 'secret';
}

export function rarityTierLabel(tier: RarityTier): string {
  switch (tier) {
    case 'secret':
      return 'Secreta / Hiper Rara';
    case 'illustration':
      return 'Ilustração Rara';
    case 'ultra':
      return 'Ultra Rara';
    case 'holo':
      return 'Rara Holo';
    case 'rare':
      return 'Rara';
    case 'uncommon':
      return 'Incomum';
    default:
      return 'Comum';
  }
}

export function foilLabel(foil: FoilVariant): string {
  switch (foil) {
    case 'secret':
      return 'Gold Secret Foil';
    case 'illustration':
      return 'Full Art Holo';
    case 'ultra':
      return 'Prismático EX/Ultra';
    case 'holo':
      return 'Holográfica';
    case 'reverse':
      return 'Reverse Holo';
    default:
      return 'Normal';
  }
}

interface RarityPools {
  common: SdkCardResume[];
  uncommon: SdkCardResume[];
  rare: SdkCardResume[];
  ultra: SdkCardResume[];
  illustration: SdkCardResume[];
  secret: SdkCardResume[];
  allWithImages: SdkCardResume[];
  setName: string;
  setSymbol?: string;
  setLogo?: string;
  setTotalCards: number;
}

const RARITY_QUERY_GROUPS: Record<
  AppLanguage,
  {
    common: string[];
    uncommon: string[];
    rare: string[];
    ultra: string[];
    illustration: string[];
    secret: string[];
  }
> = {
  pt: {
    common: ['Comum'],
    uncommon: ['Incomum'],
    rare: ['Rara', 'Rara Holo', 'Rara Preto e Branco'],
    ultra: [
      'Rara Dupla',
      'Ultra Rara',
      'Rara Holo V',
      'Rara Holo VMAX',
      'Rara Holo VSTAR',
      'ACE SPEC Raro',
      'Rara Radiante',
      'Raras Incríveis',
      'Shiny rara',
      'Brilhante Ultra Rara',
      'Mega Attack Rare',
    ],
    illustration: ['Ilustração Rara', 'Ilustração Rara Especial', 'Arte Completa de Treinador'],
    secret: ['Hiper rara', 'Rare Secreta', 'Mega Hiper Raro'],
  },
  en: {
    common: ['Common', 'One Diamond'],
    uncommon: ['Uncommon', 'Two Diamond'],
    rare: ['Rare', 'Rare Holo', 'Holo Rare', 'Three Diamond'],
    ultra: [
      'Double rare',
      'Ultra Rare',
      'Holo Rare V',
      'Holo Rare VMAX',
      'Holo Rare VSTAR',
      'ACE SPEC Rare',
      'Radiant Rare',
      'Amazing Rare',
      'Shiny rare',
      'Shiny Ultra Rare',
      'Four Diamond',
      'Mega Attack Rare',
    ],
    illustration: [
      'Illustration rare',
      'Special illustration rare',
      'Full Art Trainer',
      'One Star',
      'Two Star',
      'Three Star',
    ],
    secret: ['Hyper rare', 'Secret Rare', 'Mega Hyper Rare', 'Crown'],
  },
  ja: {
    common: ['Common'],
    uncommon: ['Uncommon'],
    rare: ['Rare', 'Rare Holo', 'Holo Rare', 'Black White Rare'],
    ultra: [
      'Double rare',
      'Triple Rare',
      'Ultra Rare',
      'ACE SPEC Rare',
      'Radiant Rare',
      'Shiny rare',
      'Shiny Ultra Rare',
      'Futuristic Rare',
    ],
    illustration: [
      'Illustration rare',
      'Special illustration rare',
      'Character Rare',
      'Character Super Rare',
    ],
    secret: ['Hyper rare', 'Secret Rare', 'Mega Hyper Rare', 'Rare Shining', 'RGB Rare'],
  },
};

const sdkInstances: Partial<Record<AppLanguage, TCGdex>> = {};
const setsCache: Partial<Record<AppLanguage, ExpansionSummary[]>> = {};
const rawSetsListCache: Partial<Record<AppLanguage, SdkSetResume[]>> = {};
const poolCache = new Map<string, RarityPools | null>();

export function getSdk(lang: AppLanguage): TCGdex {
  if (!sdkInstances[lang]) {
    sdkInstances[lang] = new TCGdex(lang);
  }
  return sdkInstances[lang]!;
}

async function fetchRawSetList(lang: AppLanguage): Promise<SdkSetResume[]> {
  if (rawSetsListCache[lang]) return rawSetsListCache[lang]!;
  const list = await getSdk(lang).set.list().catch(() => [] as SdkSetResume[]);
  rawSetsListCache[lang] = list;
  return list;
}

function isPlayableSet(s: SdkSetResume, lang: AppLanguage): boolean {
  const total = s.cardCount?.total ?? 0;
  const idLower = s.id.toLowerCase();
  if (total < 35) return false;
  if (idLower.endsWith('p') && total < 90 && !FEATURED_ORDER.includes(s.id)) return false;
  if (idLower.includes('energy') || idLower === 'mee' || idLower === 'sve') return false;
  if (lang === 'pt' && KNOWN_EMPTY_PT_SETS.has(s.id)) return false;
  return true;
}

interface GraphqlSetMeta {
  id: string;
  releaseDate?: string | null;
  serie?: { id: string; name: string } | null;
}

let graphqlMetaCache: Map<string, GraphqlSetMeta> | null = null;
let graphqlMetaPromise: Promise<Map<string, GraphqlSetMeta>> | null = null;

async function fetchGlobalSetDates(): Promise<Map<string, GraphqlSetMeta>> {
  if (graphqlMetaCache) return graphqlMetaCache;
  if (graphqlMetaPromise) return graphqlMetaPromise;

  graphqlMetaPromise = (async () => {
    const map = new Map<string, GraphqlSetMeta>();
    try {
      const res = await fetch('https://api.tcgdex.net/v2/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: '{ sets { id releaseDate serie { id name } } }',
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: { sets?: GraphqlSetMeta[] } };
        for (const item of json.data?.sets ?? []) {
          map.set(item.id, item);
        }
      }
    } catch {
      // Fall back to prefix-based year estimation if GraphQL is unreachable
    }
    graphqlMetaCache = map;
    graphqlMetaPromise = null;
    return map;
  })();

  return graphqlMetaPromise;
}

function inferYearFromSetId(setId: string): number {
  const id = setId.toLowerCase();
  if (/^(me0[3-9]|30th|b2)/.test(id)) return 2026;
  if (/^(me0[12]|sv0[89]|sv10|b1|a[2-4]|sv9|sv10|sv11|m[1-9])/.test(id)) return 2025;
  if (/^(sv0[5-7]|sv04\.5|a1|sv5|sv6|sv7|sv8)/.test(id)) return 2024;
  if (/^(sv0[1-4]|swsh12\.5|sv1|sv2|sv3|sv4)/.test(id)) return 2023;
  if (/^(swsh0?[9]|swsh1[0-2]|s9|s10|s11|s12)/.test(id)) return 2022;
  if (/^(swsh0?[5-8]|cel25|s5|s6|s7|s8)/.test(id)) return 2021;
  if (/^(swsh0?[1-4]|s1|s2|s3|s4)/.test(id)) return 2020;
  if (/^(sm0?9|sm1[0-2]|sm9|sm10|sm11|sm12|det1)/.test(id)) return 2019;
  if (/^(sm0?[5-8]|sm5|sm6|sm7|sm8)/.test(id)) return 2018;
  if (/^(sm0?[1-4]|sm1|sm2|sm3|sm4)/.test(id)) return 2017;
  if (/^(xy0?9|xy1[0-2]|g1|cp[4-6])/.test(id)) return 2016;
  if (/^(xy0?[5-8]|dc1|cp[1-3])/.test(id)) return 2015;
  if (/^(xy0?[1-4])/.test(id)) return 2014;
  if (/^(bw0?[89]|bw1[01])/.test(id)) return 2013;
  if (/^(bw0?[4-7]|dv1)/.test(id)) return 2012;
  if (/^(bw0?[1-3]|col1)/.test(id)) return 2011;
  if (/^(hgss|l[1-3])/.test(id)) return 2010;
  if (/^(pl[1-4]|pt[1-4])/.test(id)) return 2009;
  if (/^(dp[4-7]|dp[45])/.test(id)) return 2008;
  if (/^(dp[1-3])/.test(id)) return 2007;
  if (/^(ex1[2-6])/.test(id)) return 2006;
  if (/^(ex0?[8-9]|ex1[01])/.test(id)) return 2005;
  if (/^(ex0?[4-7])/.test(id)) return 2004;
  if (/^(ex0?[1-3]|ecard3)/.test(id)) return 2003;
  if (/^(ecard[12]|lc|base6)/.test(id)) return 2002;
  if (/^(neo[2-4])/.test(id)) return 2001;
  if (/^(base[45]|gym|neo1)/.test(id)) return 2000;
  if (/^(base[1-3]|pmcg)/.test(id)) return 1999;
  return 2024;
}

function parseReleaseYear(releaseDate: string | null | undefined, setId: string): number {
  if (releaseDate) {
    const match = /^(\d{4})/.exec(releaseDate);
    if (match) {
      const y = parseInt(match[1], 10);
      if (y >= 1996 && y <= 2030) return y;
    }
  }
  return inferYearFromSetId(setId);
}

export async function fetchExpansions(preferredLang: AppLanguage): Promise<ExpansionSummary[]> {
  if (setsCache[preferredLang]) {
    return setsCache[preferredLang]!;
  }

  // Show strictly the expansions available in the selected language
  const [rawSets, metaMap] = await Promise.all([
    fetchRawSetList(preferredLang),
    fetchGlobalSetDates(),
  ]);

  const merged = new Map<string, ExpansionSummary>();

  for (const s of rawSets) {
    if (!isPlayableSet(s, preferredLang)) continue;
    if (merged.has(s.id)) continue;

    const meta = metaMap.get(s.id);
    const releaseDate = meta?.releaseDate ?? undefined;
    const releaseYear = parseReleaseYear(releaseDate, s.id);

    merged.set(s.id, {
      id: s.id,
      name: s.name,
      logo: formatAssetUrl(s.logo, 'webp'),
      symbol: formatAssetUrl(s.symbol, 'webp'),
      totalCards: s.cardCount?.total ?? 0,
      officialCards: s.cardCount?.official ?? s.cardCount?.total ?? 0,
      releaseDate,
      releaseYear,
      serieName: meta?.serie?.name,
      featured: FEATURED_ORDER.includes(s.id),
      availableLangs: [preferredLang],
      primaryLang: preferredLang,
      theme: getSetTheme(s.id),
    });
  }

  const mapped = Array.from(merged.values());

  // Sort chronologically newest year first, then newest releaseDate
  mapped.sort((a, b) => {
    if (b.releaseYear !== a.releaseYear) return b.releaseYear - a.releaseYear;

    if (a.releaseDate && b.releaseDate && a.releaseDate !== b.releaseDate) {
      return b.releaseDate.localeCompare(a.releaseDate);
    }

    const ai = FEATURED_ORDER.indexOf(a.id);
    const bi = FEATURED_ORDER.indexOf(b.id);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;

    return b.totalCards - a.totalCards;
  });

  setsCache[preferredLang] = mapped;
  return mapped;
}

async function queryGroup(sdk: TCGdex, setId: string, rarities: string[]): Promise<SdkCardResume[]> {
  const results = await Promise.all(
    rarities.map((rarity) =>
      sdk.card
        .list(Query.create().equal('set.id', setId).equal('rarity', rarity))
        .catch(() => [] as SdkCardResume[]),
    ),
  );
  const dedup = new Map<string, SdkCardResume>();
  for (const list of results) {
    for (const card of list) {
      if (card.image) {
        dedup.set(card.id, card);
      }
    }
  }
  return Array.from(dedup.values());
}

async function tryGetRarityPools(lang: AppLanguage, setId: string): Promise<RarityPools | null> {
  const cacheKey = `${lang}:${setId}`;
  if (poolCache.has(cacheKey)) {
    return poolCache.get(cacheKey) ?? null;
  }

  const sdk = getSdk(lang);
  const setDetail = await sdk.set.get(setId).catch(() => null);
  if (!setDetail || !setDetail.cards || setDetail.cards.length === 0) {
    poolCache.set(cacheKey, null);
    return null;
  }

  const allWithImages = setDetail.cards.filter((c) => Boolean(c.image));
  if (allWithImages.length === 0) {
    poolCache.set(cacheKey, null);
    return null;
  }

  const groups = RARITY_QUERY_GROUPS[lang];
  const [common, uncommon, rare, ultra, illustration, secret] = await Promise.all([
    queryGroup(sdk, setId, groups.common),
    queryGroup(sdk, setId, groups.uncommon),
    queryGroup(sdk, setId, groups.rare),
    queryGroup(sdk, setId, groups.ultra),
    queryGroup(sdk, setId, groups.illustration),
    queryGroup(sdk, setId, groups.secret),
  ]);

  const pools: RarityPools = {
    common,
    uncommon,
    rare,
    ultra,
    illustration,
    secret,
    allWithImages,
    setName: setDetail.name,
    setSymbol: formatAssetUrl(setDetail.symbol, 'webp'),
    setLogo: formatAssetUrl(setDetail.logo, 'webp'),
    setTotalCards: setDetail.cardCount?.total ?? setDetail.cards.length,
  };

  poolCache.set(cacheKey, pools);
  return pools;
}

async function resolveRarityPoolsWithFallback(
  preferredLang: AppLanguage,
  setId: string,
): Promise<{ pools: RarityPools; resolvedLang: AppLanguage; usedFallback: boolean }> {
  const chain = getLanguageChain(preferredLang);

  for (const lang of chain) {
    const pools = await tryGetRarityPools(lang, setId);
    if (pools) {
      return {
        pools,
        resolvedLang: lang,
        usedFallback: lang !== preferredLang,
      };
    }
  }

  throw new Error('Esta expansão não possui cartas com imagem disponíveis em PT, EN ou JP.');
}

function pickUniqueRandom(pool: SdkCardResume[], usedIds: Set<string>, fallbackPool: SdkCardResume[]): SdkCardResume {
  const available = pool.filter((c) => !usedIds.has(c.id));
  const source = available.length > 0 ? available : pool.length > 0 ? pool : fallbackPool;
  const nonUsedSource = source.filter((c) => !usedIds.has(c.id));
  const finalPool = nonUsedSource.length > 0 ? nonUsedSource : source;
  const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
  usedIds.add(picked.id);
  return picked;
}

interface DraftSlot {
  resume: SdkCardResume;
  intendedFoil: FoilVariant;
  slotIndex: number;
}

function pickHitSlot(
  pools: RarityPools,
  usedIds: Set<string>,
  guaranteeHit = false,
): { resume: SdkCardResume; foil: FoilVariant } {
  const roll = Math.random();
  const hasSecret = pools.secret.length > 0;
  const hasIllustration = pools.illustration.length > 0;
  const hasUltra = pools.ultra.length > 0;
  const hasRare = pools.rare.length > 0;

  if (hasSecret && roll < (guaranteeHit ? 0.22 : 0.045)) {
    return { resume: pickUniqueRandom(pools.secret, usedIds, pools.allWithImages), foil: 'secret' };
  }
  if (hasIllustration && roll < (guaranteeHit ? 0.62 : 0.19)) {
    return { resume: pickUniqueRandom(pools.illustration, usedIds, pools.allWithImages), foil: 'illustration' };
  }
  if (hasUltra && roll < (guaranteeHit ? 1.0 : 0.48)) {
    return { resume: pickUniqueRandom(pools.ultra, usedIds, pools.allWithImages), foil: 'ultra' };
  }
  if (hasRare) {
    return { resume: pickUniqueRandom(pools.rare, usedIds, pools.allWithImages), foil: 'holo' };
  }
  const upperSlice = pools.allWithImages.slice(Math.floor(pools.allWithImages.length * 0.72));
  return {
    resume: pickUniqueRandom(upperSlice, usedIds, pools.allWithImages),
    foil: 'holo',
  };
}

function resolveFoilForCard(tier: RarityTier, intendedFoil: FoilVariant): FoilVariant {
  if (tier === 'secret') return 'secret';
  if (tier === 'illustration') return 'illustration';
  if (tier === 'ultra') return 'ultra';
  if (intendedFoil === 'reverse') return 'reverse';
  if (tier === 'holo' || intendedFoil === 'holo') return 'holo';
  return 'normal';
}

function mapSdkCardToPulled(
  fullCard: SdkCard,
  slot: DraftSlot,
  setId: string,
  pools: RarityPools,
  resolvedLang: AppLanguage,
): PulledCard {
  const rarityTier = classifyRarity(fullCard.rarity);
  const foil = resolveFoilForCard(rarityTier, slot.intendedFoil);
  const image = formatCardImageUrl(fullCard);
  const price = extractCardPrice(fullCard, foil);

  return {
    instanceId: `${fullCard.id}-${Date.now()}-${slot.slotIndex}-${Math.random().toString(36).slice(2, 7)}`,
    id: fullCard.id,
    localId: fullCard.localId,
    name: fullCard.name,
    image,
    rarity: fullCard.rarity || rarityTierLabel(rarityTier),
    rarityTier,
    foil,
    isHit: isHitTier(rarityTier),
    slotIndex: slot.slotIndex,
    setId,
    setName: fullCard.set?.name || pools.setName,
    setSymbol: pools.setSymbol || formatAssetUrl(fullCard.set?.symbol, 'webp'),
    setLogo: pools.setLogo || formatAssetUrl(fullCard.set?.logo, 'webp'),
    setTotalCards: pools.setTotalCards,
    cardLang: resolvedLang,
    price,
    category: fullCard.category,
    hp: fullCard.hp,
    types: fullCard.types,
    stage: fullCard.stage,
    illustrator: fullCard.illustrator,
    description: fullCard.description,
    attacks: fullCard.attacks,
    abilities: fullCard.abilities,
    weaknesses: fullCard.weaknesses,
    resistances: fullCard.resistances,
    retreat: fullCard.retreat,
  };
}

export async function fetchCardPriceById(
  cardId: string,
  foil: FoilVariant,
  preferredLang: AppLanguage = 'pt',
): Promise<CardPriceInfo | null> {
  const chain = getLanguageChain(preferredLang);
  for (const lang of chain) {
    try {
      const card = await getSdk(lang).card.get(cardId);
      if (card) {
        const price = extractCardPrice(card, foil);
        if (price) return price;
      }
    } catch {
      // Try next language in chain
    }
  }
  return null;
}

export interface GeneratedPackResult {
  cards: PulledCard[];
  isGodPack: boolean;
  resolvedLang: AppLanguage;
  usedFallback: boolean;
}

export async function generateBoosterPack(
  preferredLang: AppLanguage,
  setId: string,
): Promise<GeneratedPackResult> {
  // Fetch exchange rates in parallel so BRL conversion is ready immediately
  const [{ pools, resolvedLang, usedFallback }] = await Promise.all([
    resolveRarityPoolsWithFallback(preferredLang, setId),
    getExchangeRates(),
  ]);

  const usedIds = new Set<string>();
  const draft: DraftSlot[] = [];

  const hasHitsAvailable = pools.ultra.length + pools.illustration.length + pools.secret.length >= 6;
  const isGodPack = hasHitsAvailable && Math.random() < 0.015;

  if (isGodPack) {
    for (let i = 0; i < 10; i++) {
      const hit = pickHitSlot(pools, usedIds, true);
      draft.push({ resume: hit.resume, intendedFoil: hit.foil, slotIndex: i });
    }
  } else {
    const commonPool = pools.common.length > 0 ? pools.common : pools.allWithImages;
    for (let i = 0; i < 4; i++) {
      draft.push({
        resume: pickUniqueRandom(commonPool, usedIds, pools.allWithImages),
        intendedFoil: 'normal',
        slotIndex: i,
      });
    }

    const uncommonPool = pools.uncommon.length > 0 ? pools.uncommon : pools.allWithImages;
    for (let i = 4; i < 7; i++) {
      draft.push({
        resume: pickUniqueRandom(uncommonPool, usedIds, pools.allWithImages),
        intendedFoil: 'normal',
        slotIndex: i,
      });
    }

    const reversePool = [...pools.common, ...pools.uncommon, ...pools.rare];
    draft.push({
      resume: pickUniqueRandom(
        reversePool.length > 0 ? reversePool : pools.allWithImages,
        usedIds,
        pools.allWithImages,
      ),
      intendedFoil: 'reverse',
      slotIndex: 7,
    });

    if (pools.illustration.length > 0 && Math.random() < 0.2) {
      draft.push({
        resume: pickUniqueRandom(pools.illustration, usedIds, pools.allWithImages),
        intendedFoil: 'illustration',
        slotIndex: 8,
      });
    } else {
      draft.push({
        resume: pickUniqueRandom(
          reversePool.length > 0 ? reversePool : pools.allWithImages,
          usedIds,
          pools.allWithImages,
        ),
        intendedFoil: 'reverse',
        slotIndex: 8,
      });
    }

    const mainSlot = pickHitSlot(pools, usedIds, false);
    draft.push({
      resume: mainSlot.resume,
      intendedFoil: mainSlot.foil,
      slotIndex: 9,
    });
  }

  const fullCards = await Promise.all(
    draft.map(async (slot) => {
      try {
        const full = await slot.resume.getCard();
        return mapSdkCardToPulled(full, slot, setId, pools, resolvedLang);
      } catch {
        const fallbackImg = formatCardImageUrl(slot.resume);
        return {
          instanceId: `${slot.resume.id}-${Date.now()}-${slot.slotIndex}`,
          id: slot.resume.id,
          localId: slot.resume.localId,
          name: slot.resume.name,
          image: fallbackImg,
          rarity: rarityTierLabel('common'),
          rarityTier: 'common' as RarityTier,
          foil: slot.intendedFoil,
          isHit: false,
          slotIndex: slot.slotIndex,
          setId,
          setName: pools.setName,
          setSymbol: pools.setSymbol,
          setLogo: pools.setLogo,
          setTotalCards: pools.setTotalCards,
          cardLang: resolvedLang,
          price: null,
        };
      }
    }),
  );

  if (typeof Image !== 'undefined') {
    fullCards.forEach((c) => {
      if (c.image) {
        const img = new Image();
        img.src = c.image;
      }
    });
  }

  return {
    cards: fullCards,
    isGodPack,
    resolvedLang,
    usedFallback,
  };
}
