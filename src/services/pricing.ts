import type { CardPriceInfo, ExchangeRates, FoilVariant } from '../types/pokemon';

const FRANKFURTER_V2_BASE = 'https://api.frankfurter.dev/v2';
const RATES_CACHE_KEY = 'pokepack_fx_rates_v2';
const RATES_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

// Reasonable offline fallback only if Frankfurter API is unreachable
const DEFAULT_RATES: ExchangeRates = {
  usdToBrl: 5.7,
  eurToBrl: 6.1,
  date: '',
  source: 'fallback',
};

interface CachedRatesPayload {
  savedAt: number;
  rates: ExchangeRates;
}

interface FrankfurterV2RateResponse {
  date: string;
  base: string;
  quote: string;
  rate: number;
}

let memoryRates: ExchangeRates | null = null;
let inFlightRatesPromise: Promise<ExchangeRates> | null = null;

function readCachedRates(): ExchangeRates | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(RATES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRatesPayload;
    if (
      parsed.rates &&
      typeof parsed.rates.usdToBrl === 'number' &&
      typeof parsed.rates.eurToBrl === 'number' &&
      Date.now() - parsed.savedAt < RATES_TTL_MS
    ) {
      return parsed.rates;
    }
  } catch {
    // Ignore cache read failures
  }
  return null;
}

function saveCachedRates(rates: ExchangeRates): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const payload: CachedRatesPayload = { savedAt: Date.now(), rates };
    localStorage.setItem(RATES_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues
  }
}

async function fetchFrankfurterRate(base: 'USD' | 'EUR', quote: 'BRL'): Promise<FrankfurterV2RateResponse> {
  const res = await fetch(`${FRANKFURTER_V2_BASE}/rate/${base}/${quote}`);
  if (!res.ok) {
    throw new Error(`Frankfurter v2 HTTP ${res.status}`);
  }
  return (await res.json()) as FrankfurterV2RateResponse;
}

export async function getExchangeRates(): Promise<ExchangeRates> {
  if (memoryRates) return memoryRates;

  const cached = readCachedRates();
  if (cached) {
    memoryRates = cached;
    return cached;
  }

  if (inFlightRatesPromise) return inFlightRatesPromise;

  inFlightRatesPromise = (async () => {
    try {
      const [usdRes, eurRes] = await Promise.all([
        fetchFrankfurterRate('USD', 'BRL'),
        fetchFrankfurterRate('EUR', 'BRL'),
      ]);

      const rates: ExchangeRates = {
        usdToBrl: usdRes.rate,
        eurToBrl: eurRes.rate,
        date: usdRes.date || eurRes.date || '',
        source: 'frankfurter-v2',
      };

      memoryRates = rates;
      saveCachedRates(rates);
      return rates;
    } catch {
      return DEFAULT_RATES;
    } finally {
      inFlightRatesPromise = null;
    }
  })();

  return inFlightRatesPromise;
}

export function getDefaultExchangeRates(): ExchangeRates {
  return DEFAULT_RATES;
}

export function convertPriceToBrl(price: CardPriceInfo | null | undefined, rates: ExchangeRates): number | null {
  if (!price || typeof price.originalAmount !== 'number' || !Number.isFinite(price.originalAmount)) {
    return null;
  }
  const rate = price.originalCurrency === 'USD' ? rates.usdToBrl : rates.eurToBrl;
  return price.originalAmount * rate;
}

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const eurFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBrl(amount: number): string {
  return brlFormatter.format(amount);
}

export function formatOriginalCurrency(amount: number, currency: 'USD' | 'EUR'): string {
  return currency === 'USD' ? usdFormatter.format(amount) : eurFormatter.format(amount);
}

// Raw TCGdex v2 pricing structure returned on cards
interface TcgplayerVariantPricing {
  marketPrice?: number | null;
  midPrice?: number | null;
  directLowPrice?: number | null;
  lowPrice?: number | null;
  highPrice?: number | null;
}

