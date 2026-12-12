import {
  Club,
  Fixture,
  FormationId,
  GameState,
  LiveMatchState,
  MatchEventLog,
  MatchEventType,
  Mentality,
  PendingSubRequest,
  PitchPlayer,
  Player,
  PressingStyle,
} from '../types/game';
import { FORMATIONS, MENTALITY_CONFIG, PRESSING_CONFIG } from '../data/animeTraits';
import { sound } from '../utils/sound';

export const PITCH_W = 105;
export const PITCH_H = 68;
export const GOAL_Y_MIN = 30.2;
export const GOAL_Y_MAX = 37.8;
export const GOAL_HEIGHT = 2.55;

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

// Returns +1 if team attacks towards x=105, -1 if team attacks towards x=0
export function getAttackDir(teamSide: 'home' | 'away', half: 1 | 2): 1 | -1 {
  const homeDir = half === 1 ? 1 : -1;
  return teamSide === 'home' ? (homeDir as 1 | -1) : ((-homeDir) as 1 | -1);
}

function getGoalX(teamSide: 'home' | 'away', half: 1 | 2, ownGoal = false): number {
  const dir = getAttackDir(teamSide, half);
  if (ownGoal) return dir === 1 ? 0 : PITCH_W;
  return dir === 1 ? PITCH_W : 0;
}

function getClockDisplay(state: LiveMatchState): { minute: number; stoppageMinute?: number } {
  const baseHalfMin = state.half === 1 ? 0 : 45;
  const rawMin = Math.floor(state.elapsedSeconds / 60);
  if (rawMin <= 45) {
    return { minute: Math.max(1, baseHalfMin + rawMin) };
  }
  return { minute: baseHalfMin + 45, stoppageMinute: rawMin - 45 };
}

function addLog(
  state: LiveMatchState,
  type: MatchEventType,
  teamSide: 'home' | 'away' | 'neutral',
  description: string,
  extra?: Partial<MatchEventLog>
) {
  const clk = getClockDisplay(state);
  state.commentary.unshift({
    id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    minute: clk.minute,
    stoppageMinute: clk.stoppageMinute,
    type,
    teamSide,
    description,
    ...extra,
  });
  if (state.commentary.length > 90) {
    state.commentary.length = 90;
  }
}

function triggerCutIn(
  state: LiveMatchState,
  title: string,
  subtitle: string,
  accentColor: string,
  player: Player,
  club: Club,
  duration = 2.6
) {
  state.activeCutIn = {
    id: `cut_${Date.now()}_${Math.random()}`,
    title,
    subtitle,
    accentColor,
    playerName: player.nickname ? `${player.name} "${player.nickname}"` : player.name,
    appearance: player.appearance,
    primaryColor: club.primaryColor,
    secondaryColor: club.secondaryColor,
    timer: duration,
    maxTimer: duration,
  };
}

// Compute tactical anchor for a given slot
function getFormationAnchor(
  formationId: FormationId,
  slotIndex: number,
  teamSide: 'home' | 'away',
  half: 1 | 2,
  mentality: Mentality,
  ballX: number,
  ballY: number,
  teamHasBall: boolean
): { x: number; y: number } {
  const form = FORMATIONS[formationId] || FORMATIONS['4-4-2'];
  const slot = form.slots[slotIndex] || form.slots[form.slots.length - 1];
  const dir = getAttackDir(teamSide, half);
  const ment = MENTALITY_CONFIG[mentality];

  if (slotIndex === 0) {
    // Goalkeeper anchor tracks angle between goal center and ball
    const ownX = dir === 1 ? 0 : PITCH_W;
    const distBall = Math.abs(ballX - ownX);
    const stepOut = clamp(3.5 + (distBall / PITCH_W) * 8.5, 3, 13);
    const gx = dir === 1 ? stepOut : PITCH_W - stepOut;
    const gy = clamp(34 + (ballY - 34) * 0.28, 28.5, 39.5);
    return { x: gx, y: gy };
  }

  // Transform base coordinates (defined for attacking +1) to current attack direction
  let ax = dir === 1 ? slot.baseX : PITCH_W - slot.baseX;
  let ay = dir === 1 ? slot.baseY : PITCH_H - slot.baseY;

  // Dynamic phase shift based on ball position & possession
  const ballProgress = dir === 1 ? (ballX - 52.5) / 52.5 : (52.5 - ballX) / 52.5; // -1..+1
  const possessionBoost = teamHasBall ? 9.5 : -6.5;
  const xShift = (ballProgress * 22 + possessionBoost + ment.lineShift * 0.8) * dir;

  // Keep defenders slightly more conservative, forwards pushing higher
  const roleScale = slot.position === 'DEF' ? 0.72 : slot.position === 'MID' ? 0.92 : 1.05;
  ax = clamp(ax + xShift * roleScale, 9, PITCH_W - 9);

  // Lateral compactness towards ball Y
  const yShift = (ballY - 34) * 0.34;
  ay = clamp(ay + yShift, 5, PITCH_H - 5);

  return { x: ax, y: ay };
}

function assignLineupSlots(clubPlayers: Player[], formationId: FormationId): { starters: Player[]; bench: Player[] } {
  const form = FORMATIONS[formationId] || FORMATIONS['4-4-2'];
  const available = clubPlayers.filter((p) => p.suspendedMatches === 0 && p.injuredMatches === 0);
  const startersPool = available.filter((p) => p.isStarter);
  const used = new Set<string>();
  const ordered: Player[] = [];

  const pickForSlot = (pos: 'GK' | 'DEF' | 'MID' | 'FWD') => {
    // 1. Starter with exact pos
    let cand = startersPool.find((p) => p.position === pos && !used.has(p.id));
    // 2. Any available with exact pos
    if (!cand) cand = available.find((p) => p.position === pos && !used.has(p.id));
    // 3. Any starter remaining
    if (!cand) cand = startersPool.find((p) => !used.has(p.id));
    // 4. Any available remaining
    if (!cand) cand = available.find((p) => !used.has(p.id));
    // 5. Fallback any player in club
    if (!cand) cand = clubPlayers.find((p) => !used.has(p.id));
    if (cand) {
      used.add(cand.id);
      ordered.push(cand);
    }
  };

  form.slots.forEach((slot) => pickForSlot(slot.position));
  const bench = available.filter((p) => !used.has(p.id)).sort((a, b) => b.overall - a.overall);
  return { starters: ordered, bench };
}

export function createLiveMatchState(gameState: GameState, fixture: Fixture): LiveMatchState {
  const homeClub = gameState.clubs[fixture.homeClubId];
  const awayClub = gameState.clubs[fixture.awayClubId];
  const referee = gameState.referees.find((r) => r.id === fixture.refereeId) || gameState.referees[0];

  const homeAll = Object.values(gameState.players).filter((p) => p.clubId === homeClub.id);
  const awayAll = Object.values(gameState.players).filter((p) => p.clubId === awayClub.id);

  const homeLineup = assignLineupSlots(homeAll, homeClub.formation);
  const awayLineup = assignLineupSlots(awayAll, awayClub.formation);

  const players: PitchPlayer[] = [];

  const placeTeam = (starters: Player[], side: 'home' | 'away', formId: FormationId) => {
    const form = FORMATIONS[formId];
    starters.forEach((pl, idx) => {
      const slot = form.slots[idx] || form.slots[0];
      const dir = getAttackDir(side, 1);
      // Keep inside own half for kickoff
      let kx = dir === 1 ? Math.min(49, slot.baseX * 0.72) : Math.max(56, PITCH_W - slot.baseX * 0.72);
      let ky = dir === 1 ? slot.baseY : PITCH_H - slot.baseY;
      if (idx === 0) {
        kx = dir === 1 ? 5.5 : PITCH_W - 5.5;
        ky = 34;
      }
      if (side === 'home' && idx === 10) {
        kx = 51.8;
        ky = 34;
      }
      players.push({
        playerId: pl.id,
        teamSide: side,
        slotIndex: idx,
        x: kx,
        y: ky,
        vx: 0,
        vy: 0,
        facing: dir === 1 ? 0 : Math.PI,
        stamina: clamp(pl.stamina, 55, 100),
        yellowCards: 0,
        sentOff: false,
        injured: false,
        animPhase: Math.random() * 6,
        kickCooldown: 0,
        tackleCooldown: 0,
        stunTimer: 0,
        matchRating: 6.5,
        goals: 0,
        assists: 0,
        shots: 0,
        passesCompleted: 0,
        tacklesWon: 0,
        saves: 0,
      });
    });
  };

  placeTeam(homeLineup.starters, 'home', homeClub.formation);
  placeTeam(awayLineup.starters, 'away', awayClub.formation);

  // Pre-schedule other matches in the same round for live Brasfoot scoreboard ticking!
  const sameRoundFixtures = gameState.fixtures.filter(
    (f) => f.round === fixture.round && f.division === fixture.division && f.id !== fixture.id && !f.played
  );
  const otherMatchesLive = sameRoundFixtures.map((f) => {
    const hc = gameState.clubs[f.homeClubId];
    const ac = gameState.clubs[f.awayClubId];
    const hStr = hc.reputation + 4;
    const aStr = ac.reputation;
    const hGoals = Math.max(0, Math.round((Math.random() * 2.5 * hStr) / ((hStr + aStr) * 0.55) - 0.35));
    const aGoals = Math.max(0, Math.round((Math.random() * 2.3 * aStr) / ((hStr + aStr) * 0.55) - 0.45));
    const scheduleEvents: { minute: number; side: 'home' | 'away' }[] = [];
    for (let i = 0; i < hGoals; i++) scheduleEvents.push({ minute: 4 + Math.floor(Math.random() * 86), side: 'home' });
    for (let i = 0; i < aGoals; i++) scheduleEvents.push({ minute: 4 + Math.floor(Math.random() * 86), side: 'away' });
    scheduleEvents.sort((a, b) => a.minute - b.minute);
    return {
      fixtureId: f.id,
      homeShort: hc.shortName,
      awayShort: ac.shortName,
      homeColor: hc.primaryColor,
      awayColor: ac.primaryColor,
      homeGoals: 0,
      awayGoals: 0,
      minute: 0,
      scheduleEvents,
    };
  });

  const userSide: 'home' | 'away' = fixture.homeClubId === gameState.userClubId ? 'home' : 'away';

  const initialState: LiveMatchState = {
    fixtureId: fixture.id,
    homeClubId: homeClub.id,
    awayClubId: awayClub.id,
    userSide,
    referee,
    phase: 'PRE_KICKOFF',
    half: 1,
    elapsedSeconds: 0,
    stoppageSecondsAdded: 60, // base 1 min stoppage
    homeGoals: 0,
    awayGoals: 0,
    players,
    homeBench: homeLineup.bench.map((p) => p.id),
    awayBench: awayLineup.bench.map((p) => p.id),
    homeSubsUsed: 0,
    awaySubsUsed: 0,
    homeSubWindowsUsed: 0,
    awaySubWindowsUsed: 0,
    pendingSubs: [],
    fourthOfficialBoard: null,
    ball: {
      x: 52.5,
      y: 34,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerId: null,
      lastTouchPlayerId: null,
      lastTouchTeam: null,
      isPowerShot: false,
      trail: [],
    },
    mainRef: {
      x: 52.5,
      y: 26,
      facing: Math.PI / 2,
      animPhase: 0,
      signal: 'WHISTLE',
      signalTimer: 1.5,
    },
    linesmen: [
      { side: 'top', x: 72, y: -1.6, flagRaised: false, flagAngle: 0, flagTimer: 0, animPhase: 0 },
      { side: 'bottom', x: 33, y: PITCH_H + 1.6, flagRaised: false, flagAngle: 0, flagTimer: 0, animPhase: 0 },
    ],
    setPiece: {
      x: 52.5,
      y: 34,
      teamSide: 'home',
      takerId: players.find((p) => p.teamSide === 'home' && p.slotIndex === 10)?.playerId || null,
      timer: 1.5,
    },
    advantage: null,
    homeFormation: homeClub.formation,
    awayFormation: awayClub.formation,
    homeMentality: homeClub.mentality,
    awayMentality: awayClub.mentality,
    homePressing: homeClub.pressing,
    awayPressing: awayClub.pressing,
    pendingTacticalOrder: null,
    shoutCooldown: 0,
    shoutBoostTimer: 0,
    commentary: [],
    liveBanner: `Árbitro ${referee.name} (${referee.nickname}) autoriza a saída de bola!`,
    activeCutIn: null,
    netRipple: null,
    stats: {
      homePossessionTicks: 1,
      awayPossessionTicks: 1,
      homeShots: 0,
      awayShots: 0,
      homeShotsOnTarget: 0,
      awayShotsOnTarget: 0,
      homeFouls: 0,
      awayFouls: 0,
      homeCorners: 0,
      awayCorners: 0,
      homeOffsides: 0,
      awayOffsides: 0,
      homeYellows: 0,
      awayYellows: 0,
      homeReds: 0,
      awayReds: 0,
    },
    otherMatchesLive,
    speedMultiplier: 1.5, // slightly accelerated default as requested!
    paused: false,
    aiNextDecisionMinute: 55,
    decisionCooldowns: {},
  };

  addLog(
    initialState,
    'KICKOFF',
    'neutral',
    `${homeClub.name} x ${awayClub.name} no ${homeClub.stadiumName}. Arbitragem de ${referee.name} ("${referee.nickname}").`
  );

  return initialState;
}

