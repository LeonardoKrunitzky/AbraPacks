'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Calendar, ChevronDown, Layers, Shuffle, Volume2, VolumeX } from 'lucide-react';
import type { AppLanguage, ExchangeRates, ExpansionSummary, PulledCard } from '../types/pokemon';
import { fetchExpansions, generateBoosterPack, languageBadgeLabel } from '../services/tcgdex';
import { formatBrl, getDefaultExchangeRates, getExchangeRates } from '../services/pricing';
import { useCollection } from '../hooks/useCollection';
import { soundEngine } from '../utils/sound';
import { BoosterPack } from './BoosterPack';
import { PackRevealStage } from './PackRevealStage';
import { CollectionBinder } from './CollectionBinder';
import { CardInspectorModal } from './CardInspectorModal';
import { LegalFooter } from './LegalFooter';
import { ErrorBoundary } from './ErrorBoundary';
import { ExpansionPickerModal } from './ExpansionPickerModal';

type ViewTab = 'open' | 'binder';
type PackStage = 'sealed' | 'tearing' | 'revealed';

function pickRandomExpansionId(list: ExpansionSummary[], excludeId?: string): string | null {
  if (list.length === 0) return null;
  if (list.length === 1) return list[0].id;
  const candidates = excludeId ? list.filter((s) => s.id !== excludeId) : list;
  const pool = candidates.length > 0 ? candidates : list;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function PokeVaultApp() {
  const [lang, setLang] = useState<AppLanguage>('pt');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<ViewTab>('open');
  const [binderResetKey, setBinderResetKey] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [rates, setRates] = useState<ExchangeRates>(getDefaultExchangeRates);
  const [expansions, setExpansions] = useState<ExpansionSummary[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<string>('');
  const [isRandomMode, setIsRandomMode] = useState(true);
  const isRandomModeRef = useRef(true);
  const [loadedLang, setLoadedLang] = useState<AppLanguage | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const loadingSets = loadedLang !== lang;

  useEffect(() => {
    isRandomModeRef.current = isRandomMode;
  }, [isRandomMode]);

  const [packStage, setPackStage] = useState<PackStage>('sealed');
  const [isGeneratingPack, setIsGeneratingPack] = useState(false);
  const [currentPack, setCurrentPack] = useState<PulledCard[]>([]);
  const [currentIsGodPack, setCurrentIsGodPack] = useState(false);
  const [currentResolvedLang, setCurrentResolvedLang] = useState<AppLanguage>('pt');
  const [currentUsedFallback, setCurrentUsedFallback] = useState(false);
  const [packSessionKey, setPackSessionKey] = useState(0);

  const [inspectedCard, setInspectedCard] = useState<PulledCard | null>(null);
  const [inspectedFromBinder, setInspectedFromBinder] = useState(false);

  const handleInspectCard = useCallback((card: PulledCard, fromBinder = false) => {
    setInspectedFromBinder(fromBinder);
    setInspectedCard(card);
  }, []);

  const openBinderTab = useCallback(() => {
    setInspectedCard(null);
    setInspectedFromBinder(false);
    setPickerOpen(false);
    setActiveTab('binder');
    setBinderResetKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPackTab = useCallback(() => {
    setInspectedCard(null);
    setInspectedFromBinder(false);
    setActiveTab('open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const { entriesList, stats, isSyncingPrices, recordPack, syncPrices, clearVault } = useCollection(rates);

  useEffect(() => {
    soundEngine.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    let active = true;
    getExchangeRates().then((nextRates) => {
      if (active) setRates(nextRates);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    fetchExpansions(lang)
      .then((list) => {
        if (!active) return;
        setExpansions(list);
        setErrorMsg(null);
        if (list.length > 0) {
          if (isRandomModeRef.current) {
            setSelectedSetId((prev) => pickRandomExpansionId(list, prev) ?? list[0].id);
          } else {
            setSelectedSetId((prev) => (list.some((s) => s.id === prev) ? prev : list[0].id));
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar expansões da API TCGdex.');
      })
      .finally(() => {
        if (active) setLoadedLang(lang);
      });

    return () => {
      active = false;
    };
  }, [lang]);

  const selectedExpansion = useMemo(() => {
    return expansions.find((s) => s.id === selectedSetId) ?? expansions[0] ?? null;
  }, [expansions, selectedSetId]);

  useEffect(() => {
    if (!selectedExpansion) return;
    const root = document.documentElement;
    root.style.setProperty('--set-accent', selectedExpansion.theme.accent);
    root.style.setProperty('--set-secondary', selectedExpansion.theme.secondary);
    root.style.setProperty('--set-glow', selectedExpansion.theme.glow);
  }, [selectedExpansion]);

  const handleOpenPack = useCallback(async () => {
    if (!selectedExpansion || isGeneratingPack) return;

    setErrorMsg(null);
    setIsGeneratingPack(true);

    try {
      const result = await generateBoosterPack(lang, selectedExpansion.id);
      const trackedCards = recordPack(result.cards, result.isGodPack);

      setCurrentPack(trackedCards);
      setCurrentIsGodPack(result.isGodPack);
      setCurrentResolvedLang(result.resolvedLang);
      setCurrentUsedFallback(result.usedFallback);
      setPackSessionKey((k) => k + 1);
      setIsGeneratingPack(false);

      setPackStage('tearing');
      soundEngine.playTear();

      window.setTimeout(() => {
        setPackStage('revealed');
      }, 780);
    } catch (err) {
      setIsGeneratingPack(false);
      setPackStage('sealed');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o booster. Tente outra expansão.',
      );
    }
  }, [selectedExpansion, isGeneratingPack, lang, recordPack]);

  const handleOpenAnother = useCallback(async () => {
    if (isRandomMode) {
      setSelectedSetId((prev) => pickRandomExpansionId(expansions, prev) ?? prev);
      setPackStage('sealed');
      setErrorMsg(null);
      return;
    }

    setPackStage('sealed');
    window.setTimeout(() => {
      void handleOpenPack();
    }, 120);
  }, [isRandomMode, expansions, handleOpenPack]);

  const handleSelectExpansion = useCallback((id: string) => {
    setIsRandomMode(false);
    setSelectedSetId(id);
    setPackStage('sealed');
    setErrorMsg(null);
  }, []);

  const handleSelectRandom = useCallback(() => {
    setIsRandomMode(true);
    setSelectedSetId((prev) => pickRandomExpansionId(expansions, prev) ?? prev);
    setPackStage('sealed');
    setErrorMsg(null);
  }, [expansions]);

  const handleBackToPack = useCallback(() => {
    if (isRandomMode) {
      setSelectedSetId((prev) => pickRandomExpansionId(expansions, prev) ?? prev);
    }
    setPackStage('sealed');
    setPickerOpen(true);
  }, [isRandomMode, expansions]);

  const handleChangeLang = (nextLang: AppLanguage) => {
    if (nextLang === lang) return;
    setLang(nextLang);
    setPackStage('sealed');
  };

  return (
    <>
      <div className="ambient-stage" aria-hidden="true">
        <div className="ambient-orb ambient-orb--one" />
        <div className="ambient-orb ambient-orb--two" />
        <svg className="ambient-pokeball-bg" viewBox="0 0 240 240" fill="none">
          <circle cx="120" cy="120" r="106" stroke="#ffcb05" strokeWidth="8" />
          <line x1="14" y1="120" x2="226" y2="120" stroke="#ffcb05" strokeWidth="8" />
          <circle cx="120" cy="120" r="32" fill="#070d20" stroke="#ffcb05" strokeWidth="8" />
          <circle cx="120" cy="120" r="13" fill="#ffcb05" />
        </svg>
      </div>

      <div className="app-shell">
        <header className="top-header">
          <div className="brand-lockup">
            <div className="abra-brand-badge" aria-hidden="true">
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/63.png"
                alt="Abra"
                className="abra-brand-img"
                draggable={false}
              />
            </div>
            <div>
              <h1 className="brand-title">AbraPacks</h1>
            </div>
          </div>

          <div className="header-controls">
            <button
              type="button"
              className="icon-pill-btn icon-pill-btn--square"
              onClick={() => setSoundEnabled((s) => !s)}
              title={soundEnabled ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
              aria-label={soundEnabled ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          </div>
        </header>

        <main className="main-workspace">
          {errorMsg && (
            <div className="error-banner" role="alert">
              <span>{errorMsg}</span>
              <button
                type="button"
                className="secondary-action-btn"
                style={{ padding: '6px 14px', fontSize: 12 }}
                onClick={() => setErrorMsg(null)}
              >
                Fechar
              </button>
            </div>
          )}

          {activeTab === 'open' ? (
            <>
              {packStage !== 'revealed' && selectedExpansion && (
                <section className="selected-expansion-bar" aria-label="Coleção selecionada">
                  <div className="selected-expansion-info">
                    <div className="selected-expansion-logo-wrap">
                      {selectedExpansion.logo ? (
                        <img
                          src={selectedExpansion.logo}
                          alt={selectedExpansion.name}
                          className="selected-expansion-logo"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <span className="edition-code-fallback">
                          {selectedExpansion.id.slice(0, 5).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="selected-expansion-text">
                      <div className="selected-expansion-title-row">
                        <h2>{selectedExpansion.name}</h2>
                        <span
                          className={`edition-lang-pill edition-lang-pill--${selectedExpansion.primaryLang}`}
                        >
                          {languageBadgeLabel(selectedExpansion.primaryLang)}
                        </span>
                        {isRandomMode && (
                          <span
                            className="random-mode-pill"
                            title="Modo aleatório ativo: escolhe um novo booster após cada pack"
                          >
                            <Shuffle size={11} />
                            <span>Aleatório</span>
                          </span>
                        )}
                      </div>
                      <span className="selected-expansion-meta">
                        {selectedExpansion.releaseYear} • {selectedExpansion.id.toUpperCase()} •{' '}
                        {selectedExpansion.totalCards} cartas
                      </span>
                    </div>
                  </div>

                  <div className="selected-expansion-actions">
                    {isRandomMode && (
                      <button
                        type="button"
                        className="reroll-booster-btn"
                        onClick={handleSelectRandom}
                        disabled={isGeneratingPack || packStage === 'tearing'}
                        title="Sortear outro booster aleatório"
                      >
                        <Shuffle size={15} />
                        <span>Sortear Outro</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="choose-booster-btn"
                      onClick={() => setPickerOpen(true)}
                    >
                      <Calendar size={16} />
                      <span>Escolher Booster</span>
                      <ChevronDown size={15} />
                    </button>
                  </div>
                </section>
              )}

              {loadingSets || !selectedExpansion ? (
                <div className="loading-panel">
                  <div className="pokeball-spinner" />
                  <span>Carregando expansões via TCGdex SDK...</span>
                </div>
              ) : packStage === 'revealed' ? (
                <PackRevealStage
                  key={packSessionKey}
                  cards={currentPack}
                  isGodPack={currentIsGodPack}
                  isRandomMode={isRandomMode}
                  expansionName={currentPack[0]?.setName ?? selectedExpansion.name}
                  preferredLang={lang}
                  resolvedLang={currentResolvedLang}
                  usedFallback={currentUsedFallback}
                  rates={rates}
                  onInspectCard={(c) => handleInspectCard(c, false)}
                  onOpenAnother={handleOpenAnother}
                  onBackToPack={handleBackToPack}
                />
              ) : (
                <BoosterPack
                  key={`${lang}-${selectedExpansion.id}`}
                  expansion={selectedExpansion}
                  preferredLang={lang}
                  isLoading={isGeneratingPack}
                  isTearing={packStage === 'tearing'}
                  onOpenPack={() => void handleOpenPack()}
                />
              )}
            </>
          ) : (
            <ErrorBoundary onResetVault={clearVault}>
              <CollectionBinder
                key={binderResetKey}
                entries={entriesList}
                expansions={expansions}
                stats={stats}
                rates={rates}
                isSyncingPrices={isSyncingPrices}
                onSyncPrices={() => void syncPrices(false)}
                onInspectCard={handleInspectCard}
                onClearVault={clearVault}
                onGoOpenPacks={openPackTab}
              />
            </ErrorBoundary>
          )}
        </main>

        <LegalFooter />
      </div>

      {/* Floating Bottom Dock (Desktop & Mobile) */}
      <nav className="floating-dock" aria-label="Navegação principal">
        <button
          type="button"
          className={`dock-item ${activeTab === 'open' ? 'is-active' : ''}`}
          onClick={openPackTab}
        >
          <Layers size={18} />
          <span>Abrir Booster</span>
        </button>

        <button
          type="button"
          className={`dock-item ${activeTab === 'binder' ? 'is-active' : ''}`}
          onClick={openBinderTab}
        >
          <BookOpen size={18} />
          <span>Minha Coleção</span>
          <span className="nav-badge">{stats.uniqueCards}</span>
          {stats.totalValueBrl > 0 && (
            <span className="nav-badge nav-badge--price dock-price-badge">
              {formatBrl(stats.totalValueBrl)}
            </span>
          )}
        </button>
      </nav>

      <ExpansionPickerModal
        open={pickerOpen}
        expansions={expansions}
        selectedSetId={selectedExpansion?.id ?? selectedSetId}
        isRandomMode={isRandomMode}
        lang={lang}
        loading={loadingSets}
        onSelectExpansion={handleSelectExpansion}
        onSelectRandom={handleSelectRandom}
        onChangeLang={handleChangeLang}
        onClose={() => setPickerOpen(false)}
      />

      <CardInspectorModal
        key={inspectedCard ? `${inspectedCard.id}-${inspectedCard.foil}-${inspectedFromBinder}` : 'closed'}
        card={inspectedCard}
        rates={rates}
        fromBinder={inspectedFromBinder}
        onClose={() => {
          setInspectedCard(null);
          setInspectedFromBinder(false);
        }}
      />
    </>
  );
}
