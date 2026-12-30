'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Scissors, Sparkles } from 'lucide-react';
import type { AppLanguage, ExpansionSummary } from '../types/pokemon';
import { languageBadgeLabel } from '../services/tcgdex';

interface BoosterArtItem {
  name: string;
  imageUrl: string;
  fallbackUrl: string;
}

interface BoosterPackProps {
  expansion: ExpansionSummary;
  preferredLang: AppLanguage;
  isLoading: boolean;
  isTearing: boolean;
  onOpenPack: () => void;
}

const clientArtCache = new Map<string, BoosterArtItem[]>();

export function BoosterPack({
  expansion,
  preferredLang,
  isLoading,
  isTearing,
  onOpenPack,
}: BoosterPackProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const tearTrackRef = useRef<HTMLDivElement>(null);
  const [tearProgress, setTearProgress] = useState(0);
  const [isDraggingTear, setIsDraggingTear] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [symbolError, setSymbolError] = useState(false);

  const [artworks, setArtworks] = useState<BoosterArtItem[]>(() => {
    const key = `${expansion.primaryLang}:${expansion.id}`;
    return clientArtCache.get(key) ?? [];
  });
  const [artIndex, setArtIndex] = useState(0);
  const [artLoadFailed, setArtLoadFailed] = useState(false);
  const [useFallbackArtUrl, setUseFallbackArtUrl] = useState(false);

  useEffect(() => {
    const key = `${expansion.primaryLang}:${expansion.id}`;
    if (clientArtCache.has(key)) return;

    let active = true;
    fetch(
      `/api/booster-art?setId=${encodeURIComponent(expansion.id)}&primaryLang=${encodeURIComponent(expansion.primaryLang)}`,
    )
      .then(async (res) => {
        if (!res.ok) return { ok: false as const, artworks: [] as BoosterArtItem[] };
        const data = (await res.json()) as { artworks?: BoosterArtItem[] };
        return {
          ok: true as const,
          artworks: Array.isArray(data.artworks) ? data.artworks : [],
        };
      })
      .then(({ ok, artworks: list }) => {
        if (!active) return;
        if (ok) {
          clientArtCache.set(key, list);
        }
        setArtworks(list);
        setArtIndex(0);
        setArtLoadFailed(false);
        setUseFallbackArtUrl(false);
      })
      .catch(() => {
        if (active) setArtworks([]);
      });

    return () => {
      active = false;
    };
  }, [expansion.id, expansion.primaryLang]);

  // Reset tear strip if pack generation failed and returned to idle sealed state
  useEffect(() => {
    if (!isLoading && !isTearing && !isDraggingTear && tearProgress > 0) {
      const id = window.requestAnimationFrame(() => {
        setTearProgress(0);
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [isLoading, isTearing, isDraggingTear, tearProgress]);

  const activeArt = !artLoadFailed && artworks.length > 0 ? artworks[artIndex % artworks.length] : null;
  const activeArtSrc = activeArt ? (useFallbackArtUrl ? activeArt.fallbackUrl : activeArt.imageUrl) : null;

  const handleArtError = () => {
    if (activeArt && !useFallbackArtUrl && activeArt.fallbackUrl !== activeArt.imageUrl) {
      setUseFallbackArtUrl(true);
    } else {
      setArtLoadFailed(true);
    }
  };

  const handleCycleArt = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (artworks.length <= 1) return;
    setUseFallbackArtUrl(false);
    setArtLoadFailed(false);
    setArtIndex((prev) => (prev + 1) % artworks.length);
  };

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (isTearing || isLoading || !wrapperRef.current) return;
      const rect = wrapperRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - y) * 18;
      const ry = (x - 0.5) * 22;

      wrapperRef.current.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      wrapperRef.current.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      wrapperRef.current.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      wrapperRef.current.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      wrapperRef.current.style.setProperty('--mx-num', x.toFixed(3));
      wrapperRef.current.style.setProperty('--my-num', y.toFixed(3));
    },
    [isTearing, isLoading],
  );

  const handleMouseLeave = useCallback(() => {
    if (!wrapperRef.current) return;
    wrapperRef.current.style.setProperty('--rx', '0deg');
    wrapperRef.current.style.setProperty('--ry', '0deg');
    wrapperRef.current.style.setProperty('--mx', '50%');
    wrapperRef.current.style.setProperty('--my', '40%');
    wrapperRef.current.style.setProperty('--mx-num', '0.5');
    wrapperRef.current.style.setProperty('--my-num', '0.4');
  }, []);

  const updateTearFromClientX = useCallback(
    (clientX: number) => {
      if (!tearTrackRef.current || isLoading || isTearing) return;
      const rect = tearTrackRef.current.getBoundingClientRect();
      const raw = (clientX - rect.left) / rect.width;
      const clamped = Math.max(0, Math.min(1, raw));
      setTearProgress(clamped);

      if (clamped >= 0.82) {
        setIsDraggingTear(false);
        setTearProgress(1);
        onOpenPack();
      }
    },
    [isLoading, isTearing, onOpenPack],
  );

  const handleTearPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isLoading || isTearing) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingTear(true);
    updateTearFromClientX(e.clientX);
  };

  const handleTearPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingTear) return;
    e.stopPropagation();
    updateTearFromClientX(e.clientX);
  };

  const handleTearPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingTear) return;
    e.stopPropagation();
    setIsDraggingTear(false);
    if (tearProgress < 0.82) {
      setTearProgress(0);
    }
  };

  return (
    <div className="booster-stage">
      <div className="booster-halo" />

      {isTearing && <div className="booster-light-burst" />}

      <div
        ref={wrapperRef}
        className={`booster-wrapper ${activeArtSrc ? 'has-real-art' : ''} ${isTearing ? 'is-tearing' : ''} ${isLoading ? 'is-loading' : ''}`}
        style={{ '--pack-bg': expansion.theme.packBg } as React.CSSProperties}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={() => {
          if (!isLoading && !isTearing && !isDraggingTear) {
            onOpenPack();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`Abrir booster da expansão ${expansion.name}`}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isLoading && !isTearing) {
            e.preventDefault();
            onOpenPack();
          }
        }}
      >
        {/* Top Tearable Foil Flap */}
        <div className="booster-top-flap">
          {activeArtSrc ? (
            <img
              src={activeArtSrc}
              alt=""
              className="booster-real-art booster-real-art--top"
              draggable={false}
              onError={handleArtError}
            />
          ) : (
            <div className="booster-crimp" />
          )}
          <div className="booster-foil-sheen" />
        </div>

        {/* Interactive Drag-to-Tear Strip */}
        {!isTearing && (
          <div
            className={`booster-tear-zone ${isDraggingTear ? 'is-dragging' : ''}`}
            style={{ '--tear-progress': tearProgress } as React.CSSProperties}
            onPointerDown={handleTearPointerDown}
            onPointerMove={handleTearPointerMove}
            onPointerUp={handleTearPointerUp}
            onPointerCancel={handleTearPointerUp}
            onClick={(e) => e.stopPropagation()}
            title="Arraste para rasgar o booster"
          >
            <div ref={tearTrackRef} className="booster-tear-track">
              <div className="booster-tear-fill" />
              <div className="booster-tear-handle">
                <Scissors size={14} strokeWidth={2.5} />
              </div>
            </div>
          </div>
        )}

        {/* Main Foil Pack Body */}
        <div className={`booster-body ${activeArtSrc ? 'booster-body--real' : ''}`}>
          {activeArtSrc ? (
            <>
              <img
                src={activeArtSrc}
                alt={`Booster ${expansion.name}`}
                className="booster-real-art booster-real-art--body"
                draggable={false}
                onError={handleArtError}
              />
              <div className="booster-prism-band" />
              <div className="booster-foil-sheen" />

              {expansion.primaryLang !== preferredLang && (
                <div className="booster-real-lang-pill">
                  {languageBadgeLabel(expansion.primaryLang)}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="booster-prism-band" />
              <div className="booster-foil-sheen" />

              {/* Subtle Pokéball Watermark */}
              <svg className="booster-watermark" viewBox="0 0 200 200" fill="none" aria-hidden="true">
                <circle cx="100" cy="100" r="88" stroke="white" strokeWidth="10" />
                <line x1="12" y1="100" x2="188" y2="100" stroke="white" strokeWidth="10" />
                <circle cx="100" cy="100" r="26" fill="#060811" stroke="white" strokeWidth="10" />
                <circle cx="100" cy="100" r="10" fill="white" />
              </svg>

              <div className="booster-top-badge">
                <Sparkles size={12} />
                <span>
                  Pokémon TCG • 10 Cartas
                  {expansion.primaryLang !== preferredLang
                    ? ` • ${languageBadgeLabel(expansion.primaryLang)}`
                    : ''}
                </span>
              </div>

              <div className="booster-emblem">
                {expansion.logo && !logoError ? (
                  <img
                    key={expansion.logo}
                    src={expansion.logo}
                    alt={expansion.name}
                    className="booster-logo-img"
                    onError={() => setLogoError(true)}
                    draggable={false}
                  />
                ) : (
                  <div className="booster-title-fallback">{expansion.name}</div>
                )}
              </div>

              <div className="booster-footer-meta">
                <div className="booster-footer-col">
                  <span className="booster-footer-label">Expansão</span>
                  <span className="booster-footer-value">{expansion.id.toUpperCase()}</span>
                </div>

                {expansion.symbol && !symbolError && (
                  <img
                    key={expansion.symbol}
                    src={expansion.symbol}
                    alt=""
                    className="booster-symbol"
                    onError={() => setSymbolError(true)}
                    draggable={false}
                  />
                )}

                <div className="booster-footer-col" style={{ alignItems: 'flex-end' }}>
                  <span className="booster-footer-label">Coleção</span>
                  <span className="booster-footer-value">{expansion.totalCards} cartas</span>
                </div>
              </div>

              <div className="booster-crimp booster-crimp--bottom" />
            </>
          )}
        </div>
      </div>

      <div className="booster-hint">
        <div className="booster-cta-row">
          <button
            type="button"
            className="booster-open-btn"
            onClick={onOpenPack}
            disabled={isLoading || isTearing}
          >
            <Sparkles size={18} />
            <span>{isLoading ? 'Preparando Booster...' : isTearing ? 'Rasgando...' : 'Rasgar Booster'}</span>
          </button>

          {artworks.length > 1 && !isTearing && (
            <button
              type="button"
              className="secondary-action-btn"
              onClick={handleCycleArt}
              title="Trocar arte da embalagem do booster"
            >
              <RefreshCw size={15} />
              <span>Trocar Arte ({(artIndex % artworks.length) + 1}/{artworks.length})</span>
            </button>
          )}
        </div>

        <div className="booster-hint-text">
          <Scissors size={14} />
          <span>Arraste a linha pontilhada ou toque no pacote para abrir</span>
        </div>
      </div>
    </div>
  );
}