// --- TOUCHLINE INTERVENTION API (STRICTLY REFEREE-GOVERNED) ---

export function requestSubstitution(
  state: LiveMatchState,
  gameState: GameState,
  teamSide: 'home' | 'away',
  outPlayerId: string,
  inPlayerId: string
): { ok: boolean; reason?: string } {
  if (state.phase === 'FULLTIME') return { ok: false, reason: 'A partida já foi encerrada.' };

  const subsUsed = teamSide === 'home' ? state.homeSubsUsed : state.awaySubsUsed;
  const pendingForTeam = state.pendingSubs.filter((s) => s.teamSide === teamSide && s.status === 'WAITING_STOPPAGE');
  if (subsUsed + pendingForTeam.length >= 5) {
    return { ok: false, reason: 'Limite máximo de 5 substituições atingido (Regra FIFA).' };
  }

  const windowsUsed = teamSide === 'home' ? state.homeSubWindowsUsed : state.awaySubWindowsUsed;
  const isHalftime = state.phase === 'HALFTIME';
  // Multiple subs requested for the SAME stoppage share 1 window; if no pending subs exist yet and windowsUsed >= 3 (outside halftime), block
  if (!isHalftime && pendingForTeam.length === 0 && windowsUsed >= 3) {
    return { ok: false, reason: 'Limite de 3 paradas (janelas) de substituição atingido!' };
  }

  const outPitch = state.players.find((p) => p.playerId === outPlayerId && p.teamSide === teamSide && !p.sentOff);
  if (!outPitch) return { ok: false, reason: 'Jogador selecionado não está em campo (ou foi expulso).' };

  const bench = teamSide === 'home' ? state.homeBench : state.awayBench;
  if (!bench.includes(inPlayerId)) return { ok: false, reason: 'Jogador reserva não disponível.' };

  if (pendingForTeam.some((s) => s.outPlayerId === outPlayerId || s.inPlayerId === inPlayerId)) {
    return { ok: false, reason: 'Jogador já está em uma solicitação pendente.' };
  }

  const outPl = gameState.players[outPlayerId];
  const inPl = gameState.players[inPlayerId];
  const clk = getClockDisplay(state);

  const req: PendingSubRequest = {
    id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    teamSide,
    outPlayerId,
    inPlayerId,
    outPlayerName: outPl.name,
    inPlayerName: inPl.name,
    outShirt: outPl.shirtNumber,
    inShirt: inPl.shirtNumber,
    requestedMinute: clk.minute,
    status: 'WAITING_STOPPAGE',
  };

  state.pendingSubs.push(req);

  // If currently at halftime or a stoppage is ALREADY active, referee authorizes immediately!
  if (isHalftime) {
    processPendingSubstitutions(state, gameState, true);
  } else {
    state.liveBanner = `4º árbitro prepara placa: SAI #${outPl.shirtNumber} ${outPl.name} / ENTRA #${inPl.shirtNumber} ${inPl.name} (aguardando paralisação)`;
    sound.subBeep();
  }
  return { ok: true };
}

export function cancelSubstitutionRequest(state: LiveMatchState, requestId: string) {
  const idx = state.pendingSubs.findIndex((s) => s.id === requestId && s.status === 'WAITING_STOPPAGE');
  if (idx >= 0) {
    state.pendingSubs[idx].status = 'CANCELLED';
  }
}

export function requestTacticalAdjustment(
  state: LiveMatchState,
  teamSide: 'home' | 'away',
  changes: { formation?: FormationId; mentality?: Mentality; pressing?: PressingStyle }
) {
  // Coach shouts from the touchline -> relayed to captain after ~2.2s (instant during halftime/pre-kickoff)
  if (state.phase === 'HALFTIME' || state.phase === 'PRE_KICKOFF') {
    if (teamSide === 'home') {
      if (changes.formation) state.homeFormation = changes.formation;
      if (changes.mentality) state.homeMentality = changes.mentality;
      if (changes.pressing) state.homePressing = changes.pressing;
    } else {
      if (changes.formation) state.awayFormation = changes.formation;
      if (changes.mentality) state.awayMentality = changes.mentality;
      if (changes.pressing) state.awayPressing = changes.pressing;
    }
    state.liveBanner = 'Ajuste tático aplicado no vestiário!';
    return;
  }

  state.pendingTacticalOrder = {
    teamSide,
    ...changes,
    delayTimer: 2.0,
  };
  state.liveBanner = 'Técnico passa novas instruções da beira do campo ao capitão...';
}

export function triggerTouchlineShout(state: LiveMatchState, message: string) {
  if (state.shoutCooldown > 0 || state.phase === 'FULLTIME') return;
  state.shoutCooldown = 25; // real seconds cooldown
  state.shoutBoostTimer = 10;
  state.liveBanner = `BEIRA DO CAMPO: "${message}" — Equipe ganha foco extra!`;
  addLog(state, 'ADVANTAGE', state.userSide, `Grito da área técnica: "${message}"`);
}

// Executed ONLY when play is stopped and Main Referee authorizes it!
function processPendingSubstitutions(state: LiveMatchState, gameState: GameState, isHalftime = false) {
  const waiting = state.pendingSubs.filter((s) => s.status === 'WAITING_STOPPAGE');
  if (waiting.length === 0) return;

  const teamsProcessed = new Set<'home' | 'away'>();

  for (const req of waiting) {
    const subsUsed = req.teamSide === 'home' ? state.homeSubsUsed : state.awaySubsUsed;
    const windowsUsed = req.teamSide === 'home' ? state.homeSubWindowsUsed : state.awaySubWindowsUsed;
    if (subsUsed >= 5 || (!isHalftime && !teamsProcessed.has(req.teamSide) && windowsUsed >= 3)) {
      req.status = 'CANCELLED';
      continue;
    }

    const outIdx = state.players.findIndex((p) => p.playerId === req.outPlayerId && p.teamSide === req.teamSide && !p.sentOff);
    const bench = req.teamSide === 'home' ? state.homeBench : state.awayBench;
    const benchIdx = bench.indexOf(req.inPlayerId);
    if (outIdx === -1 || benchIdx === -1) {
      req.status = 'CANCELLED';
      continue;
    }

    const oldPitchPlayer = state.players[outIdx];
    const incomingData = gameState.players[req.inPlayerId];
    const club = gameState.clubs[req.teamSide === 'home' ? state.homeClubId : state.awayClubId];

    // Replace on pitch (enters near touchline, immediately runs to slot)
    state.players[outIdx] = {
      playerId: req.inPlayerId,
      teamSide: req.teamSide,
      slotIndex: oldPitchPlayer.slotIndex,
      x: 52.5 + (req.teamSide === 'home' ? -4 : 4),
      y: PITCH_H - 1.5,
      vx: 0,
      vy: -3,
      facing: -Math.PI / 2,
      stamina: clamp(incomingData.stamina, 85, 100),
      yellowCards: 0,
      sentOff: false,
      injured: false,
      animPhase: 0,
      kickCooldown: 0.5,
      tackleCooldown: 0.5,
      stunTimer: 0,
      actionBubble: { text: 'ENTROU!', color: '#34d399', timer: 2.2 },
      matchRating: 6.5,
      goals: 0,
      assists: 0,
      shots: 0,
      passesCompleted: 0,
      tacklesWon: 0,
      saves: 0,
    };

    bench.splice(benchIdx, 1);
    if (req.teamSide === 'home') state.homeSubsUsed++;
    else state.awaySubsUsed++;

    if (!teamsProcessed.has(req.teamSide)) {
      teamsProcessed.add(req.teamSide);
      if (!isHalftime) {
        if (req.teamSide === 'home') state.homeSubWindowsUsed++;
        else state.awaySubWindowsUsed++;
      }
    }

    req.status = 'COMPLETED';
    state.stoppageSecondsAdded += 25;
    state.fourthOfficialBoard = {
      outShirt: req.outShirt,
      inShirt: req.inShirt,
      teamColor: club.primaryColor,
      timer: 4.5,
    };
    state.mainRef.signal = 'SUB_OK';
    state.mainRef.signalTimer = 2.4;

    addLog(
      state,
      'SUB',
      req.teamSide,
      `Árbitro autoriza substituição no ${club.shortName}: entra #${req.inShirt} ${req.inPlayerName}, sai #${req.outShirt} ${req.outPlayerName}.`,
      { playerId: req.inPlayerId, playerName: req.inPlayerName }
    );
    state.liveBanner = `SUBSTITUIÇÃO AUTORIZADA (${club.shortName}): ENTRA #${req.inShirt} ${req.inPlayerName} / SAI #${req.outShirt} ${req.outPlayerName}`;
    sound.subBeep();
  }
}

export function resumeSecondHalf(state: LiveMatchState, gameState: GameState) {
  if (state.phase !== 'HALFTIME') return;
  processPendingSubstitutions(state, gameState, true);
  state.half = 2;
  state.elapsedSeconds = 0;
  state.stoppageSecondsAdded = 60;
  state.phase = 'PRE_KICKOFF';
  state.ball.x = 52.5;
  state.ball.y = 34;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.ownerId = null;
  state.ball.trail = [];
  state.advantage = null;

  resetPositionsForKickoff(state, 'away');
  state.setPiece = {
    x: 52.5,
    y: 34,
    teamSide: 'away',
    takerId: state.players.find((p) => p.teamSide === 'away' && !p.sentOff && p.slotIndex > 0)?.playerId || null,
    timer: 1.5,
  };
  state.mainRef.signal = 'WHISTLE';
  state.mainRef.signalTimer = 1.5;
  state.liveBanner = 'Começa o 2º tempo! Equipes trocam de lado em campo!';
  addLog(state, 'KICKOFF', 'neutral', 'Apita o árbitro! Bola rolando para o segundo tempo!');
  sound.whistle('short');
}

function resetPositionsForKickoff(state: LiveMatchState, kickoffSide: 'home' | 'away') {
  state.players.forEach((p) => {
    if (p.sentOff) return;
    const form = FORMATIONS[p.teamSide === 'home' ? state.homeFormation : state.awayFormation];
    const slot = form.slots[p.slotIndex] || form.slots[0];
    const dir = getAttackDir(p.teamSide, state.half);
    let kx = dir === 1 ? Math.min(48.5, slot.baseX * 0.7) : Math.max(56.5, PITCH_W - slot.baseX * 0.7);
    let ky = dir === 1 ? slot.baseY : PITCH_H - slot.baseY;
    if (p.slotIndex === 0) {
      kx = dir === 1 ? 5.5 : PITCH_W - 5.5;
      ky = 34;
    }
    p.x = kx;
    p.y = ky;
    p.vx = 0;
    p.vy = 0;
    p.facing = dir === 1 ? 0 : Math.PI;
    p.stunTimer = 0;
  });

  const taker =
    state.players.find((p) => p.teamSide === kickoffSide && !p.sentOff && p.slotIndex === 10) ||
    state.players.find((p) => p.teamSide === kickoffSide && !p.sentOff && p.slotIndex > 0);
  if (taker) {
    const dir = getAttackDir(kickoffSide, state.half);
    taker.x = 52.5 - dir * 0.8;
    taker.y = 34;
  }
}

