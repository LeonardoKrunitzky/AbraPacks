'use client';

import { useCallback, useRef, useState } from 'react';
import type { PulledCard } from '../types/pokemon';
import { foilLabel } from '../services/tcgdex';

interface PokemonCardProps {
  card: PulledCard;
  flipped: boolean;
  onClick?: () => void;
  showBadges?: boolean;
  duplicateCount?: number;
  interactive?: boolean;
  touchTilt?: boolean;
}

export function PokemonCard({
  card,
  flipped,
  onClick,
  showBadges = true,
  duplicateCount,
  interactive = true,
  touchTilt = false,
}: PokemonCardProps) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [isInteracting, setIsInteracting] = useState(false);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || !sceneRef.current) return;
      if (e.pointerType === 'touch' && !touchTilt) return;
      const rect = sceneRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

      const rx = (0.5 - y) * 24;
      const ry = (x - 0.5) * 24;
      const px = x * 100;
      const py = y * 100;
      const bgX = 25 + x * 50;
      const bgY = 25 + y * 50;

      sceneRef.current.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      sceneRef.current.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      sceneRef.current.style.setProperty('--px', `${px.toFixed(1)}%`);
      sceneRef.current.style.setProperty('--py', `${py.toFixed(1)}%`);
      sceneRef.current.style.setProperty('--bg-x', `${bgX.toFixed(1)}%`);
      sceneRef.current.style.setProperty('--bg-y', `${bgY.toFixed(1)}%`);
      sceneRef.current.style.setProperty('--card-opacity', '1');
    },
    [interactive, touchTilt],
  );

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive) return;
      if (e.pointerType === 'touch' && !touchTilt) return;
      setIsInteracting(true);
    },
    [interactive, touchTilt],
  );

  const handlePointerLeave = useCallback(() => {
    setIsInteracting(false);
    if (!sceneRef.current) return;
    sceneRef.current.style.setProperty('--rx', '0deg');
    sceneRef.current.style.setProperty('--ry', '0deg');
    sceneRef.current.style.setProperty('--px', '50%');
    sceneRef.current.style.setProperty('--py', '50%');
    sceneRef.current.style.setProperty('--bg-x', '50%');
    sceneRef.current.style.setProperty('--bg-y', '50%');
    sceneRef.current.style.setProperty('--card-opacity', '0');
  }, []);

  const foilClass = `foil-${card.foil}`;

  const isClickable = Boolean(onClick);

  return (
    <div
      ref={sceneRef}
      className={`poke-card-scene ${flipped ? 'is-flipped' : ''} ${foilClass} ${isInteracting ? 'is-interacting' : ''} ${touchTilt ? 'is-touch-tilt' : ''}`}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerUp={touchTilt ? handlePointerLeave : undefined}
      onPointerCancel={handlePointerLeave}
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      aria-label={isClickable ? (flipped ? `${card.name} (${card.rarity})` : 'Revelar carta') : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
    >
      <div className="poke-card-tilt">
        <div className="poke-card-flipper">
          {/* Card Back */}
          <div className="poke-card-face poke-card-back">
            <div className="poke-card-back-ball" />
          </div>

          {/* Card Front + Holographic Shaders */}
          <div className="poke-card-face poke-card-front">
            <img
              src={card.image}
              alt={card.name}
              className="poke-card-img"
              loading="eager"
              draggable={false}
            />
            {card.foil !== 'normal' && <div className="poke-card-shine" />}
            {(card.foil === 'ultra' || card.foil === 'illustration' || card.foil === 'secret') && (
              <div className="poke-card-sparkle" />
            )}
            <div className="poke-card-glare" />

            {showBadges && flipped && (
              <div className="poke-card-badge-row">
                <div>
                  {card.isNew && <span className="card-pill card-pill--new">Nova</span>}
                  {duplicateCount && duplicateCount > 1 && (
                    <span className="card-pill card-pill--count">×{duplicateCount}</span>
                  )}
                </div>
                {card.foil !== 'normal' && (
                  <span className="card-pill card-pill--foil">
                    {card.foil === 'reverse' ? 'Reverse' : foilLabel(card.foil).split(' ')[0]}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
