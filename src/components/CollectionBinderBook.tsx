'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BookLock, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { CollectionEntry, ExchangeRates, PulledCard } from '../types/pokemon';
import { convertPriceToBrl, formatBrl } from '../services/pricing';
import { soundEngine } from '../utils/sound';
import { PokemonCard } from './PokemonCard';

interface CollectionBinderBookProps {
  entries: CollectionEntry[];
  setName: string;
  setId: string;
  logo?: string;
  accent: string;
  secondary: string;
  uniqueCardIds: number;
  totalInSet: number | null;
  valueBrl: number;
  rates: ExchangeRates;
  animateOpenOnMount?: boolean;
  closeSignal?: number;
  onInspectCard: (card: PulledCard, fromBinder?: boolean) => void;
  onOpenComplete?: () => void;
  onCloseComplete: () => void;
}

type CoverState = 'opening' | 'open' | 'closing';

const POCKETS_PER_PAGE = 9; // Authentic 3×3 9-pocket Pokémon TCG binder page

function useIsSpreadViewport(): boolean {
  const [isSpread, setIsSpread] = useState<boolean>(true);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1040px)');
    const onChange = (e: MediaQueryListEvent) => setIsSpread(e.matches);
    const frameId = window.requestAnimationFrame(() => {
      setIsSpread(mq.matches);
    });
    mq.addEventListener('change', onChange);
    return () => {
      window.cancelAnimationFrame(frameId);
      mq.removeEventListener('change', onChange);
    };
  }, []);

  return isSpread;
}

function getSheetItems(
  entries: CollectionEntry[],
  pageIndexZeroBased: number,
): Array<CollectionEntry | null> {
  const start = pageIndexZeroBased * POCKETS_PER_PAGE;
  return Array.from({ length: POCKETS_PER_PAGE }, (_, i) => entries[start + i] ?? null);
}

interface BinderCoverContentProps {
  setName: string;
  setId: string;
  logo?: string;
  uniqueCardIds: number;
  totalInSet: number | null;
  valueBrl: number;
}

function BinderCoverFront({
  setName,
  setId,
  logo,
  uniqueCardIds,
  totalInSet,
  valueBrl,
}: BinderCoverContentProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const pct =
    totalInSet && totalInSet > 0 ? Math.min(100, (uniqueCardIds / totalInSet) * 100) : null;

  return (
    <div className="binder-cover-inner">
      <div className="binder-cover-spine-band" aria-hidden="true">
        <span className="binder-cover-spine-code">{setId.toUpperCase()}</span>
      </div>

      <div className="binder-cover-face-content">
        <div className="binder-cover-top-tag">
          <Sparkles size={12} />
          <span>Fichário de Colecionador • 9-Pocket</span>
        </div>

        <div className="binder-cover-emblem-block">
          <div className="binder-cover-pokeball-ring" aria-hidden="true">
            <div className="pokeball-emblem" />
          </div>

          {logo && !logoFailed ? (
            <img
              src={logo}
              alt={setName}
              className="binder-cover-logo"
              draggable={false}
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <h3 className="binder-cover-title-lg">{setName}</h3>
          )}

          {logo && !logoFailed && <div className="binder-cover-subtitle">{setName}</div>}
        </div>

        <div className="binder-cover-stats-box">
          <div className="binder-cover-stat-row">
            <span>
              <strong>{uniqueCardIds}</strong>
              {totalInSet ? ` / ${totalInSet} cartas` : ' cartas únicas'}
            </span>
            <span className="binder-cover-value">{formatBrl(valueBrl)}</span>
          </div>

          {pct !== null && (
            <div className="album-progress-track">
              <div className="album-progress-fill" style={{ width: `${Math.max(4, pct)}%` }} />
            </div>
          )}
        </div>
      </div>

      <div className="binder-cover-clasp" aria-hidden="true">
        <div className="binder-cover-clasp-btn" />
      </div>
    </div>
  );
}

interface BinderSheetProps {
  pageNumber: number;
  side: 'left' | 'right' | 'single';
  items: Array<CollectionEntry | null>;
  setId: string;
  rates: ExchangeRates;
  pullingKey?: string | null;
  interactive?: boolean;
  onPullCard?: (entry: CollectionEntry) => void;
}

