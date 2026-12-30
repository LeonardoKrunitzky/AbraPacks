'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Globe, Search, Shuffle, X } from 'lucide-react';
import type { AppLanguage, ExpansionSummary } from '../types/pokemon';
import { languageBadgeLabel } from '../services/tcgdex';

interface ExpansionPickerModalProps {
  open: boolean;
  expansions: ExpansionSummary[];
  selectedSetId: string;
  isRandomMode: boolean;
  lang: AppLanguage;
  loading: boolean;
  onSelectExpansion: (id: string) => void;
  onSelectRandom: () => void;
  onChangeLang: (lang: AppLanguage) => void;
  onClose: () => void;
}

const LANG_OPTIONS: Array<{ value: AppLanguage; label: string; hint: string }> = [
  { value: 'pt', label: 'PT-BR', hint: 'Coleções disponíveis em Português' },
  { value: 'en', label: 'EN', hint: 'Coleções disponíveis em Inglês' },
  { value: 'ja', label: 'JP', hint: 'Coleções disponíveis em Japonês' },
];

function formatReleaseMonth(dateStr?: string): string | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})/.exec(dateStr);
  if (!match) return null;
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const monthIdx = parseInt(match[2], 10) - 1;
  if (monthIdx < 0 || monthIdx > 11) return null;
  return `${months[monthIdx]}/${match[1]}`;
}

