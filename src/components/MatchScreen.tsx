import React, { useCallback, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  FastForward,
  Flag,
  Maximize2,
  Megaphone,
  Minimize2,
  Pause,
  Play,
  Shield,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Fixture, FormationId, GameState, LiveMatchState, Mentality, PressingStyle } from '../types/game';
import {
  cancelSubstitutionRequest,
  createLiveMatchState,
  requestSubstitution,
  requestTacticalAdjustment,
  resumeSecondHalf,
  triggerTouchlineShout,
} from '../engine/matchEngine';
import { FORMATIONS, MENTALITY_CONFIG, POSITION_COLORS, PRESSING_CONFIG } from '../data/animeTraits';
import { CameraMode, MatchCanvas } from './MatchCanvas';
import { AnimePortrait } from './AnimePortrait';
import { ClubBadge } from './ClubBadge';
import { sound } from '../utils/sound';

interface MatchScreenProps {
  gameState: GameState;
  fixture: Fixture;
  onFinishMatch: (finalLiveState: LiveMatchState) => void;
}

export const MatchScreen: React.FC<MatchScreenProps> = ({ gameState, fixture, onFinishMatch }) => {
  const matchRef = useRef<LiveMatchState>(createLiveMatchState(gameState, fixture));
  const [, setTick] = useState(0);
  const [selectedOutId, setSelectedOutId] = useState<string | null>(null);
  const [selectedInId, setSelectedInId] = useState<string | null>(null);
  const [subMobileStep, setSubMobileStep] = useState<'OUT' | 'IN'>('OUT');
  const [subFeedback, setSubFeedback] = useState<string | null>(null);
  const [activeRightTab, setActiveRightTab] = useState<'SUBS' | 'TACTICS' | 'EVENTS' | 'ROUND'>('SUBS');
  const [muted, setMuted] = useState(!sound.enabled);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 768 ? 'ACTION' : 'WIDE'
  );

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen API unavailable on some browsers
    }
  };

  const syncUi = useCallback(() => setTick((t) => (t + 1) % 100000), []);
  const m = matchRef.current;

  const homeClub = gameState.clubs[m.homeClubId];
  const awayClub = gameState.clubs[m.awayClubId];
  const userSide = m.userSide;
  const userClub = userSide === 'home' ? homeClub : awayClub;

  const baseMin = m.half === 1 ? 0 : 45;
  const rawMin = Math.floor(m.elapsedSeconds / 60);
  const displayMin = Math.min(45, rawMin) + baseMin;
  const displaySec = Math.floor(m.elapsedSeconds % 60);
  const stoppageMin = rawMin > 45 ? rawMin - 45 : 0;
  const addedMax = Math.max(1, Math.ceil(m.stoppageSecondsAdded / 60));

  const userPitchPlayers = m.players.filter((p) => p.teamSide === userSide);
  const userBenchIds = userSide === 'home' ? m.homeBench : m.awayBench;
  const userSubsUsed = userSide === 'home' ? m.homeSubsUsed : m.awaySubsUsed;
  const userWindowsUsed = userSide === 'home' ? m.homeSubWindowsUsed : m.awaySubWindowsUsed;
  const userPendingSubs = m.pendingSubs.filter((s) => s.teamSide === userSide && s.status === 'WAITING_STOPPAGE');

  const userFormation = userSide === 'home' ? m.homeFormation : m.awayFormation;
  const userMentality = userSide === 'home' ? m.homeMentality : m.awayMentality;
  const userPressing = userSide === 'home' ? m.homePressing : m.awayPressing;

  const totalPoss = m.stats.homePossessionTicks + m.stats.awayPossessionTicks || 1;
  const homePossPct = Math.round((m.stats.homePossessionTicks / totalPoss) * 100);

  const handleRequestSub = () => {
    if (!selectedOutId || !selectedInId) return;
    const res = requestSubstitution(m, gameState, userSide, selectedOutId, selectedInId);
    if (!res.ok) {
      setSubFeedback(res.reason || 'Não foi possível solicitar.');
    } else {
      setSubFeedback(
        m.phase === 'HALFTIME'
          ? 'Substituição realizada no intervalo (sem gastar janela)!'
          : 'Solicitação enviada ao 4º árbitro! Aguardando paralisação e autorização do juiz.'
      );
      setSelectedOutId(null);
      setSelectedInId(null);
      setSubMobileStep('OUT');
    }
    syncUi();
  };

  const toggleSound = () => {
    sound.enabled = muted;
    setMuted(!muted);
  };

  return (
    <div className="match-screen">
      {/* TOP PLAYSTATION BROADCAST SCOREBOARD */}
      <header className="broadcast-bar">
        <div className="broadcast-scoreboard">
          <div className="sb-team">
            <ClubBadge
              shortName={homeClub.shortName}
              primaryColor={homeClub.primaryColor}
              secondaryColor={homeClub.secondaryColor}
              accentColor={homeClub.accentColor}
              pattern={homeClub.pattern}
              badgeShape={homeClub.badgeShape}
              size={34}
            />
            <div>
              <div className="sb-name">
                <span className="sb-name-full">{homeClub.name}</span>
                <span className="sb-name-short">{homeClub.shortName}</span>
                {userSide === 'home' && <span className="pill-user">VOCÊ</span>}
              </div>
              <div className="sb-sub">
                {m.homeFormation} • Posse {homePossPct}%
              </div>
            </div>
          </div>

          <div className="sb-center">
            <div className="sb-score">
              <span>{m.homeGoals}</span>
              <span className="sb-sep">:</span>
              <span>{m.awayGoals}</span>
            </div>
            <div className="sb-clock">
              <span className="sb-half">{m.half}ºT</span>
              <span>
                {String(displayMin).padStart(2, '0')}:{String(displaySec).padStart(2, '0')}
              </span>
              {rawMin >= 45 && <span className="sb-stoppage">+{stoppageMin || addedMax}&apos;</span>}
            </div>
          </div>

          <div className="sb-team sb-team-right">
            <div style={{ textAlign: 'right' }}>
              <div className="sb-name">
                {userSide === 'away' && <span className="pill-user">VOCÊ</span>}{' '}
                <span className="sb-name-full">{awayClub.name}</span>
                <span className="sb-name-short">{awayClub.shortName}</span>
              </div>
              <div className="sb-sub">
                Posse {100 - homePossPct}% • {m.awayFormation}
              </div>
            </div>
            <ClubBadge
              shortName={awayClub.shortName}
              primaryColor={awayClub.primaryColor}
              secondaryColor={awayClub.secondaryColor}
              accentColor={awayClub.accentColor}
              pattern={awayClub.pattern}
              badgeShape={awayClub.badgeShape}
              size={34}
            />
          </div>
        </div>

        {/* SPEED & SOUND CONTROLS */}
        <div className="broadcast-controls">
          <button
            className={`btn-icon ${m.paused ? 'active' : ''}`}
            onClick={() => {
              m.paused = !m.paused;
              syncUi();
            }}
            title={m.paused ? 'Continuar' : 'Pausar'}
          >
            {m.paused ? <Play size={16} /> : <Pause size={16} />}
          </button>

          {[1, 1.5, 2, 3].map((spd) => (
            <button
              key={spd}
              className={`btn-speed ${m.speedMultiplier === spd ? 'active' : ''}`}
              onClick={() => {
                m.speedMultiplier = spd;
                syncUi();
              }}
            >
              {spd}x
            </button>
          ))}

          <button
            className={`btn-icon ${cameraMode === 'ACTION' ? 'active' : ''}`}
            onClick={() => setCameraMode((c) => (c === 'ACTION' ? 'WIDE' : 'ACTION'))}
            title={cameraMode === 'ACTION' ? 'Câmera Ação (Zoom) — clique para Visão Ampla' : 'Visão Ampla — clique para Câmera Ação (Zoom)'}
          >
            <Video size={15} />
            <span className="cam-btn-text">{cameraMode === 'ACTION' ? 'Zoom' : 'TV'}</span>
          </button>

          <button className="btn-icon" onClick={toggleSound} title="Som">
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          {!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() && (
            <button className="btn-icon" onClick={toggleFullscreen} title="Tela Cheia">
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          )}
        </div>
      </header>

      {/* MAIN MATCH GRID: 2.5D PITCH LEFT + TOUCHLINE MANAGER PANEL RIGHT */}
      <div className="match-layout">
        <div className="pitch-column">
          <div className="pitch-stage">
            <MatchCanvas matchRef={matchRef} gameState={gameState} cameraMode={cameraMode} onUiSync={syncUi} />

            {/* TV WATERMARK + REFEREE BADGE */}
            <div className="tv-badge">
              <span className="live-dot" /> LIGA ESTRELA TV • Árbitro: {m.referee.name} (&quot;{m.referee.nickname}&quot;)
            </div>

            {/* DRAMATIC ANIME CUT-IN OVERLAY */}
            {m.activeCutIn && (
              <div className="anime-cutin" style={{ borderColor: m.activeCutIn.accentColor }}>
                <div className="anime-cutin-portrait">
                  <AnimePortrait
                    appearance={m.activeCutIn.appearance}
                    size={86}
                    primaryColor={m.activeCutIn.primaryColor}
                    secondaryColor={m.activeCutIn.secondaryColor}
                    rarity="LEGEND"
                  />
                </div>
                <div className="anime-cutin-body">
                  <div className="anime-cutin-title" style={{ color: m.activeCutIn.accentColor }}>
                    {m.activeCutIn.title}
                  </div>
                  <div className="anime-cutin-player">{m.activeCutIn.playerName}</div>
                  <div className="anime-cutin-sub">{m.activeCutIn.subtitle}</div>
                </div>
              </div>
            )}

            {/* HALFTIME OVERLAY */}
            {m.phase === 'HALFTIME' && (
              <div className="pitch-modal">
                <div className="pitch-modal-card">
                  <div className="badge-gold">INTERVALO DE PARTIDA</div>
                  <h2>
                    {homeClub.shortName} {m.homeGoals} × {m.awayGoals} {awayClub.shortName}
                  </h2>
                  <p>
                    Você pode fazer substituições agora na <strong>Área Técnica</strong> à direita sem gastar nenhuma
                    das 3 janelas de paralisação!
                  </p>
                  <div className="mini-stat-row">
                    <span>
                      Finalizações: {m.stats.homeShots} ({m.stats.homeShotsOnTarget}) × {m.stats.awayShots} (
                      {m.stats.awayShotsOnTarget})
                    </span>
                    <span>
                      Faltas: {m.stats.homeFouls} × {m.stats.awayFouls}
                    </span>
                  </div>
                  <button
                    className="btn-primary-lg"
                    onClick={() => {
                      resumeSecondHalf(m, gameState);
                      syncUi();
                    }}
                  >
                    <Play size={18} /> Iniciar 2º Tempo
                  </button>
                </div>
              </div>
            )}

            {/* FULLTIME OVERLAY */}
            {m.phase === 'FULLTIME' && (
              <div className="pitch-modal">
                <div className="pitch-modal-card">
                  <div className="badge-gold">FIM DE JOGO • RODADA {fixture.round}</div>
                  <h2>
                    {homeClub.name} {m.homeGoals} × {m.awayGoals} {awayClub.name}
                  </h2>
                  <div className="fulltime-stats-grid">
                    <div>
                      <strong>{homePossPct}%</strong>
                      <span>Posse</span>
                      <strong>{100 - homePossPct}%</strong>
                    </div>
                    <div>
                      <strong>{m.stats.homeShots}</strong>
                      <span>Chutes</span>
                      <strong>{m.stats.awayShots}</strong>
                    </div>
                    <div>
                      <strong>{m.stats.homeShotsOnTarget}</strong>
                      <span>No Gol</span>
                      <strong>{m.stats.awayShotsOnTarget}</strong>
                    </div>
                    <div>
                      <strong>{m.stats.homeCorners}</strong>
                      <span>Escanteios</span>
                      <strong>{m.stats.awayCorners}</strong>
                    </div>
                    <div>
                      <strong>{m.stats.homeFouls}</strong>
                      <span>Faltas</span>
                      <strong>{m.stats.awayFouls}</strong>
                    </div>
                    <div>
                      <strong>{m.stats.homeOffsides}</strong>
                      <span>Impedimentos</span>
                      <strong>{m.stats.awayOffsides}</strong>
                    </div>
                  </div>
                  <div className="fulltime-ratings-preview">
                    <div className="field-label" style={{ marginBottom: 6 }}>
                      Destaques do seu time (Notas → Evolução de Critérios)
                    </div>
                    <div className="ft-rating-chips">
                      {userPitchPlayers
                        .slice()
                        .sort((a, b) => b.matchRating - a.matchRating)
                        .slice(0, 4)
                        .map((pp) => {
                          const pl = gameState.players[pp.playerId];
                          return (
                            <span key={pp.playerId} className="ft-rating-chip">
                              {pl.name.split(' ')[0]}:{' '}
                              <b className={pp.matchRating >= 7.2 ? 'text-green' : pp.matchRating <= 5.9 ? 'text-red' : 'text-gold'}>
                                {pp.matchRating.toFixed(1)}
                              </b>
                            </span>
                          );
                        })}
                    </div>
                  </div>
                  <button className="btn-primary-lg" onClick={() => onFinishMatch(m)}>
                    <FastForward size={18} /> Ver Relatório de Evolução e Voltar ao Clube
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* LIVE NARRATION TICKER + QUICK STATS */}
          <div className="narration-bar">
            <div className="narration-text">
              <Flag size={15} className="text-amber" />
              <span>{m.liveBanner}</span>
            </div>
            <div className="narration-stats">
              <span>
                Chutes: <b>{m.stats.homeShots}</b>-<b>{m.stats.awayShots}</b>
              </span>
              <span>
                Escanteios: <b>{m.stats.homeCorners}</b>-<b>{m.stats.awayCorners}</b>
              </span>
              <span>
                Faltas: <b>{m.stats.homeFouls}</b>-<b>{m.stats.awayFouls}</b>
              </span>
              <span>
                Imped.: <b>{m.stats.homeOffsides}</b>-<b>{m.stats.awayOffsides}</b>
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR: ÁREA TÉCNICA (STRICTLY TOUCHLINE INTERVENTIONS) */}
        <aside className="touchline-panel">
          <div className="touchline-header">
            <div className="touchline-title">ÁREA TÉCNICA • {userClub.shortName}</div>
            <div className="touchline-rule-note">
              Subst.: <b>{userSubsUsed}/5</b> • Janelas: <b>{userWindowsUsed}/3</b>
            </div>
          </div>

          <div className="touchline-tabs">
            <button className={activeRightTab === 'SUBS' ? 'active' : ''} onClick={() => setActiveRightTab('SUBS')}>
              <ArrowLeftRight size={14} /> Subst.
            </button>
            <button className={activeRightTab === 'TACTICS' ? 'active' : ''} onClick={() => setActiveRightTab('TACTICS')}>
              <Shield size={14} /> Tática
            </button>
            <button className={activeRightTab === 'EVENTS' ? 'active' : ''} onClick={() => setActiveRightTab('EVENTS')}>
              Lances
            </button>
            <button className={activeRightTab === 'ROUND' ? 'active' : ''} onClick={() => setActiveRightTab('ROUND')}>
              Rodada
            </button>
          </div>

          <div className="touchline-content">
            {activeRightTab === 'SUBS' && (
              <div className="sub-manager">
                <div className="rule-callout">
                  Regra oficial: solicitações ficam na fila do 4º árbitro e só entram quando a bola parar e o árbitro autorizar.
                </div>

                {/* PENDING SUB QUEUE */}
                {userPendingSubs.length > 0 && (
                  <div className="pending-subs-box">
                    <div className="sub-section-label">Aguardando autorização do árbitro:</div>
                    {userPendingSubs.map((req) => (
                      <div key={req.id} className="pending-sub-item">
                        <span>
                          <b className="text-red">▼#{req.outShirt}</b> {req.outPlayerName.split(' ')[0]} →{' '}
                          <b className="text-green">▲#{req.inShirt}</b> {req.inPlayerName.split(' ')[0]}
                        </span>
                        <button
                          className="btn-tiny-danger"
                          onClick={() => {
                            cancelSubstitutionRequest(m, req.id);
                            syncUi();
                          }}
                          title="Cancelar pedido"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {subFeedback && <div className="sub-feedback">{subFeedback}</div>}

                {/* Mobile 2-step thumb toggle (hidden on desktop where both columns fit side-by-side) */}
                <div className="mobile-sub-stepper">
                  <button
                    className={subMobileStep === 'OUT' ? 'active' : ''}
                    onClick={() => setSubMobileStep('OUT')}
                  >
                    1. Quem SAI {selectedOutId ? `(#${gameState.players[selectedOutId]?.shirtNumber})` : ''}
                  </button>
                  <button
                    className={subMobileStep === 'IN' ? 'active' : ''}
                    onClick={() => setSubMobileStep('IN')}
                  >
                    2. Quem ENTRA {selectedInId ? `(#${gameState.players[selectedInId]?.shirtNumber})` : ''}
                  </button>
                </div>

                <div className={`sub-columns mobile-step-${subMobileStep.toLowerCase()}`}>
                  <div className="sub-col-out">
                    <div className="sub-section-label">1. Quem SAI (em campo):</div>
                    <div className="sub-list">
                      {userPitchPlayers.map((pp) => {
                        const pl = gameState.players[pp.playerId];
                        const isSelected = selectedOutId === pp.playerId;
                        return (
                          <button
                            key={pp.playerId}
                            disabled={pp.sentOff}
                            className={`sub-player-btn ${isSelected ? 'selected-out' : ''} ${pp.sentOff ? 'sent-off' : ''}`}
                            onClick={() => {
                              setSelectedOutId(pp.playerId);
                              setSubMobileStep('IN');
                            }}
                          >
                            <span className="pos-dot" style={{ background: POSITION_COLORS[pl.position] }}>
                              {pl.position}
                            </span>
                            <span className="sub-pl-name">
                              #{pl.shirtNumber} {pl.name.split(' ')[0]}
                              {pp.yellowCards > 0 && ' 🟨'}
                              {pp.injured && ' ✚'}
                              {pp.sentOff && ' 🟥'}
                            </span>
                            <span
                              className="sub-stamina"
                              style={{ color: pp.stamina > 60 ? '#4ade80' : pp.stamina > 35 ? '#fbbf24' : '#f87171' }}
                            >
                              {Math.round(pp.stamina)}%
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sub-col-in">
                    <div className="sub-section-label">2. Quem ENTRA (banco):</div>
                    <div className="sub-list">
                      {userBenchIds.map((pid) => {
                        const pl = gameState.players[pid];
                        const isSelected = selectedInId === pid;
                        const matchesPos = selectedOutId && gameState.players[selectedOutId]?.position === pl.position;
                        return (
                          <button
                            key={pid}
                            className={`sub-player-btn ${isSelected ? 'selected-in' : ''} ${matchesPos ? 'sub-pos-match' : ''}`}
                            onClick={() => setSelectedInId(pid)}
                          >
                            <span className="pos-dot" style={{ background: POSITION_COLORS[pl.position] }}>
                              {pl.position}
                            </span>
                            <span className="sub-pl-name">
                              #{pl.shirtNumber} {pl.name.split(' ')[0]}
                              {matchesPos && <span className="match-pos-tag"> ★</span>}
                            </span>
                            <span className="sub-ovr">{pl.overall}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  className="btn-sub-submit"
                  disabled={!selectedOutId || !selectedInId || m.phase === 'FULLTIME'}
                  onClick={handleRequestSub}
                >
                  <ArrowLeftRight size={15} /> Solicitar Substituição ao 4º Árbitro
                </button>
              </div>
            )}

            {activeRightTab === 'TACTICS' && (
              <div className="tactics-live">
                <div className="rule-callout">
                  Ordens passadas da beira do campo chegam ao capitão em alguns segundos.
                </div>

                <label className="field-label">Formação Tática</label>
                <div className="chip-grid">
                  {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => (
                    <button
                      key={fid}
                      className={`chip-btn ${userFormation === fid ? 'active' : ''}`}
                      onClick={() => {
                        requestTacticalAdjustment(m, userSide, { formation: fid });
                        syncUi();
                      }}
                    >
                      {fid}
                    </button>
                  ))}
                </div>

                <label className="field-label">Postura / Mentalidade</label>
                <div className="chip-stack">
                  {(Object.keys(MENTALITY_CONFIG) as Mentality[]).map((ment) => (
                    <button
                      key={ment}
                      className={`chip-btn-wide ${userMentality === ment ? 'active' : ''}`}
                      onClick={() => {
                        requestTacticalAdjustment(m, userSide, { mentality: ment });
                        syncUi();
                      }}
                    >
                      <span className="dot" style={{ background: MENTALITY_CONFIG[ment].color }} />
                      {MENTALITY_CONFIG[ment].label}
                    </button>
                  ))}
                </div>

                <label className="field-label">Intensidade da Pressão</label>
                <div className="chip-stack">
                  {(Object.keys(PRESSING_CONFIG) as PressingStyle[]).map((pr) => (
                    <button
                      key={pr}
                      className={`chip-btn-wide ${userPressing === pr ? 'active' : ''}`}
                      onClick={() => {
                        requestTacticalAdjustment(m, userSide, { pressing: pr });
                        syncUi();
                      }}
                    >
                      {PRESSING_CONFIG[pr].label}
                    </button>
                  ))}
                </div>

                <div className="shout-box">
                  <div className="field-label">Grito da Área Técnica</div>
                  <button
                    className="btn-shout"
                    disabled={m.shoutCooldown > 0 || m.phase === 'FULLTIME'}
                    onClick={() => {
                      triggerTouchlineShout(m, 'VAMOS! CONCENTRAÇÃO E RAÇA ATÉ O APITO FINAL!');
                      syncUi();
                    }}
                  >
                    <Megaphone size={15} />{' '}
                    {m.shoutCooldown > 0 ? `Aguarde ${Math.ceil(m.shoutCooldown)}s` : 'Incentivar Equipe (+Foco)'}
                  </button>
                </div>
              </div>
            )}

            {activeRightTab === 'EVENTS' && (
              <div className="events-log-list">
                {m.commentary.map((ev) => (
                  <div key={ev.id} className={`event-row event-${ev.type.toLowerCase()}`}>
                    <span className="ev-min">
                      {ev.minute}
                      {ev.stoppageMinute ? `+${ev.stoppageMinute}` : ''}&apos;
                    </span>
                    <span className="ev-desc">{ev.description}</span>
                  </div>
                ))}
              </div>
            )}

            {activeRightTab === 'ROUND' && (
              <div className="other-matches-list">
                <div className="rule-callout">
                  Placar em tempo real dos outros jogos da Rodada {fixture.round} (estilo Brasfoot):
                </div>
                {m.otherMatchesLive.map((om) => (
                  <div key={om.fixtureId} className="om-card">
                    <span className="om-team" style={{ borderLeft: `3px solid ${om.homeColor}` }}>
                      {om.homeShort}
                    </span>
                    <span className="om-score">
                      {om.homeGoals} - {om.awayGoals}
                    </span>
                    <span className="om-team om-right" style={{ borderRight: `3px solid ${om.awayColor}` }}>
                      {om.awayShort}
                    </span>
                    <span className="om-min">{om.minute}&apos;</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
