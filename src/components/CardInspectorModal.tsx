'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, RotateCcw, Sparkles, TrendingUp, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { ExchangeRates, PulledCard } from '../types/pokemon';
import { foilLabel, languageBadgeLabel } from '../services/tcgdex';
import { convertPriceToBrl, formatBrl, formatOriginalCurrency } from '../services/pricing';
import { PokemonCard } from './PokemonCard';

interface CardInspectorModalProps {
  card: PulledCard | null;
  rates: ExchangeRates;
  fromBinder?: boolean;
  onClose: () => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

function getEnergyTypeClass(typeName: string): string {
  const t = typeName.toLowerCase();
  if (t.includes('fogo') || t.includes('fire') || t.includes('炎')) return 'energy-fire';
  if (t.includes('água') || t.includes('agua') || t.includes('water') || t.includes('水')) return 'energy-water';
  if (t.includes('planta') || t.includes('grama') || t.includes('grass') || t.includes('草')) return 'energy-grass';
  if (t.includes('raios') || t.includes('elétric') || t.includes('lightning') || t.includes('雷')) return 'energy-lightning';
  if (t.includes('psíquic') || t.includes('psychic') || t.includes('超')) return 'energy-psychic';
  if (t.includes('luta') || t.includes('fighting') || t.includes('闘')) return 'energy-fighting';
  if (t.includes('escuridão') || t.includes('noturno') || t.includes('darkness') || t.includes('悪')) return 'energy-darkness';
  if (t.includes('metal') || t.includes('aço') || t.includes('鋼')) return 'energy-metal';
  if (t.includes('dragão') || t.includes('dragon') || t.includes('ドラゴン')) return 'energy-dragon';
  if (t.includes('fada') || t.includes('fairy') || t.includes('フェアリー')) return 'energy-fairy';
  return 'energy-colorless';
}

function clampZoom(val: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(val * 100) / 100));
}

function clampPan(x: number, y: number, zoom: number): { x: number; y: number } {
  if (zoom <= 1) return { x: 0, y: 0 };
  const maxOffset = (zoom - 1) * 280;
  return {
    x: Math.max(-maxOffset, Math.min(maxOffset, x)),
    y: Math.max(-maxOffset * 1.4, Math.min(maxOffset * 1.4, y)),
  };
}

interface CardZoomLightboxProps {
  card: PulledCard;
  onClose: () => void;
}