// Compute the second-to-last defender X coordinate for offside line
function computeOffsideLine(state: LiveMatchState, attackingSide: 'home' | 'away'): number {
  const defSide = attackingSide === 'home' ? 'away' : 'home';
  const dir = getAttackDir(attackingSide, state.half);
  const defenders = state.players.filter((p) => p.teamSide === defSide && !p.sentOff);
  if (defenders.length < 2) return dir === 1 ? PITCH_W : 0;

  const xs = defenders.map((d) => d.x).sort((a, b) => (dir === 1 ? b - a : a - b));
  // Second-to-last defender (usually last outfield defender when GK is deepest)
  const secondLast = xs[1];
  // Can never be offside in own half or behind the ball
  if (dir === 1) {
    return Math.max(52.5, state.ball.x, secondLast);
  }
  return Math.min(52.5, state.ball.x, secondLast);
}

// Check if a straight pass lane from (ax,ay) to (bx,by) is blocked by an opponent
function isPassLaneBlocked(
  state: LiveMatchState,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  passerSide: 'home' | 'away'
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return false;
  const oppSide = passerSide === 'home' ? 'away' : 'home';

  for (const opp of state.players) {
    if (opp.teamSide !== oppSide || opp.sentOff) continue;
    const t = clamp(((opp.x - ax) * dx + (opp.y - ay) * dy) / lenSq, 0, 1);
    if (t < 0.12 || t > 0.92) continue;
    const projX = ax + t * dx;
    const projY = ay + t * dy;
    if (dist(opp.x, opp.y, projX, projY) < 2.2) return true;
  }
  return false;
}

function kickBall(
  state: LiveMatchState,
  kicker: PitchPlayer,
  targetX: number,
  targetY: number,
  speed: number,
  loftVz: number,
  options?: {
    isShot?: boolean;
    isPower?: boolean;
    eligibleForOffside?: boolean;
    targetPlayerId?: string | null;
  }
) {
  const angle = Math.atan2(targetY - state.ball.y, targetX - state.ball.x);
  state.ball.ownerId = null;
  if (state.ball.lastTouchPlayerId && state.ball.lastTouchPlayerId !== kicker.playerId) {
    state.ball.previousTouchPlayerId = state.ball.lastTouchPlayerId;
    state.ball.previousTouchTeam = state.ball.lastTouchTeam;
  }
  state.ball.lastTouchPlayerId = kicker.playerId;
  state.ball.lastTouchTeam = kicker.teamSide;
  state.ball.vx = Math.cos(angle) * speed;
  state.ball.vy = Math.sin(angle) * speed;
  state.ball.vz = loftVz;
  state.ball.isPowerShot = Boolean(options?.isPower);
  kicker.kickCooldown = 0.42;
  kicker.facing = angle;

  // Record offside snapshot for forward passes
  if (options?.eligibleForOffside) {
    const dir = getAttackDir(kicker.teamSide, state.half);
    const offLine = computeOffsideLine(state, kicker.teamSide);
    const suspects = state.players
      .filter((teammate) => {
        if (teammate.teamSide !== kicker.teamSide || teammate.sentOff || teammate.playerId === kicker.playerId) return false;
        const aheadOfLine = dir === 1 ? teammate.x > offLine + 0.55 : teammate.x < offLine - 0.55;
        return aheadOfLine;
      })
      .map((p) => p.playerId);

    state.ball.passContext = {
      passerId: kicker.playerId,
      passerTeam: kicker.teamSide,
      targetId: options.targetPlayerId || null,
      offsideLineAtKick: offLine,
      eligibleForOffside: true,
      suspectPlayerIds: suspects,
    };
  } else {
    state.ball.passContext = undefined;
  }

  sound.kick(clamp(speed / 34, 0.25, 1));
}

function callFoul(
  state: LiveMatchState,
  gameState: GameState,
  fouler: PitchPlayer,
  victim: PitchPlayer,
  severity: number, // 0..1
  x: number,
  y: number
) {
  const victimClub = gameState.clubs[victim.teamSide === 'home' ? state.homeClubId : state.awayClubId];
  const foulerClub = gameState.clubs[fouler.teamSide === 'home' ? state.homeClubId : state.awayClubId];
  const foulerData = gameState.players[fouler.playerId];
  const victimData = gameState.players[victim.playerId];

  if (fouler.teamSide === 'home') state.stats.homeFouls++;
  else state.stats.awayFouls++;

  // Check if inside fouler's OWN penalty area -> PENALTY KICK!
  const ownGoalX = getGoalX(fouler.teamSide, state.half, true);
  const inBoxX = ownGoalX === 0 ? x <= 16.5 : x >= PITCH_W - 16.5;
  const inBoxY = y >= 13.84 && y <= 54.16;

  // Disciplinary card check (influenced by referee strictness + DOGSO)
  const dirVictim = getAttackDir(victim.teamSide, state.half);
  const distToGoal = Math.abs(getGoalX(victim.teamSide, state.half, false) - x);
  const defendersAhead = state.players.filter(
    (p) =>
      p.teamSide === fouler.teamSide &&
      !p.sentOff &&
      p.slotIndex > 0 &&
      p.playerId !== fouler.playerId &&
      (dirVictim === 1 ? p.x > x : p.x < x)
  ).length;
  const isDOGSO = distToGoal < 30 && defendersAhead === 0;

  const strictMult = state.referee.strictness / 68;
  const straightRed = (severity > 0.88 && Math.random() < 0.45 * strictMult) || (isDOGSO && !inBoxX && Math.random() < 0.7);
  const yellowCard = !straightRed && (severity > 0.52 || isDOGSO) && Math.random() < 0.62 * strictMult;

  if (straightRed) {
    fouler.sentOff = true;
    fouler.matchRating = Math.max(3.5, fouler.matchRating - 1.6);
    if (fouler.teamSide === 'home') state.stats.homeReds++;
    else state.stats.awayReds++;
    state.mainRef.signal = 'RED';
    state.mainRef.signalTimer = 2.8;
    state.stoppageSecondsAdded += 35;
    addLog(
      state,
      'RED_CARD',
      fouler.teamSide,
      `CARTÃO VERMELHO DIRETO! ${foulerData.name} (${foulerClub.shortName}) é expulso por ${state.referee.name}!`,
      { playerId: fouler.playerId, playerName: foulerData.name }
    );
    triggerCutIn(state, 'CARTÃO VERMELHO!', `${state.referee.name} expulsa ${foulerData.name}!`, '#ef4444', foulerData, foulerClub, 2.7);
    sound.cardAlert(true);
  } else if (yellowCard) {
    fouler.yellowCards++;
    fouler.matchRating = Math.max(4.5, fouler.matchRating - 0.5);
    if (fouler.teamSide === 'home') state.stats.homeYellows++;
    else state.stats.awayYellows++;
    state.stoppageSecondsAdded += 20;

    if (fouler.yellowCards >= 2) {
      fouler.sentOff = true;
      if (fouler.teamSide === 'home') state.stats.homeReds++;
      else state.stats.awayReds++;
      state.mainRef.signal = 'RED';
      state.mainRef.signalTimer = 2.8;
      addLog(
        state,
        'RED_CARD',
        fouler.teamSide,
        `SEGUNDO AMARELO E VERMELHO! ${foulerData.name} (${foulerClub.shortName}) está fora do jogo!`,
        { playerId: fouler.playerId, playerName: foulerData.name }
      );
      triggerCutIn(state, 'EXPULSO (2º AMARELO)!', `${foulerClub.shortName} fica com um a menos!`, '#ef4444', foulerData, foulerClub, 2.7);
      sound.cardAlert(true);
    } else {
      state.mainRef.signal = 'YELLOW';
      state.mainRef.signalTimer = 2.4;
      fouler.actionBubble = { text: 'AMARELO!', color: '#facc15', timer: 2.2 };
      addLog(
        state,
        'YELLOW_CARD',
        fouler.teamSide,
        `Cartão amarelo para ${foulerData.name} (${foulerClub.shortName}) após falta dura em ${victimData.name}.`,
        { playerId: fouler.playerId, playerName: foulerData.name }
      );
      sound.cardAlert(false);
    }
  }

  // Minor injury check on heavy fouls
  if (severity > 0.84 && Math.random() < 0.14 && !victim.injured) {
    victim.injured = true;
    victim.stamina = Math.min(victim.stamina, 28);
    victim.actionBubble = { text: 'LESIONADO!', color: '#f43f5e', timer: 3.0 };
    state.stoppageSecondsAdded += 35;
    addLog(
      state,
      'INJURY',
      victim.teamSide,
      `${victimData.name} sente lesão após dividida dura e manca em campo! Técnico deve considerar substituição.`,
      { playerId: victim.playerId, playerName: victimData.name }
    );
  }

  // Ball stops -> Penalty or Free Kick
  state.ball.ownerId = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.z = 0;
  state.advantage = null;

  if (inBoxX && inBoxY) {
    const penX = ownGoalX === 0 ? 11 : PITCH_W - 11;
    state.ball.x = penX;
    state.ball.y = 34;
    state.phase = 'STOPPAGE_PENALTY';
    state.mainRef.signal = 'PENALTY';
    state.mainRef.signalTimer = 3.0;
    state.stoppageSecondsAdded += 35;

    // Best shooter/free-kick taker steps up
    const taker = state.players
      .filter((p) => p.teamSide === victim.teamSide && !p.sentOff && p.slotIndex > 0)
      .sort((a, b) => {
        const pa = gameState.players[a.playerId];
        const pb = gameState.players[b.playerId];
        const sa = pa.stats.shooting + (pa.traits.includes('FREE_KICK_MASTER') ? 14 : 0);
        const sb = pb.stats.shooting + (pb.traits.includes('FREE_KICK_MASTER') ? 14 : 0);
        return sb - sa;
      })[0];

    state.setPiece = {
      x: penX,
      y: 34,
      teamSide: victim.teamSide,
      takerId: taker?.playerId || victim.playerId,
      timer: 2.3,
      isDirect: true,
    };

    const takerData = gameState.players[taker?.playerId || victim.playerId];
    addLog(
      state,
      'PENALTY_AWARDED',
      victim.teamSide,
      `PÊNALTI PARA O ${victimClub.name}! ${state.referee.name} aponta para a marca da cal!`,
      { playerId: takerData.id, playerName: takerData.name }
    );
    state.liveBanner = `PÊNALTI! ${takerData.name} na bola contra o goleiro!`;
    triggerCutIn(state, 'PÊNALTI MARCADO!', `${takerData.name} na cobrança decisiva!`, '#facc15', takerData, victimClub, 2.5);
    sound.whistle('long');
  } else {
    state.ball.x = clamp(x, 2, PITCH_W - 2);
    state.ball.y = clamp(y, 2, PITCH_H - 2);
    state.phase = 'STOPPAGE_FREE_KICK';
    if (!straightRed && !yellowCard) {
      state.mainRef.signal = 'WHISTLE';
      state.mainRef.signalTimer = 1.6;
    }

    const taker = state.players
      .filter((p) => p.teamSide === victim.teamSide && !p.sentOff && p.slotIndex > 0)
      .sort((a, b) => {
        const pa = gameState.players[a.playerId];
        const pb = gameState.players[b.playerId];
        const sa = pa.stats.passing + pa.stats.shooting + (pa.traits.includes('FREE_KICK_MASTER') ? 22 : 0);
        const sb = pb.stats.passing + pb.stats.shooting + (pb.traits.includes('FREE_KICK_MASTER') ? 22 : 0);
        return sb - sa;
      })[0];

    state.setPiece = {
      x: state.ball.x,
      y: state.ball.y,
      teamSide: victim.teamSide,
      takerId: taker?.playerId || victim.playerId,
      timer: 1.7,
      isDirect: true,
    };

    if (!straightRed && !yellowCard) {
      addLog(state, 'FOUL', fouler.teamSide, `Falta de ${foulerData.name} (${foulerClub.shortName}) em ${victimData.name}.`);
    }
    state.liveBanner = `Falta para o ${victimClub.name}. ${state.referee.name} organiza a barreira.`;
    sound.whistle('short');
  }

  // Play is stopped -> Referee checks pending touchline substitutions!
  processPendingSubstitutions(state, gameState, false);
}

