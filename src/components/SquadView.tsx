import React, { useState } from 'react';
import { Star, TrendingDown, TrendingUp, Wand2 } from 'lucide-react';
import { FormationId, GameState, Mentality, Player, PlayerStats, PressingStyle } from '../types/game';
import {
  FORMATIONS,
  formatMoney,
  MENTALITY_CONFIG,
  POSITION_COLORS,
  PRESSING_CONFIG,
  TRAIT_INFO,
} from '../data/animeTraits';
import { autoPickStarters } from '../data/worldGenerator';
import { STAT_SHORT_LABELS } from '../engine/progressionEngine';
import { AnimePortrait } from './AnimePortrait';

interface SquadViewProps {
  gameState: GameState;
  onUpdateState: (updater: (draft: GameState) => void) => void;
}

export const SquadView: React.FC<SquadViewProps> = ({ gameState, onUpdateState }) => {
  const club = gameState.clubs[gameState.userClubId];
  const squad = Object.values(gameState.players)
    .filter((p) => p.clubId === club.id)
    .sort((a, b) => {
      if (a.isStarter !== b.isStarter) return a.isStarter ? -1 : 1;
      const order = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
      if (order[a.position] !== order[b.position]) return order[a.position] - order[b.position];
      return b.overall - a.overall;
    });

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(squad[0]?.id || '');
  const selectedPlayer: Player | undefined = gameState.players[selectedPlayerId] || squad[0];

  const starters = squad.filter((p) => p.isStarter);
  const starterCount = starters.length;
  const form = FORMATIONS[club.formation];

  const toggleStarter = (player: Player) => {
    if (player.suspendedMatches > 0 || player.injuredMatches > 0) return;
    onUpdateState((draft) => {
      const target = draft.players[player.id];
      const currentStarters = Object.values(draft.players).filter((p) => p.clubId === club.id && p.isStarter);
      if (target.isStarter) {
        target.isStarter = false;
      } else if (currentStarters.length < 11) {
        target.isStarter = true;
      }
    });
  };

  const handleAutoPick = () => {
    onUpdateState((draft) => {
      const cPlayers = Object.values(draft.players).filter((p) => p.clubId === club.id);
      autoPickStarters(cPlayers);
    });
  };

  return (
    <div className="squad-layout">
      {/* LEFT: SQUAD TABLE */}
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h2>Elenco &amp; Escalação ({squad.length} atletas)</h2>
            <p className="muted">
              Titulares selecionados: <b className={starterCount === 11 ? 'text-green' : 'text-amber'}>{starterCount}/11</b> •
              Clique em um jogador para ver sua ficha anime ou escalar/reservar.
            </p>
          </div>
          <button className="btn-secondary" onClick={handleAutoPick}>
            <Wand2 size={15} /> Escalar Melhores 11
          </button>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Jogador</th>
                <th>Pos</th>
                <th className="hide-mobile">Idade</th>
                <th>OVR</th>
                <th className="hide-mobile">Nota</th>
                <th>Energia</th>
                <th className="hide-mobile">G / A</th>
                <th className="hide-mobile">Salário</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              {squad.map((p) => {
                const blocked = p.suspendedMatches > 0 || p.injuredMatches > 0;
                return (
                  <tr
                    key={p.id}
                    className={`${selectedPlayer?.id === p.id ? 'row-selected' : ''} ${p.isStarter ? 'row-starter' : ''}`}
                    onClick={() => setSelectedPlayerId(p.id)}
                  >
                    <td>
                      {p.injuredMatches > 0 ? (
                        <span className="status-pill pill-red">LES ({p.injuredMatches}r)</span>
                      ) : p.suspendedMatches > 0 ? (
                        <span className="status-pill pill-amber">SUSP</span>
                      ) : p.isStarter ? (
                        <span className="status-pill pill-green">TIT</span>
                      ) : (
                        <span className="status-pill pill-slate">RES</span>
                      )}
                    </td>
                    <td>
                      <div className="player-cell">
                        <AnimePortrait
                          appearance={p.appearance}
                          size={34}
                          primaryColor={club.primaryColor}
                          secondaryColor={club.secondaryColor}
                          pattern={club.pattern}
                          rarity={p.rarity}
                        />
                        <div>
                          <div className="pl-name">
                            #{p.shirtNumber} {p.name}{' '}
                            {p.isIconic && <Star size={12} className="inline-star" fill="#facc15" color="#facc15" />}
                          </div>
                          {p.nickname && <div className="pl-nick">&quot;{p.nickname}&quot;</div>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="pos-badge" style={{ background: POSITION_COLORS[p.position] }}>
                        {p.role}
                      </span>
                    </td>
                    <td className="hide-mobile">{p.age}</td>
                    <td>
                      <div className="ovr-trend-cell">
                        <span className={`ovr-pill ovr-${p.rarity.toLowerCase()}`}>{p.overall}</span>
                        {p.formTrend === 'UP' && <TrendingUp size={13} className="text-green" />}
                        {p.formTrend === 'DOWN' && <TrendingDown size={13} className="text-red" />}
                      </div>
                    </td>
                    <td className="mono hide-mobile">
                      {p.lastMatchRating ? (
                        <span
                          className={
                            p.lastMatchRating >= 7.2
                              ? 'text-green'
                              : p.lastMatchRating <= 5.9
                                ? 'text-red'
                                : 'muted'
                          }
                        >
                          {p.lastMatchRating.toFixed(1)}
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      <div className="mini-bar">
                        <div
                          className="mini-bar-fill"
                          style={{
                            width: `${p.stamina}%`,
                            background: p.stamina > 65 ? '#22c55e' : p.stamina > 40 ? '#f59e0b' : '#ef4444',
                          }}
                        />
                      </div>
                    </td>
                    <td className="mono hide-mobile">
                      {p.goalsSeason}/{p.assistsSeason}
                    </td>
                    <td className="mono muted hide-mobile">{formatMoney(p.wage)}</td>
                    <td>
                      <button
                        className={`btn-xs ${p.isStarter ? 'btn-xs-outline' : 'btn-xs-green'}`}
                        disabled={blocked || (!p.isStarter && starterCount >= 11)}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStarter(p);
                        }}
                      >
                        {p.isStarter ? 'Banco' : 'Escalar'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* RIGHT: TACTICS + SELECTED ANIME PLAYER CARD */}
      <div className="squad-right-col">
        {/* TACTICAL BOARD */}
        <div className="panel-card">
          <div className="panel-header compact">
            <h3>Prancheta Tática</h3>
            <span className="badge-soft">{club.formation}</span>
          </div>

          <div className="mini-pitch-board">
            {form.slots.map((slot, idx) => {
              const p = starters[idx];
              const leftPct = (slot.baseX / 105) * 90 + 4;
              const topPct = (slot.baseY / 68) * 86 + 7;
              return (
                <div key={idx} className="pitch-dot-slot" style={{ left: `${leftPct}%`, top: `${topPct}%` }}>
                  <div className="dot-circle" style={{ background: club.primaryColor, borderColor: club.secondaryColor }}>
                    {p ? p.shirtNumber : slot.label}
                  </div>
                  <div className="dot-label">{p ? p.name.split(' ')[0] : slot.label}</div>
                </div>
              );
            })}
          </div>

          <div className="tactics-controls-grid">
            <div>
              <label className="field-label">Formação</label>
              <select
                value={club.formation}
                onChange={(e) =>
                  onUpdateState((draft) => {
                    draft.clubs[club.id].formation = e.target.value as FormationId;
                  })
                }
              >
                {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => (
                  <option key={fid} value={fid}>
                    {FORMATIONS[fid].name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="field-label">Mentalidade</label>
              <select
                value={club.mentality}
                onChange={(e) =>
                  onUpdateState((draft) => {
                    draft.clubs[club.id].mentality = e.target.value as Mentality;
                  })
                }
              >
                {(Object.keys(MENTALITY_CONFIG) as Mentality[]).map((m) => (
                  <option key={m} value={m}>
                    {MENTALITY_CONFIG[m].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="field-label">Pressão</label>
              <select
                value={club.pressing}
                onChange={(e) =>
                  onUpdateState((draft) => {
                    draft.clubs[club.id].pressing = e.target.value as PressingStyle;
                  })
                }
              >
                {(Object.keys(PRESSING_CONFIG) as PressingStyle[]).map((pr) => (
                  <option key={pr} value={pr}>
                    {PRESSING_CONFIG[pr].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* ANIME CHARACTER INSPECTOR */}
        {selectedPlayer && (
          <div className={`panel-card anime-inspector rarity-border-${selectedPlayer.rarity.toLowerCase()}`}>
            <div className="inspector-top">
              <AnimePortrait
                appearance={selectedPlayer.appearance}
                size={94}
                primaryColor={club.primaryColor}
                secondaryColor={club.secondaryColor}
                pattern={club.pattern}
                rarity={selectedPlayer.rarity}
              />
              <div className="inspector-meta">
                <div className="rarity-tag">{selectedPlayer.rarity}</div>
                <h3>{selectedPlayer.name}</h3>
                {selectedPlayer.nickname && <div className="nick-highlight">&quot;{selectedPlayer.nickname}&quot;</div>}
                <div className="muted">
                  {selectedPlayer.nationality} • {selectedPlayer.age} anos • Camisa #{selectedPlayer.shirtNumber}
                </div>
                <div className="inspector-money">
                  Valor: <b>{formatMoney(selectedPlayer.value)}</b> • Potencial: <b>{selectedPlayer.potential}</b> •
                  Forma: <b>{selectedPlayer.form}%</b>
                </div>
              </div>
            </div>

            <p className="player-bio">{selectedPlayer.bio}</p>

            {selectedPlayer.traits.length > 0 && (
              <div className="traits-wrap">
                {selectedPlayer.traits.map((t) => (
                  <span key={t} className="trait-chip" style={{ borderColor: TRAIT_INFO[t].color }}>
                    {TRAIT_INFO[t].icon} {TRAIT_INFO[t].name}
                  </span>
                ))}
              </div>
            )}

            <div className="stats-bars-grid">
              {(
                [
                  ['pace', 'Velocidade', selectedPlayer.stats.pace],
                  ['shooting', 'Finalização', selectedPlayer.stats.shooting],
                  ['passing', 'Passe', selectedPlayer.stats.passing],
                  ['dribbling', 'Drible', selectedPlayer.stats.dribbling],
                  ['defending', 'Defesa', selectedPlayer.stats.defending],
                  ['physical', 'Físico', selectedPlayer.stats.physical],
                  ...(selectedPlayer.position === 'GK'
                    ? ([['goalkeeping', 'Goleiro', selectedPlayer.stats.goalkeeping]] as const)
                    : []),
                ] as readonly [keyof PlayerStats, string, number][]
              ).map(([statKey, label, val]) => {
                const delta = selectedPlayer.lastStatDeltas?.[statKey] || 0;
                return (
                  <div key={statKey} className="stat-bar-item">
                    <div className="stat-bar-head">
                      <span>{label}</span>
                      <span>
                        <b>{val}</b>
                        {delta !== 0 && (
                          <span className={delta > 0 ? 'stat-delta-up' : 'stat-delta-down'}>
                            {' '}
                            {delta > 0 ? `+${delta}` : delta}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="stat-bar-track">
                      <div
                        className="stat-bar-fill"
                        style={{
                          width: `${val}%`,
                          background: val >= 82 ? '#facc15' : val >= 70 ? '#38bdf8' : '#94a3b8',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* EVOLUTION HISTORY TIMELINE */}
            {selectedPlayer.evolutionHistory && selectedPlayer.evolutionHistory.length > 0 && (
              <div className="evo-history-box">
                <div className="field-label" style={{ marginTop: 12 }}>
                  Histórico de Evolução por Desempenho
                </div>
                <div className="evo-history-list">
                  {selectedPlayer.evolutionHistory.slice(0, 4).map((h, i) => (
                    <div key={`${h.round}_${i}`} className="evo-history-row">
                      <span className="evo-hist-rd">
                        R{h.round} • Nota {h.matchRating.toFixed(1)}
                      </span>
                      <span className="evo-hist-changes">
                        {(Object.keys(h.changes) as (keyof PlayerStats)[]).map((k) => {
                          const v = h.changes[k] || 0;
                          return (
                            <span key={k} className={v > 0 ? 'stat-delta-up' : 'stat-delta-down'}>
                              {STAT_SHORT_LABELS[k]}
                              {v > 0 ? `+${v}` : v}{' '}
                            </span>
                          );
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
