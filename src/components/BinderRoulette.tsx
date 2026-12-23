'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { formatBrl } from '../services/pricing';

export interface RouletteAlbumItem {
  setId: string;
  setName: string;
  logo?: string;
  accent: string;
  secondary: string;
  uniqueCardIds: number;
  totalOwned: number;
  totalInSet: number | null;
  hitsCount: number;
  valueBrl: number;
  previewImages: string[];
}

interface BinderRouletteProps {
  albums: RouletteAlbumItem[];
  initialSelectedSetId?: string | null;
  onSelectAndOpen: (setId: string) => void;
}

function RouletteBinderCover({
  album,
  isCenter,
}: {
  album: RouletteAlbumItem;
  isCenter: boolean;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const pct =
    album.totalInSet && album.totalInSet > 0
      ? Math.min(100, (album.uniqueCardIds / album.totalInSet) * 100)
      : null;

  return (
    <div className="roulette-binder-body">
      <div className="binder-closed-pages-edge" aria-hidden="true" />
      <div className="binder-cover-inner">
        <div className="binder-cover-spine-band" aria-hidden="true">
          <span className="binder-cover-spine-code">{album.setId.toUpperCase()}</span>
        </div>

        <div className="binder-cover-face-content roulette-cover-content">
          <div className="binder-cover-top-tag">
            <Sparkles size={11} />
            <span>9-Pocket Binder</span>
          </div>

          <div className="roulette-emblem-area">
            {album.logo && !logoFailed ? (
              <img
                src={album.logo}
                alt={album.setName}
                className="roulette-cover-logo"
                draggable={false}
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <h3 className="roulette-cover-title-lg">{album.setName}</h3>
            )}

            {/* Mini fan preview of top pulled cards peeking on the binder cover */}
            {album.previewImages.length > 0 && (
              <div className="roulette-mini-fan" aria-hidden="true">
                {album.previewImages.map((img, i) => (
                  <img
                    key={`${album.setId}-rf-${i}`}
                    src={img}
                    alt=""
                    className={`roulette-fan-card roulette-fan-card--${i}`}
                    loading="lazy"
                    draggable={false}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="binder-cover-stats-box roulette-stats-box">
            <div className="binder-cover-stat-row">
              <span>
                <strong>{album.uniqueCardIds}</strong>
                {album.totalInSet ? ` / ${album.totalInSet}` : ' cartas'}
              </span>
              <span className="binder-cover-value">{formatBrl(album.valueBrl)}</span>
            </div>
            {pct !== null && (
              <div className="album-progress-track">
                <div className="album-progress-fill" style={{ width: `${Math.max(4, pct)}%` }} />
              </div>
            )}
          </div>

          {isCenter && (
            <div className="binder-cover-open-cta roulette-open-cta">
              <BookOpen size={15} />
              <span>Abrir Fichário</span>
            </div>
          )}
        </div>

        <div className="binder-cover-clasp" aria-hidden="true">
          <div className="binder-cover-clasp-btn" />
        </div>
      </div>
    </div>
  );
}

export function BinderRoulette({
  albums,
  initialSelectedSetId,
  onSelectAndOpen,
}: BinderRouletteProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    if (!initialSelectedSetId) return 0;
    const found = albums.findIndex((a) => a.setId === initialSelectedSetId);
    return found >= 0 ? found : 0;
  });

  const touchStartX = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  const count = albums.length;
  const safeIndex = count > 0 ? ((selectedIndex % count) + count) % count : 0;
  const activeAlbum = albums[safeIndex] ?? null;

  const step = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      setSelectedIndex((prev) => (prev + delta + count) % count);
    },
    [count],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'Enter' && activeAlbum) {
        e.preventDefault();
        onSelectAndOpen(activeAlbum.setId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, activeAlbum, onSelectAndOpen]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
    if (Math.abs(primaryDelta) < 18) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 220) return;
    wheelLockRef.current = now;
    step(primaryDelta > 0 ? 1 : -1);
  };

  if (!activeAlbum) return null;

  // Compute circular shortest offset for arcade roulette wrap-around when >= 4 albums
  const getRelativeOffset = (idx: number): number => {
    let diff = idx - safeIndex;
    if (count >= 4) {
      if (diff > count / 2) diff -= count;
      if (diff < -count / 2) diff += count;
    }
    return diff;
  };

  return (
    <div
      className="roulette-shell"
      style={
        {
          '--roulette-accent': activeAlbum.accent,
          '--roulette-secondary': activeAlbum.secondary,
        } as React.CSSProperties
      }
    >
      {/* Arcade Selection Stage */}
      <div
        className="roulette-stage"
        onWheel={handleWheel}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(delta) >= 42) {
            step(delta < 0 ? 1 : -1);
          }
        }}
      >
        <div className="roulette-spotlight-floor" aria-hidden="true" />

        {count > 1 && (
          <button
            type="button"
            className="roulette-arrow roulette-arrow--left"
            onClick={() => step(-1)}
            aria-label="Fichário anterior"
          >
            <ChevronLeft size={26} />
          </button>
        )}

        <div className="roulette-track">
          {albums.map((album, idx) => {
            const offset = getRelativeOffset(idx);
            const absOffset = Math.abs(offset);
            // Hide far-away items beyond +/- 2 slots for crisp performance and clean arcade depth
            if (absOffset > 2) return null;

            const isCenter = offset === 0;
            const slotClass =
              offset === 0
                ? 'is-center'
                : offset === -1
                  ? 'is-left-1'
                  : offset === 1
                    ? 'is-right-1'
                    : offset <= -2
                      ? 'is-left-2'
                      : 'is-right-2';

            return (
              <button
                key={album.setId}
                type="button"
                className={`roulette-item ${slotClass}`}
                style={
                  {
                    '--binder-accent': album.accent,
                    '--binder-secondary': album.secondary,
                  } as React.CSSProperties
                }
                onClick={() => {
                  if (isCenter) {
                    onSelectAndOpen(album.setId);
                  } else {
                    setSelectedIndex(idx);
                  }
                }}
                aria-label={
                  isCenter
                    ? `Abrir fichário da coleção ${album.setName}`
                    : `Selecionar fichário ${album.setName}`
                }
              >
                <RouletteBinderCover album={album} isCenter={isCenter} />
              </button>
            );
          })}
        </div>

        {count > 1 && (
          <button
            type="button"
            className="roulette-arrow roulette-arrow--right"
            onClick={() => step(1)}
            aria-label="Próximo fichário"
          >
            <ChevronRight size={26} />
          </button>
        )}
      </div>

      {/* Selected Binder Info Ticker + Quick Jump Bar */}
      <div className="roulette-footer">
        <div className="roulette-selected-banner">
          <span className="roulette-selected-code">{activeAlbum.setId.toUpperCase()}</span>
          <h3>{activeAlbum.setName}</h3>
          <span className="roulette-selected-meta">
            {activeAlbum.hitsCount > 0 ? `${activeAlbum.hitsCount} hits • ` : ''}
            {activeAlbum.totalOwned} cartas no total •{' '}
            <strong>{formatBrl(activeAlbum.valueBrl)}</strong>
          </span>
        </div>

        {count > 1 && (
          <div className="roulette-quick-dots" role="tablist" aria-label="Coleções disponíveis">
            {albums.map((a, idx) => (
              <button
                key={`rdot-${a.setId}`}
                type="button"
                role="tab"
                aria-selected={idx === safeIndex}
                className={`roulette-pill-dot ${idx === safeIndex ? 'is-active' : ''}`}
                onClick={() => setSelectedIndex(idx)}
              >
                {a.setName}
              </button>
            ))}
          </div>
        )}

        <span className="stack-slide-hint">
          {count > 1
            ? 'Gire a roleta pelas setas, deslize ou clique nas laterais • Clique no fichário central para pegar e abrir'
            : 'Clique no fichário para pegar da mesa e abrir suas cartas'}
        </span>
      </div>
    </div>
  );
}