// AI Rival Coach logic: smart substitutions & tactical mentality shifts
function runOpponentCoachAI(state: LiveMatchState, gameState: GameState) {
  const aiSide: 'home' | 'away' = state.userSide === 'home' ? 'away' : 'home';
  const clk = getClockDisplay(state);
  if (clk.minute < state.aiNextDecisionMinute) return;
  state.aiNextDecisionMinute = clk.minute + 8;

  const aiGoals = aiSide === 'home' ? state.homeGoals : state.awayGoals;
  const userGoals = aiSide === 'home' ? state.awayGoals : state.homeGoals;
  const diff = aiGoals - userGoals;

  // Mentality shift
  let desiredMentality: Mentality = 'BALANCED';
  if (clk.minute >= 74 && diff === 1) desiredMentality = 'DEF';
  else if (clk.minute >= 82 && diff >= 1) desiredMentality = 'ULTRA_DEF';
  else if (clk.minute >= 65 && diff === -1) desiredMentality = 'OFF';
  else if (clk.minute >= 76 && diff <= -1) desiredMentality = 'ALL_OUT';
  else if (diff >= 2) desiredMentality = 'DEF';

  if (aiSide === 'home') state.homeMentality = desiredMentality;
  else state.awayMentality = desiredMentality;

  // Smart substitution request (follows exact same referee rules!)
  const subsUsed = aiSide === 'home' ? state.homeSubsUsed : state.awaySubsUsed;
  const bench = aiSide === 'home' ? state.homeBench : state.awayBench;
  if (subsUsed < 5 && bench.length > 0 && clk.minute >= 55) {
    const tiredOrInjured = state.players
      .filter((p) => p.teamSide === aiSide && !p.sentOff && p.slotIndex > 0)
      .sort((a, b) => {
        const sa = (a.injured ? -100 : 0) + a.stamina - a.yellowCards * 20;
        const sb = (b.injured ? -100 : 0) + b.stamina - b.yellowCards * 20;
        return sa - sb;
      })[0];

    if (tiredOrInjured && (tiredOrInjured.stamina < 62 || tiredOrInjured.injured || (tiredOrInjured.yellowCards > 0 && clk.minute > 65))) {
      const outData = gameState.players[tiredOrInjured.playerId];
      const replacementId =
        bench.find((id) => gameState.players[id].position === outData.position) ||
        bench.find((id) => gameState.players[id].position !== 'GK');
      if (replacementId) {
        requestSubstitution(state, gameState, aiSide, tiredOrInjured.playerId, replacementId);
      }
    }
  }
}