export function ExpansionPickerModal({
  open,
  expansions,
  selectedSetId,
  isRandomMode,
  lang,
  loading,
  onSelectExpansion,
  onSelectRandom,
  onChangeLang,
  onClose,
}: ExpansionPickerModalProps) {
  const [search, setSearch] = useState('');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [failedLogos, setFailedLogos] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const exp of expansions) {
      set.add(exp.releaseYear);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [expansions]);

  const effectiveYear =
    selectedYear !== 'all' && availableYears.includes(selectedYear) ? selectedYear : 'all';

  const groupedByYear = useMemo(() => {
    const q = search.trim().toLowerCase();
    const groups = new Map<number, ExpansionSummary[]>();

    for (const exp of expansions) {
      if (effectiveYear !== 'all' && exp.releaseYear !== effectiveYear) continue;

      if (q) {
        const hay = `${exp.name} ${exp.id} ${exp.serieName ?? ''} ${exp.releaseYear} ${languageBadgeLabel(exp.primaryLang)}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      const list = groups.get(exp.releaseYear);
      if (list) list.push(exp);
      else groups.set(exp.releaseYear, [exp]);
    }

    return Array.from(groups.entries()).sort((a, b) => b[0] - a[0]);
  }, [expansions, effectiveYear, search]);

  const totalMatching = useMemo(
    () => groupedByYear.reduce((acc, [, items]) => acc + items.length, 0),
    [groupedByYear],
  );

  const showRandomOption = useMemo(() => {
    if (expansions.length === 0) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return 'aleatorio aleatório booster random surpresa sortear automatico automático'.includes(q);
  }, [expansions.length, search]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Escolher coleção de booster"
    >
      <div className="expansion-modal" onClick={(e) => e.stopPropagation()}>
        {/* Sticky Top Header + Language Switcher + Search + Year Jump Bar */}
        <div className="expansion-modal-header">
          <div className="expansion-modal-title-row">
            <div>
              <div className="section-kicker" style={{ color: 'var(--poke-yellow)' }}>
                <Calendar size={14} />
                <span>Edições por Ano • Catálogo de Boosters</span>
              </div>
              <h2>Escolher Coleção</h2>
            </div>

            <button
              type="button"
              className="modal-close-btn"
              style={{ position: 'static' }}
              onClick={onClose}
              aria-label="Fechar menu de expansões"
            >
              <X size={20} />
            </button>
          </div>

          <div className="expansion-modal-controls">
            {/* Language Switcher lives exclusively inside this Booster Selector Menu */}
            <div className="lang-control-group">
              <div className="lang-segmented" role="radiogroup" aria-label="Idioma do booster">
                <span className="lang-segmented-icon" aria-hidden="true">
                  <Globe size={14} />
                </span>
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={lang === opt.value}
                    className={`lang-seg-btn ${lang === opt.value ? 'is-active' : ''}`}
                    onClick={() => {
                      onChangeLang(opt.value);
                      setSelectedYear('all');
                    }}
                    title={opt.hint}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="expansion-search-wrap expansion-modal-search">
              <Search size={15} color="var(--text-muted)" />
              <input
                type="text"
                className="expansion-search-input"
                placeholder="Buscar edição, série ou código (ex: 151, Paldea, 2024)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* LigaPokémon-inspired Year Filter Bar */}
          <div className="year-jump-bar" role="tablist" aria-label="Filtrar por ano">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveYear === 'all'}
              className={`year-pill ${effectiveYear === 'all' ? 'is-active' : ''}`}
              onClick={() => setSelectedYear('all')}
            >
              Todos ({expansions.length})
            </button>
            {availableYears.map((year) => (
              <button
                key={year}
                type="button"
                role="tab"
                aria-selected={effectiveYear === year}
                className={`year-pill ${effectiveYear === year ? 'is-active' : ''}`}
                onClick={() => setSelectedYear(year)}
              >
                {year}
              </button>
            ))}
          </div>
        </div>

        {/* Chronological Year-by-Year Editions List */}
        <div className="expansion-modal-body">
          {loading ? (
            <div className="loading-panel" style={{ minHeight: 260 }}>
              <div className="pokeball-spinner" />
              <span>Carregando edições em {languageBadgeLabel(lang)}...</span>
            </div>
          ) : !showRandomOption && groupedByYear.length === 0 ? (
            <div className="empty-binder" style={{ padding: '44px 20px' }}>
              <h3>Nenhuma coleção encontrada</h3>
              <p>Tente outro termo de busca ou selecione &ldquo;Todos&rdquo; nos anos acima.</p>
            </div>
          ) : (
            <div className="years-timeline">
              {showRandomOption && (
                <button
                  type="button"
                  className={`random-edition-card ${isRandomMode ? 'is-selected' : ''}`}
                  onClick={() => {
                    onSelectRandom();
                    onClose();
                  }}
                >
                  <div className="random-edition-icon" aria-hidden="true">
                    <Shuffle size={22} />
                  </div>

                  <div className="random-edition-info">
                    <div className="random-edition-title-row">
                      <span className="random-edition-name">Aleatório</span>
                      <span className="random-edition-badge">AUTO</span>
                    </div>
                    <span className="random-edition-desc">
                      Escolhe automaticamente um novo booster aleatório em {languageBadgeLabel(lang)} depois que você termina um pack
                    </span>
                  </div>

                  <div className="random-edition-right">
                    <span className="random-edition-pool">
                      {expansions.length} {expansions.length === 1 ? 'edição' : 'edições'}
                    </span>
                    {isRandomMode && (
                      <span className="edition-selected-check" aria-label="Modo aleatório selecionado">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>
              )}

              {groupedByYear.length > 0 && (
                <div className="years-summary-note">
                  <span>
                    Exibindo <strong>{totalMatching}</strong>{' '}
                    {totalMatching === 1 ? 'coleção disponível' : 'coleções disponíveis'} em{' '}
                    <strong>
                      {lang === 'pt' ? 'Português (PT-BR)' : lang === 'en' ? 'Inglês (EN)' : 'Japonês (JP)'}
                    </strong>
                  </span>
                </div>
              )}

              {groupedByYear.map(([year, items]) => (
                <section key={year} className="year-group" aria-label={`Coleções de ${year}`}>
                  <div className="year-header">
                    <div className="year-header-left">
                      <span className="year-badge">{year}</span>
                      <div className="year-divider-line" />
                    </div>
                    <span className="year-count">
                      {items.length} {items.length === 1 ? 'edição' : 'edições'}
                    </span>
                  </div>

                  <div className="editions-grid">
                    {items.map((exp) => {
                      const isSelected = !isRandomMode && exp.id === selectedSetId;
                      const monthLabel = formatReleaseMonth(exp.releaseDate);
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          className={`edition-card ${isSelected ? 'is-selected' : ''}`}
                          style={{ '--chip-accent': exp.theme.accent } as React.CSSProperties}
                          onClick={() => {
                            onSelectExpansion(exp.id);
                            onClose();
                          }}
                        >
                          <div className="edition-card-top">
                            <div className="edition-logo-box">
                              {exp.logo && !failedLogos.has(exp.logo) ? (
                                <img
                                  src={exp.logo}
                                  alt=""
                                  className="edition-logo-img"
                                  loading="lazy"
                                  onError={() => {
                                    const logoUrl = exp.logo;
                                    if (!logoUrl) return;
                                    setFailedLogos((prev) => {
                                      if (prev.has(logoUrl)) return prev;
                                      const next = new Set(prev);
                                      next.add(logoUrl);
                                      return next;
                                    });
                                  }}
                                />
                              ) : (
                                <span className="edition-code-fallback">
                                  {exp.id.slice(0, 5).toUpperCase()}
                                </span>
                              )}
                            </div>

                            <div className="edition-badges-col">
                              <span className={`edition-lang-pill edition-lang-pill--${exp.primaryLang}`}>
                                {languageBadgeLabel(exp.primaryLang)}
                              </span>
                              {isSelected && (
                                <span className="edition-selected-check" aria-label="Selecionada">
                                  <Check size={12} strokeWidth={3} />
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="edition-card-info">
                            <span className="edition-name" title={exp.name}>
                              {exp.name}
                            </span>
                            <div className="edition-meta-row">
                              <span className="edition-code">{exp.id.toUpperCase()}</span>
                              <span className="edition-sep">•</span>
                              <span>{exp.totalCards} cartas</span>
                              {monthLabel && (
                                <>
                                  <span className="edition-sep">•</span>
                                  <span>{monthLabel}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