function BinderSheet({
  pageNumber,
  side,
  items,
  setId,
  rates,
  pullingKey = null,
  interactive = true,
  onPullCard,
}: BinderSheetProps) {
  const filledCount = items.filter(Boolean).length;
  const sideClass =
    side === 'left'
      ? 'binder-page binder-page--left'
      : 'binder-page binder-page--right';

  return (
    <div className={sideClass}>
      <div className="binder-page-header">
        <span>{setId.toUpperCase()} • Pág. {pageNumber}</span>
        <span>{filledCount} / {POCKETS_PER_PAGE} slots</span>
      </div>

      <div className="binder-pockets-grid">
        {items.map((entry, idx) => {
          const slotNum = (pageNumber - 1) * POCKETS_PER_PAGE + idx + 1;
          if (!entry) {
            return (
              <div key={`empty-${pageNumber}-${idx}`} className="binder-pocket binder-pocket--empty">
                <div className="binder-empty-slot">
                  <div className="binder-empty-ball" aria-hidden="true" />
                  <span className="binder-empty-slot-num">
                    #{String(slotNum).padStart(2, '0')}
                  </span>
                </div>
                <div className="binder-pocket-meta">
                  <span className="binder-pocket-name" style={{ color: 'var(--text-muted)' }}>
                    Slot vazio
                  </span>
                </div>
              </div>
            );
          }

          const isPulling = pullingKey === entry.key;
          const unitBrl = convertPriceToBrl(entry.card.price, rates);

          return (
            <div
              key={entry.key}
              className={`binder-pocket binder-pocket--filled ${isPulling ? 'is-pulling-out' : ''}`}
            >
              <div className="binder-pocket-card-frame">
                <PokemonCard
                  card={entry.card}
                  flipped={true}
                  interactive={interactive && !isPulling}
                  duplicateCount={entry.count}
                  onClick={interactive ? () => onPullCard?.(entry) : undefined}
                />
                <div className="binder-pocket-sleeve-glare" aria-hidden="true" />
              </div>

              <div className="binder-pocket-meta">
                <span className="binder-pocket-name" title={`#${entry.card.localId} ${entry.card.name}`}>
                  #{entry.card.localId} {entry.card.name}
                </span>
                <span className={`binder-pocket-price ${unitBrl && unitBrl >= 50 ? 'is-high' : ''}`}>
                  {unitBrl !== null ? formatBrl(unitBrl) : '—'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface PageTurnState {
  direction: 'next' | 'prev';
  fromView: number;
  toView: number;
  isSpreadMode: boolean;
}

export function CollectionBinderBook({
  entries,
  setName,
  setId,
  logo,
  accent,
  secondary,
  uniqueCardIds,
  totalInSet,
  valueBrl,
  rates,
  animateOpenOnMount = true,
  closeSignal = 0,
  onInspectCard,
  onOpenComplete,
  onCloseComplete,
}: CollectionBinderBookProps) {
  const isSpread = useIsSpreadViewport();
  const [coverState, setCoverState] = useState<CoverState>(animateOpenOnMount ? 'opening' : 'open');
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [turnState, setTurnState] = useState<PageTurnState | null>(null);
  const [pullingKey, setPullingKey] = useState<string | null>(null);

  const coverTimerRef = useRef<number | null>(null);
  const turnTimerRef = useRef<number | null>(null);
  const pullTimerRef = useRef<number | null>(null);
  const lastCloseSignalRef = useRef(closeSignal);
  const onOpenCompleteRef = useRef(onOpenComplete);
  useEffect(() => {
    onOpenCompleteRef.current = onOpenComplete;
  }, [onOpenComplete]);

  const entriesSignature = `${entries.length}:${entries[0]?.key ?? ''}:${entries[entries.length - 1]?.key ?? ''}`;
  const prevEntriesSigRef = useRef(entriesSignature);

  // Reset pagination and cancel any in-flight page turn when filtered/sorted entries change
  useEffect(() => {
    if (prevEntriesSigRef.current === entriesSignature) return;
    prevEntriesSigRef.current = entriesSignature;
    if (turnTimerRef.current !== null) {
      window.clearTimeout(turnTimerRef.current);
      turnTimerRef.current = null;
    }
    const id = window.requestAnimationFrame(() => {
      setTurnState(null);
      setSpreadIndex(0);
    });
    return () => window.cancelAnimationFrame(id);
  }, [entriesSignature]);

  const cardsPerView = isSpread ? POCKETS_PER_PAGE * 2 : POCKETS_PER_PAGE;
  const totalViews = Math.max(1, Math.ceil(entries.length / cardsPerView));
  const safeViewIndex = Math.min(spreadIndex, totalViews - 1);

  // Play the fluid "pick up from table & bring closer while opening" animation immediately on mount
  useEffect(() => {
    if (!animateOpenOnMount) return;
    soundEngine.playBinderOpen();

    coverTimerRef.current = window.setTimeout(() => {
      setCoverState('open');
      coverTimerRef.current = null;
      onOpenCompleteRef.current?.();
    }, 900);

    return () => {
      if (coverTimerRef.current !== null) {
        window.clearTimeout(coverTimerRef.current);
        coverTimerRef.current = null;
      }
    };
  }, [animateOpenOnMount]);

  useEffect(() => {
    return () => {
      if (coverTimerRef.current !== null) window.clearTimeout(coverTimerRef.current);
      if (turnTimerRef.current !== null) window.clearTimeout(turnTimerRef.current);
      if (pullTimerRef.current !== null) window.clearTimeout(pullTimerRef.current);
    };
  }, []);

  const triggerCloseAndReturn = useCallback(
    (force = false) => {
      if (coverState === 'closing') return;
      if (!force && (coverState !== 'open' || turnState !== null || pullingKey !== null)) return;

      if (coverTimerRef.current !== null) {
        window.clearTimeout(coverTimerRef.current);
        coverTimerRef.current = null;
      }
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
        turnTimerRef.current = null;
      }
      if (pullTimerRef.current !== null) {
        window.clearTimeout(pullTimerRef.current);
        pullTimerRef.current = null;
      }
      setTurnState(null);
      setPullingKey(null);

      // If user hit Back while cover was still opening, return immediately
      if (coverState === 'opening') {
        onCloseComplete();
        return;
      }

      soundEngine.playBinderClose();
      setCoverState('closing');

      coverTimerRef.current = window.setTimeout(() => {
        coverTimerRef.current = null;
        onCloseComplete();
      }, 820);
    },
    [coverState, turnState, pullingKey, onCloseComplete],
  );

  // Allow external header "Fechar e Voltar" button to trigger the close even mid-animation
  useEffect(() => {
    if (closeSignal !== lastCloseSignalRef.current) {
      lastCloseSignalRef.current = closeSignal;
      const id = window.requestAnimationFrame(() => {
        triggerCloseAndReturn(true);
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [closeSignal, triggerCloseAndReturn]);

  const navigateToView = useCallback(
    (targetView: number) => {
      if (coverState !== 'open') return;
      const clamped = Math.max(0, Math.min(totalViews - 1, targetView));
      if (clamped === safeViewIndex || turnState !== null || pullingKey !== null) return;

      const direction: 'next' | 'prev' = clamped > safeViewIndex ? 'next' : 'prev';
      soundEngine.playPageTurn();

      setTurnState({
        direction,
        fromView: safeViewIndex,
        toView: clamped,
        isSpreadMode: isSpread,
      });

      const durationMs = isSpread ? 560 : 480;
      turnTimerRef.current = window.setTimeout(() => {
        setSpreadIndex(clamped);
        setTurnState(null);
        turnTimerRef.current = null;
      }, durationMs);
    },
    [coverState, totalViews, safeViewIndex, turnState, pullingKey, isSpread],
  );

  const handlePullCard = useCallback(
    (entry: CollectionEntry) => {
      if (coverState !== 'open' || turnState !== null || pullingKey !== null) return;
      setPullingKey(entry.key);
      soundEngine.playFlip();

      pullTimerRef.current = window.setTimeout(() => {
        onInspectCard(entry.card, true);
        setPullingKey(null);
        pullTimerRef.current = null;
      }, 310);
    },
    [coverState, turnState, pullingKey, onInspectCard],
  );

  useEffect(() => {
    if (coverState !== 'open') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        navigateToView(safeViewIndex - 1);
      } else if (e.key === 'ArrowRight') {
        navigateToView(safeViewIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [coverState, navigateToView, safeViewIndex]);

  let baseLeftPageIdx = isSpread ? safeViewIndex * 2 : safeViewIndex;
  let baseRightPageIdx = safeViewIndex * 2 + 1;

  if (turnState && turnState.isSpreadMode) {
    if (turnState.direction === 'next') {
      baseLeftPageIdx = turnState.fromView * 2;
      baseRightPageIdx = turnState.toView * 2 + 1;
    } else {
      baseLeftPageIdx = turnState.toView * 2;
      baseRightPageIdx = turnState.fromView * 2 + 1;
    }
  } else if (turnState && !turnState.isSpreadMode) {
    baseLeftPageIdx = turnState.direction === 'next' ? turnState.toView : turnState.fromView;
  }

  const baseLeftItems = getSheetItems(entries, baseLeftPageIdx);
  const baseRightItems = isSpread ? getSheetItems(entries, baseRightPageIdx) : [];

  const displayView = turnState ? turnState.toView : safeViewIndex;
  const displayLeftPageNum = isSpread ? displayView * 2 + 1 : displayView + 1;
  const displayRightPageNum = displayView * 2 + 2;
  const totalPages = isSpread ? totalViews * 2 : totalViews;

  const turningFrontIdx =
    turnState && turnState.isSpreadMode
      ? turnState.direction === 'next'
        ? turnState.fromView * 2 + 1
        : turnState.fromView * 2
      : turnState
        ? turnState.direction === 'next'
          ? turnState.fromView
          : turnState.toView
        : 0;

  const turningBackIdx =
    turnState && turnState.isSpreadMode
      ? turnState.direction === 'next'
        ? turnState.toView * 2
        : turnState.toView * 2 + 1
      : 0;

  return (
    <div
      className="binder-book-shell"
      style={
        {
          '--binder-accent': accent,
          '--binder-secondary': secondary,
        } as React.CSSProperties
      }
    >
      <div className="binder-perspective-stage">
        <div
          className={`binder-book ${isSpread ? 'is-spread-mode' : 'is-single-mode'} ${coverState === 'opening' ? 'is-cover-opening' : ''} ${coverState === 'closing' ? 'is-cover-closing' : ''}`}
          aria-label={`Fichário da coleção ${setName}`}
        >
          {/* Front Leather Cover Flap: ONLY visible in front from 0° to -90° so it NEVER clips inside as Page 1! */}
          {(coverState === 'opening' || coverState === 'closing') && (
            <div
              className={`binder-cover-flap ${isSpread ? 'binder-cover-flap--spread' : 'binder-cover-flap--single'} binder-cover-flap--${coverState}`}
              aria-hidden="true"
            >
              <div className="binder-cover-flap-face binder-cover-flap-face--front">
                <BinderCoverFront
                  setName={setName}
                  setId={setId}
                  logo={logo}
                  uniqueCardIds={uniqueCardIds}
                  totalInSet={totalInSet}
                  valueBrl={valueBrl}
                />
              </div>
            </div>
          )}

          <div className={`binder-spread ${isSpread ? '' : 'is-single'}`}>
            {isSpread ? (
              <>
                <BinderSheet
                  pageNumber={baseLeftPageIdx + 1}
                  side="left"
                  items={baseLeftItems}
                  setId={setId}
                  rates={rates}
                  pullingKey={pullingKey}
                  interactive={coverState === 'open' && !turnState}
                  onPullCard={handlePullCard}
                />

                <div className="binder-spine" aria-hidden="true">
                  <div className="binder-ring" />
                  <div className="binder-ring" />
                  <div className="binder-ring" />
                </div>

                <BinderSheet
                  pageNumber={baseRightPageIdx + 1}
                  side="right"
                  items={baseRightItems}
                  setId={setId}
                  rates={rates}
                  pullingKey={pullingKey}
                  interactive={coverState === 'open' && !turnState}
                  onPullCard={handlePullCard}
                />

                {turnState && turnState.isSpreadMode && (
                  <div
                    key={`turn-${turnState.fromView}-${turnState.toView}`}
                    className={`binder-turning-sheet binder-turning-sheet--${turnState.direction}`}
                    aria-hidden="true"
                  >
                    <div className="binder-turning-face binder-turning-face--front">
                      <BinderSheet
                        pageNumber={turningFrontIdx + 1}
                        side={turnState.direction === 'next' ? 'right' : 'left'}
                        items={getSheetItems(entries, turningFrontIdx)}
                        setId={setId}
                        rates={rates}
                        interactive={false}
                      />
                    </div>
                    <div className="binder-turning-face binder-turning-face--back">
                      <BinderSheet
                        pageNumber={turningBackIdx + 1}
                        side={turnState.direction === 'next' ? 'left' : 'right'}
                        items={getSheetItems(entries, turningBackIdx)}
                        setId={setId}
                        rates={rates}
                        interactive={false}
                      />
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="binder-spine" aria-hidden="true">
                  <div className="binder-ring" />
                  <div className="binder-ring" />
                  <div className="binder-ring" />
                </div>

                <BinderSheet
                  pageNumber={baseLeftPageIdx + 1}
                  side="single"
                  items={baseLeftItems}
                  setId={setId}
                  rates={rates}
                  pullingKey={pullingKey}
                  interactive={coverState === 'open' && !turnState}
                  onPullCard={handlePullCard}
                />

                {turnState && !turnState.isSpreadMode && (
                  <div
                    key={`turn-single-${turnState.fromView}-${turnState.toView}`}
                    className={`binder-turning-sheet binder-turning-sheet--single-${turnState.direction}`}
                    aria-hidden="true"
                  >
                    <div className="binder-turning-face binder-turning-face--front">
                      <BinderSheet
                        pageNumber={turningFrontIdx + 1}
                        side="single"
                        items={getSheetItems(entries, turningFrontIdx)}
                        setId={setId}
                        rates={rates}
                        interactive={false}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Binder Controls: Page-Turn + Close Binder to Shelf */}
      <div className={`binder-pagination ${coverState !== 'open' ? 'is-fading-out' : ''}`}>
        <button
          type="button"
          className="secondary-action-btn"
          disabled={coverState !== 'open' || safeViewIndex <= 0 || turnState !== null}
          onClick={() => navigateToView(safeViewIndex - 1)}
        >
          <ChevronLeft size={16} />
          <span>Página Anterior</span>
        </button>

        <div className="binder-page-indicator">
          <span>
            {isSpread
              ? `Páginas ${displayLeftPageNum}–${displayRightPageNum} de ${totalPages}`
              : `Página ${displayLeftPageNum} de ${totalPages}`}
          </span>

          {totalViews > 1 && totalViews <= 8 && (
            <div className="binder-page-pills">
              {Array.from({ length: totalViews }, (_, i) => (
                <button
                  key={`pg-${i}`}
                  type="button"
                  className={`binder-page-dot ${i === displayView ? 'is-active' : ''}`}
                  disabled={coverState !== 'open' || turnState !== null}
                  onClick={() => navigateToView(i)}
                  aria-label={`Ir para folha ${i + 1}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            className="binder-close-cover-btn"
            disabled={coverState !== 'open' || turnState !== null || pullingKey !== null}
            onClick={() => triggerCloseAndReturn(false)}
            title="Fechar o fichário e voltar para a estante de coleções"
          >
            <BookLock size={14} />
            <span>Fechar Fichário</span>
          </button>
        </div>

        <button
          type="button"
          className="secondary-action-btn"
          disabled={coverState !== 'open' || safeViewIndex >= totalViews - 1 || turnState !== null}
          onClick={() => navigateToView(safeViewIndex + 1)}
        >
          <span>Próxima Página</span>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