function CardZoomLightbox({ card, onClose }: CardZoomLightboxProps) {
  const [zoom, setZoom] = useState(1.4);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(zoom);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1.4);
  const dragLastRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const applyZoom = useCallback((nextZoom: number) => {
    const clamped = clampZoom(nextZoom);
    zoomRef.current = clamped;
    setZoom(clamped);
    setPan((prev) => clampPan(prev.x, prev.y, clamped));
  }, []);

  const resetView = useCallback(() => {
    zoomRef.current = 1;
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Native non-passive wheel listener so scroll wheel / trackpad zoom works smoothly everywhere
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.25 : -0.25;
      applyZoom(zoomRef.current + step);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [applyZoom]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        applyZoom(zoomRef.current + 0.35);
      } else if (e.key === '-' || e.key === '_') {
        applyZoom(zoomRef.current - 0.35);
      } else if (e.key === '0') {
        resetView();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, applyZoom, resetView]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchStartDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoomRef.current = zoomRef.current;
      dragLastRef.current = null;
      setIsDragging(false);
    } else if (pointersRef.current.size === 1) {
      dragLastRef.current = { x: e.clientX, y: e.clientY };
      if (zoomRef.current > 1) setIsDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartDistRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / pinchStartDistRef.current;
      applyZoom(pinchStartZoomRef.current * ratio);
      return;
    }

    if (pointersRef.current.size === 1 && dragLastRef.current && zoomRef.current > 1) {
      const dx = e.clientX - dragLastRef.current.x;
      const dy = e.clientY - dragLastRef.current.y;
      dragLastRef.current = { x: e.clientX, y: e.clientY };
      setPan((prev) => clampPan(prev.x + dx, prev.y + dy, zoomRef.current));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      dragLastRef.current = null;
      setIsDragging(false);
    }
  };

  const handleDoubleClick = () => {
    if (zoomRef.current > 1.55) {
      resetView();
    } else {
      applyZoom(2.25);
    }
  };

  const foilClass = `foil-${card.foil}`;

  return (
    <div
      className="card-zoom-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Zoom em ${card.name}`}
    >
      <div className="card-zoom-top-bar" onClick={(e) => e.stopPropagation()}>
        <div className="card-zoom-title">
          <strong>{card.name}</strong>
          <span>#{card.localId} • {card.setName}</span>
        </div>

        <button
          type="button"
          className="modal-close-btn"
          style={{ position: 'static' }}
          onClick={onClose}
          aria-label="Fechar zoom"
        >
          <X size={20} />
        </button>
      </div>

      <div
        ref={viewportRef}
        className={`card-zoom-viewport ${zoom > 1 ? 'can-pan' : ''} ${isDragging ? 'is-dragging' : ''}`}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={handleDoubleClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* Flat high-res 2D zoomed surface (avoids preserve-3d backface clipping when scaled up to 300%) */}
        <div
          className={`card-zoom-stage ${foilClass}`}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          <div className="card-zoom-surface">
            <img
              src={card.image}
              alt={card.name}
              className="poke-card-img"
              draggable={false}
            />
            {card.foil !== 'normal' && <div className="poke-card-shine" />}
            {(card.foil === 'ultra' || card.foil === 'illustration' || card.foil === 'secret') && (
              <div className="poke-card-sparkle" />
            )}
          </div>
        </div>
      </div>

      <div className="card-zoom-controls" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="zoom-ctrl-btn"
          onClick={() => applyZoom(zoom - 0.35)}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Diminuir zoom"
        >
          <ZoomOut size={17} />
        </button>

        <span className="zoom-percent-readout">{Math.round(zoom * 100)}%</span>

        <button
          type="button"
          className="zoom-ctrl-btn"
          onClick={() => applyZoom(zoom + 0.35)}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Aumentar zoom"
        >
          <ZoomIn size={17} />
        </button>

        <div className="zoom-ctrl-divider" />

        {([1, 1.75, 2.5] as const).map((preset) => (
          <button
            key={preset}
            type="button"
            className={`zoom-preset-btn ${Math.abs(zoom - preset) < 0.12 ? 'is-active' : ''}`}
            onClick={() => applyZoom(preset)}
          >
            {preset}x
          </button>
        ))}

        <button
          type="button"
          className="zoom-ctrl-btn"
          onClick={resetView}
          title="Resetar zoom (100%)"
          aria-label="Resetar zoom"
        >
          <RotateCcw size={15} />
        </button>
      </div>

      <span className="card-zoom-hint" onClick={(e) => e.stopPropagation()}>
        Scroll ou pinça para ampliar • Arraste para mover • Duplo clique para alternar zoom
      </span>
    </div>
  );
}

