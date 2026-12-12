import React from 'react';
import { Sparkles, TrendingDown, TrendingUp, X } from 'lucide-react';
import { GameState, PlayerStats } from '../types/game';
import { POSITION_COLORS } from '../data/animeTraits';
import { STAT_SHORT_LABELS } from '../engine/progressionEngine';
import { AnimePortrait } from './AnimePortrait';

interface EvolutionReportCardProps {
  gameState: GameState;
  onDismiss: () => void;
}

export const EvolutionReportCard: React.FC<EvolutionReportCardProps> = ({ gameState, onDismiss }) => {
  const report = gameState.lastEvolutionReport;
  if (!report || report.entries.length === 0) return null;

  const club = gameState.clubs[gameState.userClubId];

  return (
    <div className="panel-card evo-report-card">
      <div className="panel-header compact">
        <div>
          <div className="badge-gold">RELATÓRIO DE EVOLUÇÃO • RODADA {report.round}</div>
          <h3 style={{ marginTop: 6 }}>
            Desempenho &amp; Variação de Critérios ({report.scoreLabel})
          </h3>
          <p className="muted">
            Os atributos dos jogadores sobem ou caem automaticamente conforme notas, gols, assistências, desarmes,
            defesas e cartões na partida.
          </p>
        </div>
        <button className="btn-secondary" onClick={onDismiss} title="Fechar relatório">
          <X size={15} /> Fechar
        </button>
      </div>

      <div className="evo-entries-grid">
        {report.entries.map((entry) => {
          const pl = gameState.players[entry.playerId];
          if (!pl) return null;
          const ovrDiff = entry.overallAfter - entry.overallBefore;
          const statKeys = Object.keys(entry.changes) as (keyof PlayerStats)[];
          const netPositive = statKeys.reduce((acc, k) => acc + (entry.changes[k] || 0), 0) > 0;
          const netNegative = statKeys.reduce((acc, k) => acc + (entry.changes[k] || 0), 0) < 0;

          return (
            <div
              key={entry.playerId}
              className={`evo-entry-tile ${entry.awakened ? 'evo-awakened' : netPositive ? 'evo-up' : netNegative ? 'evo-down' : ''}`}
            >
              <AnimePortrait
                appearance={pl.appearance}
                size={46}
                primaryColor={club.primaryColor}
                secondaryColor={club.secondaryColor}
                pattern={club.pattern}
                rarity={pl.rarity}
              />

              <div className="evo-entry-body">
                <div className="evo-entry-top">
                  <span className="pos-badge" style={{ background: POSITION_COLORS[pl.position] }}>
                    {entry.role}
                  </span>
                  <strong className="evo-pl-name">{entry.playerName}</strong>
                  {entry.awakened && (
                    <span className="awake-pill">
                      <Sparkles size={11} /> DESPERTAR
                    </span>
                  )}
                </div>

                <div className="evo-entry-meta">
                  <span>
                    Nota:{' '}
                    <b
                      className={
                        entry.matchRating >= 7.2
                          ? 'text-green'
                          : entry.matchRating <= 5.9
                            ? 'text-red'
                            : 'text-gold'
                      }
                    >
                      {entry.matchRating.toFixed(1)}
                    </b>
                  </span>
                  <span>
                    OVR: <b>{entry.overallAfter}</b>
                    {ovrDiff !== 0 && (
                      <span className={ovrDiff > 0 ? 'delta-up' : 'delta-down'}>
                        {' '}
                        ({ovrDiff > 0 ? `▲+${ovrDiff}` : `▼${ovrDiff}`})
                      </span>
                    )}
                  </span>
                </div>

                <div className="evo-reason">{entry.summary}</div>

                <div className="evo-deltas-row">
                  {statKeys.length === 0 ? (
                    <span className="delta-chip delta-neutral">Critérios estáveis</span>
                  ) : (
                    statKeys.map((k) => {
                      const v = entry.changes[k] || 0;
                      return (
                        <span key={k} className={`delta-chip ${v > 0 ? 'delta-chip-up' : 'delta-chip-down'}`}>
                          {v > 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                          {STAT_SHORT_LABELS[k]} {v > 0 ? `+${v}` : v}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
