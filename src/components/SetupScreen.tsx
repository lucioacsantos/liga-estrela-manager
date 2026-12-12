import React, { useState } from 'react';
import { Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { getClubListForSetup } from '../data/worldGenerator';
import { CURRENCY_NAME, CURRENCY_SYMBOL, formatMoney, GAME_SUBTITLE, GAME_TITLE } from '../data/animeTraits';
import { ClubBadge } from './ClubBadge';

interface SetupScreenProps {
  hasSavedGame: boolean;
  onContinueSaved: () => void;
  onStartNewCareer: (managerName: string, clubId: string) => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({ hasSavedGame, onContinueSaved, onStartNewCareer }) => {
  const clubs = getClubListForSetup();
  const [managerName, setManagerName] = useState('Técnico Estrela');
  const [divisionFilter, setDivisionFilter] = useState<1 | 2>(1);
  const [selectedClubId, setSelectedClubId] = useState(clubs[0].id);

  const visibleClubs = clubs.filter((c) => c.division === divisionFilter);
  const chosen = clubs.find((c) => c.id === selectedClubId) || clubs[0];

  return (
    <div className="setup-screen">
      <div className="setup-hero">
        <div className="hero-badge">
          <Sparkles size={14} /> ESTILO ELIFOOT / BRASFOOT • CAMPO PLAYSTATION 2.5D • UNIVERSO ANIME
        </div>
        <h1 className="hero-title">
          {GAME_TITLE} <span>{GAME_SUBTITLE}</span>
        </h1>
        <p className="hero-desc">
          Assuma um clube fictício com orçamento em <strong>{CURRENCY_NAME} ({CURRENCY_SYMBOL})</strong>, monte elencos
          com centenas de personagens anime e acompanhe as partidas em campo 2.5D com arbitragem completa, impedimento,
          lei da vantagem e substituições autorizadas pelo juiz!
        </p>

        {hasSavedGame && (
          <div className="resume-bar">
            <span>Você possui uma carreira salva localmente!</span>
            <button className="btn-gold" onClick={onContinueSaved}>
              <RotateCcw size={16} /> Continuar Carreira Salva
            </button>
          </div>
        )}
      </div>

      <div className="setup-card">
        <div className="setup-top-row">
          <div className="input-group">
            <label>Nome do Técnico (Manager)</label>
            <input
              type="text"
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              placeholder="Digite seu nome..."
              maxLength={28}
            />
          </div>

          <div className="division-switch">
            <button
              className={divisionFilter === 1 ? 'active' : ''}
              onClick={() => {
                setDivisionFilter(1);
                const first = clubs.find((c) => c.division === 1);
                if (first) setSelectedClubId(first.id);
              }}
            >
              <Trophy size={15} /> Série A — Liga Estrela (12 clubes)
            </button>
            <button
              className={divisionFilter === 2 ? 'active' : ''}
              onClick={() => {
                setDivisionFilter(2);
                const first = clubs.find((c) => c.division === 2);
                if (first) setSelectedClubId(first.id);
              }}
            >
              Série B — Liga Ascensão (12 clubes)
            </button>
          </div>
        </div>

        <div className="club-pick-grid">
          {visibleClubs.map((c) => (
            <button
              key={c.id}
              className={`club-pick-tile ${selectedClubId === c.id ? 'selected' : ''}`}
              onClick={() => setSelectedClubId(c.id)}
            >
              <ClubBadge
                shortName={c.shortName}
                primaryColor={c.primaryColor}
                secondaryColor={c.secondaryColor}
                accentColor={c.accentColor}
                pattern={c.pattern}
                badgeShape={c.badgeShape}
                size={46}
              />
              <div className="club-pick-info">
                <div className="club-pick-name">{c.name}</div>
                <div className="club-pick-meta">
                  {c.city} • Força <b>{c.baseOvr}</b>
                </div>
                <div className="club-pick-budget">{formatMoney(c.budget)}</div>
              </div>
            </button>
          ))}
        </div>

        <div className="setup-footer">
          <div className="chosen-summary">
            <ClubBadge
              shortName={chosen.shortName}
              primaryColor={chosen.primaryColor}
              secondaryColor={chosen.secondaryColor}
              accentColor={chosen.accentColor}
              pattern={chosen.pattern}
              badgeShape={chosen.badgeShape}
              size={52}
            />
            <div>
              <div className="chosen-title">{chosen.name}</div>
              <div className="chosen-sub">
                Estádio {chosen.stadiumName} ({chosen.stadiumCapacity.toLocaleString('pt-BR')} lugares) • Caixa inicial:{' '}
                <strong className="text-gold">{formatMoney(chosen.budget)}</strong>
              </div>
            </div>
          </div>

          <button
            className="btn-primary-lg"
            onClick={() => onStartNewCareer(managerName.trim() || 'Técnico Estrela', chosen.id)}
          >
            <Play size={18} /> Assinar Contrato e Começar!
          </button>
        </div>
      </div>
    </div>
  );
};
