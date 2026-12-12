import React, { useState } from 'react';
import { Award, Calendar, Trophy } from 'lucide-react';
import { GameState } from '../types/game';
import { computeStandings } from '../engine/seasonEngine';
import { ClubBadge } from './ClubBadge';
import { AnimePortrait } from './AnimePortrait';

interface StandingsViewProps {
  gameState: GameState;
}

export const StandingsView: React.FC<StandingsViewProps> = ({ gameState }) => {
  const userClub = gameState.clubs[gameState.userClubId];
  const [division, setDivision] = useState<1 | 2>(userClub.division);
  const [viewRound, setViewRound] = useState<number>(Math.min(gameState.currentRound, gameState.totalRounds));

  const standings = computeStandings(gameState, division);
  const roundFixtures = gameState.fixtures.filter((f) => f.division === division && f.round === viewRound);

  const divClubIds = new Set(Object.values(gameState.clubs).filter((c) => c.division === division).map((c) => c.id));
  const topScorers = Object.values(gameState.players)
    .filter((p) => p.clubId && divClubIds.has(p.clubId))
    .sort((a, b) => b.goalsSeason - a.goalsSeason || b.overall - a.overall)
    .slice(0, 8);

  return (
    <div className="standings-layout">
      {/* MAIN TABLE */}
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h2>
              <Trophy size={18} className="inline-icon text-gold" /> Classificação — Temporada {gameState.season}
            </h2>
            <p className="muted">
              {division === 1
                ? 'Série A (Liga Estrela): 1º Campeão • 11º e 12º Rebaixados para Série B'
                : 'Série B (Liga Ascensão): 1º e 2º sobem para a Série A!'}
            </p>
          </div>

          <div className="division-pills">
            <button className={division === 1 ? 'active' : ''} onClick={() => setDivision(1)}>
              Série A
            </button>
            <button className={division === 2 ? 'active' : ''} onClick={() => setDivision(2)}>
              Série B
            </button>
          </div>
        </div>

        <table className="data-table standings-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Clube</th>
              <th>P</th>
              <th>J</th>
              <th>V</th>
              <th className="hide-mobile">E</th>
              <th className="hide-mobile">D</th>
              <th className="hide-mobile">GP</th>
              <th className="hide-mobile">GC</th>
              <th>SG</th>
              <th className="hide-mobile">Forma</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((row, idx) => {
              const club = gameState.clubs[row.clubId];
              const isUser = club.id === gameState.userClubId;
              const zoneClass =
                division === 1
                  ? idx === 0
                    ? 'zone-champ'
                    : idx >= 10
                      ? 'zone-rel'
                      : ''
                  : idx < 2
                    ? 'zone-promo'
                    : '';

              return (
                <tr key={row.clubId} className={`${isUser ? 'row-user-club' : ''} ${zoneClass}`}>
                  <td className="mono rank-col">{idx + 1}</td>
                  <td>
                    <div className="club-row-cell">
                      <ClubBadge
                        shortName={club.shortName}
                        primaryColor={club.primaryColor}
                        secondaryColor={club.secondaryColor}
                        accentColor={club.accentColor}
                        pattern={club.pattern}
                        badgeShape={club.badgeShape}
                        size={26}
                      />
                      <span>
                        {club.name} {isUser && <span className="pill-user">VOCÊ</span>}
                      </span>
                    </div>
                  </td>
                  <td className="mono pts-col">{row.points}</td>
                  <td className="mono">{row.played}</td>
                  <td className="mono">{row.won}</td>
                  <td className="mono hide-mobile">{row.drawn}</td>
                  <td className="mono hide-mobile">{row.lost}</td>
                  <td className="mono hide-mobile">{row.gf}</td>
                  <td className="mono hide-mobile">{row.ga}</td>
                  <td className="mono">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                  <td className="hide-mobile">
                    <div className="form-dots">
                      {row.form.map((f, i) => (
                        <span key={i} className={`fdot fdot-${f.toLowerCase()}`}>
                          {f === 'W' ? 'V' : f === 'D' ? 'E' : 'D'}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* RIGHT COLUMN: ROUND FIXTURES & TOP SCORERS */}
      <div className="standings-right">
        <div className="panel-card">
          <div className="panel-header compact">
            <h3>
              <Calendar size={16} className="inline-icon" /> Jogos da Rodada {viewRound}
            </h3>
            <div className="round-nav">
              <button disabled={viewRound <= 1} onClick={() => setViewRound((r) => Math.max(1, r - 1))}>
                ◀
              </button>
              <button
                disabled={viewRound >= gameState.totalRounds}
                onClick={() => setViewRound((r) => Math.min(gameState.totalRounds, r + 1))}
              >
                ▶
              </button>
            </div>
          </div>

          <div className="fixture-list">
            {roundFixtures.map((f) => {
              const hc = gameState.clubs[f.homeClubId];
              const ac = gameState.clubs[f.awayClubId];
              const isUserGame = f.homeClubId === gameState.userClubId || f.awayClubId === gameState.userClubId;
              return (
                <div key={f.id} className={`fixture-item ${isUserGame ? 'fixture-user' : ''}`}>
                  <span className="fix-team">{hc.shortName}</span>
                  <span className="fix-score">{f.played ? `${f.homeGoals} - ${f.awayGoals}` : 'vs'}</span>
                  <span className="fix-team fix-right">{ac.shortName}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel-card">
          <div className="panel-header compact">
            <h3>
              <Award size={16} className="inline-icon text-gold" /> Artilharia
            </h3>
          </div>
          <div className="scorers-list">
            {topScorers.map((p, idx) => {
              const c = gameState.clubs[p.clubId!];
              return (
                <div key={p.id} className="scorer-row">
                  <span className="scorer-rank">{idx + 1}</span>
                  <AnimePortrait
                    appearance={p.appearance}
                    size={30}
                    primaryColor={c.primaryColor}
                    secondaryColor={c.secondaryColor}
                    pattern={c.pattern}
                    rarity={p.rarity}
                  />
                  <div className="scorer-info">
                    <div className="pl-name">{p.name}</div>
                    <div className="muted">{c.shortName}</div>
                  </div>
                  <div className="scorer-goals">{p.goalsSeason} gols</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
