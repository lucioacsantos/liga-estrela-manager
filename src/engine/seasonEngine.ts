import {
  Club,
  Fixture,
  GameState,
  LastRoundEvolutionReport,
  LiveMatchState,
  Player,
  StandingRow,
  TransferOffer,
} from '../types/game';
import { autoPickStarters, calculatePlayerValue, calculatePlayerWage, regenerateSeasonFixtures } from '../data/worldGenerator';
import { formatMoney } from '../data/animeTraits';
import { applyMatchPerformanceEvolution, STAT_SHORT_LABELS } from './progressionEngine';

export function computeStandings(state: GameState, division: 1 | 2): StandingRow[] {
  const divClubs = Object.values(state.clubs).filter((c) => c.division === division);
  const map: Record<string, StandingRow> = {};

  divClubs.forEach((c) => {
    map[c.id] = {
      clubId: c.id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
      form: [],
    };
  });

  const playedFixtures = state.fixtures
    .filter((f) => f.division === division && f.played)
    .sort((a, b) => a.round - b.round);

  for (const f of playedFixtures) {
    const h = map[f.homeClubId];
    const a = map[f.awayClubId];
    if (!h || !a) continue;

    h.played++;
    a.played++;
    h.gf += f.homeGoals;
    h.ga += f.awayGoals;
    a.gf += f.awayGoals;
    a.ga += f.homeGoals;

    if (f.homeGoals > f.awayGoals) {
      h.won++;
      h.points += 3;
      h.form.push('W');
      a.lost++;
      a.form.push('L');
    } else if (f.homeGoals < f.awayGoals) {
      a.won++;
      a.points += 3;
      a.form.push('W');
      h.lost++;
      h.form.push('L');
    } else {
      h.drawn++;
      a.drawn++;
      h.points += 1;
      a.points += 1;
      h.form.push('D');
      a.form.push('D');
    }
    if (h.form.length > 5) h.form.shift();
    if (a.form.length > 5) a.form.shift();
  }

  Object.values(map).forEach((row) => {
    row.gd = row.gf - row.ga;
  });

  return Object.values(map).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.won !== a.won) return b.won - a.won;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return state.clubs[a.clubId].name.localeCompare(state.clubs[b.clubId].name);
  });
}

export function getClubAverageOverall(state: GameState, clubId: string): number {
  const starters = Object.values(state.players).filter((p) => p.clubId === clubId && p.isStarter);
  if (starters.length === 0) return 65;
  return Math.round(starters.reduce((sum, p) => sum + p.overall, 0) / starters.length);
}

export function getClubWageBill(state: GameState, clubId: string): number {
  return Object.values(state.players)
    .filter((p) => p.clubId === clubId)
    .reduce((sum, p) => sum + p.wage, 0);
}