// --- MAIN 60Hz SIMULATION STEP ---
export function stepLiveMatch(state: LiveMatchState, gameState: GameState, rawDt: number) {
  if (state.paused || state.phase === 'HALFTIME' || state.phase === 'FULLTIME') return;

  // Cap dt for numerical stability, then apply user speed multiplier
  const dt = Math.min(rawDt, 0.045) * state.speedMultiplier;

  // Cooldowns & visual timers
  if (state.activeCutIn) {
    state.activeCutIn.timer -= rawDt; // Cut-ins stay readable at real-time speed
    if (state.activeCutIn.timer <= 0) state.activeCutIn = null;
  }
  if (state.fourthOfficialBoard) {
    state.fourthOfficialBoard.timer -= rawDt;
    if (state.fourthOfficialBoard.timer <= 0) state.fourthOfficialBoard = null;
  }
  if (state.netRipple) {
    state.netRipple.intensity = Math.max(0, state.netRipple.intensity - rawDt * 1.4);
    if (state.netRipple.intensity <= 0.01) state.netRipple = null;
  }
  if (state.shoutCooldown > 0) state.shoutCooldown = Math.max(0, state.shoutCooldown - rawDt);
  if (state.shoutBoostTimer > 0) state.shoutBoostTimer = Math.max(0, state.shoutBoostTimer - rawDt);

  // Touchline tactical order relay delay
  if (state.pendingTacticalOrder) {
    state.pendingTacticalOrder.delayTimer -= rawDt;
    if (state.pendingTacticalOrder.delayTimer <= 0) {
      const ord = state.pendingTacticalOrder;
      if (ord.teamSide === 'home') {
        if (ord.formation) state.homeFormation = ord.formation;
        if (ord.mentality) state.homeMentality = ord.mentality;
        if (ord.pressing) state.homePressing = ord.pressing;
      } else {
        if (ord.formation) state.awayFormation = ord.formation;
        if (ord.mentality) state.awayMentality = ord.mentality;
        if (ord.pressing) state.awayPressing = ord.pressing;
      }
      state.pendingTacticalOrder = null;
      state.liveBanner = 'Capitão recebeu o recado! Time reposicionado em campo.';
    }
  }

  // Main ref & linesmen signal timers
  if (state.mainRef.signalTimer > 0) {
    state.mainRef.signalTimer -= rawDt;
    if (state.mainRef.signalTimer <= 0) state.mainRef.signal = 'NONE';
  }
  state.linesmen.forEach((lm) => {
    if (lm.flagTimer > 0) {
      lm.flagTimer -= rawDt;
      if (lm.flagTimer <= 0) lm.flagRaised = false;
    }
  });

  // Football virtual clock: 25 virtual seconds per 1.0 sim-second => at 1.5x, 45 min takes ~72 real seconds (~2.4 min full game!)
  if (state.phase === 'LIVE' || state.phase.startsWith('STOPPAGE_')) {
    state.elapsedSeconds += dt * 25;
  }

  // Update simultaneous other matches in the round
  const currentTotalMin = (state.half === 1 ? 0 : 45) + Math.floor(state.elapsedSeconds / 60);
  state.otherMatchesLive.forEach((om) => {
    om.minute = Math.min(90, currentTotalMin);
    let hg = 0;
    let ag = 0;
    for (const ev of om.scheduleEvents) {
      if (ev.minute <= om.minute) {
        if (ev.side === 'home') hg++;
        else ag++;
      }
    }
    om.homeGoals = hg;
    om.awayGoals = ag;
  });

  // AI Opponent Coach
  runOpponentCoachAI(state, gameState);

  // Check Half-Time / Full-Time Whistle (referee waits if dangerous attack in penalty box!)
  const halfDuration = 2700 + state.stoppageSecondsAdded;
  const ballInDangerousBox = state.ball.x < 18 || state.ball.x > PITCH_W - 18;
  if (state.phase === 'LIVE' && state.elapsedSeconds >= halfDuration && (!ballInDangerousBox || state.elapsedSeconds > halfDuration + 120)) {
    if (state.half === 1) {
      state.phase = 'HALFTIME';
      state.ball.ownerId = null;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.mainRef.signal = 'WHISTLE';
      state.mainRef.signalTimer = 2.5;
      addLog(state, 'HALFTIME', 'neutral', `Fim do 1º tempo! Placar: ${state.homeGoals} x ${state.awayGoals}.`);
      state.liveBanner = 'INTERVALO! Aproveite para fazer substituições sem gastar janelas!';
      sound.whistle('double');
      return;
    } else {
      // Calibrate final match ratings with team result, clean sheets, and involvement
      state.players.forEach((pp) => {
        const teamGoals = pp.teamSide === 'home' ? state.homeGoals : state.awayGoals;
        const oppGoals = pp.teamSide === 'home' ? state.awayGoals : state.homeGoals;
        const plData = gameState.players[pp.playerId];
        if (!plData) return;

        if (teamGoals > oppGoals) pp.matchRating += 0.35;
        else if (teamGoals < oppGoals) pp.matchRating -= 0.35;

        // Clean sheet bonus for GK & DEF
        if (oppGoals === 0 && (plData.position === 'GK' || plData.position === 'DEF')) {
          pp.matchRating += 0.5;
        }
        // Ineffective attacker with 0 goals/assists in a loss
        if (plData.position === 'FWD' && pp.goals === 0 && pp.assists === 0 && pp.shots >= 2) {
          pp.matchRating -= 0.35;
        }
        pp.matchRating = clamp(Math.round(pp.matchRating * 10) / 10, 3.8, 10.0);
      });

      state.phase = 'FULLTIME';
      state.ball.ownerId = null;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.mainRef.signal = 'WHISTLE';
      state.mainRef.signalTimer = 3.0;
      addLog(state, 'FULLTIME', 'neutral', `FIM DE JOGO! Apita ${state.referee.name}! Placar final: ${state.homeGoals} x ${state.awayGoals}.`);
      state.liveBanner = 'FIM DE PARTIDA!';
      sound.whistle('triple');
      return;
    }
  }

  // Handle Advantage expiration
  if (state.advantage) {
    state.advantage.timer -= dt;
    const owner = state.players.find((p) => p.playerId === state.ball.ownerId);
    if (owner && owner.teamSide !== state.advantage.teamSide) {
      // Fouled team lost possession -> pull play back to the foul!
      const adv = state.advantage;
      const fouler = state.players.find((p) => p.playerId === adv.foulerId);
      const victim = state.players.find((p) => p.teamSide === adv.teamSide && !p.sentOff && p.slotIndex > 0);
      state.advantage = null;
      if (fouler && victim) {
        state.liveBanner = 'Vantagem não se concretizou! Árbitro volta a falta!';
        callFoul(state, gameState, fouler, victim, adv.severity, adv.foulX, adv.foulY);
        return;
      }
    } else if (state.advantage.timer <= 0) {
      state.advantage = null;
    }
  }

  // --- HANDLE NON-LIVE PHASES (SET PIECES, KICKOFF, GOAL CELEBRATION) ---
  if (state.phase === 'GOAL_CELEBRATION') {
    if (state.setPiece) {
      state.setPiece.timer -= rawDt;
      // Scorer & teammates jog happily
      state.players.forEach((p) => {
        if (!p.sentOff) p.animPhase += dt * 7;
      });
      if (state.setPiece.timer <= 0) {
        const kickSide = state.setPiece.teamSide;
        resetPositionsForKickoff(state, kickSide);
        state.ball.x = 52.5;
        state.ball.y = 34;
        state.ball.z = 0;
        state.ball.vx = 0;
        state.ball.vy = 0;
        state.ball.vz = 0;
        state.ball.ownerId = null;
        state.ball.trail = [];
        state.phase = 'PRE_KICKOFF';
        const taker = state.players.find((p) => p.teamSide === kickSide && !p.sentOff && p.slotIndex > 0);
        state.setPiece = { x: 52.5, y: 34, teamSide: kickSide, takerId: taker?.playerId || null, timer: 1.0 };
        processPendingSubstitutions(state, gameState, false);
      }
    }
    return;
  }

  if (state.phase !== 'LIVE') {
    handleSetPiecePhase(state, gameState, dt, rawDt);
    updateOfficials(state, dt);
    return;
  }

  // --- LIVE PLAY SIMULATION ---

  // 1. Update possession stats
  const ballOwner = state.players.find((p) => p.playerId === state.ball.ownerId && !p.sentOff) || null;
  if (ballOwner) {
    if (ballOwner.teamSide === 'home') state.stats.homePossessionTicks++;
    else state.stats.awayPossessionTicks++;
  } else if (state.ball.lastTouchTeam === 'home') {
    state.stats.homePossessionTicks += 0.35;
  } else if (state.ball.lastTouchTeam === 'away') {
    state.stats.awayPossessionTicks += 0.35;
  }

  // 2. Update ball physics
  if (ballOwner) {
    const ownerSpeed = Math.hypot(ballOwner.vx, ballOwner.vy);
    // Subtle dribbling foot-tap cadence ahead of player
    const tap = ownerSpeed > 1.2 ? Math.sin(ballOwner.animPhase * 1.4) * 0.16 : 0;
    const leadDist = 0.92 + tap;
    const targetBx = clamp(ballOwner.x + Math.cos(ballOwner.facing) * leadDist, 0.4, PITCH_W - 0.4);
    const targetBy = clamp(ballOwner.y + Math.sin(ballOwner.facing) * leadDist, 0.4, PITCH_H - 0.4);
    const ballBlend = 1 - Math.exp(-20 * dt);
    state.ball.x += (targetBx - state.ball.x) * ballBlend;
    state.ball.y += (targetBy - state.ball.y) * ballBlend;
    state.ball.z *= Math.exp(-16 * dt);
    state.ball.vx = ballOwner.vx;
    state.ball.vy = ballOwner.vy;
    state.ball.vz = 0;
    state.ball.isPowerShot = false;
  } else {
    state.ball.x += state.ball.vx * dt;
    state.ball.y += state.ball.vy * dt;
    state.ball.z += state.ball.vz * dt;

    // Gravity & bounce
    if (state.ball.z > 0 || state.ball.vz > 0) {
      state.ball.vz -= 19.5 * dt;
      if (state.ball.z <= 0) {
        state.ball.z = 0;
        if (Math.abs(state.ball.vz) > 2.2) {
          state.ball.vz = -state.ball.vz * 0.52;
        } else {
          state.ball.vz = 0;
        }
      }
    }

    // Grass / Air friction
    const drag = state.ball.z > 0.15 ? Math.pow(0.86, dt) : Math.pow(0.46, dt);
    state.ball.vx *= drag;
    state.ball.vy *= drag;

    // Anime trail on fast / power shots
    const bSpeed = Math.hypot(state.ball.vx, state.ball.vy);
    if (bSpeed > 15 || state.ball.isPowerShot) {
      state.ball.trail.push({
        x: state.ball.x,
        y: state.ball.y,
        z: state.ball.z,
        alpha: state.ball.isPowerShot ? 0.95 : 0.55,
        color: state.ball.isPowerShot ? '#ff5722' : '#ffffff',
      });
      if (state.ball.trail.length > 14) state.ball.trail.shift();
    }
  }

  // Decay trail
  state.ball.trail.forEach((t) => {
    t.alpha -= dt * 2.8;
  });
  state.ball.trail = state.ball.trail.filter((t) => t.alpha > 0.03);

  // 3. Check pitch boundaries: GOAL, POST, CORNER, GOAL KICK, THROW-IN
  if (checkBoundariesAndGoals(state, gameState)) {
    updateOfficials(state, dt);
    return;
  }

  // 4. Identify primary presser per team (prevents beehive clustering!)
  const findPressers = (side: 'home' | 'away') => {
    const pressing = side === 'home' ? state.homePressing : state.awayPressing;
    const count = pressing === 'HIGH' ? 2 : 1;
    return state.players
      .filter((p) => p.teamSide === side && !p.sentOff && p.slotIndex > 0)
      .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y))
      .slice(0, count)
      .map((p) => p.playerId);
  };
  const homePressers = new Set(findPressers('home'));
  const awayPressers = new Set(findPressers('away'));

  // 5. Update every active player's movement, ball control, tackles & AI decisions
  for (const p of state.players) {
    if (p.sentOff) continue;

    if (p.kickCooldown > 0) p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    if (p.powerMoveTimer && p.powerMoveTimer > 0) {
      p.powerMoveTimer -= dt;
      if (p.powerMoveTimer <= 0) p.isPowerMove = false;
    }
    if (p.actionBubble) {
      p.actionBubble.timer -= rawDt;
      if (p.actionBubble.timer <= 0) p.actionBubble = undefined;
    }

    const pData = gameState.players[p.playerId];
    const isUserTeam = p.teamSide === state.userSide;
    const shoutBonus = isUserTeam && state.shoutBoostTimer > 0 ? 1.07 : 1.0;

    // Max speed in meters/sec (~6.2 to ~9.2 m/s scaled by stamina & injury)
    const staminaFactor = 0.7 + (p.stamina / 100) * 0.3;
    const injuryFactor = p.injured ? 0.62 : 1.0;
    const maxSpeed = (5.8 + (pData.stats.pace / 99) * 3.5) * staminaFactor * injuryFactor * shoutBonus;

    if (p.stunTimer > 0) {
      p.vx *= 0.85;
      p.vy *= 0.85;
      p.x = clamp(p.x + p.vx * dt, 1, PITCH_W - 1);
      p.y = clamp(p.y + p.vy * dt, 1, PITCH_H - 1);
      continue;
    }

    const teamHasBall = ballOwner ? ballOwner.teamSide === p.teamSide : state.ball.lastTouchTeam === p.teamSide;
    const formId = p.teamSide === 'home' ? state.homeFormation : state.awayFormation;
    const mentality = p.teamSide === 'home' ? state.homeMentality : state.awayMentality;
    const pressing = p.teamSide === 'home' ? state.homePressing : state.awayPressing;
    const anchor = getFormationAnchor(formId, p.slotIndex, p.teamSide, state.half, mentality, state.ball.x, state.ball.y, teamHasBall);

    let targetX = anchor.x;
    let targetY = anchor.y;
    let desiredSpeed = maxSpeed * 0.72;

    if (ballOwner && ballOwner.playerId === p.playerId) {
      // --- BALL CARRIER AI ---
      const dir = getAttackDir(p.teamSide, state.half);
      const goalX = getGoalX(p.teamSide, state.half, false);
      // Carry towards goal / open channel
      targetX = clamp(p.x + dir * 14, 3, PITCH_W - 3);
      targetY = clamp(p.y + (34 - p.y) * 0.25, 6, PITCH_H - 6);
      desiredSpeed = maxSpeed * (pData.traits.includes('LIGHTNING_DRIBBLE') ? 0.96 : 0.86);

      // Periodic utility decision engine
      const cd = (state.decisionCooldowns[p.playerId] || 0) - dt;
      if (cd <= 0) {
        state.decisionCooldowns[p.playerId] = p.slotIndex === 0 ? 0.45 : 0.28 + Math.random() * 0.16;
        runBallCarrierDecision(state, gameState, p, pData, goalX, dir);
      } else {
        state.decisionCooldowns[p.playerId] = cd;
      }
    } else if (p.slotIndex === 0) {
      // --- GOALKEEPER AI ---
      const ownGoalX = getGoalX(p.teamSide, state.half, true);
      const ballDistToOwnGoal = dist(state.ball.x, state.ball.y, ownGoalX, 34);
      const ballMovingToGoal =
        (ownGoalX === 0 && state.ball.vx < -4) || (ownGoalX === PITCH_W && state.ball.vx > 4);

      if (!ballOwner && ballDistToOwnGoal < 19 && (ballMovingToGoal || Math.hypot(state.ball.vx, state.ball.vy) < 8)) {
        // Intercept / Dive!
        const timeToLine = Math.abs(state.ball.vx) > 2 ? clamp((p.x - state.ball.x) / state.ball.vx, 0, 0.7) : 0.2;
        targetX = clamp(state.ball.x + state.ball.vx * timeToLine * 0.5, ownGoalX === 0 ? 1.5 : PITCH_W - 15, ownGoalX === 0 ? 15 : PITCH_W - 1.5);
        targetY = clamp(state.ball.y + state.ball.vy * timeToLine, GOAL_Y_MIN - 2.5, GOAL_Y_MAX + 2.5);
        desiredSpeed = maxSpeed * (pData.traits.includes('CAT_REFLEX') ? 1.25 : 1.08);
      } else {
        targetX = anchor.x;
        targetY = anchor.y;
        desiredSpeed = maxSpeed * 0.85;
      }
    } else {
      // --- OUTFIELD OFF-BALL AI ---
      const isPresser = p.teamSide === 'home' ? homePressers.has(p.playerId) : awayPressers.has(p.playerId);
      const dBall = dist(p.x, p.y, state.ball.x, state.ball.y);
      const pressRadius = PRESSING_CONFIG[pressing].pressRadius;

      if (!ballOwner && isPresser) {
        // Chase loose ball
        targetX = clamp(state.ball.x + state.ball.vx * 0.25, 2, PITCH_W - 2);
        targetY = clamp(state.ball.y + state.ball.vy * 0.25, 2, PITCH_H - 2);
        desiredSpeed = maxSpeed * 0.98;
      } else if (ballOwner && ballOwner.teamSide !== p.teamSide && isPresser && dBall < pressRadius) {
        // Active pressing on opponent ball carrier
        targetX = ballOwner.x + ballOwner.vx * 0.18;
        targetY = ballOwner.y + ballOwner.vy * 0.18;
        desiredSpeed = maxSpeed * 0.96;
      } else if (ballOwner && ballOwner.teamSide === p.teamSide) {
        // Attacking off-the-ball runs (forwards try to beat defensive line while respecting offside!)
        const dir = getAttackDir(p.teamSide, state.half);
        if (pData.position === 'FWD' || p.slotIndex >= 8) {
          const offLine = computeOffsideLine(state, p.teamSide);
          const safeX = dir === 1 ? Math.min(anchor.x + 10, offLine - 0.8) : Math.max(anchor.x - 10, offLine + 0.8);
          targetX = clamp(safeX, 8, PITCH_W - 8);
          // Occasional risky diagonal run that can test the offside trap!
          if (Math.sin(state.elapsedSeconds * 0.08 + p.slotIndex * 2.1) > 0.72) {
            targetX = clamp(offLine + dir * 0.9, 6, PITCH_W - 6);
          }
          desiredSpeed = maxSpeed * 0.88;
        }
      }
    }

    // Smooth falloff separation from nearby teammates (eliminates jittery oscillation!)
    for (const other of state.players) {
      if (other.playerId === p.playerId || other.sentOff || other.teamSide !== p.teamSide) continue;
      const d = dist(p.x, p.y, other.x, other.y);
      if (d < 5.0 && d > 0.05) {
        const push = (1 - d / 5.0) * 3.2;
        targetX += ((p.x - other.x) / d) * push;
        targetY += ((p.y - other.y) / d) * push;
      }
    }

    // Silky frame-rate-independent steering acceleration & facing interpolation
    const dx = targetX - p.x;
    const dy = targetY - p.y;
    const dTarget = Math.hypot(dx, dy);
    const accelBlend = 1 - Math.exp(-6.4 * dt);
    const turnBlend = 1 - Math.exp(-11.5 * dt);

    if (dTarget > 0.3) {
      const sp = Math.min(desiredSpeed, dTarget * 3.4);
      const desVx = (dx / dTarget) * sp;
      const desVy = (dy / dTarget) * sp;
      p.vx += (desVx - p.vx) * accelBlend;
      p.vy += (desVy - p.vy) * accelBlend;
      const curSp = Math.hypot(p.vx, p.vy);
      if (curSp > 0.45) {
        p.facing = lerpAngle(p.facing, Math.atan2(p.vy, p.vx), turnBlend);
      }
      p.animPhase += curSp * dt * 1.38;
    } else {
      const damp = Math.exp(-7.2 * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.facing = lerpAngle(p.facing, Math.atan2(state.ball.y - p.y, state.ball.x - p.x), turnBlend * 0.8);
    }

    p.x = clamp(p.x + p.vx * dt, 1.2, PITCH_W - 1.2);
    p.y = clamp(p.y + p.vy * dt, 1.2, PITCH_H - 1.2);

    // Realistic stamina drain
    const curSpeed = Math.hypot(p.vx, p.vy);
    const pressMult = PRESSING_CONFIG[pressing].drainMult;
    const engineMult = pData.traits.includes('ENGINE') ? 0.65 : 1.0;
    const physMult = 1.18 - (pData.stats.physical / 99) * 0.36;
    p.stamina = clamp(p.stamina - (0.045 + curSpeed * 0.025) * pressMult * engineMult * physMult * dt * 3.1, 8, 100);

    // --- BALL PICKUP, INTERCEPTION, SAVE & OFFSIDE CHECK ---
    if (!ballOwner && p.kickCooldown <= 0) {
      const reach = p.slotIndex === 0 ? 2.4 : 1.45;
      const maxZ = p.slotIndex === 0 ? 2.65 : 1.85;
      if (dist(p.x, p.y, state.ball.x, state.ball.y) < reach && state.ball.z <= maxZ) {
        // Check OFFSIDE before awarding control!
        const ctx = state.ball.passContext;
        if (
          ctx &&
          ctx.eligibleForOffside &&
          ctx.passerTeam === p.teamSide &&
          ctx.passerId !== p.playerId &&
          ctx.suspectPlayerIds.includes(p.playerId)
        ) {
          // Referee offside accuracy check
          if (Math.random() * 100 < state.referee.offsideAccuracy) {
            callOffside(state, gameState, p);
            return;
          }
        }

        const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
        if (p.slotIndex === 0 && ballSpeed > 13 && state.ball.lastTouchTeam !== p.teamSide) {
          // Goalkeeper Save Attempt!
          const gkSkill = pData.stats.goalkeeping + (pData.traits.includes('CAT_REFLEX') ? 10 : 0);
          const shotDifficulty = ballSpeed * 2.3 + (state.ball.isPowerShot ? 16 : 0);
          const saveProb = clamp(0.45 + (gkSkill - shotDifficulty) * 0.014, 0.16, 0.9);
          if (Math.random() < saveProb) {
            p.saves++;
            p.matchRating = Math.min(9.9, p.matchRating + 0.45);
            const club = gameState.clubs[p.teamSide === 'home' ? state.homeClubId : state.awayClubId];
            if (ballSpeed > 22 || state.ball.isPowerShot) {
              // Dramatic parry or catch!
              triggerCutIn(state, 'DEFESA MILAGROSA!', `${pData.name} salva o ${club.shortName}!`, '#34d399', pData, club, 2.0);
              addLog(state, 'SAVE', p.teamSide, `DEFESAÇA de ${pData.name} (${club.shortName}) evitando o gol!`, {
                playerId: p.playerId,
                playerName: pData.name,
              });
            }
            if (Math.random() < 0.55) {
              // Clean catch
              state.ball.ownerId = p.playerId;
              state.ball.lastTouchPlayerId = p.playerId;
              state.ball.lastTouchTeam = p.teamSide;
              state.ball.passContext = undefined;
              state.ball.isPowerShot = false;
              p.actionBubble = { text: 'SEGUROU!', color: '#34d399', timer: 1.6 };
            } else {
              // Deflect out for corner or rebound
              const deflectDir = getAttackDir(p.teamSide, state.half);
              state.ball.vx = deflectDir * (7 + Math.random() * 6);
              state.ball.vy = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 7);
              state.ball.vz = 4;
              state.ball.lastTouchPlayerId = p.playerId;
              state.ball.lastTouchTeam = p.teamSide;
              state.ball.isPowerShot = false;
              state.ball.passContext = undefined;
              p.kickCooldown = 0.5;
              p.actionBubble = { text: 'ESPALMOU!', color: '#38bdf8', timer: 1.6 };
            }
            sound.kick(0.75);
          } else {
            // Shot beats goalkeeper!
            p.kickCooldown = 0.45;
          }
        } else {
          // Regular ball pickup / pass completion
          if (state.ball.passContext && state.ball.passContext.passerTeam === p.teamSide) {
            const passer = state.players.find((pl) => pl.playerId === state.ball.passContext?.passerId);
            if (passer) {
              passer.passesCompleted++;
              passer.matchRating = Math.min(9.5, passer.matchRating + 0.04);
            }
          }
          state.ball.ownerId = p.playerId;
          state.ball.lastTouchPlayerId = p.playerId;
          state.ball.lastTouchTeam = p.teamSide;
          state.ball.passContext = undefined;
          state.ball.isPowerShot = false;
        }
      }
    }

    // --- TACKLE & FOUL RESOLUTION ---
    if (
      ballOwner &&
      ballOwner.teamSide !== p.teamSide &&
      p.tackleCooldown <= 0 &&
      p.slotIndex > 0 &&
      dist(p.x, p.y, ballOwner.x, ballOwner.y) < 1.65
    ) {
      p.tackleCooldown = 1.1;
      const carrierData = gameState.players[ballOwner.playerId];
      const defSkill =
        pData.stats.defending * 0.7 +
        pData.stats.physical * 0.3 +
        (pData.traits.includes('SLIDE_REAPER') ? 10 : 0) +
        (pData.traits.includes('IRON_WALL') ? 6 : 0);
      const dribSkill =
        carrierData.stats.dribbling * 0.7 +
        carrierData.stats.pace * 0.3 +
        (carrierData.traits.includes('LIGHTNING_DRIBBLE') ? 11 : 0);

      const roll = Math.random() * 100;
      const cleanWinChance = clamp(42 + (defSkill - dribSkill) * 0.6, 18, 72);
      const foulBaseChance = clamp(24 - (pData.traits.includes('SLIDE_REAPER') ? 9 : 0) + (100 - state.referee.foulTolerance) * 0.16, 8, 36);

      if (roll < cleanWinChance) {
        // Clean tackle!
        state.ball.ownerId = p.playerId;
        state.ball.lastTouchPlayerId = p.playerId;
        state.ball.lastTouchTeam = p.teamSide;
        ballOwner.stunTimer = 0.65;
        p.tacklesWon++;
        p.matchRating = Math.min(9.6, p.matchRating + 0.16);
        p.actionBubble = { text: 'DESARME!', color: '#38bdf8', timer: 1.2 };
        sound.kick(0.45);
      } else if (roll < cleanWinChance + foulBaseChance) {
        // FOUL COMMITTED!
        const severity = clamp(0.28 + Math.random() * 0.72, 0.2, 1.0);
        const ownGoalX = getGoalX(p.teamSide, state.half, true);
        const inBox = (ownGoalX === 0 ? ballOwner.x <= 16.5 : ballOwner.x >= PITCH_W - 16.5) && ballOwner.y >= 13.84 && ballOwner.y <= 54.16;

        // Check Advantage Rule (only outside box and non-violent)
        const nearbyTeammate = state.players.find(
          (tm) =>
            tm.teamSide === ballOwner.teamSide &&
            tm.playerId !== ballOwner.playerId &&
            !tm.sentOff &&
            dist(tm.x, tm.y, ballOwner.x, ballOwner.y) < 11
        );

        if (!inBox && severity < 0.78 && nearbyTeammate && Math.random() < state.referee.foulTolerance / 115) {
          // PLAY ADVANTAGE!
          state.ball.ownerId = nearbyTeammate.playerId;
          state.advantage = {
            teamSide: ballOwner.teamSide,
            foulX: ballOwner.x,
            foulY: ballOwner.y,
            foulerId: p.playerId,
            severity,
            timer: 2.8,
          };
          state.mainRef.signal = 'ADVANTAGE';
          state.mainRef.signalTimer = 2.4;
          state.liveBanner = `LEI DA VANTAGEM! ${state.referee.name} manda o jogo seguir!`;
          addLog(state, 'ADVANTAGE', ballOwner.teamSide, `${state.referee.name} aplica a Lei da Vantagem!`);
        } else {
          callFoul(state, gameState, p, ballOwner, severity, ballOwner.x, ballOwner.y);
          return;
        }
      } else {
        // Carrier dribbles past defender!
        p.stunTimer = 0.75;
        if (carrierData.traits.includes('LIGHTNING_DRIBBLE')) {
          ballOwner.isPowerMove = true;
          ballOwner.powerMoveTimer = 1.2;
          ballOwner.actionBubble = { text: 'DRIBLE ⚡', color: '#38bdf8', timer: 1.4 };
        }
      }
    }
  }

  // 6. Update Main Referee & Assistant Referees
  updateOfficials(state, dt);
}

