import React, { useState } from 'react';
import { Building2, Coins, Landmark, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { GameState, Player, Position, SpecificRole } from '../types/game';
import { CURRENCY_NAME, CURRENCY_SYMBOL, formatMoney, formatMoneyExact, SPONSOR_POOL } from '../data/animeTraits';
import { getClubWageBill } from '../engine/seasonEngine';
import { calculatePlayerValue, calculatePlayerWage } from '../data/worldGenerator';

interface FinancesViewProps {
  gameState: GameState;
  onUpdateState: (updater: (draft: GameState) => void) => void;
}

export const FinancesView: React.FC<FinancesViewProps> = ({ gameState, onUpdateState }) => {
  const club = gameState.clubs[gameState.userClubId];
  const wageBill = getClubWageBill(gameState, club.id);
  const [message, setMessage] = useState<string | null>(null);

  const fairPrice = club.division === 1 ? 65 : 40;
  const estFill = Math.max(0.35, Math.min(0.98, 1.35 - (club.ticketPrice / fairPrice) * 0.45));
  const estAttendance = Math.round(club.stadiumCapacity * estFill);
  const estGate = estAttendance * club.ticketPrice;

  const upgradeFacility = (key: 'stadiumLevel' | 'trainingLevel' | 'medicalLevel' | 'youthLevel', label: string) => {
    const current = club.facilities[key];
    if (current >= 5) return;
    const cost = current * 1_100_000;
    if (club.budget < cost) {
      setMessage(`Caixa insuficiente! Melhoria para Nível ${current + 1} custa ${formatMoney(cost)}.`);
      return;
    }

    onUpdateState((draft) => {
      const c = draft.clubs[draft.userClubId];
      c.budget -= cost;
      c.facilities[key]++;
      if (key === 'stadiumLevel') {
        c.stadiumCapacity += 7500;
      }
      c.financeHistory.unshift({
        id: `fin_upg_${key}_${Date.now()}`,
        round: draft.currentRound,
        label: `Obra: ${label} → Nível ${c.facilities[key]}`,
        amount: cost,
        type: 'expense',
      });
    });
    setMessage(`${label} evoluído para o Nível ${current + 1}!`);
  };

  const takeLoan = () => {
    if (club.loanDebt >= 5_000_000) {
      setMessage('Limite máximo de crédito bancário atingido (Cr$ 5,00M).');
      return;
    }
    const loanAmount = 1_500_000;
    onUpdateState((draft) => {
      const c = draft.clubs[draft.userClubId];
      c.budget += loanAmount;
      c.loanDebt += Math.round(loanAmount * 1.18);
      c.financeHistory.unshift({
        id: `fin_loan_${Date.now()}`,
        round: draft.currentRound,
        label: 'Empréstimo Bancário Estrela (juros 18%)',
        amount: loanAmount,
        type: 'income',
      });
    });
    setMessage(`Empréstimo de ${formatMoney(loanAmount)} creditado em conta! Parcelas descontadas por rodada.`);
  };

  const promoteYouthWonderkid = () => {
    const cost = 450_000;
    if (club.budget < cost) {
      setMessage(`Investimento na peneira da base custa ${formatMoney(cost)}.`);
      return;
    }

    const youthNames = ['Kazuo', 'Talles', 'Sora', 'Davi', 'Ryuki', 'Bento', 'Yuki', 'Cauê', 'Niko', 'Enrico'];
    const youthSurnames = ['Estrela', 'Kurosaki', 'Mendes', 'Velozo', 'Takagi', 'Lins', 'Ferreira', 'Hayato'];
    const name = `${youthNames[Math.floor(Math.random() * youthNames.length)]} ${youthSurnames[Math.floor(Math.random() * youthSurnames.length)]}`;
    const posChoices: { pos: Position; role: SpecificRole }[] = [
      { pos: 'GK', role: 'GOL' },
      { pos: 'DEF', role: 'ZAG' },
      { pos: 'MID', role: 'MEI' },
      { pos: 'FWD', role: 'ATA' },
    ];
    const picked = posChoices[Math.floor(Math.random() * posChoices.length)];
    const yLvl = club.facilities.youthLevel;
    const ovr = 62 + yLvl * 2 + Math.floor(Math.random() * 5);
    const pot = Math.min(94, ovr + 12 + yLvl * 2);

    const newPlayer: Player = {
      id: `pl_youth_${Date.now()}`,
      name,
      nickname: 'Joia da Base',
      age: 17,
      nationality: 'Brasil',
      position: picked.pos,
      role: picked.role,
      shirtNumber: 30 + Math.floor(Math.random() * 65),
      overall: ovr,
      potential: pot,
      rarity: pot >= 88 ? 'ELITE' : 'RARE',
      stats: {
        pace: Math.min(95, ovr + 6),
        shooting: picked.pos === 'FWD' ? ovr + 4 : ovr - 4,
        passing: ovr + 2,
        dribbling: ovr + 4,
        defending: picked.pos === 'DEF' ? ovr + 4 : ovr - 8,
        physical: ovr - 2,
        goalkeeping: picked.pos === 'GK' ? ovr + 3 : 20,
      },
      stamina: 100,
      morale: 92,
      form: 80,
      value: calculatePlayerValue(ovr, 17, pot),
      wage: calculatePlayerWage(ovr),
      contractSeasons: 4,
      yellowCardsSeason: 0,
      suspendedMatches: 0,
      injuredMatches: 0,
      goalsSeason: 0,
      assistsSeason: 0,
      matchesPlayed: 0,
      ratingSum: 0,
      traits: pot >= 88 ? ['LIGHTNING_DRIBBLE'] : [],
      bio: `Revelação de 17 anos promovida da Categoria de Base nível ${yLvl} do ${club.name}!`,
      appearance: {
        hairStyle: 'messy_shonen',
        hairColor: ['#1d4ed8', '#991b1b', '#0f766e', '#4c1d95', '#d97706'][Math.floor(Math.random() * 5)],
        hairHighlight: '#fde047',
        skinTone: '#f5cba7',
        eyeStyle: 'sparkle',
        eyeColor: '#38bdf8',
        expression: 'happy',
        accessory: 'headband',
        accessoryColor: club.accentColor,
        auraColor: pot >= 88 ? '#38bdf8' : undefined,
      },
      clubId: club.id,
      isStarter: false,
      isIconic: pot >= 88,
    };

    onUpdateState((draft) => {
      const c = draft.clubs[draft.userClubId];
      c.budget -= cost;
      c.financeHistory.unshift({
        id: `fin_youth_${Date.now()}`,
        round: draft.currentRound,
        label: `Promoção da Base: ${newPlayer.name} (17 anos, POT ${pot})`,
        amount: cost,
        type: 'expense',
      });
      draft.players[newPlayer.id] = newPlayer;
    });
    setMessage(`NOVA JOIA ANIME! ${name} (${picked.role}, OVR ${ovr}, POT ${pot}) foi promovido ao elenco!`);
  };

  return (
    <div className="finances-layout">
      <div className="finances-main">
        {message && <div className="banner-feedback">{message}</div>}

        {/* KPI CARDS */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Caixa em {CURRENCY_NAME} ({CURRENCY_SYMBOL})</span>
            <strong className={club.budget >= 0 ? 'text-gold' : 'text-red'}>{formatMoneyExact(club.budget)}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Folha Salarial / Rodada</span>
            <strong className="text-red">-{formatMoney(wageBill)}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Patrocínio Base / Rodada</span>
            <strong className="text-green">+{formatMoney(club.sponsor.perRoundIncome)}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Dívida Bancária</span>
            <strong className={club.loanDebt > 0 ? 'text-amber' : 'text-green'}>{formatMoney(club.loanDebt)}</strong>
          </div>
        </div>

        {/* TICKET PRICING & SPONSOR */}
        <div className="panel-card">
          <h3>
            <Coins size={17} className="inline-icon text-gold" /> Bilheteria &amp; Patrocínio
          </h3>
          <div className="ticket-control-row">
            <div>
              <div className="field-label">
                Preço do Ingresso no {club.stadiumName}: <b className="text-gold">{CURRENCY_SYMBOL} {club.ticketPrice}</b>
              </div>
              <input
                type="range"
                min={20}
                max={140}
                step={5}
                value={club.ticketPrice}
                onChange={(e) =>
                  onUpdateState((draft) => {
                    draft.clubs[draft.userClubId].ticketPrice = Number(e.target.value);
                  })
                }
              />
              <div className="muted">
                Público estimado em casa: <b>{estAttendance.toLocaleString('pt-BR')}</b> /{' '}
                {club.stadiumCapacity.toLocaleString('pt-BR')} ({Math.round(estFill * 100)}%) • Receita estimada:{' '}
                <b className="text-green">{formatMoney(estGate)}</b>
              </div>
            </div>
          </div>

          <div className="sponsor-grid">
            {SPONSOR_POOL.map((sp) => {
              const divScale = club.division === 1 ? 1 : 0.58;
              const isCurrent = club.sponsor.id === sp.id;
              return (
                <button
                  key={sp.id}
                  className={`sponsor-card ${isCurrent ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateState((draft) => {
                      draft.clubs[draft.userClubId].sponsor = {
                        ...sp,
                        perRoundIncome: Math.round(sp.perRoundIncome * divScale),
                        winBonus: Math.round(sp.winBonus * divScale),
                        goalBonus: Math.round(sp.goalBonus * divScale),
                        roundsLeft: 22,
                      };
                      setMessage(`Contrato assinado com ${sp.name}!`);
                    })
                  }
                >
                  <div className="sp-name">{sp.name}</div>
                  <div className="muted">{sp.tagline}</div>
                  <div className="sp-nums">
                    Fixo: <b>{formatMoney(sp.perRoundIncome * divScale)}</b> • Vitória:{' '}
                    <b>+{formatMoney(sp.winBonus * divScale)}</b>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* INFRASTRUCTURE UPGRADES */}
        <div className="panel-card">
          <div className="panel-header compact">
            <h3>
              <Building2 size={17} className="inline-icon" /> Infraestrutura &amp; Base
            </h3>
            <div className="btn-row">
              <button className="btn-secondary" onClick={promoteYouthWonderkid}>
                <Sparkles size={14} /> Promover Joia da Base (Cr$ 450 mil)
              </button>
              <button className="btn-outline" onClick={takeLoan}>
                <Landmark size={14} /> Empréstimo (+Cr$ 1,5M)
              </button>
            </div>
          </div>

          <div className="facilities-grid">
            {(
              [
                ['stadiumLevel', 'Estádio', '+7.500 lugares por nível (mais bilheteria)'],
                ['trainingLevel', 'Centro de Treinamento', 'Evolução mais rápida de atributos de jovens'],
                ['medicalLevel', 'Depto. Médico', 'Recupera mais energia e reduz tempo de lesões'],
                ['youthLevel', 'Categoria de Base', 'Gera joias anime com maior OVR e potencial'],
              ] as const
            ).map(([key, label, desc]) => {
              const lvl = club.facilities[key];
              const cost = lvl * 1_100_000;
              return (
                <div key={key} className="facility-card">
                  <div className="fac-top">
                    <strong>{label}</strong>
                    <span className="badge-soft">Nível {lvl}/5</span>
                  </div>
                  <p className="muted">{desc}</p>
                  <button
                    className="btn-xs btn-xs-green"
                    disabled={lvl >= 5 || club.budget < cost}
                    onClick={() => upgradeFacility(key, label)}
                  >
                    {lvl >= 5 ? 'Nível Máximo' : `Expandir (${formatMoney(cost)})`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT: TRANSACTION LEDGER */}
      <div className="panel-card ledger-panel">
        <h3>Extrato Financeiro</h3>
        <div className="ledger-list">
          {club.financeHistory.map((item) => (
            <div key={item.id} className="ledger-row">
              <div className="ledger-icon">
                {item.type === 'income' ? (
                  <TrendingUp size={15} className="text-green" />
                ) : (
                  <TrendingDown size={15} className="text-red" />
                )}
              </div>
              <div className="ledger-info">
                <div>{item.label}</div>
                <span className="muted">Rodada {item.round}</span>
              </div>
              <div className={`mono ${item.type === 'income' ? 'text-green' : 'text-red'}`}>
                {item.type === 'income' ? '+' : '-'}
                {formatMoney(item.amount)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