function recordFinance(club: Club, round: number, label: string, amount: number, type: 'income' | 'expense') {
  if (amount <= 0) return;
  club.budget += type === 'income' ? amount : -amount;
  club.financeHistory.unshift({
    id: `fin_${round}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    round,
    label,
    amount: Math.round(amount),
    type,
  });
  if (club.financeHistory.length > 45) club.financeHistory.length = 45;
}

function simulateBackgroundFixture(state: GameState, fixture: Fixture, presetGoals?: { homeGoals: number; awayGoals: number }) {
  const home = state.clubs[fixture.homeClubId];
  const away = state.clubs[fixture.awayClubId];

  const hOvr = getClubAverageOverall(state, home.id) + 2.6; // home advantage
  const aOvr = getClubAverageOverall(state, away.id);

  let hg = presetGoals?.homeGoals ?? 0;
  let ag = presetGoals?.awayGoals ?? 0;

  if (!presetGoals) {
    const hAttack = Math.max(0.4, 1.35 + (hOvr - aOvr) * 0.065);
    const aAttack = Math.max(0.35, 1.15 + (aOvr - hOvr) * 0.065);
    const poisson = (lambda: number) => {
      let g = 0;
      let p = Math.exp(-lambda);
      let s = p;
      const u = Math.random();
      while (u > s && g < 6) {
        g++;
        p *= lambda / g;
        s += p;
      }
      return g;
    };
    hg = poisson(hAttack);
    ag = poisson(aAttack);
  }

  fixture.played = true;
  fixture.homeGoals = hg;
  fixture.awayGoals = ag;
  fixture.attendance = Math.round(home.stadiumCapacity * (0.55 + Math.random() * 0.38));

  // Attribute goals/assists, match ratings & performance evolution to AI players
  const assignStats = (clubId: string, goals: number, conceded: number) => {
    const club = state.clubs[clubId];
    const starters = Object.values(state.players).filter((p) => p.clubId === clubId && p.isStarter);
    const goalMap = new Map<string, number>();
    const assistMap = new Map<string, number>();
    const attackers = starters.filter((p) => p.position === 'FWD' || p.position === 'MID');

    for (let i = 0; i < goals; i++) {
      const scorer = attackers[Math.floor(Math.random() * attackers.length)] || starters[0];
      if (scorer) {
        scorer.goalsSeason++;
        goalMap.set(scorer.id, (goalMap.get(scorer.id) || 0) + 1);
      }
      const assister = starters.find((p) => p.id !== scorer?.id && (p.position === 'MID' || p.position === 'FWD'));
      if (assister && Math.random() < 0.7) {
        assister.assistsSeason++;
        assistMap.set(assister.id, (assistMap.get(assister.id) || 0) + 1);
      }
    }

    const won = goals > conceded;
    const lost = goals < conceded;
    starters.forEach((p) => {
      p.matchesPlayed++;
      const pGoals = goalMap.get(p.id) || 0;
      const pAssists = assistMap.get(p.id) || 0;
      const rating = Math.max(
        4.5,
        Math.min(
          9.6,
          6.3 +
            (Math.random() - 0.48) * 1.8 +
            (won ? 0.35 : lost ? -0.35 : 0) +
            pGoals * 1.0 +
            pAssists * 0.55 -
            (p.position === 'GK' || p.position === 'DEF' ? conceded * 0.2 : 0)
        )
      );
      p.ratingSum += rating;
      applyMatchPerformanceEvolution(
        p,
        {
          matchRating: rating,
          goals: pGoals,
          assists: pAssists,
          shots: p.position === 'FWD' ? Math.max(pGoals, Math.floor(Math.random() * 4)) : pGoals,
          passesCompleted: p.position === 'MID' ? 3 + Math.floor(Math.random() * 6) : 2 + Math.floor(Math.random() * 4),
          tacklesWon: p.position === 'DEF' || p.position === 'MID' ? Math.floor(Math.random() * 4) : 0,
          saves: p.position === 'GK' ? Math.max(0, 4 - conceded + Math.floor(Math.random() * 3)) : 0,
          goalsConceded: conceded,
          teamWon: won,
          teamLost: lost,
          sentOff: false,
          yellowCards: 0,
          injured: false,
        },
        club?.facilities.trainingLevel || 1,
        fixture.round
      );
    });
  };
  assignStats(home.id, hg, ag);
  assignStats(away.id, ag, hg);
}

// Commit live match results, simulate all other round games, run finances, recovery, training & transfer offers!
export function finalizeRoundAfterLiveMatch(prevState: GameState, live: LiveMatchState): GameState {
  const next: GameState = structuredClone(prevState);
  const round = next.currentRound;
  const userClub = next.clubs[next.userClubId];

  // 1. Commit user fixture
  const userFix = next.fixtures.find((f) => f.id === live.fixtureId);
  if (userFix) {
    userFix.played = true;
    userFix.homeGoals = live.homeGoals;
    userFix.awayGoals = live.awayGoals;
    userFix.events = [...live.commentary].reverse();

    const homeClub = next.clubs[userFix.homeClubId];
    const awayClub = next.clubs[userFix.awayClubId];
    // Ticket attendance based on price elasticity + reputation + opponent prestige
    const fairPrice = homeClub.division === 1 ? 65 : 40;
    const priceFactor = Math.max(0.35, Math.min(1.25, 1.35 - (homeClub.ticketPrice / fairPrice) * 0.45));
    const hype = (homeClub.reputation + awayClub.reputation) / 200;
    userFix.attendance = Math.min(
      homeClub.stadiumCapacity,
      Math.round(homeClub.stadiumCapacity * Math.min(0.99, (0.45 + hype * 0.55) * priceFactor))
    );

    // Update individual player stats, cards, suspensions, stamina, injuries & PERFORMANCE EVOLUTION!
    const userEvolutionEntries: LastRoundEvolutionReport['entries'] = [];
    for (const pp of live.players) {
      const pl = next.players[pp.playerId];
      if (!pl) continue;
      pl.matchesPlayed++;
      pl.goalsSeason += pp.goals;
      pl.assistsSeason += pp.assists;
      pl.ratingSum += pp.matchRating;
      pl.stamina = Math.max(35, Math.round(pp.stamina));

      const sideGoals = pp.teamSide === 'home' ? live.homeGoals : live.awayGoals;
      const sideConceded = pp.teamSide === 'home' ? live.awayGoals : live.homeGoals;
      const plClub = pl.clubId ? next.clubs[pl.clubId] : null;

      const evo = applyMatchPerformanceEvolution(
        pl,
        {
          matchRating: pp.matchRating,
          goals: pp.goals,
          assists: pp.assists,
          shots: pp.shots,
          passesCompleted: pp.passesCompleted,
          tacklesWon: pp.tacklesWon,
          saves: pp.saves,
          goalsConceded: sideConceded,
          teamWon: sideGoals > sideConceded,
          teamLost: sideGoals < sideConceded,
          sentOff: pp.sentOff,
          yellowCards: pp.yellowCards,
          injured: pp.injured,
        },
        plClub?.facilities.trainingLevel || 1,
        round
      );

      if (pl.clubId === next.userClubId) {
        userEvolutionEntries.push({
          playerId: pl.id,
          playerName: pl.name,
          role: pl.role,
          matchRating: Math.round(pp.matchRating * 10) / 10,
          overallBefore: evo.overallBefore,
          overallAfter: evo.overallAfter,
          changes: evo.changes,
          summary: evo.summary,
          awakened: evo.awakened,
        });

        // News highlight for big stat jumps or drops
        if (evo.awakened) {
          next.newsFeed.unshift({
            id: `news_awake_${pl.id}_${round}`,
            round,
            title: `DESPERTAR ANIME! ${pl.name} brilha com nota ${pp.matchRating.toFixed(1)}!`,
            body: `Atuação histórica elevou seus atributos (${Object.entries(evo.changes)
              .map(([k, v]) => `${STAT_SHORT_LABELS[k as keyof typeof STAT_SHORT_LABELS]} ${v! > 0 ? `+${v}` : v}`)
              .join(', ')}) e levou seu OVR para ${evo.overallAfter}!`,
            category: 'league',
          });
        } else if (evo.overallAfter > evo.overallBefore) {
          next.newsFeed.unshift({
            id: `news_evo_up_${pl.id}_${round}`,
            round,
            title: `${pl.name} evoluiu para OVR ${evo.overallAfter}! (▲+${evo.overallAfter - evo.overallBefore})`,
            body: `Desempenho em campo (${evo.summary}) impulsionou seus critérios técnicos.`,
            category: 'league',
          });
        } else if (evo.overallAfter < evo.overallBefore) {
          next.newsFeed.unshift({
            id: `news_evo_dn_${pl.id}_${round}`,
            round,
            title: `${pl.name} caiu para OVR ${evo.overallAfter} após jogo difícil`,
            body: `Queda de rendimento (${evo.summary}) reduziu seus critérios de desempenho.`,
            category: 'league',
          });
        }
      }

      if (pp.yellowCards > 0) {
        pl.yellowCardsSeason += pp.yellowCards;
        if (pl.yellowCardsSeason >= 3) {
          pl.yellowCardsSeason -= 3;
          pl.suspendedMatches = Math.max(pl.suspendedMatches, 1);
          if (pl.clubId === next.userClubId) {
            next.newsFeed.unshift({
              id: `news_susp_${pl.id}_${round}`,
              round,
              title: `${pl.name} suspenso por 3º amarelo`,
              body: `O jogador acumulou 3 cartões amarelos e cumprirá suspensão automática na próxima rodada.`,
              category: 'match',
            });
          }
        }
      }
      if (pp.sentOff) {
        pl.suspendedMatches = Math.max(pl.suspendedMatches, 1);
      }
      if (pp.injured) {
        const medReduction = Math.max(0, next.clubs[pl.clubId || next.userClubId]?.facilities.medicalLevel - 1 || 0);
        pl.injuredMatches = Math.max(1, 3 - Math.floor(medReduction / 2));
      }
    }

    const oppClubForReport = live.userSide === 'home' ? awayClub : homeClub;
    next.lastEvolutionReport = {
      round,
      opponentName: oppClubForReport.name,
      scoreLabel: `${homeClub.shortName} ${live.homeGoals} × ${live.awayGoals} ${awayClub.shortName}`,
      entries: userEvolutionEntries.sort((a, b) => b.matchRating - a.matchRating),
    };

    // Update board confidence & club morale
    const userGoals = live.userSide === 'home' ? live.homeGoals : live.awayGoals;
    const oppGoals = live.userSide === 'home' ? live.awayGoals : live.homeGoals;
    const won = userGoals > oppGoals;
    const drew = userGoals === oppGoals;

    if (won) {
      userClub.boardConfidence = Math.min(100, userClub.boardConfidence + 4);
      userClub.reputation = Math.min(99, userClub.reputation + 1);
    } else if (drew) {
      userClub.boardConfidence = Math.min(100, userClub.boardConfidence + 1);
    } else {
      userClub.boardConfidence = Math.max(12, userClub.boardConfidence - 5);
    }

    // User Matchday Finances (Semi-realistic economy!)
    if (live.userSide === 'home') {
      const gateIncome = userFix.attendance * userClub.ticketPrice;
      recordFinance(
        userClub,
        round,
        `Bilheteria (${userFix.attendance.toLocaleString('pt-BR')} pagantes vs ${awayClub.shortName})`,
        gateIncome,
        'income'
      );
    }

    // Sponsor income + bonuses
    const sp = userClub.sponsor;
    const sponsorTotal = sp.perRoundIncome + (won ? sp.winBonus : 0) + userGoals * sp.goalBonus;
    recordFinance(userClub, round, `Patrocínio ${sp.name}${won ? ' (+bônus vitória)' : ''}`, sponsorTotal, 'income');

    // Wage bill
    const wageBill = getClubWageBill(next, userClub.id);
    recordFinance(userClub, round, `Folha salarial do elenco (Rodada ${round})`, wageBill, 'expense');

    // Loan interest if in debt
    if (userClub.loanDebt > 0) {
      const payment = Math.min(userClub.loanDebt, Math.round(userClub.loanDebt * 0.08 + 25_000));
      userClub.loanDebt = Math.max(0, userClub.loanDebt - Math.round(payment * 0.8));
      recordFinance(userClub, round, 'Parcela de empréstimo bancário', payment, 'expense');
    }

    // News entry for the match
    const oppName = live.userSide === 'home' ? awayClub.name : homeClub.name;
    next.newsFeed.unshift({
      id: `news_res_${round}`,
      round,
      title: `${homeClub.shortName} ${live.homeGoals} x ${live.awayGoals} ${awayClub.shortName} — Rodada ${round}`,
      body: won
        ? `Grande vitória do ${userClub.name} sobre o ${oppName}! A torcida faz a festa nas arquibancadas.`
        : drew
          ? `Duelo equilibrado entre ${userClub.name} e ${oppName} termina empatado.`
          : `Derrota dura para o ${oppName}. A diretoria cobra reação já na próxima rodada.`,
      category: 'match',
    });
  }

  // 2. Commit all other fixtures of this round (using live ticker scores for user's division!)
  const otherLiveMap = new Map(live.otherMatchesLive.map((m) => [m.fixtureId, m]));
  next.fixtures
    .filter((f) => f.round === round && !f.played)
    .forEach((f) => {
      const preset = otherLiveMap.get(f.id);
      simulateBackgroundFixture(
        next,
        f,
        preset ? { homeGoals: preset.homeGoals, awayGoals: preset.awayGoals } : undefined
      );
    });

  // 3. Recovery, training growth & suspension countdown for all players
  Object.values(next.players).forEach((p) => {
    const club = p.clubId ? next.clubs[p.clubId] : null;
    const medLvl = club?.facilities.medicalLevel || 1;
    const trnLvl = club?.facilities.trainingLevel || 1;

    // Stamina recovery between rounds
    p.stamina = Math.min(100, p.stamina + 28 + medLvl * 4);

    // Tick down suspensions & injuries (only for players who didn't just get them in this match)
    const playedLive = live.players.some((lp) => lp.playerId === p.id);
    if (!playedLive) {
      if (p.suspendedMatches > 0) p.suspendedMatches--;
      if (p.injuredMatches > 0) p.injuredMatches--;
      // Clear stale match deltas for bench players who didn't play this round
      if (p.clubId === next.userClubId) {
        p.lastStatDeltas = undefined;
      }
    }
  });

  // Auto-heal AI lineups if starters got suspended/injured
  Object.values(next.clubs).forEach((c) => {
    if (c.id !== next.userClubId) {
      const cPlayers = Object.values(next.players).filter((p) => p.clubId === c.id);
      autoPickStarters(cPlayers);
    }
  });

  // 4. Occasional incoming AI Transfer Offer for one of the user's players
  next.incomingOffers = next.incomingOffers.filter((o) => o.status === 'PENDING' && round - o.round <= 2);
  if (Math.random() < 0.32 && round < next.totalRounds) {
    const userPlayers = Object.values(next.players).filter((p) => p.clubId === next.userClubId);
    if (userPlayers.length > 14) {
      const target = userPlayers[Math.floor(Math.random() * userPlayers.length)];
      const buyers = Object.values(next.clubs).filter((c) => c.id !== next.userClubId && c.budget >= target.value * 0.9);
      if (buyers.length > 0) {
        const buyer = buyers[Math.floor(Math.random() * buyers.length)];
        const amount = Math.round((target.value * (0.95 + Math.random() * 0.35)) / 5_000) * 5_000;
        const offer: TransferOffer = {
          id: `off_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: target.id,
          fromClubId: buyer.id,
          toClubId: next.userClubId,
          amount,
          round,
          status: 'PENDING',
        };
        next.incomingOffers.push(offer);
        next.newsFeed.unshift({
          id: `news_off_${offer.id}`,
          round,
          title: `Proposta de ${formatMoney(amount)} por ${target.name}!`,
          body: `O ${buyer.name} enviou oferta oficial por ${target.name}. Confira no Mercado de Transferências.`,
          category: 'transfer',
        });
      }
    }
  }

  // 5. Advance round
  next.currentRound++;
  if (next.newsFeed.length > 40) next.newsFeed.length = 40;

  return next;
}