interface RawTcgdexPricing {
  tcgplayer?: ({
    unit?: string;
    updated?: string;
  } & Record<string, unknown>) | null;
  cardmarket?: ({
    unit?: string;
    updated?: string;
    trend?: number | null;
    avg?: number | null;
    avg7?: number | null;
    avg30?: number | null;
    low?: number | null;
    'trend-holo'?: number | null;
    'avg-holo'?: number | null;
    'avg7-holo'?: number | null;
    'avg30-holo'?: number | null;
    'low-holo'?: number | null;
  }) | null;
}

function pickPositiveNumber(values: Array<number | null | undefined>): number | null {
  for (const v of values) {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      return v;
    }
  }
  return null;
}

function readTcgplayerVariantPrice(obj: unknown): number | null {
  if (!obj || typeof obj !== 'object') return null;
  const v = obj as TcgplayerVariantPricing;
  return pickPositiveNumber([v.marketPrice, v.midPrice, v.directLowPrice, v.lowPrice]);
}

export function extractCardPrice(rawCard: unknown, foil: FoilVariant): CardPriceInfo | null {
  if (!rawCard || typeof rawCard !== 'object') return null;
  const pricing = (rawCard as { pricing?: RawTcgdexPricing }).pricing;
  if (!pricing) return null;

  // 1. Prefer TCGplayer (USD) — converted to BRL via Frankfurter v2
  const tp = pricing.tcgplayer;
  if (tp && typeof tp === 'object') {
    const preferredOrder =
      foil === 'normal'
        ? ['normal', 'unlimited', 'holofoil', 'reverse-holofoil', 'reverseHolofoil']
        : foil === 'reverse'
          ? ['reverse-holofoil', 'reverseHolofoil', 'normal', 'holofoil']
          : ['holofoil', 'unlimited-holofoil', '1st-edition-holofoil', 'reverse-holofoil', 'normal'];

    const allVariantKeys = Object.keys(tp).filter((k) => k !== 'unit' && k !== 'updated');
    const orderedKeys = Array.from(new Set([...preferredOrder, ...allVariantKeys]));

    for (const key of orderedKeys) {
      const amount = readTcgplayerVariantPrice(tp[key]);
      if (amount !== null) {
        return {
          originalAmount: amount,
          originalCurrency: 'USD',
          source: 'tcgplayer',
          variantUsed: key,
          updatedAt: typeof tp.updated === 'string' ? tp.updated : undefined,
        };
      }
    }
  }

  // 2. Fallback to Cardmarket (EUR) — especially helpful for Japanese & EU-only cards
  const cm = pricing.cardmarket;
  if (cm && typeof cm === 'object') {
    const wantsHolo = foil !== 'normal';
    const candidates = wantsHolo
      ? [
          { key: 'trend-holo', val: cm['trend-holo'] },
          { key: 'avg7-holo', val: cm['avg7-holo'] },
          { key: 'avg30-holo', val: cm['avg30-holo'] },
          { key: 'avg-holo', val: cm['avg-holo'] },
          { key: 'trend', val: cm.trend },
          { key: 'avg7', val: cm.avg7 },
          { key: 'avg30', val: cm.avg30 },
          { key: 'avg', val: cm.avg },
          { key: 'low', val: cm.low },
        ]
      : [
          { key: 'trend', val: cm.trend },
          { key: 'avg7', val: cm.avg7 },
          { key: 'avg30', val: cm.avg30 },
          { key: 'avg', val: cm.avg },
          { key: 'low', val: cm.low },
        ];

    for (const item of candidates) {
      if (typeof item.val === 'number' && Number.isFinite(item.val) && item.val > 0) {
        return {
          originalAmount: item.val,
          originalCurrency: 'EUR',
          source: 'cardmarket',
          variantUsed: item.key,
          updatedAt: typeof cm.updated === 'string' ? cm.updated : undefined,
        };
      }
    }
  }

  return null;
}
