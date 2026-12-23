'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CardPriceInfo,
  CollectionEntry,
  CollectionStats,
  ExchangeRates,
  PulledCard,
} from '../types/pokemon';
import { convertPriceToBrl } from '../services/pricing';
import { fetchCardPriceById } from '../services/tcgdex';

const STORAGE_KEY = 'pokepack_vault_v1';

interface StoredVault {
  entries: Record<string, CollectionEntry>;
  packsOpened: number;
  godPacks: number;
}

function sanitizeEntry(key: string, rawEntry: unknown): CollectionEntry | null {
  if (!rawEntry || typeof rawEntry !== 'object') return null;
  const entry = rawEntry as Partial<CollectionEntry>;
  if (!entry.card || typeof entry.card !== 'object') return null;

  const rawCard = entry.card as Partial<PulledCard>;
  const fallbackId = String(rawCard.id || key.split(':')[0] || 'unknown');
  const fallbackSetId = String(rawCard.setId || fallbackId.split('-')[0] || 'unknown');

  const safeCard: PulledCard = {
    ...rawCard,
    instanceId: String(rawCard.instanceId || `${fallbackId}-saved`),
    id: fallbackId,
    localId: String(rawCard.localId ?? ''),
    name: String(rawCard.name || 'Carta'),
    image: String(rawCard.image || ''),
    rarity: String(rawCard.rarity || 'Comum'),
    rarityTier: rawCard.rarityTier || 'common',
    foil: rawCard.foil || 'normal',
    isHit: Boolean(rawCard.isHit),
    slotIndex: typeof rawCard.slotIndex === 'number' ? rawCard.slotIndex : 0,
    setId: fallbackSetId,
    setName: String(rawCard.setName || fallbackSetId.toUpperCase()),
    cardLang: rawCard.cardLang || 'pt',
  };

  const now = Date.now();
  return {
    key: String(entry.key || key),
    card: safeCard,
    count: Math.max(1, Number(entry.count) || 1),
    firstPulledAt: typeof entry.firstPulledAt === 'number' && Number.isFinite(entry.firstPulledAt) ? entry.firstPulledAt : now,
    lastPulledAt: typeof entry.lastPulledAt === 'number' && Number.isFinite(entry.lastPulledAt) ? entry.lastPulledAt : now,
  };
}

function loadVault(): StoredVault {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { entries: {}, packsOpened: 0, godPacks: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredVault>;
    const rawEntries = parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {};
    const sanitizedEntries: Record<string, CollectionEntry> = {};

    for (const [k, v] of Object.entries(rawEntries)) {
      const clean = sanitizeEntry(k, v);
      if (clean) {
        sanitizedEntries[clean.key] = clean;
      }
    }

    return {
      entries: sanitizedEntries,
      packsOpened: Math.max(0, Number(parsed.packsOpened) || 0),
      godPacks: Math.max(0, Number(parsed.godPacks) || 0),
    };
  } catch {
    return { entries: {}, packsOpened: 0, godPacks: 0 };
  }
}

const EMPTY_VAULT: StoredVault = { entries: {}, packsOpened: 0, godPacks: 0 };