// End-of-season processing: Champions, Promotion/Relegation (top 2 up, bottom 2 down), prize money, aging & new season!
export function startNextSeason(prevState: GameState): GameState {
  const next: GameState = structuredClone(prevState);

  const standA = computeStandings(next, 1);
  const standB = computeStandings(next, 2);

  const champA = standA[0];
  const champB = standB[0];

  const topScorer = Object.values(next.players).sort((a, b) => b.goalsSeason - a.goalsSeason)[0];
  const userClub = next.clubs[next.userClubId];
  const userStand = userClub.division === 1 ? standA : standB;
  const userPos = userStand.findIndex((r) => r.clubId === userClub.id) + 1;

  // Record history
  next.history.unshift({
    season: next.season,
    serieAChampionId: champA.clubId,
    serieBChampionId: champB.clubId,
    topScorerName: topScorer?.name || 'Desconhecido',
    topScorerGoals: topScorer?.goalsSeason || 0,
    userClubId: userClub.id,
    userDivision: userClub.division,
    userPosition: userPos,
  });

  // Season Prize Money
  const prizeTableA = [6_000_000, 4_200_000, 3_200_000, 2_500_000, 2_000_000, 1_600_000, 1_300_000, 1_100_000, 900_000, 800_000, 650_000, 500_000];
  const prizeTableB = [2_400_000, 1_800_000, 1_300_000, 1_000_000, 800_000, 700_000, 600_000, 500_000, 450_000, 400_000, 350_000, 300_000];

  standA.forEach((row, idx) => {
    const c = next.clubs[row.clubId];
    recordFinance(c, next.totalRounds, `Premiação Série A (${idx + 1}º lugar)`, prizeTableA[idx] || 500_000, 'income');
  });
  standB.forEach((row, idx) => {
    const c = next.clubs[row.clubId];
    recordFinance(c, next.totalRounds, `Premiação Série B (${idx + 1}º lugar)`, prizeTableB[idx] || 300_000, 'income');
  });

  // Promotion & Relegation (bottom 2 of Série A go down; top 2 of Série B go up!)
  const relegated = standA.slice(-2).map((r) => r.clubId);
  const promoted = standB.slice(0, 2).map((r) => r.clubId);
  relegated.forEach((id) => {
    next.clubs[id].division = 2;
  });
  promoted.forEach((id) => {
    next.clubs[id].division = 1;
  });

  // Age players & reset seasonal stats
  Object.values(next.players).forEach((p) => {
    p.age++;
    p.goalsSeason = 0;
    p.assistsSeason = 0;
    p.matchesPlayed = 0;
    p.ratingSum = 0;
    p.yellowCardsSeason = 0;
    p.suspendedMatches = 0;
    p.injuredMatches = 0;
    p.stamina = 100;

    if (p.age <= 23 && p.overall < p.potential) {
      p.overall = Math.min(p.potential, p.overall + 1 + Math.floor(Math.random() * 2));
    } else if (p.age >= 32) {
      p.overall = Math.max(52, p.overall - 1 - Math.floor(Math.random() * 2));
    }
    p.value = calculatePlayerValue(p.overall, p.age, p.potential);
    p.wage = calculatePlayerWage(p.overall);
  });

  // Advance season & regenerate fixtures
  next.season++;
  next.currentRound = 1;
  next.fixtures = regenerateSeasonFixtures(next);
  next.incomingOffers = [];

  next.newsFeed.unshift({
    id: `news_newseason_${next.season}`,
    round: 1,
    title: `Temporada ${next.season} aberta! ${next.clubs[champA.clubId].name} defende o título!`,
    body: `Subiram para a Série A: ${promoted.map((id) => next.clubs[id].name).join(' e ')}. Rebaixados: ${relegated.map((id) => next.clubs[id].name).join(' e ')}.`,
    category: 'league',
  });

  return next;
}
