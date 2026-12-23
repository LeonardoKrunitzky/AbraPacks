const TCGCSV_HEADERS = {
  'User-Agent': 'AbraPacks-FanSim/1.0.0',
  Accept: 'application/json',
};

interface TcgcsvGroup {
  groupId: number;
  name: string;
  abbreviation?: string;
}

interface TcgcsvProduct {
  productId: number;
  name: string;
  imageUrl?: string;
}

export interface BoosterArtItem {
  name: string;
  imageUrl: string;
  fallbackUrl: string;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

interface PagesFunctionContext {
  request: Request;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const groupsCache = new Map<number, CacheEntry<TcgcsvGroup[]>>();
const artCache = new Map<string, CacheEntry<BoosterArtItem[]>>();

async function getCategoryGroups(categoryId: number): Promise<TcgcsvGroup[]> {
  const cached = groupsCache.get(categoryId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const res = await fetch(`https://tcgcsv.com/tcgplayer/${categoryId}/groups`, {
    headers: TCGCSV_HEADERS,
  });

  if (!res.ok) return [];
  const json = (await res.json()) as { results?: TcgcsvGroup[] };
  const list = json.results ?? [];

  groupsCache.set(categoryId, { data: list, expiresAt: Date.now() + CACHE_TTL_MS });
  return list;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function findMatchingGroup(
  groups: TcgcsvGroup[],
  setId: string,
  abbr?: string,
  enName?: string,
): TcgcsvGroup | null {
  const idLower = setId.toLowerCase();
  const abbrLower = abbr?.toLowerCase().trim();

  // 1. Exact abbreviation match (most accurate: MEW, PRE, CRZ, OBF, BS, SV8a, S12a...)
  if (abbrLower) {
    const byAbbr = groups.find(
      (g) =>
        g.abbreviation?.toLowerCase().trim() === abbrLower &&
        !/promo|prize|trick|mcdonald/i.test(g.name),
    );
    if (byAbbr) return byAbbr;
  }

  // 2. Direct setId match against abbreviation (especially Japanese sets like SV8a, S12a, SV2a)
  const byIdAbbr = groups.find((g) => g.abbreviation?.toLowerCase().trim() === idLower);
  if (byIdAbbr) return byIdAbbr;

  // 3. Name match against English set name
  if (enName) {
    const normTarget = normalizeText(enName);
    if (normTarget.length >= 3) {
      const exactName = groups.find((g) => {
        const gNorm = normalizeText(g.name.replace(/^[a-z0-9.]+:\s*/i, ''));
        return gNorm === normTarget;
      });
      if (exactName) return exactName;

      const partialName = groups.find((g) => {
        if (/promo|prize|trainer kit|world championship|deck/i.test(g.name)) return false;
        const gNorm = normalizeText(g.name);
        return gNorm.includes(normTarget);
      });
      if (partialName) return partialName;
    }
  }

  return null;
}

const EXCLUDE_PACK_REGEX =
  /code card|booster box|booster bundle|bundle|case|display|art set|sleeve|blister|checklane|tin|pack lot|collection|hanger|3-pack|2-pack|6-pack|4-pack|elite trainer|etb|deck|poster|binder|mini portfolio|sample pack|fun pack|prize pack|build|battle|set of|box topper|empty|wrapper only/i;

function upgradeToHighRes(imageUrl: string): string {
  return imageUrl.replace(/_200w\.(jpg|png|webp)$/i, '_in_1000x1000.jpg');
}

async function fetchGroupBoosterArt(categoryId: number, groupId: number): Promise<BoosterArtItem[]> {
  const res = await fetch(`https://tcgcsv.com/tcgplayer/${categoryId}/${groupId}/products`, {
    headers: TCGCSV_HEADERS,
  });
  if (!res.ok) return [];

  const json = (await res.json()) as { results?: TcgcsvProduct[] };
  const products = json.results ?? [];

  // Primary filter: individual booster packs
  let packs = products.filter(
    (p) =>
      Boolean(p.imageUrl) &&
      /booster pack/i.test(p.name) &&
      !EXCLUDE_PACK_REGEX.test(p.name),
  );

  // Relaxed fallback: sleeved booster pack if no bare booster pack exists
  if (packs.length === 0) {
    packs = products.filter(
      (p) =>
        Boolean(p.imageUrl) &&
        /sleeved booster pack/i.test(p.name) &&
        !/code card|case|display|art set|lot/i.test(p.name),
    );
  }

  // Deduplicate by image URL and prioritize clean standard packs first
  packs.sort((a, b) => {
    const aFirstEd = /1st edition|shadowless/i.test(a.name) ? 1 : 0;
    const bFirstEd = /1st edition|shadowless/i.test(b.name) ? 1 : 0;
    if (aFirstEd !== bFirstEd) return aFirstEd - bFirstEd;
    return a.name.length - b.name.length;
  });

  const seen = new Set<string>();
  const items: BoosterArtItem[] = [];
  for (const p of packs) {
    if (!p.imageUrl || seen.has(p.imageUrl)) continue;
    seen.add(p.imageUrl);
    items.push({
      name: p.name,
      imageUrl: upgradeToHighRes(p.imageUrl),
      fallbackUrl: p.imageUrl,
    });
    if (items.length >= 6) break;
  }

  return items;
}

async function lookupTcgdexSetMeta(
  setId: string,
): Promise<{ enName?: string; abbr?: string; isJapaneseOnly: boolean }> {
  try {
    const enRes = await fetch(`https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(setId)}`);
    if (enRes.ok) {
      const data = (await enRes.json()) as {
        name?: string;
        tcgOnline?: string;
        abbreviation?: { official?: string };
      };
      return {
        enName: data.name,
        abbr: data.abbreviation?.official || data.tcgOnline,
        isJapaneseOnly: false,
      };
    }
  } catch {
    // Fallback to JP lookup
  }

  return { isJapaneseOnly: true };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const url = new URL(context.request.url);
  const setId = url.searchParams.get('setId')?.trim();
  const primaryLang = url.searchParams.get('primaryLang')?.trim() || 'pt';

  if (!setId) {
    return jsonResponse({ artworks: [] }, 400);
  }

  const cacheKey = `${primaryLang}:${setId}`;
  const cached = artCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return jsonResponse(
      { artworks: cached.data },
      200,
      { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    );
  }

  try {
    const meta = await lookupTcgdexSetMeta(setId);
    const tryJapaneseFirst = primaryLang === 'ja' || meta.isJapaneseOnly;
    const categoryOrder = tryJapaneseFirst ? [85, 3] : [3, 85];

    let artworks: BoosterArtItem[] = [];

    for (const categoryId of categoryOrder) {
      const groups = await getCategoryGroups(categoryId);
      const match = findMatchingGroup(groups, setId, meta.abbr, meta.enName);
      if (match) {
        artworks = await fetchGroupBoosterArt(categoryId, match.groupId);
        if (artworks.length > 0) break;
      }
    }

    artCache.set(cacheKey, { data: artworks, expiresAt: Date.now() + CACHE_TTL_MS });

    return jsonResponse(
      { artworks },
      200,
      { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    );
  } catch {
    return jsonResponse({ artworks: [] });
  }
}