function runBallCarrierDecision(
  state: LiveMatchState,
  gameState: GameState,
  p: PitchPlayer,
  pData: Player,
  goalX: number,
  dir: 1 | -1
) {
  const club = gameState.clubs[p.teamSide === 'home' ? state.homeClubId : state.awayClubId];
  const mentality = p.teamSide === 'home' ? state.homeMentality : state.awayMentality;
  const risk = MENTALITY_CONFIG[mentality].riskFactor;
  const dGoal = dist(p.x, p.y, goalX, 34);
  const nearestOpp = state.players
    .filter((o) => o.teamSide !== p.teamSide && !o.sentOff)
    .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
  const oppDist = nearestOpp ? dist(nearestOpp.x, nearestOpp.y, p.x, p.y) : 30;

  // Goalkeeper distribution
  if (p.slotIndex === 0) {
    const teammates = state.players.filter((t) => t.teamSide === p.teamSide && !t.sentOff && t.slotIndex > 0);
    const open = teammates
      .filter((t) => !isPassLaneBlocked(state, p.x, p.y, t.x, t.y, p.teamSide))
      .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y));
    const target = open[0] || teammates[Math.floor(Math.random() * teammates.length)];
    if (target) {
      const longBall = dist(p.x, p.y, target.x, target.y) > 30;
      kickBall(state, p, target.x + dir * 4, target.y, longBall ? 25 : 16, longBall ? 7.5 : 0.8, {
        eligibleForOffside: true,
        targetPlayerId: target.playerId,
      });
    }
    return;
  }

  // 1. SHOOT EVALUATION
  const maxShootDist = pData.traits.includes('METEOR_SHOT') ? 32 : 26;
  const anglePenalty = Math.abs(p.y - 34) / 26;
  if (dGoal < maxShootDist && anglePenalty < 0.85) {
    const shootUrgency = (1 - dGoal / maxShootDist) * 0.78 * risk + (pData.stats.shooting / 160);
    if (Math.random() < shootUrgency) {
      const isPower =
        (pData.traits.includes('METEOR_SHOT') && Math.random() < 0.55) ||
        (pData.traits.includes('CLINICAL_FINISHER') && dGoal < 16 && Math.random() < 0.45);
      const accuracySpread = clamp((102 - pData.stats.shooting) * 0.085, 0.9, 4.4) * (isPower ? 0.72 : 1.0);
      const targetCorner = Math.random() > 0.5 ? GOAL_Y_MIN + 0.9 : GOAL_Y_MAX - 0.9;
      const aimY = targetCorner + (Math.random() - 0.5) * accuracySpread * 2;
      const speed = (24 + (pData.stats.shooting / 99) * 11) * (isPower ? 1.18 : 1.0);
      const loft = 2.4 + Math.random() * 2.5;

      p.shots++;
      if (p.teamSide === 'home') state.stats.homeShots++;
      else state.stats.awayShots++;
      if (aimY >= GOAL_Y_MIN && aimY <= GOAL_Y_MAX) {
        if (p.teamSide === 'home') state.stats.homeShotsOnTarget++;
        else state.stats.awayShotsOnTarget++;
      }

      if (isPower) {
        p.isPowerMove = true;
        p.powerMoveTimer = 1.6;
        p.actionBubble = { text: 'CHUTE METEORO! 🔥', color: '#ef4444', timer: 1.8 };
        triggerCutIn(state, 'CHUTE ESPECIAL!', `${pData.name} solta uma bomba no gol!`, '#ef4444', pData, club, 1.9);
      }

      kickBall(state, p, goalX + dir * 2, aimY, speed, loft, { isShot: true, isPower });
      return;
    }
  }

  // 2. CROSS FROM WINGS NEAR BYLINE
  const nearByline = Math.abs(goalX - p.x) < 18 && (p.y < 14 || p.y > PITCH_H - 14);
  if (nearByline && Math.random() < 0.62) {
    const strikersInBox = state.players.filter(
      (t) => t.teamSide === p.teamSide && !t.sentOff && t.playerId !== p.playerId && Math.abs(goalX - t.x) < 20
    );
    const crossTarget = strikersInBox[0];
    const tx = crossTarget ? crossTarget.x + dir * 2 : goalX - dir * 10;
    const ty = crossTarget ? crossTarget.y : 34 + (Math.random() - 0.5) * 10;
    kickBall(state, p, tx, ty, 19, 6.2, { eligibleForOffside: true, targetPlayerId: crossTarget?.playerId });
    return;
  }

  // 3. PASS / THROUGH-BALL EVALUATION
  const shouldLookForPass = oppDist < 6.5 || Math.random() < 0.52;
  if (shouldLookForPass) {
    const teammates = state.players.filter(
      (t) => t.teamSide === p.teamSide && !t.sentOff && t.playerId !== p.playerId && t.slotIndex > 0
    );

    let bestTarget: PitchPlayer | null = null;
    let bestScore = -999;
    let bestLeadX = 0;
    let bestLeadY = 0;

    const hasEagleEye = pData.traits.includes('EAGLE_EYE');

    for (const tm of teammates) {
      const d = dist(p.x, p.y, tm.x, tm.y);
      if (d < 5 || d > (hasEagleEye ? 48 : 36)) continue;

      const progress = (tm.x - p.x) * dir; // positive = forward
      const lead = progress > 4 ? (hasEagleEye ? 5.5 : 3.2) * dir : 0;
      const aimX = clamp(tm.x + lead, 3, PITCH_W - 3);
      const aimY = tm.y + tm.vy * 0.25;

      const blocked = isPassLaneBlocked(state, p.x, p.y, aimX, aimY, p.teamSide);
      if (blocked && !hasEagleEye) continue;

      const tmOppDist = Math.min(
        ...state.players
          .filter((o) => o.teamSide !== p.teamSide && !o.sentOff)
          .map((o) => dist(o.x, o.y, tm.x, tm.y))
      );

      const score = progress * 1.45 * risk + tmOppDist * 2.1 - d * 0.35 + (blocked ? -18 : 6);
      if (score > bestScore) {
        bestScore = score;
        bestTarget = tm;
        bestLeadX = aimX;
        bestLeadY = aimY;
      }
    }

    if (bestTarget && bestScore > -4) {
      const passDist = dist(p.x, p.y, bestLeadX, bestLeadY);
      const passSpeed = clamp(12 + passDist * 0.42, 13, 27);
      const loft = passDist > 26 ? 5.4 : 0.4;
      const err = clamp((98 - pData.stats.passing) * 0.045, 0.3, 2.2);
      if (hasEagleEye && passDist > 22) {
        p.actionBubble = { text: 'VISÃO DE ÁGUIA 🦅', color: '#fbbf24', timer: 1.4 };
      }
      kickBall(
        state,
        p,
        bestLeadX + (Math.random() - 0.5) * err,
        bestLeadY + (Math.random() - 0.5) * err,
        passSpeed,
        loft,
        { eligibleForOffside: true, targetPlayerId: bestTarget.playerId }
      );
      return;
    }
  }

  // 4. CLEARANCE if deep in own third under heavy pressure
  const ownGoalX = getGoalX(p.teamSide, state.half, true);
  if (Math.abs(p.x - ownGoalX) < 18 && oppDist < 4.2) {
    kickBall(state, p, p.x + dir * 38, 34 + (Math.random() - 0.5) * 35, 25, 8.2, { eligibleForOffside: false });
    p.actionBubble = { text: 'AFASTA!', color: '#94a3b8', timer: 1.0 };
  }
}