export function useCollection(rates: ExchangeRates) {
  const [vault, setVault] = useState<StoredVault>(EMPTY_VAULT);
  const [isSyncingPrices, setIsSyncingPrices] = useState(false);
  const entriesRef = useRef(vault.entries);
  const hydratedRef = useRef(false);

  // Hydrate collection from localStorage strictly on the client after mount (prevents Next.js hydration mismatch)
  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const loaded = loadVault();
      entriesRef.current = loaded.entries;
      hydratedRef.current = true;
      setVault(loaded);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    entriesRef.current = vault.entries;
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(vault));
    } catch {
      // Ignore storage quota errors
    }
  }, [vault]);

  const recordPack = useCallback((cards: PulledCard[], isGodPack: boolean): PulledCard[] => {
    const now = Date.now();
    const seenInThisPack = new Set<string>();
    const existingEntries = entriesRef.current;

    const enriched: PulledCard[] = cards.map((card) => {
      const key = `${card.id}:${card.foil}`;
      const alreadyOwned = Boolean(existingEntries[key]) || seenInThisPack.has(key);
      seenInThisPack.add(key);
      return { ...card, isNew: !alreadyOwned };
    });

    setVault((prev) => {
      const nextEntries = { ...prev.entries };
      for (const card of cards) {
        const key = `${card.id}:${card.foil}`;
        const existing = nextEntries[key];
        if (existing) {
          nextEntries[key] = {
            ...existing,
            card: {
              ...existing.card,
              // Keep latest market price if available
              price: card.price ?? existing.card.price,
            },
            count: existing.count + 1,
            lastPulledAt: now,
          };
        } else {
          nextEntries[key] = {
            key,
            card: { ...card, isNew: false },
            count: 1,
            firstPulledAt: now,
            lastPulledAt: now,
          };
        }
      }

      return {
        entries: nextEntries,
        packsOpened: prev.packsOpened + 1,
        godPacks: prev.godPacks + (isGodPack ? 1 : 0),
      };
    });

    return enriched;
  }, []);

  // Backfill prices for cards saved before pricing integration (or refresh all)
  const syncPrices = useCallback(async (onlyMissing = true) => {
    const currentEntries = Object.values(entriesRef.current);
    const targets = onlyMissing
      ? currentEntries.filter((e) => e.card.price === undefined)
      : currentEntries;

    if (targets.length === 0) return;

    setIsSyncingPrices(true);
    try {
      const updates: Array<{ key: string; price: CardPriceInfo | null }> = [];
      const batchSize = 8;

      for (let i = 0; i < targets.length; i += batchSize) {
        const batch = targets.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          batch.map(async (entry) => ({
            key: entry.key,
            price: await fetchCardPriceById(
              entry.card.id,
              entry.card.foil,
              entry.card.cardLang ?? 'pt',
            ),
          })),
        );
        updates.push(...batchResults);
      }

      setVault((prev) => {
        const nextEntries = { ...prev.entries };
        for (const u of updates) {
          const existing = nextEntries[u.key];
          if (existing) {
            nextEntries[u.key] = {
              ...existing,
              card: { ...existing.card, price: u.price },
            };
          }
        }
        return { ...prev, entries: nextEntries };
      });
    } finally {
      setIsSyncingPrices(false);
    }
  }, []);

  // Auto-backfill missing prices once after client hydration if user already had cards saved
  const hasAutoSyncedRef = useRef(false);
  useEffect(() => {
    if (!hydratedRef.current || hasAutoSyncedRef.current) return;
    const missingAny = Object.values(vault.entries).some((e) => e.card.price === undefined);
    if (missingAny) {
      hasAutoSyncedRef.current = true;
      void syncPrices(true);
    }
  }, [vault.entries, syncPrices]);

  const clearVault = useCallback(() => {
    setVault({ entries: {}, packsOpened: 0, godPacks: 0 });
  }, []);

  const entriesList = useMemo(() => {
    return Object.values(vault.entries).sort((a, b) => b.lastPulledAt - a.lastPulledAt);
  }, [vault.entries]);

  const stats: CollectionStats = useMemo(() => {
    let totalCards = 0;
    let hitsCount = 0;
    let secretCount = 0;
    let totalValueBrl = 0;
    let uniqueValueBrl = 0;
    let pricedCardsCount = 0;

    for (const entry of entriesList) {
      totalCards += entry.count;
      if (entry.card.isHit) hitsCount += entry.count;
      if (entry.card.rarityTier === 'secret') secretCount += entry.count;

      const unitBrl = convertPriceToBrl(entry.card.price, rates);
      if (unitBrl !== null) {
        pricedCardsCount += entry.count;
        uniqueValueBrl += unitBrl;
        totalValueBrl += unitBrl * entry.count;
      }
    }

    return {
      packsOpened: vault.packsOpened,
      totalCards,
      uniqueCards: entriesList.length,
      hitsCount,
      secretCount,
      godPacks: vault.godPacks,
      totalValueBrl,
      uniqueValueBrl,
      pricedCardsCount,
    };
  }, [entriesList, rates, vault.packsOpened, vault.godPacks]);

  return {
    entriesList,
    stats,
    isSyncingPrices,
    recordPack,
    syncPrices,
    clearVault,
  };
}
