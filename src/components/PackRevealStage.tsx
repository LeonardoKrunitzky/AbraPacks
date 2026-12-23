'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Globe, Layers, RotateCcw, Sparkles, TrendingUp, Zap } from 'lucide-react';
import type { AppLanguage, ExchangeRates, PulledCard } from '../types/pokemon';
import { foilLabel, languageFullName } from '../services/tcgdex';
import { convertPriceToBrl, formatBrl, formatOriginalCurrency } from '../services/pricing';
import { soundEngine } from '../utils/sound';
import { PokemonCard } from './PokemonCard';

interface PackRevealStageProps {
  cards: PulledCard[];
  isGodPack: boolean;
  preferredLang: AppLanguage;
  resolvedLang: AppLanguage;
  usedFallback: boolean;
  rates: ExchangeRates;
  onInspectCard: (card: PulledCard) => void;
  onOpenAnother: () => void;
  onBackToPack: () => void;
}

export function PackRevealStage({
  cards,
  isGodPack,
  preferredLang,
  resolvedLang,
  usedFallback,
  rates,
  onInspectCard,
  onOpenAnother,
  onBackToPack,
}: PackRevealStageProps) {
  const [mode, setMode] = useState<'stack' | 'summary'>('stack');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [slidingIndex, setSlidingIndex] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);
  const slideTimersRef = useRef<number[]>([]);

  const currentCard = cards[currentIndex];
  const hitsCount = cards.filter((c) => c.isHit).length;
  const remainingAfterCurrent = Math.max(0, cards.length - 1 - currentIndex);

  const packTotalBrl = useMemo(() => {
    return cards.reduce((sum, c) => {
      const val = convertPriceToBrl(c.price, rates);
      return sum + (val ?? 0);
    }, 0);
  }, [cards, rates]);

  const currentCardBrl = currentCard ? convertPriceToBrl(currentCard.price, rates) : null;

  // Cleanup any active slide timers on unmount
  useEffect(() => {
    return () => {
      slideTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Play reveal sound on first card if it happens to be rare/hit (e.g. God Pack)
  useEffect(() => {
    if (cards[0] && cards[0].isHit) {
      soundEngine.playReveal(cards[0].rarityTier);
    }
  }, [cards]);

  const slideCurrentToBack = useCallback(() => {
    if (!currentCard || slidingIndex !== null) return;

    const departingIdx = currentIndex;
    const isLastCard = departingIdx >= cards.length - 1;

    setSlidingIndex(departingIdx);
    soundEngine.playFlip();

    // Right as the front card clears the edge of the pile, uncover the next card underneath!
    const t1 = window.setTimeout(() => {
      if (!isLastCard) {
        const nextIdx = departingIdx + 1;
        setCurrentIndex(nextIdx);
        const nextCard = cards[nextIdx];
        if (nextCard && nextCard.rarityTier !== 'common' && nextCard.rarityTier !== 'uncommon') {
          soundEngine.playReveal(nextCard.rarityTier);
        }
      }
    }, 190);

    // Finish tucking the card neatly behind the remaining deck
    const t2 = window.setTimeout(() => {
      setSlidingIndex(null);
      if (isLastCard) {
        setMode('summary');
      }
    }, 520);

    slideTimersRef.current.push(t1, t2);
  }, [currentCard, slidingIndex, currentIndex, cards]);

  const revealAllNow = useCallback(() => {
    slideTimersRef.current.forEach((id) => window.clearTimeout(id));
    slideTimersRef.current = [];
    setSlidingIndex(null);

    const bestTier = cards.some((c) => c.rarityTier === 'secret')
      ? 'secret'
      : cards.some((c) => c.rarityTier === 'illustration')
        ? 'illustration'
        : cards.some((c) => c.rarityTier === 'ultra')
          ? 'ultra'
          : 'holo';
    soundEngine.playReveal(bestTier);
    setMode('summary');
  }, [cards]);

  useEffect(() => {
    if (mode !== 'stack') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        slideCurrentToBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, slideCurrentToBack]);

  const fallbackBanner = usedFallback ? (
    <div className="fallback-lang-banner">
      <Globe size={14} />
      <span>
        Booster indisponível em {languageFullName(preferredLang)} — aberto automaticamente em{' '}
        <strong>{languageFullName(resolvedLang)}</strong>
      </span>
    </div>
  ) : null;

  if (mode === 'stack' && currentCard) {
    return (
      <div className="reveal-arena">
        {isGodPack && (
          <div className="god-pack-banner">
            <Zap size={16} />
            <span>GOD PACK DETECTADO! 10 HITS GARANTIDOS</span>
            <Zap size={16} />
          </div>
        )}

        {fallbackBanner}

        <div className="stack-stage">
          <div className="stack-progress-bar" aria-label={`Carta ${currentIndex + 1} de ${cards.length}`}>
            {cards.map((c, idx) => {
              const seen = idx <= currentIndex;
              return (
                <div
                  key={c.instanceId}
                  className={`stack-dot ${idx === currentIndex ? 'is-current' : ''} ${seen ? 'is-revealed' : ''} ${seen && c.isHit ? 'is-hit' : ''}`}
                />
              );
            })}
          </div>

          {/* Physical 10-card Pack Opening Deck — clicking top card slides it behind the stack */}
          <div
            className="pack-deck-stage"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
              const delta = endX - touchStartX.current;
              touchStartX.current = null;
              if (Math.abs(delta) >= 40) {
                slideCurrentToBack();
              }
            }}
          >
            <div className={`stack-aura tier-${currentCard.rarityTier}`} />

            <div className="pack-deck-pile">
              {cards.map((card, idx) => {
                const isSliding = idx === slidingIndex;
                const isFront = idx === currentIndex && !isSliding;
                const isUpcoming = idx > currentIndex && !isSliding;
                const isTuckedBack = idx < currentIndex && !isSliding;

                // Determine exact stacking position & z-index so the pile feels physical
                let layerClass = 'deck-card-layer';
                let styleVars: React.CSSProperties = {};

                if (isSliding) {
                  layerClass += ' is-sliding-to-back';
                } else if (isFront) {
                  layerClass += ' is-front';
                  styleVars = { zIndex: 30 };
                } else if (isUpcoming) {
                  const depth = idx - currentIndex; // 1, 2, 3...
                  const clamped = Math.min(depth, 4);
                  layerClass += ' is-upcoming';
                  styleVars = {
                    zIndex: 25 - depth,
                    '--depth': clamped,
                  } as React.CSSProperties;
                } else if (isTuckedBack) {
                  // Cards already viewed sit neatly behind all remaining cards!
                  const backPos = currentIndex - idx; // 1 = most recently tucked
                  const clamped = Math.min(backPos, 4);
                  layerClass += ' is-tucked-back';
                  styleVars = {
                    zIndex: 10 - clamped,
                    '--back-depth': clamped,
                  } as React.CSSProperties;
                }

                // Only render faces for nearby cards + front + sliding for crisp performance
                const shouldShowFront = isFront || isSliding || isTuckedBack || idx === currentIndex + 1;

                return (
                  <div key={card.instanceId} className={layerClass} style={styleVars}>
                    <PokemonCard
                      card={card}
                      flipped={shouldShowFront}
                      interactive={isFront}
                      showBadges={isFront}
                      onClick={isFront ? slideCurrentToBack : undefined}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="stack-card-meta">
            <h2 className="stack-card-name">{currentCard.name}</h2>
            <div className="rarity-chip-row">
              <span className={`rarity-pill rarity-pill--${currentCard.rarityTier}`}>
                {currentCard.isHit && <Sparkles size={12} />}
                {currentCard.rarity}
              </span>
              <span className="rarity-pill">{foilLabel(currentCard.foil)}</span>
              {currentCardBrl !== null && currentCard.price && (
                <span
                  className="rarity-pill rarity-pill--price"
                  title={`${formatOriginalCurrency(currentCard.price.originalAmount, currentCard.price.originalCurrency)} (${currentCard.price.source})`}
                >
                  <TrendingUp size={12} />
                  {formatBrl(currentCardBrl)}
                </span>
              )}
              <span className="rarity-pill" style={{ fontFamily: 'var(--font-mono)' }}>
                {currentIndex + 1} / {cards.length}
              </span>
            </div>
            <span className="stack-slide-hint">
              {remainingAfterCurrent > 0
                ? `Toque na carta para passá-la para trás do bolo (${remainingAfterCurrent} ${remainingAfterCurrent === 1 ? 'restante' : 'restantes'})`
                : 'Última carta do booster! Toque para ver o resumo completo'}
            </span>
          </div>

          <div className="stack-actions">
            <button
              type="button"
              className="primary-action-btn"
              onClick={slideCurrentToBack}
              disabled={slidingIndex !== null}
            >
              <Sparkles size={16} />
              <span>
                {remainingAfterCurrent > 0 ? 'Passar para Trás' : 'Finalizar Booster'}
              </span>
            </button>

            <button
              type="button"
              className="secondary-action-btn"
              onClick={() => onInspectCard(currentCard)}
            >
              <Eye size={15} />
              <span>Inspecionar</span>
            </button>

            <button type="button" className="secondary-action-btn" onClick={revealAllNow}>
              <Layers size={15} />
              <span>Ver Todas</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="reveal-arena">
      {isGodPack && (
        <div className="god-pack-banner">
          <Zap size={16} />
          <span>GOD PACK! TODAS AS CARTAS SÃO HITS</span>
          <Zap size={16} />
        </div>
      )}

      {fallbackBanner}

      <div className="summary-header">
        <div className="summary-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2>Resumo do Booster</h2>
            {packTotalBrl > 0 && (
              <span className="rarity-pill rarity-pill--price">
                <TrendingUp size={13} />
                Total: {formatBrl(packTotalBrl)}
              </span>
            )}
          </div>
          <p>
            {hitsCount > 0
              ? `Você tirou ${hitsCount} ${hitsCount === 1 ? 'Hit especial' : 'Hits especiais'}! Clique em qualquer carta para inspecionar em 3D.`
              : 'Todas as 10 cartas foram adicionadas à sua coleção. Clique em uma carta para inspecionar.'}
          </p>
        </div>

        <div className="stack-actions">
          <button type="button" className="secondary-action-btn" onClick={onBackToPack}>
            <RotateCcw size={15} />
            <span>Trocar Expansão</span>
          </button>
          <button type="button" className="primary-action-btn" onClick={onOpenAnother}>
            <Sparkles size={16} />
            <span>Abrir Outro Booster</span>
          </button>
        </div>
      </div>

      <div className="cards-grid">
        {cards.map((card, idx) => {
          const priceBrl = convertPriceToBrl(card.price, rates);
          return (
            <div
              key={card.instanceId}
              className="grid-card-slot"
              style={{ '--stagger': idx } as React.CSSProperties}
            >
              <PokemonCard
                card={card}
                flipped={true}
                onClick={() => onInspectCard(card)}
                showBadges={true}
              />
              <div className="grid-card-caption">
                <span className="grid-card-title" title={card.name}>
                  {card.name}
                </span>
                <span className={`grid-card-price ${priceBrl && priceBrl >= 50 ? 'is-high' : ''}`}>
                  {priceBrl !== null ? formatBrl(priceBrl) : `#${card.localId}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