function callOffside(state: LiveMatchState, gameState: GameState, offender: PitchPlayer) {
  const offClub = gameState.clubs[offender.teamSide === 'home' ? state.homeClubId : state.awayClubId];
  const defSide = offender.teamSide === 'home' ? 'away' : 'home';
  const offData = gameState.players[offender.playerId];

  if (offender.teamSide === 'home') state.stats.homeOffsides++;
  else state.stats.awayOffsides++;

  // Assistant referee raises flag!
  const lm = state.linesmen[offender.y < PITCH_H / 2 ? 0 : 1];
  lm.flagRaised = true;
  lm.flagAngle = -Math.PI / 2;
  lm.flagTimer = 2.8;

  state.mainRef.signal = 'OFFSIDE';
  state.mainRef.signalTimer = 2.4;

  state.ball.ownerId = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.z = 0;
  state.ball.x = clamp(offender.x, 4, PITCH_W - 4);
  state.ball.y = clamp(offender.y, 4, PITCH_H - 4);
  state.ball.passContext = undefined;

  state.phase = 'STOPPAGE_OFFSIDE';
  const taker = state.players.find((p) => p.teamSide === defSide && !p.sentOff && p.slotIndex === 2) ||
    state.players.find((p) => p.teamSide === defSide && !p.sentOff);

  state.setPiece = {
    x: state.ball.x,
    y: state.ball.y,
    teamSide: defSide,
    takerId: taker?.playerId || null,
    timer: 1.6,
    isDirect: false,
  };

  offender.actionBubble = { text: 'IMPEDIDO!', color: '#f59e0b', timer: 2.0 };
  addLog(
    state,
    'OFFSIDE',
    offender.teamSide,
    `IMPEDIMENTO! Bandeirinha ergue a bandeira para ${offData.name} (${offClub.shortName}).`,
    { playerId: offender.playerId, playerName: offData.name }
  );
  state.liveBanner = `IMPEDIMENTO marcado pelo assistente contra o ${offClub.name}!`;
  sound.whistle('short');

  processPendingSubstitutions(state, gameState, false);
}

function checkBoundariesAndGoals(state: LiveMatchState, gameState: GameState): boolean {
  const b = state.ball;

  // 1. SIDELINES -> THROW-IN (Lateral)
  if (b.y < 0 || b.y > PITCH_H) {
    const isTop = b.y < 0;
    const awardSide: 'home' | 'away' = b.lastTouchTeam === 'home' ? 'away' : 'home';
    const awardClub = gameState.clubs[awardSide === 'home' ? state.homeClubId : state.awayClubId];

    b.y = isTop ? 0.4 : PITCH_H - 0.4;
    b.x = clamp(b.x, 2, PITCH_W - 2);
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.z = 0;
    b.ownerId = null;
    b.passContext = undefined;

    const lm = state.linesmen[isTop ? 0 : 1];
    lm.flagRaised = true;
    lm.flagAngle = getAttackDir(awardSide, state.half) === 1 ? -0.5 : -2.6;
    lm.flagTimer = 2.0;

    const taker = state.players
      .filter((p) => p.teamSide === awardSide && !p.sentOff && p.slotIndex > 0)
      .sort((a, bPl) => dist(a.x, a.y, b.x, b.y) - dist(bPl.x, bPl.y, b.x, b.y))[0];

    state.phase = 'STOPPAGE_THROW_IN';
    state.setPiece = { x: b.x, y: b.y, teamSide: awardSide, takerId: taker?.playerId || null, timer: 1.25 };
    state.liveBanner = `Lateral para o ${awardClub.shortName}.`;

    processPendingSubstitutions(state, gameState, false);
    return true;
  }

  // 2. GOAL LINES (x < 0 or x > PITCH_W)
  if (b.x < 0 || b.x > PITCH_W) {
    const leftSide = b.x < 0;
    // Check if inside goal mouth
    const insidePosts = b.y >= GOAL_Y_MIN && b.y <= GOAL_Y_MAX;
    const nearPost =
      (Math.abs(b.y - GOAL_Y_MIN) < 0.42 || Math.abs(b.y - GOAL_Y_MAX) < 0.42) && b.z <= GOAL_HEIGHT + 0.35;
    const nearCrossbar = insidePosts && Math.abs(b.z - GOAL_HEIGHT) < 0.32;

    if (nearPost || nearCrossbar) {
      // NA TRAVE!
      b.x = leftSide ? 0.6 : PITCH_W - 0.6;
      b.vx = -b.vx * 0.55;
      b.vy += (Math.random() - 0.5) * 6;
      b.vz = 3.5;
      b.isPowerShot = false;
      state.liveBanner = 'NO TRAVESSÃO!! A bola explode na trave!';
      sound.postHit();
      return false;
    }

    if (insidePosts && b.z <= GOAL_HEIGHT) {
      // --- GOAL SCORED! ---
      const defendingSide: 'home' | 'away' = getGoalX('home', state.half, true) === (leftSide ? 0 : PITCH_W) ? 'home' : 'away';
      const scoringSide: 'home' | 'away' = defendingSide === 'home' ? 'away' : 'home';
      const scoringClub = gameState.clubs[scoringSide === 'home' ? state.homeClubId : state.awayClubId];

      if (scoringSide === 'home') state.homeGoals++;
      else state.awayGoals++;

      const isOwnGoal = b.lastTouchTeam === defendingSide;
      const scorerPitch =
        state.players.find((p) => p.playerId === b.lastTouchPlayerId) ||
        state.players.find((p) => p.teamSide === scoringSide && p.slotIndex === 10);
      const scorerData = scorerPitch ? gameState.players[scorerPitch.playerId] : null;

      // Credit Assist if previous touch was a teammate of scorer!
      const assisterPitch =
        !isOwnGoal &&
        b.previousTouchTeam === scoringSide &&
        b.previousTouchPlayerId &&
        b.previousTouchPlayerId !== scorerPitch?.playerId
          ? state.players.find((p) => p.playerId === b.previousTouchPlayerId)
          : undefined;
      const assisterData = assisterPitch ? gameState.players[assisterPitch.playerId] : null;

      if (scorerPitch && !isOwnGoal) {
        scorerPitch.goals++;
        scorerPitch.matchRating = Math.min(10.0, scorerPitch.matchRating + 1.15);
        scorerPitch.actionBubble = { text: 'GOOOOL!! ⚽', color: '#facc15', timer: 3.0 };
      }
      if (assisterPitch && assisterData) {
        assisterPitch.assists++;
        assisterPitch.matchRating = Math.min(10.0, assisterPitch.matchRating + 0.65);
      }

      // Conceding penalty for opposing GK & Defenders
      state.players.forEach((defPl) => {
        if (defPl.teamSide === defendingSide && !defPl.sentOff) {
          const dData = gameState.players[defPl.playerId];
          if (dData && (dData.position === 'GK' || dData.position === 'DEF')) {
            defPl.matchRating = Math.max(4.0, defPl.matchRating - (dData.position === 'GK' ? 0.32 : 0.2));
          }
        }
      });

      state.netRipple = { side: leftSide ? 'left' : 'right', intensity: 1.0 };
      state.mainRef.signal = 'GOAL';
      state.mainRef.signalTimer = 3.2;
      state.stoppageSecondsAdded += 35;

      b.x = leftSide ? -1.4 : PITCH_W + 1.4;
      b.vx *= 0.15;
      b.vy *= 0.15;
      b.ownerId = null;
      b.isPowerShot = false;
      b.passContext = undefined;

      state.phase = 'GOAL_CELEBRATION';
      state.setPiece = { x: 52.5, y: 34, teamSide: defendingSide, takerId: null, timer: 2.7 };

      const desc = isOwnGoal
        ? `GOL CONTRA! ${scorerData?.name || 'Defensor'} desvia para a própria rede! Gol do ${scoringClub.name}!`
        : `GOOOOOL DO ${scoringClub.name.toUpperCase()}!! ${scorerData?.name || 'Atacante'} balança as redes${assisterData ? ` (assistência de ${assisterData.name})` : ''}! (${state.homeGoals} x ${state.awayGoals})`;

      addLog(state, isOwnGoal ? 'OWN_GOAL' : 'GOAL', scoringSide, desc, {
        playerId: scorerData?.id,
        playerName: scorerData?.name,
        assistPlayerId: assisterData?.id,
        assistPlayerName: assisterData?.name,
      });
      state.liveBanner = desc;

      if (scorerData) {
        triggerCutIn(
          state,
          isOwnGoal ? 'GOL CONTRA!' : 'GOOOOOL!!',
          `${scoringClub.name} • ${state.homeGoals} - ${state.awayGoals}`,
          '#facc15',
          scorerData,
          scoringClub,
          2.8
        );
      }

      sound.whistle('short');
      sound.goalRoar();
      return true;
    }

    // Outside goal -> CORNER KICK or GOAL KICK
    const defendingSide: 'home' | 'away' = getGoalX('home', state.half, true) === (leftSide ? 0 : PITCH_W) ? 'home' : 'away';
    const attackingSide: 'home' | 'away' = defendingSide === 'home' ? 'away' : 'home';

    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.z = 0;
    b.ownerId = null;
    b.passContext = undefined;

    if (b.lastTouchTeam === defendingSide) {
      // CORNER KICK (Escanteio)
      if (attackingSide === 'home') state.stats.homeCorners++;
      else state.stats.awayCorners++;
      const cx = leftSide ? 0.8 : PITCH_W - 0.8;
      const cy = b.y < PITCH_H / 2 ? 0.8 : PITCH_H - 0.8;
      b.x = cx;
      b.y = cy;

      const taker = state.players
        .filter((p) => p.teamSide === attackingSide && !p.sentOff && p.slotIndex > 0)
        .sort((a, bp) => gameState.players[bp.playerId].stats.passing - gameState.players[a.playerId].stats.passing)[0];

      state.phase = 'STOPPAGE_CORNER';
      state.setPiece = { x: cx, y: cy, teamSide: attackingSide, takerId: taker?.playerId || null, timer: 1.75 };
      const attClub = gameState.clubs[attackingSide === 'home' ? state.homeClubId : state.awayClubId];
      state.liveBanner = `Escanteio para o ${attClub.name}! Jogadores sobem na área!`;
    } else {
      // GOAL KICK (Tiro de Meta)
      const gx = leftSide ? 5.5 : PITCH_W - 5.5;
      const gy = b.y < PITCH_H / 2 ? 28 : 40;
      b.x = gx;
      b.y = gy;
      const gk = state.players.find((p) => p.teamSide === defendingSide && p.slotIndex === 0);
      state.phase = 'STOPPAGE_GOAL_KICK';
      state.setPiece = { x: gx, y: gy, teamSide: defendingSide, takerId: gk?.playerId || null, timer: 1.45 };
      const defClub = gameState.clubs[defendingSide === 'home' ? state.homeClubId : state.awayClubId];
      state.liveBanner = `Tiro de meta para o ${defClub.shortName}.`;
    }

    processPendingSubstitutions(state, gameState, false);
    return true;
  }

  return false;
}

