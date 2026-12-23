'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  FolderOpen,
  LayoutGrid,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  CollectionEntry,
  CollectionStats,
  ExchangeRates,
  ExpansionSummary,
  PulledCard,
} from '../types/pokemon';
import { convertPriceToBrl, formatBrl } from '../services/pricing';
import { getSetTheme } from '../services/tcgdex';
import { PokemonCard } from './PokemonCard';
import { CollectionBinderBook } from './CollectionBinderBook';
import { BinderRoulette } from './BinderRoulette';

type FilterKind = 'all' | 'hits' | 'secret' | 'reverse' | 'holo';
type SortKind = 'recent' | 'number' | 'price-desc' | 'price-asc';
type BinderViewMode = 'by-set' | 'all';

interface CollectionBinderProps {
  entries: CollectionEntry[];
  expansions: ExpansionSummary[];
  stats: CollectionStats;
  rates: ExchangeRates;
  isSyncingPrices: boolean;
  onSyncPrices: () => void;
  onInspectCard: (card: PulledCard, fromBinder?: boolean) => void;
  onClearVault: () => void;
  onGoOpenPacks: () => void;
}

interface SetAlbumSummary {
  setId: string;
  setName: string;
  logo?: string;
  symbol?: string;
  accent: string;
  secondary: string;
  uniqueCardIds: number;
  uniqueVariants: number;
  totalOwned: number;
  totalInSet: number | null;
  hitsCount: number;
  valueBrl: number;
  entries: CollectionEntry[];
  previewImages: string[];
  lastPulledAt: number;
}

function parseCollectorNumber(localId: unknown): number {
  const num = parseInt(String(localId ?? '').replace(/\D+/g, ''), 10);
  return Number.isNaN(num) ? 99999 : num;
}