export function CardInspectorModal({ card, rates, fromBinder = false, onClose }: CardInspectorModalProps) {
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!card) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [card]);

  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !zoomOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, zoomOpen, onClose]);

  if (!card || typeof document === 'undefined') return null;

  const priceBrl = convertPriceToBrl(card.price, rates);

  const openZoom = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setZoomOpen(true);
  };

  return createPortal(
    <>
      <div
        className="modal-backdrop"
        onClick={() => {
          setZoomOpen(false);
          onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={card.name}
      >
        <div
          className={`inspector-modal ${fromBinder ? 'from-binder' : ''}`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="modal-close-btn"
            onClick={() => {
              setZoomOpen(false);
              onClose();
            }}
            aria-label="Fechar inspeção"
          >
            <X size={20} />
          </button>

          <div className="inspector-card-col">
            <div className="inspector-card-frame">
              <PokemonCard
                card={card}
                flipped={true}
                showBadges={false}
                touchTilt={true}
                onClick={() => setZoomOpen(true)}
              />

              <button
                type="button"
                className="inspector-quick-zoom-fab"
                onClick={openZoom}
                aria-label="Ampliar carta em tela cheia"
                title="Ampliar carta"
              >
                <ZoomIn size={16} />
              </button>
            </div>

            <button
              type="button"
              className="inspector-zoom-btn"
              onClick={openZoom}
            >
              <Maximize2 size={15} />
              <span>Dar Zoom na Carta</span>
            </button>

            <span className="inspector-hint">
              Toque na carta ou no botão acima para ampliar até 300%
            </span>
          </div>

          <div className="inspector-details-col">
            <div>
              <div className="rarity-chip-row" style={{ justifyContent: 'flex-start', marginBottom: 10 }}>
                <span className={`rarity-pill rarity-pill--${card.rarityTier}`}>
                  {card.isHit && <Sparkles size={12} />}
                  {card.rarity}
                </span>
                <span className="rarity-pill">{foilLabel(card.foil)}</span>
                {card.cardLang && (
                  <span className="rarity-pill" style={{ fontFamily: 'var(--font-mono)' }}>
                    {languageBadgeLabel(card.cardLang)}
                  </span>
                )}
              </div>

              <div className="inspector-title-row">
                <h2>{card.name}</h2>
                {card.hp ? <span className="inspector-hp">{card.hp} PS</span> : null}
              </div>
            </div>

            {/* Market Price Card */}
            <div className="inspector-price-card">
              <div className="inspector-price-left">
                <span className="meta-box-label" style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#6ee7b7' }}>
                  <TrendingUp size={12} />
                  Preço Estimado de Mercado
                </span>
                <div className="inspector-price-brl">
                  {priceBrl !== null ? formatBrl(priceBrl) : 'Sem cotação disponível'}
                </div>
              </div>

              {card.price && (
                <div className="inspector-price-right">
                  <span className="inspector-price-orig">
                    {formatOriginalCurrency(card.price.originalAmount, card.price.originalCurrency)}
                  </span>
                  <span className="inspector-price-src">
                    {card.price.source === 'tcgplayer' ? 'TCGplayer' : 'Cardmarket'} •{' '}
                    {rates.source === 'frankfurter-v2' ? 'Frankfurter v2' : 'Câmbio est.'}
                  </span>
                </div>
              )}
            </div>

            <div className="inspector-meta-grid">
              <div className="meta-box">
                <div className="meta-box-label">Expansão</div>
                <div className="meta-box-val">{card.setName}</div>
              </div>
              <div className="meta-box">
                <div className="meta-box-label">Número</div>
                <div className="meta-box-val" style={{ fontFamily: 'var(--font-mono)' }}>
                  #{card.localId} ({card.setId.toUpperCase()})
                </div>
              </div>
              {card.types && card.types.length > 0 && (
                <div className="meta-box">
                  <div className="meta-box-label">Tipo</div>
                  <div className="energy-badge-row">
                    {card.types.map((t) => (
                      <span key={t} className={`energy-badge ${getEnergyTypeClass(t)}`}>
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {card.illustrator && (
                <div className="meta-box">
                  <div className="meta-box-label">Ilustrador</div>
                  <div className="meta-box-val">{card.illustrator}</div>
                </div>
              )}
              {card.stage && (
                <div className="meta-box">
                  <div className="meta-box-label">Estágio</div>
                  <div className="meta-box-val">{card.stage}</div>
                </div>
              )}
              {card.category && (
                <div className="meta-box">
                  <div className="meta-box-label">Categoria</div>
                  <div className="meta-box-val">{card.category}</div>
                </div>
              )}
            </div>

            {card.abilities && card.abilities.length > 0 && (
              <div className="attacks-list">
                <div className="section-kicker">Habilidades</div>
                {card.abilities.map((ab, i) => (
                  <div key={`${ab.name}-${i}`} className="attack-item">
                    <div className="attack-header">
                      <span>{ab.name}</span>
                      <span className="attack-damage">{ab.type}</span>
                    </div>
                    {ab.effect && <p className="attack-effect">{ab.effect}</p>}
                  </div>
                ))}
              </div>
            )}

            {card.attacks && card.attacks.length > 0 && (
              <div className="attacks-list">
                <div className="section-kicker">Ataques</div>
                {card.attacks.map((atk, i) => (
                  <div key={`${atk.name}-${i}`} className="attack-item">
                    <div className="attack-header">
                      <span>{atk.name}</span>
                      {atk.damage ? <span className="attack-damage">{atk.damage}</span> : null}
                    </div>
                    {atk.effect && <p className="attack-effect">{atk.effect}</p>}
                  </div>
                ))}
              </div>
            )}

            {card.description && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                “{card.description}”
              </p>
            )}
          </div>
        </div>
      </div>

      {zoomOpen && <CardZoomLightbox key={`${card.id}-${card.foil}`} card={card} onClose={() => setZoomOpen(false)} />}
    </>,
    document.body,
  );
}