function handleSetPiecePhase(state: LiveMatchState, gameState: GameState, dt: number, rawDt: number) {
  const sp = state.setPiece;
  if (!sp) {
    state.phase = 'LIVE';
    return;
  }

  sp.timer -= rawDt;
  const taker =
    state.players.find((p) => p.playerId === sp.takerId && !p.sentOff) ||
    state.players.find((p) => p.teamSide === sp.teamSide && !p.sentOff && p.slotIndex > 0);

  // Move taker to ball & position other players appropriately for the set piece
  const goalX = getGoalX(sp.teamSide, state.half, false);
  const dir = getAttackDir(sp.teamSide, state.half);

  state.players.forEach((p) => {
    if (p.sentOff) return;
    let tx = p.x;
    let ty = p.y;

    if (taker && p.playerId === taker.playerId) {
      tx = sp.x - dir * 1.1;
      ty = sp.y;
    } else if (state.phase === 'STOPPAGE_PENALTY') {
      if (p.slotIndex === 0 && p.teamSide !== sp.teamSide) {
        tx = goalX === PITCH_W ? PITCH_W - 1.2 : 1.2;
        ty = 34;
      } else if (p.slotIndex > 0) {
        // Everyone outside the penalty box!
        tx = goalX === PITCH_W ? PITCH_W - 18.5 : 18.5;
        ty = 20 + (p.slotIndex % 7) * 4.5;
      }
    } else if (state.phase === 'STOPPAGE_CORNER') {
      if (p.slotIndex > 0) {
        const inBoxX = goalX === PITCH_W ? PITCH_W - 9 - (p.slotIndex % 3) * 3 : 9 + (p.slotIndex % 3) * 3;
        if (p.slotIndex >= 6 || (p.teamSide !== sp.teamSide && p.slotIndex <= 5)) {
          tx = inBoxX;
          ty = 24 + (p.slotIndex % 5) * 5;
        }
      }
    } else if (state.phase === 'STOPPAGE_FREE_KICK') {
      // Defending wall 9.15m between ball and goal
      if (p.teamSide !== sp.teamSide && p.slotIndex >= 6 && p.slotIndex <= 8) {
        const ang = Math.atan2(34 - sp.y, goalX - sp.x);
        const wallOffset = (p.slotIndex - 7) * 1.4;
        tx = clamp(sp.x + Math.cos(ang) * 9.2 - Math.sin(ang) * wallOffset, 2, PITCH_W - 2);
        ty = clamp(sp.y + Math.sin(ang) * 9.2 + Math.cos(ang) * wallOffset, 2, PITCH_H - 2);
      }
    }

    const d = dist(p.x, p.y, tx, ty);
    if (d > 0.3) {
      p.x += ((tx - p.x) / d) * Math.min(d, 7.5 * dt);
      p.y += ((ty - p.y) / d) * Math.min(d, 7.5 * dt);
      p.facing = Math.atan2(ty - p.y, tx - p.x);
      p.animPhase += dt * 6;
    } else {
      p.facing = Math.atan2(sp.y - p.y, sp.x - p.x);
    }
  });

  if (sp.timer > 0) return;

  // Execute set piece!
  if (!taker) {
    state.phase = 'LIVE';
    state.setPiece = null;
    return;
  }

  const takerData = gameState.players[taker.playerId];
  state.ball.x = sp.x;
  state.ball.y = sp.y;
  state.ball.z = 0;

  if (state.phase === 'PRE_KICKOFF') {
    const mate = state.players.find((p) => p.teamSide === sp.teamSide && !p.sentOff && p.playerId !== taker.playerId && p.slotIndex > 0);
    kickBall(state, taker, mate ? mate.x : 52.5 - dir * 10, mate ? mate.y : 34, 14, 0.2, { eligibleForOffside: false });
    sound.whistle('short');
  } else if (state.phase === 'STOPPAGE_PENALTY') {
    // Penalty Kick!
    const aimCorner = Math.random() > 0.5 ? GOAL_Y_MIN + 0.75 : GOAL_Y_MAX - 0.75;
    const missChance = clamp((95 - takerData.stats.shooting) * 0.004, 0.03, 0.16);
    const aimY = Math.random() < missChance ? aimCorner + (aimCorner < 34 ? -1.4 : 1.4) : aimCorner;
    const speed = 29 + (takerData.stats.shooting / 99) * 7;
    if (sp.teamSide === 'home') {
      state.stats.homeShots++;
      state.stats.homeShotsOnTarget++;
    } else {
      state.stats.awayShots++;
      state.stats.awayShotsOnTarget++;
    }
    kickBall(state, taker, goalX + dir * 2, aimY, speed, 2.2, { isShot: true, isPower: true });
    sound.whistle('short');
  } else if (state.phase === 'STOPPAGE_CORNER') {
    // Whip corner into penalty box (No offside directly from corner!)
    const targetX = goalX === PITCH_W ? PITCH_W - 8.5 : 8.5;
    const targetY = 30 + Math.random() * 8;
    kickBall(state, taker, targetX, targetY, 21, 7.2, { eligibleForOffside: false });
  } else if (state.phase === 'STOPPAGE_THROW_IN') {
    // Throw-in to closest teammate (No offside directly from throw-in!)
    const mate = state.players
      .filter((p) => p.teamSide === sp.teamSide && !p.sentOff && p.playerId !== taker.playerId && p.slotIndex > 0)
      .sort((a, b) => dist(a.x, a.y, sp.x, sp.y) - dist(b.x, b.y, sp.x, sp.y))[0];
    kickBall(state, taker, mate ? mate.x : 52.5, mate ? mate.y : 34, 14, 2.5, { eligibleForOffside: false });
  } else if (state.phase === 'STOPPAGE_GOAL_KICK') {
    // Goal kick (No offside directly from goal kick!)
    kickBall(state, taker, 52.5 + dir * 10, 20 + Math.random() * 28, 25, 8.0, { eligibleForOffside: false });
  } else {
    // Free Kick or Offside Indirect Free Kick
    const dGoal = dist(sp.x, sp.y, goalX, 34);
    if (sp.isDirect && dGoal < 30 && Math.random() < (takerData.traits.includes('FREE_KICK_MASTER') ? 0.85 : 0.62)) {
      const aimY = (Math.random() > 0.5 ? GOAL_Y_MIN + 0.8 : GOAL_Y_MAX - 0.8) + (Math.random() - 0.5) * 2.2;
      if (sp.teamSide === 'home') state.stats.homeShots++;
      else state.stats.awayShots++;
      if (aimY >= GOAL_Y_MIN && aimY <= GOAL_Y_MAX) {
        if (sp.teamSide === 'home') state.stats.homeShotsOnTarget++;
        else state.stats.awayShotsOnTarget++;
      }
      kickBall(state, taker, goalX + dir * 2, aimY, 28, 4.8, {
        isShot: true,
        isPower: takerData.traits.includes('FREE_KICK_MASTER'),
      });
    } else {
      const mate = state.players
        .filter((p) => p.teamSide === sp.teamSide && !p.sentOff && p.playerId !== taker.playerId && p.slotIndex > 0)
        .sort((a, b) => Math.abs(goalX - a.x) - Math.abs(goalX - b.x))[0];
      kickBall(state, taker, mate ? mate.x : 52.5, mate ? mate.y : 34, 19, 3.2, { eligibleForOffside: true });
    }
    sound.whistle('short');
  }

  state.phase = 'LIVE';
  state.setPiece = null;
}

function updateOfficials(state: LiveMatchState, dt: number) {
  // Main referee glides smoothly along diagonal patrol (~12m away from ball)
  const ref = state.mainRef;
  const targetX = clamp(state.ball.x - 7, 10, PITCH_W - 10);
  const targetY = clamp(state.ball.y + (state.ball.y > 34 ? -11 : 11), 8, PITCH_H - 8);
  const blend = 1 - Math.exp(-3.8 * dt);
  const moveX = (targetX - ref.x) * blend;
  const moveY = (targetY - ref.y) * blend;
  ref.x += moveX;
  ref.y += moveY;
  ref.animPhase += Math.hypot(moveX, moveY) * 1.5;
  ref.facing = lerpAngle(ref.facing, Math.atan2(state.ball.y - ref.y, state.ball.x - ref.x), 1 - Math.exp(-9 * dt));

  // Two Assistant Referees (Bandeirinhas) smoothly track offside lines
  const rightOffLine = computeOffsideLine(state, getAttackDir('home', state.half) === 1 ? 'home' : 'away');
  const leftOffLine = computeOffsideLine(state, getAttackDir('home', state.half) === -1 ? 'home' : 'away');

  const lmBlend = 1 - Math.exp(-5.0 * dt);
  const lmTop = state.linesmen[0];
  const topTargetX = clamp(rightOffLine, 52.5, PITCH_W - 2);
  const dTop = (topTargetX - lmTop.x) * lmBlend;
  lmTop.x += dTop;
  lmTop.animPhase += Math.abs(dTop) * 1.8;

  const lmBot = state.linesmen[1];
  const botTargetX = clamp(leftOffLine, 2, 52.5);
  const dBot = (botTargetX - lmBot.x) * lmBlend;
  lmBot.x += dBot;
  lmBot.animPhase += Math.abs(dBot) * 1.8;
}