export function CollectionBinder({
  entries,
  expansions,
  stats,
  rates,
  isSyncingPrices,
  onSyncPrices,
  onInspectCard,
  onClearVault,
  onGoOpenPacks,
}: CollectionBinderProps) {
  const [viewMode, setViewMode] = useState<BinderViewMode>('by-set');
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [lastSelectedSetId, setLastSelectedSetId] = useState<string | null>(null);
  const [binderCloseSignal, setBinderCloseSignal] = useState(0);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [sortBy, setSortBy] = useState<SortKind>('recent');
  const [confirmClear, setConfirmClear] = useState(false);

  const expansionMap = useMemo(() => {
    const map = new Map<string, ExpansionSummary>();
    for (const exp of expansions) {
      if (exp?.id) map.set(exp.id, exp);
    }
    return map;
  }, [expansions]);

  const setAlbums = useMemo<SetAlbumSummary[]>(() => {
    const grouped = new Map<string, CollectionEntry[]>();
    for (const entry of entries) {
      if (!entry?.card) continue;
      const safeSetId = String(entry.card.setId || entry.card.id?.split('-')[0] || 'unknown');
      const list = grouped.get(safeSetId);
      if (list) list.push(entry);
      else grouped.set(safeSetId, [entry]);
    }

    const albums: SetAlbumSummary[] = [];
    for (const [setId, setEntries] of grouped.entries()) {
      const expMeta = expansionMap.get(setId);
      const sample = setEntries[0].card;
      const theme = expMeta?.theme ?? getSetTheme(setId);

      const distinctCardIds = new Set<string>();
      let totalOwned = 0;
      let hitsCount = 0;
      let valueBrl = 0;
      let lastPulledAt = 0;

      for (const e of setEntries) {
        distinctCardIds.add(String(e.card.id || e.key));
        totalOwned += Math.max(1, Number(e.count) || 1);
        if (e.card.isHit) hitsCount += Math.max(1, Number(e.count) || 1);
        const b = convertPriceToBrl(e.card.price, rates);
        if (b !== null) valueBrl += b * Math.max(1, Number(e.count) || 1);
        if (e.lastPulledAt > lastPulledAt) lastPulledAt = e.lastPulledAt;
      }

      const sortedForPreview = [...setEntries].sort((a, b) => {
        const pa = convertPriceToBrl(a.card.price, rates) ?? 0;
        const pb = convertPriceToBrl(b.card.price, rates) ?? 0;
        return pb - pa;
      });

      albums.push({
        setId,
        setName: String(expMeta?.name || sample.setName || setId.toUpperCase()),
        logo: expMeta?.logo ?? sample.setLogo,
        symbol: expMeta?.symbol ?? sample.setSymbol,
        accent: theme.accent,
        secondary: theme.secondary,
        uniqueCardIds: distinctCardIds.size,
        uniqueVariants: setEntries.length,
        totalOwned,
        totalInSet: expMeta?.totalCards ?? sample.setTotalCards ?? null,
        hitsCount,
        valueBrl,
        entries: setEntries,
        previewImages: sortedForPreview
          .map((e) => e.card.image)
          .filter((img): img is string => Boolean(img))
          .slice(0, 3),
        lastPulledAt,
      });
    }

    albums.sort((a, b) => b.valueBrl - a.valueBrl || b.lastPulledAt - a.lastPulledAt);
    return albums;
  }, [entries, expansionMap, rates]);

  const activeAlbum = useMemo(() => {
    if (!activeSetId) return null;
    return setAlbums.find((a) => a.setId === activeSetId) ?? null;
  }, [activeSetId, setAlbums]);

  const sourceEntries = activeAlbum ? activeAlbum.entries : entries;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = sourceEntries.filter(({ card }) => {
      if (filter === 'hits' && !card.isHit) return false;
      if (filter === 'secret' && card.rarityTier !== 'secret' && card.rarityTier !== 'illustration') return false;
      if (filter === 'reverse' && card.foil !== 'reverse') return false;
      if (filter === 'holo' && card.foil === 'normal') return false;

      if (q) {
        const hay = `${card.name ?? ''} ${card.setName ?? ''} ${card.rarity ?? ''} ${card.localId ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'number') {
      return [...list].sort(
        (a, b) => parseCollectorNumber(a.card.localId) - parseCollectorNumber(b.card.localId),
      );
    }
    if (sortBy === 'price-desc' || sortBy === 'price-asc') {
      return [...list].sort((a, b) => {
        const pa = convertPriceToBrl(a.card.price, rates) ?? -1;
        const pb = convertPriceToBrl(b.card.price, rates) ?? -1;
        if (sortBy === 'price-desc') return pb - pa;
        if (pa === -1) return 1;
        if (pb === -1) return -1;
        return pa - pb;
      });
    }

    return list;
  }, [sourceEntries, filter, search, sortBy, rates]);

  const filteredAlbums = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return setAlbums;
    return setAlbums.filter(
      (a) => a.setName.toLowerCase().includes(q) || a.setId.toLowerCase().includes(q),
    );
  }, [setAlbums, search]);

  const handleOpenAlbum = (setId: string) => {
    setLastSelectedSetId(setId);
    setActiveSetId(setId);
    setSortBy('number');
    setSearch('');
    setFilter('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReturnToRoulette = () => {
    setActiveSetId(null);
    setSearch('');
    setFilter('all');
  };

  const cycleSort = () => {
    setSortBy((prev) =>
      prev === 'recent'
        ? 'number'
        : prev === 'number'
          ? 'price-desc'
          : prev === 'price-desc'
            ? 'price-asc'
            : 'recent',
    );
  };

  const sortLabel =
    sortBy === 'recent'
      ? 'Recentes'
      : sortBy === 'number'
        ? 'Nº Carta'
        : sortBy === 'price-desc'
          ? 'Maior R$'
          : 'Menor R$';

  return (
    <div className="binder-view">
      {/* Portfolio Value Hero Banner */}
      <div className="vault-value-hero">
        <div className="vault-value-main">
          <div className="section-kicker" style={{ color: '#6ee7b7' }}>
            <TrendingUp size={15} />
            <span>Valor Estimado da Coleção</span>
          </div>
          <div className="vault-value-amount">{formatBrl(stats.totalValueBrl)}</div>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            className="secondary-action-btn"
            onClick={onSyncPrices}
            disabled={isSyncingPrices}
            title="Atualizar cotações de mercado via TCGdex"
          >
            <RefreshCw size={14} className={isSyncingPrices ? 'spin-icon' : ''} />
            <span>{isSyncingPrices ? 'Atualizando...' : 'Atualizar Preços'}</span>
          </button>
        )}
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <span className="stat-card-label">Boosters Abertos</span>
          <span className="stat-card-value">{stats.packsOpened}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Coleções</span>
          <span className="stat-card-value">{setAlbums.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Cartas Únicas</span>
          <span className="stat-card-value">{stats.uniqueCards}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Hits Especiais</span>
          <span className="stat-card-value">{stats.hitsCount}</span>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="empty-binder">
          <div className="pokeball-emblem" aria-hidden="true" />
          <h3>Sua pasta de coleção está vazia</h3>
          <p>
            Abra seu primeiro booster para organizar suas cartas por coleção, acompanhar o progresso de cada expansão e ver o valor!
          </p>
          <button type="button" className="primary-action-btn" onClick={onGoOpenPacks}>
            <Sparkles size={16} />
            <span>Abrir Primeiro Booster</span>
          </button>
        </div>
      ) : (
        <>
          {/* Mode Switcher Bar: Por Coleção (Roleta) vs Todas as Cartas */}
          <div className="binder-mode-bar">
            {activeAlbum ? (
              <div className="album-active-header">
                <button
                  type="button"
                  className="secondary-action-btn"
                  style={{ padding: '8px 14px', fontSize: 13 }}
                  onClick={() => {
                    if (filtered.length > 0) {
                      setBinderCloseSignal((s) => s + 1);
                    } else {
                      handleReturnToRoulette();
                    }
                  }}
                >
                  <ArrowLeft size={15} />
                  <span>Fechar e Voltar aos Binders</span>
                </button>

                <div className="album-active-title">
                  {activeAlbum.logo && (
                    <img src={activeAlbum.logo} alt="" className="album-active-logo" />
                  )}
                  <div>
                    <h3>{activeAlbum.setName}</h3>
                    <span className="album-active-sub">
                      {activeAlbum.setId.toUpperCase()} • {activeAlbum.uniqueCardIds}
                      {activeAlbum.totalInSet ? ` / ${activeAlbum.totalInSet}` : ''} cartas •{' '}
                      <strong style={{ color: '#6ee7b7' }}>{formatBrl(activeAlbum.valueBrl)}</strong>
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="binder-view-toggle">
                <button
                  type="button"
                  className={`binder-toggle-btn ${viewMode === 'by-set' ? 'is-active' : ''}`}
                  onClick={() => {
                    setViewMode('by-set');
                    setSearch('');
                  }}
                >
                  <FolderOpen size={15} />
                  <span>Meus Binders ({setAlbums.length})</span>
                </button>
                <button
                  type="button"
                  className={`binder-toggle-btn ${viewMode === 'all' ? 'is-active' : ''}`}
                  onClick={() => {
                    setViewMode('all');
                    setActiveSetId(null);
                  }}
                >
                  <LayoutGrid size={15} />
                  <span>Todas as Cartas ({stats.uniqueCards})</span>
                </button>
              </div>
            )}

            <div className="binder-mode-right">
              {!confirmClear ? (
                <button type="button" className="danger-btn" onClick={() => setConfirmClear(true)}>
                  <Trash2 size={14} />
                  <span>Limpar Coleção</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => {
                    onClearVault();
                    setActiveSetId(null);
                    setConfirmClear(false);
                  }}
                  onBlur={() => setConfirmClear(false)}
                >
                  <span>Confirmar limpeza?</span>
                </button>
              )}
            </div>
          </div>

          {/* VIEW 1: ARCADE COVER-FLOW ROULETTE OF ALL MY BINDERS */}
          {viewMode === 'by-set' && !activeAlbum ? (
            <>
              <div className="binder-toolbar">
                <div className="section-kicker">
                  <FolderOpen size={14} color="var(--poke-yellow)" />
                  <span>Roleta de Binders</span>
                </div>
                <div className="expansion-search-wrap">
                  <Search size={15} color="var(--text-muted)" />
                  <input
                    type="text"
                    className="expansion-search-input"
                    placeholder="Buscar binder..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              {filteredAlbums.length === 0 ? (
                <div className="empty-binder" style={{ padding: '42px 24px' }}>
                  <h3>Nenhum binder encontrado</h3>
                  <p>Tente buscar por outro nome ou código de expansão.</p>
                </div>
              ) : (
                <BinderRoulette
                  key={search}
                  albums={filteredAlbums}
                  initialSelectedSetId={lastSelectedSetId}
                  onSelectAndOpen={handleOpenAlbum}
                />
              )}
            </>
          ) : (
            /* VIEW 2: OPENED BINDER BOOK OR ALL-CARDS FLAT GRID */
            <>
              <div className="binder-toolbar">
                <div className="filter-pills">
                  {(
                    [
                      ['all', 'Todas'],
                      ['hits', 'Hits (Ultra / IR / Secret)'],
                      ['secret', 'IR & Secretas'],
                      ['holo', 'Todas Foils'],
                      ['reverse', 'Reverse Holo'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`filter-pill ${filter === key ? 'is-active' : ''}`}
                      onClick={() => setFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="binder-search-actions">
                  <div className="expansion-search-wrap" style={{ flex: 1 }}>
                    <Search size={15} color="var(--text-muted)" />
                    <input
                      type="text"
                      className="expansion-search-input"
                      placeholder={
                        activeAlbum ? `Buscar em ${activeAlbum.setName}...` : 'Buscar carta ou expansão...'
                      }
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>

                  <button
                    type="button"
                    className="icon-pill-btn"
                    onClick={cycleSort}
                    title="Ordenar cartas"
                  >
                    <ArrowDownWideNarrow size={14} />
                    <span>{sortLabel}</span>
                  </button>
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className="empty-binder" style={{ padding: '42px 24px' }}>
                  <h3>Nenhuma carta encontrada</h3>
                  <p>Tente limpar os filtros ou buscar por outro Pokémon.</p>
                </div>
              ) : activeAlbum ? (
                <CollectionBinderBook
                  key={activeAlbum.setId}
                  entries={filtered}
                  setName={activeAlbum.setName}
                  setId={activeAlbum.setId}
                  logo={activeAlbum.logo}
                  accent={activeAlbum.accent}
                  secondary={activeAlbum.secondary}
                  uniqueCardIds={activeAlbum.uniqueCardIds}
                  totalInSet={activeAlbum.totalInSet}
                  valueBrl={activeAlbum.valueBrl}
                  rates={rates}
                  animateOpenOnMount={true}
                  closeSignal={binderCloseSignal}
                  onInspectCard={onInspectCard}
                  onCloseComplete={handleReturnToRoulette}
                />
              ) : (
                <div className="cards-grid">
                  {filtered.map((entry, idx) => {
                    const unitBrl = convertPriceToBrl(entry.card.price, rates);
                    return (
                      <div
                        key={entry.key}
                        className="grid-card-slot"
                        style={{ '--stagger': Math.min(idx, 12) } as React.CSSProperties}
                      >
                        <PokemonCard
                          card={entry.card}
                          flipped={true}
                          duplicateCount={entry.count}
                          onClick={() => onInspectCard(entry.card)}
                        />
                        <div className="grid-card-caption">
                          <span className="grid-card-title" title={entry.card.name}>
                            {entry.card.name}
                          </span>
                          <span className={`grid-card-price ${unitBrl && unitBrl >= 50 ? 'is-high' : ''}`}>
                            {unitBrl !== null ? formatBrl(unitBrl) : '—'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
