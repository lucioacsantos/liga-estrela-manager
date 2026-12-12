import { Player, PlayerEvolutionEntry, PlayerRarity, PlayerStats, Position } from '../types/game';
import { calculatePlayerValue } from '../data/worldGenerator';

export const STAT_SHORT_LABELS: Record<keyof PlayerStats, string> = {
  pace: 'VEL',
  shooting: 'FIN',
  passing: 'PAS',
  dribbling: 'DRI',
  defending: 'DEF',
  physical: 'FÍS',
  goalkeeping: 'GOL',
};

export interface MatchPerformanceInput {
  matchRating: number;
  goals: number;
  assists: number;
  shots: number;
  passesCompleted: number;
  tacklesWon: number;
  saves: number;
  goalsConceded: number;
  teamWon: boolean;
  teamLost: boolean;
  sentOff: boolean;
  yellowCards: number;
  injured: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function computeOverallFromStats(position: Position, s: PlayerStats): number {
  let raw = 65;
  if (position === 'GK') {
    raw = s.goalkeeping * 0.62 + s.physical * 0.16 + s.passing * 0.11 + s.defending * 0.06 + s.pace * 0.05;
  } else if (position === 'DEF') {
    raw = s.defending * 0.44 + s.physical * 0.22 + s.pace * 0.15 + s.passing * 0.13 + s.dribbling * 0.06;
  } else if (position === 'MID') {
    raw = s.passing * 0.29 + s.dribbling * 0.22 + s.pace * 0.15 + s.shooting * 0.14 + s.defending * 0.1 + s.physical * 0.1;
  } else {
    raw = s.shooting * 0.37 + s.pace * 0.22 + s.dribbling * 0.22 + s.passing * 0.1 + s.physical * 0.09;
  }
  return clamp(raw + 3, 45, 99);
}

function getUpdatedRarity(overall: number, potential: number): PlayerRarity {
  if (overall >= 85) return 'LEGEND';
  if (overall >= 78 || potential >= 88) return 'ELITE';
  if (overall >= 71) return 'RARE';
  return 'COMMON';
}

export function applyMatchPerformanceEvolution(
  player: Player,
  perf: MatchPerformanceInput,
  trainingLevel: number,
  round: number
): {
  overallBefore: number;
  overallAfter: number;
  changes: Partial<Record<keyof PlayerStats, number>>;
  summary: string;
  awakened: boolean;
} {
  const overallBefore = player.overall;
  const rating = Math.round(perf.matchRating * 10) / 10;
  const changes: Partial<Record<keyof PlayerStats, number>> = {};
  const reasons: string[] = [];

  const addDelta = (stat: keyof PlayerStats, delta: number) => {
    if (delta === 0) return;
    changes[stat] = (changes[stat] || 0) + delta;
  };

  // --- 1. POSITIVE PERFORMANCE EVOLUTION ---
  if (perf.goals >= 2) {
    addDelta('shooting', 2);
    addDelta('dribbling', 1);
    reasons.push(`${perf.goals} gols decisivos`);
  } else if (perf.goals === 1) {
    addDelta('shooting', 1);
    reasons.push('gol marcado');
  }

  if (perf.assists >= 2) {
    addDelta('passing', 2);
    reasons.push(`${perf.assists} assistências`);
  } else if (perf.assists === 1) {
    addDelta('passing', 1);
    reasons.push('assistência');
  }

  if (player.position === 'GK') {
    if (perf.saves >= 4 && perf.goalsConceded === 0) {
      addDelta('goalkeeping', 2);
      addDelta('physical', 1);
      reasons.push('muralha intacta');
    } else if (perf.saves >= 2 || (perf.goalsConceded === 0 && rating >= 7.0)) {
      addDelta('goalkeeping', 1);
      reasons.push(perf.goalsConceded === 0 ? 'jogo sem sofrer gols' : `${perf.saves} defesas`);
    }
  } else if (player.position === 'DEF') {
    if (perf.tacklesWon >= 3 && perf.goalsConceded === 0) {
      addDelta('defending', 2);
      addDelta('physical', 1);
      reasons.push('zaga impecável');
    } else if (perf.tacklesWon >= 2 || (perf.goalsConceded === 0 && rating >= 7.1)) {
      addDelta('defending', 1);
      reasons.push(perf.goalsConceded === 0 ? 'defesa sólida' : `${perf.tacklesWon} desarmes`);
    }
  } else if (player.position === 'MID') {
    if (perf.passesCompleted >= 6 && rating >= 7.0) {
      addDelta('passing', 1);
      reasons.push('maestro nos passes');
    }
    if (perf.tacklesWon >= 2 && rating >= 7.0) {
      addDelta('defending', 1);
      addDelta('physical', 1);
    }
  } else if (player.position === 'FWD') {
    if (rating >= 7.5 && perf.goals === 0) {
      addDelta('dribbling', 1);
      addDelta('pace', 1);
      reasons.push('grande movimentação');
    }
  }

  // Standout overall performance bonus
  if (rating >= 7.6) {
    if (player.position !== 'GK') {
      addDelta('dribbling', 1);
      if (player.age <= 27) addDelta('pace', 1);
    } else {
      addDelta('passing', 1);
    }
    if (reasons.length === 0) reasons.push(`atuação brilhante (${rating.toFixed(1)})`);
  } else if (rating >= 7.1 && Object.keys(changes).length === 0) {
    // Solid positive match rewards primary position stat
    const primaryStat: keyof PlayerStats =
      player.position === 'GK'
        ? 'goalkeeping'
        : player.position === 'DEF'
          ? 'defending'
          : player.position === 'MID'
            ? 'passing'
            : 'shooting';
    addDelta(primaryStat, 1);
    reasons.push(`bom desempenho (${rating.toFixed(1)})`);
  }

  // Young talent + Training Center momentum bonus on decent matches
  if (player.age <= 23 && rating >= 6.8 && player.overall < player.potential) {
    const trainChance = 0.22 + trainingLevel * 0.08;
    if (Math.random() < trainChance) {
      const growthPool: (keyof PlayerStats)[] =
        player.position === 'GK'
          ? ['goalkeeping', 'physical', 'passing']
          : player.position === 'DEF'
            ? ['defending', 'physical', 'pace']
            : player.position === 'MID'
              ? ['passing', 'dribbling', 'pace']
              : ['shooting', 'pace', 'dribbling'];
      const picked = growthPool[Math.floor(Math.random() * growthPool.length)];
      addDelta(picked, 1);
      if (reasons.length === 0) reasons.push('evolução juvenil');
    }
  }

  // Anime Awakening on legendary matches (rating >= 8.6)!
  let awakened = false;
  if (rating >= 8.6) {
    awakened = true;
    if (player.overall >= player.potential && player.potential < 99) {
      player.potential = Math.min(99, player.potential + 1);
    }
    const sig: keyof PlayerStats =
      player.position === 'GK'
        ? 'goalkeeping'
        : player.position === 'DEF'
          ? 'defending'
          : player.position === 'MID'
            ? 'passing'
            : 'shooting';
    addDelta(sig, 1);
    reasons.unshift('DESPERTAR ANIME');
  }

  // --- 2. NEGATIVE PERFORMANCE REGRESSION (QUEDA DE CRITÉRIOS) ---
  if (perf.sentOff) {
    addDelta('defending', -1);
    addDelta('passing', -1);
    reasons.push('expulsão em campo');
  }

  if (perf.injured) {
    addDelta('physical', -1);
    reasons.push('desgaste por lesão');
  }

  if (player.position === 'GK') {
    if (perf.goalsConceded >= 4 && perf.saves <= 1) {
      addDelta('goalkeeping', -2);
      reasons.push(`sofreu ${perf.goalsConceded} gols`);
    } else if ((perf.goalsConceded >= 3 && perf.saves <= 1) || rating <= 5.8) {
      addDelta('goalkeeping', -1);
      reasons.push('jornada insegura no gol');
    }
  } else if (player.position === 'DEF') {
    if (perf.goalsConceded >= 3 && rating <= 6.1) {
      addDelta('defending', -1);
      reasons.push('defesa vazada');
    }
    if (rating <= 5.7) {
      addDelta('defending', -1);
      addDelta('pace', -1);
      reasons.push(`atuação abaixo (${rating.toFixed(1)})`);
    }
  } else if (player.position === 'MID') {
    if (rating <= 5.9 && perf.assists === 0 && perf.goals === 0) {
      addDelta('passing', -1);
      if (rating <= 5.5) addDelta('dribbling', -1);
      reasons.push(`meio-campo apagado (${rating.toFixed(1)})`);
    }
  } else if (player.position === 'FWD') {
    if (perf.goals === 0 && ((perf.shots >= 2 && rating <= 6.1) || rating <= 5.8)) {
      addDelta('shooting', -1);
      if (rating <= 5.5) addDelta('dribbling', -1);
      reasons.push('pontaria descalibrada');
    }
  }

  // General slump / veteran decline on weak matches
  if (rating <= 5.5 && Object.keys(changes).length === 0) {
    addDelta('physical', -1);
    addDelta('passing', -1);
    reasons.push(`queda de rendimento (${rating.toFixed(1)})`);
  } else if (player.age >= 31 && rating <= 6.1 && !perf.teamWon) {
    addDelta('pace', -1);
    reasons.push('desgaste físico de veterano');
  }

  // --- 3. APPLY CLAMPED STAT DELTAS (max +2 / -2 per stat per game) ---
  const appliedChanges: Partial<Record<keyof PlayerStats, number>> = {};
  const maxAllowedStat = Math.min(99, Math.max(player.potential + 3, 94));
  let netDelta = 0;

  (Object.keys(changes) as (keyof PlayerStats)[]).forEach((k) => {
    const rawDelta = clamp(changes[k] || 0, -2, 2);
    if (rawDelta === 0) return;
    const before = player.stats[k];
    // Respect potential ceiling softly unless awakened
    const cap = awakened ? 99 : maxAllowedStat;
    const after = clamp(before + rawDelta, 25, cap);
    const actual = after - before;
    if (actual !== 0) {
      player.stats[k] = after;
      appliedChanges[k] = actual;
      netDelta += actual;
    }
  });

  // --- 4. SYNC OVERALL, FORM, MORALE, VALUE & HISTORY ---
  const targetOverall = computeOverallFromStats(player.position, player.stats);
  // Smooth overall shift: moves at most +2 or -1 per match so OVR tracks stat changes visibly and fairly!
  let overallAfter = player.overall;
  if (netDelta >= 2 && targetOverall > player.overall) {
    overallAfter = Math.min(99, player.overall + Math.min(2, targetOverall - player.overall));
  } else if (netDelta >= 1 && targetOverall > player.overall) {
    overallAfter = Math.min(99, player.overall + 1);
  } else if (netDelta <= -2 && targetOverall < player.overall) {
    overallAfter = Math.max(45, player.overall - 1);
  } else if (netDelta <= -1 && targetOverall < player.overall - 1) {
    overallAfter = Math.max(45, player.overall - 1);
  }
  // If positive performance pushed stats strongly even if weighted avg lagged slightly
  if (awakened && overallAfter === player.overall && player.overall < 99) {
    overallAfter = player.overall + 1;
  }

  const ovrDelta = overallAfter - overallBefore;
  player.overall = overallAfter;
  player.rarity = getUpdatedRarity(player.overall, player.potential);
  player.value = calculatePlayerValue(player.overall, player.age, player.potential);

  // Update live Form & Morale
  const formShift = Math.round((rating - 6.5) * 6);
  player.form = clamp(player.form + formShift, 20, 100);
  player.morale = clamp(player.morale + (perf.teamWon ? 5 : perf.teamLost ? -5 : 1) + Math.sign(netDelta) * 3, 20, 100);
  player.lastMatchRating = rating;

  if (netDelta > 0 || ovrDelta > 0) player.formTrend = 'UP';
  else if (netDelta < 0 || ovrDelta < 0) player.formTrend = 'DOWN';
  else player.formTrend = 'STABLE';

  player.lastStatDeltas = {
    ...appliedChanges,
    ...(ovrDelta !== 0 ? { overall: ovrDelta } : {}),
  };

  const summary =
    reasons.length > 0
      ? reasons.slice(0, 2).join(' • ')
      : rating >= 6.8
        ? 'Desempenho consistente'
        : 'Partida regular';

  if (Object.keys(appliedChanges).length > 0 || ovrDelta !== 0) {
    const entry: PlayerEvolutionEntry = {
      round,
      matchRating: rating,
      overallBefore,
      overallAfter,
      changes: appliedChanges,
      summary,
    };
    if (!player.evolutionHistory) player.evolutionHistory = [];
    player.evolutionHistory.unshift(entry);
    if (player.evolutionHistory.length > 10) player.evolutionHistory.length = 10;
  }

  return {
    overallBefore,
    overallAfter,
    changes: appliedChanges,
    summary,
    awakened,
  };
}
