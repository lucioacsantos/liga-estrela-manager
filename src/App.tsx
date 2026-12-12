import React, { useEffect, useState } from 'react';
import {
  Building2,
  Coins,
  Download,
  LayoutDashboard,
  Newspaper,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { Fixture, GameState, LiveMatchState } from './types/game';
import { createInitialGameState } from './data/worldGenerator';
import {
  computeStandings,
  finalizeRoundAfterLiveMatch,
  getClubAverageOverall,
  startNextSeason,
} from './engine/seasonEngine';
import { formatMoney, GAME_SUBTITLE, GAME_TITLE } from './data/animeTraits';
import { SetupScreen } from './components/SetupScreen';
import { ClubBadge } from './components/ClubBadge';
import { AnimePortrait } from './components/AnimePortrait';
import { SquadView } from './components/SquadView';
import { StandingsView } from './components/StandingsView';
import { MarketView } from './components/MarketView';
import { FinancesView } from './components/FinancesView';
import { CharacterGalleryView } from './components/CharacterGalleryView';
import { MatchScreen } from './components/MatchScreen';
import { EvolutionReportCard } from './components/EvolutionReportCard';

const SAVE_KEY = 'liga_estrela_manager_save_v1';

type MainTab = 'HOME' | 'SQUAD' | 'STANDINGS' | 'MARKET' | 'FINANCES' | 'GALLERY';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [hasSavedGame, setHasSavedGame] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('HOME');
  const [activeMatchFixture, setActiveMatchFixture] = useState<Fixture | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) setHasSavedGame(true);
    } catch {
      // ignore storage errors
    }

    const onInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onInstallPrompt);
  }, []);

  // Always scroll smoothly back to top when switching tabs or entering/leaving a match
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab, activeMatchFixture, gameState === null]);

  const triggerAndroidInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const persist = (state: GameState) => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      setHasSavedGame(true);
    } catch {
      // ignore storage quota errors
    }
  };

  const handleContinueSaved = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameState;
        if (parsed && parsed.clubs && parsed.players) {
          setGameState(parsed);
          setActiveTab('HOME');
        }
      }
    } catch {
      setHasSavedGame(false);
    }
  };

  const handleStartNewCareer = (managerName: string, clubId: string) => {
    const fresh = createInitialGameState(managerName, clubId, Date.now() % 999999);
    setGameState(fresh);
    persist(fresh);
    setActiveTab('HOME');
  };

  const updateGameState = (updater: (draft: GameState) => void) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const cloned: GameState = structuredClone(prev);
      updater(cloned);
      persist(cloned);
      return cloned;
    });
  };

  if (!gameState) {
    return (
      <SetupScreen
        hasSavedGame={hasSavedGame}
        onContinueSaved={handleContinueSaved}
        onStartNewCareer={handleStartNewCareer}
      />
    );
  }

  // LIVE PLAYSTATION 2.5D MATCH VIEW
  if (activeMatchFixture) {
    return (
      <MatchScreen
        gameState={gameState}
        fixture={activeMatchFixture}
        onFinishMatch={(finalLive: LiveMatchState) => {
          const next = finalizeRoundAfterLiveMatch(gameState, finalLive);
          setGameState(next);
          persist(next);
          setActiveMatchFixture(null);
          setActiveTab('HOME');
        }}
      />
    );
  }

  const userClub = gameState.clubs[gameState.userClubId];
  const seasonOver = gameState.currentRound > gameState.totalRounds;
  const nextFixture = !seasonOver
    ? gameState.fixtures.find(
        (f) =>
          f.round === gameState.currentRound &&
          (f.homeClubId === userClub.id || f.awayClubId === userClub.id) &&
          !f.played
      )
    : undefined;

  const standings = computeStandings(gameState, userClub.division);
  const userRank = standings.findIndex((r) => r.clubId === userClub.id) + 1;
  const clubAvgOvr = getClubAverageOverall(gameState, userClub.id);
  const pendingOffersCount = gameState.incomingOffers.filter((o) => o.status === 'PENDING').length;

  const nextOpp = nextFixture
    ? gameState.clubs[nextFixture.homeClubId === userClub.id ? nextFixture.awayClubId : nextFixture.homeClubId]
    : null;
  const nextRef = nextFixture
    ? gameState.referees.find((r) => r.id === nextFixture.refereeId) || gameState.referees[0]
    : null;
  const isHomeNext = nextFixture ? nextFixture.homeClubId === userClub.id : true;

  const startersCount = Object.values(gameState.players).filter(
    (p) => p.clubId === userClub.id && p.isStarter && p.suspendedMatches === 0 && p.injuredMatches === 0
  ).length;

  return (
    <div className="app-shell">
      {/* TOP HEADER BAR */}
      <header className="top-bar">
        <div className="brand-block">
          <ClubBadge
            shortName={userClub.shortName}
            primaryColor={userClub.primaryColor}
            secondaryColor={userClub.secondaryColor}
            accentColor={userClub.accentColor}
            pattern={userClub.pattern}
            badgeShape={userClub.badgeShape}
            size={42}
          />
          <div>
            <div className="brand-club">{userClub.name}</div>
            <div className="brand-sub">
              {GAME_TITLE} • {userClub.division === 1 ? 'Série A' : 'Série B'} • Temporada {gameState.season} • Rodada{' '}
              {Math.min(gameState.currentRound, gameState.totalRounds)}/{gameState.totalRounds}
            </div>
          </div>
        </div>

        <div className="top-metrics">
          <div className="metric-pill">
            <span className="m-label">Posição</span>
            <strong>{userRank}º</strong>
          </div>
          <div className="metric-pill">
            <span className="m-label">Força XI</span>
            <strong>{clubAvgOvr}</strong>
          </div>
          <div className="metric-pill metric-gold">
            <span className="m-label">Caixa</span>
            <strong>{formatMoney(userClub.budget)}</strong>
          </div>
          <div className="metric-pill">
            <span className="m-label">Diretoria</span>
            <strong className={userClub.boardConfidence >= 60 ? 'text-green' : 'text-amber'}>
              {userClub.boardConfidence}%
            </strong>
          </div>

          {installPrompt && (
            <button className="btn-gold btn-install-android" onClick={triggerAndroidInstall}>
              <Download size={14} /> Instalar App
            </button>
          )}

          <button
            className="btn-icon-text"
            onClick={() => setGameState(null)}
            title="Voltar ao menu inicial / Trocar carreira"
          >
            <RotateCcw size={15} /> Menu
          </button>
        </div>
      </header>

      {/* NAVIGATION TABS (Desktop top bar / Android fixed bottom tab bar) */}
      <nav className="main-nav">
        <button className={activeTab === 'HOME' ? 'active' : ''} onClick={() => setActiveTab('HOME')}>
          <LayoutDashboard size={18} />
          <span className="nav-label-full">Central do Clube</span>
          <span className="nav-label-short">Central</span>
        </button>
        <button className={activeTab === 'SQUAD' ? 'active' : ''} onClick={() => setActiveTab('SQUAD')}>
          <Users size={18} />
          <span className="nav-label-full">Elenco &amp; Tática</span>
          <span className="nav-label-short">Elenco</span>
        </button>
        <button className={activeTab === 'STANDINGS' ? 'active' : ''} onClick={() => setActiveTab('STANDINGS')}>
          <Trophy size={18} />
          <span className="nav-label-full">Tabela &amp; Jogos</span>
          <span className="nav-label-short">Tabela</span>
        </button>
        <button className={activeTab === 'MARKET' ? 'active' : ''} onClick={() => setActiveTab('MARKET')}>
          <ShoppingBag size={18} />
          <span className="nav-label-full">Mercado</span>
          <span className="nav-label-short">Mercado</span>
          {pendingOffersCount > 0 && <span className="pill-count">{pendingOffersCount}</span>}
        </button>
        <button className={activeTab === 'FINANCES' ? 'active' : ''} onClick={() => setActiveTab('FINANCES')}>
          <Coins size={18} />
          <span className="nav-label-full">Finanças &amp; Base</span>
          <span className="nav-label-short">Caixa</span>
        </button>
        <button className={activeTab === 'GALLERY' ? 'active' : ''} onClick={() => setActiveTab('GALLERY')}>
          <Sparkles size={18} />
          <span className="nav-label-full">Personagens Anime</span>
          <span className="nav-label-short">Anime</span>
        </button>
      </nav>

      {/* MAIN CONTENT */}
      <main className="main-content">
        {activeTab === 'HOME' && (
          <>
            {gameState.lastEvolutionReport && (
              <div style={{ marginBottom: 16 }}>
                <EvolutionReportCard
                  gameState={gameState}
                  onDismiss={() =>
                    updateGameState((draft) => {
                      draft.lastEvolutionReport = null;
                    })
                  }
                />
              </div>
            )}
            <div className="home-grid">
            {/* NEXT MATCH / SEASON END CARD */}
            <div className="panel-card matchday-hero-card">
              {seasonOver ? (
                <div className="season-end-box">
                  <div className="badge-gold">TEMPORADA {gameState.season} ENCERRADA!</div>
                  <h2>
                    {userClub.name} terminou em {userRank}º lugar na {userClub.division === 1 ? 'Série A' : 'Série B'}!
                  </h2>
                  <p className="muted">
                    Campeão Série A: <b>{gameState.clubs[computeStandings(gameState, 1)[0].clubId].name}</b> • Campeão
                    Série B: <b>{gameState.clubs[computeStandings(gameState, 2)[0].clubId].name}</b>
                  </p>
                  <button
                    className="btn-primary-lg"
                    onClick={() => {
                      const next = startNextSeason(gameState);
                      setGameState(next);
                      persist(next);
                    }}
                  >
                    <Trophy size={18} /> Receber Premiação e Iniciar Temporada {gameState.season + 1}
                  </button>
                </div>
              ) : (
                nextFixture &&
                nextOpp &&
                nextRef && (
                  <>
                    <div className="matchday-top">
                      <span className="badge-gold">
                        PRÓXIMA PARTIDA • RODADA {gameState.currentRound}/{gameState.totalRounds}
                      </span>
                      <span className="muted">
                        {isHomeNext
                          ? `Em casa — ${userClub.stadiumName}`
                          : `Fora de casa — ${nextOpp.stadiumName}`}
                      </span>
                    </div>

                    <div className="matchday-versus">
                      <div className="vs-club">
                        <ClubBadge
                          shortName={isHomeNext ? userClub.shortName : nextOpp.shortName}
                          primaryColor={isHomeNext ? userClub.primaryColor : nextOpp.primaryColor}
                          secondaryColor={isHomeNext ? userClub.secondaryColor : nextOpp.secondaryColor}
                          accentColor={isHomeNext ? userClub.accentColor : nextOpp.accentColor}
                          pattern={isHomeNext ? userClub.pattern : nextOpp.pattern}
                          badgeShape={isHomeNext ? userClub.badgeShape : nextOpp.badgeShape}
                          size={64}
                        />
                        <div className="vs-club-name">{isHomeNext ? userClub.name : nextOpp.name}</div>
                        <div className="muted">Mandante</div>
                      </div>

                      <div className="vs-divider">VS</div>

                      <div className="vs-club">
                        <ClubBadge
                          shortName={isHomeNext ? nextOpp.shortName : userClub.shortName}
                          primaryColor={isHomeNext ? nextOpp.primaryColor : userClub.primaryColor}
                          secondaryColor={isHomeNext ? nextOpp.secondaryColor : userClub.secondaryColor}
                          accentColor={isHomeNext ? nextOpp.accentColor : userClub.accentColor}
                          pattern={isHomeNext ? nextOpp.pattern : userClub.pattern}
                          badgeShape={isHomeNext ? nextOpp.badgeShape : userClub.badgeShape}
                          size={64}
                        />
                        <div className="vs-club-name">{isHomeNext ? nextOpp.name : userClub.name}</div>
                        <div className="muted">Visitante</div>
                      </div>
                    </div>

                    <div className="matchday-officials">
                      <div className="official-mini-card">
                        <AnimePortrait appearance={nextRef.appearance} size={46} roleVariant="referee" rarity="RARE" />
                        <div>
                          <div className="official-tag">ÁRBITRO ESCALADO</div>
                          <b>
                            {nextRef.name} &quot;{nextRef.nickname}&quot;
                          </b>
                          <div className="muted">
                            Rigor Cartão: {nextRef.strictness} • Tolerância: {nextRef.foulTolerance}
                          </div>
                        </div>
                      </div>

                      <div className="official-mini-card">
                        <AnimePortrait
                          appearance={nextOpp.coach.appearance}
                          size={46}
                          primaryColor={nextOpp.primaryColor}
                          roleVariant="coach"
                          rarity="ELITE"
                        />
                        <div>
                          <div className="official-tag">TÉCNICO ADVERSÁRIO</div>
                          <b>{nextOpp.coach.name}</b>
                          <div className="muted">
                            Esquema: {nextOpp.formation} • Força XI: {getClubAverageOverall(gameState, nextOpp.id)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {startersCount < 11 && (
                      <div className="warn-strip">
                        Atenção: você tem {startersCount}/11 titulares aptos selecionados. O auxiliar completará a
                        escalação automaticamente, ou ajuste em &quot;Elenco &amp; Tática&quot;.
                      </div>
                    )}

                    <div className="matchday-cta-row">
                      <button className="btn-primary-lg" onClick={() => setActiveMatchFixture(nextFixture)}>
                        <Play size={20} /> Jogar Partida no Campo PlayStation 2.5D
                      </button>
                      <button className="btn-secondary" onClick={() => setActiveTab('SQUAD')}>
                        Ajustar Escalação ({userClub.formation})
                      </button>
                    </div>
                  </>
                )
              )}
            </div>

            {/* NEWS & CLUB OVERVIEW */}
            <div className="home-side-col">
              <div className="panel-card">
                <div className="panel-header compact">
                  <h3>
                    <Building2 size={16} className="inline-icon" /> Resumo do Manager
                  </h3>
                  <span className="badge-soft">{gameState.managerName}</span>
                </div>
                <div className="summary-lines">
                  <div>
                    <span>Estádio</span>
                    <b>
                      {userClub.stadiumName} ({userClub.stadiumCapacity.toLocaleString('pt-BR')})
                    </b>
                  </div>
                  <div>
                    <span>Patrocinador</span>
                    <b>{userClub.sponsor.name}</b>
                  </div>
                  <div>
                    <span>Esquema / Postura</span>
                    <b>
                      {userClub.formation} • {userClub.mentality}
                    </b>
                  </div>
                  <div>
                    <span>Propostas Recebidas</span>
                    <b className={pendingOffersCount > 0 ? 'text-gold' : ''}>{pendingOffersCount} pendente(s)</b>
                  </div>
                </div>
              </div>

              <div className="panel-card">
                <div className="panel-header compact">
                  <h3>
                    <Newspaper size={16} className="inline-icon text-gold" /> Boletim da Liga Estrela
                  </h3>
                </div>
                <div className="news-list">
                  {gameState.newsFeed.slice(0, 7).map((item) => (
                    <div key={item.id} className="news-item">
                      <div className="news-title">
                        <span className="news-rd">R{item.round}</span> {item.title}
                      </div>
                      <div className="muted">{item.body}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          </>
        )}

        {activeTab === 'SQUAD' && <SquadView gameState={gameState} onUpdateState={updateGameState} />}
        {activeTab === 'STANDINGS' && <StandingsView gameState={gameState} />}
        {activeTab === 'MARKET' && <MarketView gameState={gameState} onUpdateState={updateGameState} />}
        {activeTab === 'FINANCES' && <FinancesView gameState={gameState} onUpdateState={updateGameState} />}
        {activeTab === 'GALLERY' && <CharacterGalleryView gameState={gameState} />}
      </main>
    </div>
  );
}

export default App;
