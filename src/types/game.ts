export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type SpecificRole = 'GOL' | 'ZAG' | 'LAT' | 'VOL' | 'MEI' | 'PON' | 'ATA';

export type FormationId = '4-4-2' | '4-3-3' | '3-5-2' | '4-2-3-1' | '5-3-2' | '4-1-4-1';

export type Mentality = 'ULTRA_DEF' | 'DEF' | 'BALANCED' | 'OFF' | 'ALL_OUT';

export type PressingStyle = 'LOW' | 'MEDIUM' | 'HIGH';

export type HairStyle =
  | 'spiky'
  | 'swept'
  | 'long_flowing'
  | 'mohawk'
  | 'buzz'
  | 'afro'
  | 'undercut'
  | 'side_part'
  | 'wild_mane'
  | 'bob'
  | 'ponytail'
  | 'dreadlocks'
  | 'pompadour'
  | 'curtain'
  | 'messy_shonen'
  | 'twin_spike'
  | 'slick_back'
  | 'flat_top';

export type EyeStyle = 'fierce' | 'calm' | 'sparkle' | 'narrow' | 'wide' | 'determined' | 'stoic';

export type FacialExpression = 'determined' | 'smirk' | 'fierce' | 'calm' | 'happy' | 'intense';

export type AnimeAccessory =
  | 'none'
  | 'headband'
  | 'bandana'
  | 'goggles'
  | 'scar_cheek'
  | 'scar_eye'
  | 'nose_bandage'
  | 'glasses'
  | 'earring';

export interface AnimeAppearance {
  hairStyle: HairStyle;
  hairColor: string;
  hairHighlight: string;
  skinTone: string;
  eyeStyle: EyeStyle;
  eyeColor: string;
  eyeColorRight?: string;
  expression: FacialExpression;
  accessory: AnimeAccessory;
  accessoryColor: string;
  auraColor?: string;
}

export type PlayerTrait =
  | 'METEOR_SHOT'
  | 'IRON_WALL'
  | 'EAGLE_EYE'
  | 'LIGHTNING_DRIBBLE'
  | 'CAT_REFLEX'
  | 'ENGINE'
  | 'FREE_KICK_MASTER'
  | 'CAPTAIN_SPIRIT'
  | 'CLINICAL_FINISHER'
  | 'SLIDE_REAPER';

export type PlayerRarity = 'COMMON' | 'RARE' | 'ELITE' | 'LEGEND';

export interface PlayerStats {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  goalkeeping: number;
}

export interface PlayerEvolutionEntry {
  round: number;
  matchRating: number;
  overallBefore: number;
  overallAfter: number;
  changes: Partial<Record<keyof PlayerStats, number>>;
  summary: string;
}

export interface LastRoundEvolutionReport {
  round: number;
  opponentName: string;
  scoreLabel: string;
  entries: {
    playerId: string;
    playerName: string;
    role: SpecificRole;
    matchRating: number;
    overallBefore: number;
    overallAfter: number;
    changes: Partial<Record<keyof PlayerStats, number>>;
    summary: string;
    awakened?: boolean;
  }[];
}

export interface Player {
  id: string;
  name: string;
  nickname?: string;
  age: number;
  nationality: string;
  position: Position;
  role: SpecificRole;
  shirtNumber: number;
  overall: number;
  potential: number;
  rarity: PlayerRarity;
  stats: PlayerStats;
  stamina: number; // 0-100 match readiness
  morale: number; // 0-100
  form: number; // 0-100
  formTrend?: 'UP' | 'DOWN' | 'STABLE';
  lastMatchRating?: number;
  lastStatDeltas?: Partial<Record<keyof PlayerStats | 'overall', number>>;
  evolutionHistory?: PlayerEvolutionEntry[];
  value: number; // Cr$
  wage: number; // Cr$ per round
  contractSeasons: number;
  yellowCardsSeason: number;
  suspendedMatches: number;
  injuredMatches: number;
  goalsSeason: number;
  assistsSeason: number;
  matchesPlayed: number;
  ratingSum: number;
  traits: PlayerTrait[];
  bio: string;
  appearance: AnimeAppearance;
  clubId: string | null;
  isStarter: boolean;
  isIconic?: boolean;
}

export interface Coach {
  id: string;
  name: string;
  nickname: string;
  nationality: string;
  age: number;
  preferredFormation: FormationId;
  preferredMentality: Mentality;
  tacticalSkill: number;
  bio: string;
  appearance: AnimeAppearance;
}

export interface Referee {
  id: string;
  name: string;
  nickname: string;
  nationality: string;
  age: number;
  strictness: number; // 30-95 (cards)
  foulTolerance: number; // 25-90 (higher = lets more play go)
  offsideAccuracy: number; // 82-99
  bio: string;
  appearance: AnimeAppearance;
}

export type JerseyPattern = 'stripes' | 'hoops' | 'solid' | 'sash' | 'half';
export type BadgeShape = 'shield' | 'crest' | 'circle' | 'diamond';

export interface SponsorContract {
  id: string;
  name: string;
  tagline: string;
  perRoundIncome: number;
  winBonus: number;
  goalBonus: number;
  roundsLeft: number;
}

export interface FinanceRecord {
  id: string;
  round: number;
  label: string;
  amount: number;
  type: 'income' | 'expense';
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  city: string;
  division: 1 | 2;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  pattern: JerseyPattern;
  badgeShape: BadgeShape;
  budget: number; // Cr$
  stadiumName: string;
  stadiumCapacity: number;
  ticketPrice: number; // Cr$
  facilities: {
    stadiumLevel: number; // 1-5
    trainingLevel: number; // 1-5
    medicalLevel: number; // 1-5
    youthLevel: number; // 1-5
  };
  sponsor: SponsorContract;
  formation: FormationId;
  mentality: Mentality;
  pressing: PressingStyle;
  coach: Coach;
  boardConfidence: number; // 0-100
  reputation: number; // 1-100
  financeHistory: FinanceRecord[];
  loanDebt: number;
}

export type MatchEventType =
  | 'KICKOFF'
  | 'GOAL'
  | 'PENALTY_GOAL'
  | 'OWN_GOAL'
  | 'YELLOW_CARD'
  | 'RED_CARD'
  | 'FOUL'
  | 'OFFSIDE'
  | 'PENALTY_AWARDED'
  | 'SAVE'
  | 'SUB'
  | 'INJURY'
  | 'ADVANTAGE'
  | 'HALFTIME'
  | 'FULLTIME';

export interface MatchEventLog {
  id: string;
  minute: number;
  stoppageMinute?: number;
  type: MatchEventType;
  teamSide: 'home' | 'away' | 'neutral';
  playerId?: string;
  playerName?: string;
  assistPlayerId?: string;
  assistPlayerName?: string;
  description: string;
}

export interface Fixture {
  id: string;
  round: number;
  division: 1 | 2;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  refereeId: string;
  events: MatchEventLog[];
  attendance: number;
}

export interface StandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface TransferOffer {
  id: string;
  playerId: string;
  fromClubId: string;
  toClubId: string;
  amount: number;
  round: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

export interface SeasonHistoryEntry {
  season: number;
  serieAChampionId: string;
  serieBChampionId: string;
  topScorerName: string;
  topScorerGoals: number;
  userClubId: string;
  userDivision: 1 | 2;
  userPosition: number;
}

export interface GameState {
  saveVersion: number;
  managerName: string;
  userClubId: string;
  season: number;
  currentRound: number;
  totalRounds: number;
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  referees: Referee[];
  fixtures: Fixture[];
  incomingOffers: TransferOffer[];
  newsFeed: { id: string; round: number; title: string; body: string; category: 'match' | 'transfer' | 'finance' | 'league' }[];
  history: SeasonHistoryEntry[];
  lastEvolutionReport?: LastRoundEvolutionReport | null;
  soundEnabled: boolean;
}

// --- LIVE MATCH ENGINE TYPES ---

export type MatchPhase =
  | 'PRE_KICKOFF'
  | 'LIVE'
  | 'STOPPAGE_THROW_IN'
  | 'STOPPAGE_CORNER'
  | 'STOPPAGE_GOAL_KICK'
  | 'STOPPAGE_FREE_KICK'
  | 'STOPPAGE_PENALTY'
  | 'STOPPAGE_OFFSIDE'
  | 'GOAL_CELEBRATION'
  | 'HALFTIME'
  | 'FULLTIME';

export interface PendingSubRequest {
  id: string;
  teamSide: 'home' | 'away';
  outPlayerId: string;
  inPlayerId: string;
  outPlayerName: string;
  inPlayerName: string;
  outShirt: number;
  inShirt: number;
  requestedMinute: number;
  status: 'WAITING_STOPPAGE' | 'AUTHORIZED' | 'COMPLETED' | 'CANCELLED';
}

export interface AnimeCutIn {
  id: string;
  title: string;
  subtitle: string;
  accentColor: string;
  playerName: string;
  appearance: AnimeAppearance;
  primaryColor: string;
  secondaryColor: string;
  timer: number;
  maxTimer: number;
}

export interface PitchPlayer {
  playerId: string;
  teamSide: 'home' | 'away';
  slotIndex: number; // 0 = GK, 1..10 outfield
  x: number; // 0..105 meters
  y: number; // 0..68 meters
  vx: number;
  vy: number;
  facing: number; // radians
  stamina: number; // 0..100 live match stamina
  yellowCards: number;
  sentOff: boolean;
  injured: boolean;
  animPhase: number;
  kickCooldown: number;
  tackleCooldown: number;
  stunTimer: number;
  actionBubble?: { text: string; color: string; timer: number };
  matchRating: number;
  goals: number;
  assists: number;
  shots: number;
  passesCompleted: number;
  tacklesWon: number;
  saves: number;
  isPowerMove?: boolean;
  powerMoveTimer?: number;
}

export interface PitchReferee {
  x: number;
  y: number;
  facing: number;
  animPhase: number;
  signal: 'NONE' | 'WHISTLE' | 'YELLOW' | 'RED' | 'ADVANTAGE' | 'PENALTY' | 'GOAL' | 'SUB_OK' | 'OFFSIDE';
  signalTimer: number;
}

export interface AssistantReferee {
  side: 'top' | 'bottom';
  x: number;
  y: number;
  flagRaised: boolean;
  flagAngle: number;
  flagTimer: number;
  animPhase: number;
}

export interface MatchBall {
  x: number;
  y: number;
  z: number; // height in meters
  vx: number;
  vy: number;
  vz: number;
  ownerId: string | null;
  lastTouchPlayerId: string | null;
  lastTouchTeam: 'home' | 'away' | null;
  previousTouchPlayerId?: string | null;
  previousTouchTeam?: 'home' | 'away' | null;
  isPowerShot: boolean;
  trail: { x: number; y: number; z: number; alpha: number; color: string }[];
  passContext?: {
    passerId: string;
    passerTeam: 'home' | 'away';
    targetId: string | null;
    offsideLineAtKick: number;
    eligibleForOffside: boolean;
    suspectPlayerIds: string[];
  };
}

export interface MatchStats {
  homePossessionTicks: number;
  awayPossessionTicks: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homeFouls: number;
  awayFouls: number;
  homeCorners: number;
  awayCorners: number;
  homeOffsides: number;
  awayOffsides: number;
  homeYellows: number;
  awayYellows: number;
  homeReds: number;
  awayReds: number;
}

export interface LiveMatchState {
  fixtureId: string;
  homeClubId: string;
  awayClubId: string;
  userSide: 'home' | 'away';
  referee: Referee;
  phase: MatchPhase;
  half: 1 | 2;
  elapsedSeconds: number; // football clock in virtual seconds (0..2700 per half, plus stoppage)
  stoppageSecondsAdded: number;
  homeGoals: number;
  awayGoals: number;
  players: PitchPlayer[];
  homeBench: string[]; // playerIds available to come on
  awayBench: string[];
  homeSubsUsed: number;
  awaySubsUsed: number;
  homeSubWindowsUsed: number;
  awaySubWindowsUsed: number;
  pendingSubs: PendingSubRequest[];
  fourthOfficialBoard: { outShirt: number; inShirt: number; teamColor: string; timer: number } | null;
  ball: MatchBall;
  mainRef: PitchReferee;
  linesmen: [AssistantReferee, AssistantReferee];
  setPiece: {
    x: number;
    y: number;
    teamSide: 'home' | 'away';
    takerId: string | null;
    timer: number;
    isDirect?: boolean;
  } | null;
  advantage: {
    teamSide: 'home' | 'away';
    foulX: number;
    foulY: number;
    foulerId: string;
    severity: number;
    timer: number;
  } | null;
  homeFormation: FormationId;
  awayFormation: FormationId;
  homeMentality: Mentality;
  awayMentality: Mentality;
  homePressing: PressingStyle;
  awayPressing: PressingStyle;
  pendingTacticalOrder: {
    teamSide: 'home' | 'away';
    formation?: FormationId;
    mentality?: Mentality;
    pressing?: PressingStyle;
    delayTimer: number;
  } | null;
  shoutCooldown: number;
  shoutBoostTimer: number;
  commentary: MatchEventLog[];
  liveBanner: string;
  activeCutIn: AnimeCutIn | null;
  netRipple: { side: 'left' | 'right'; intensity: number } | null;
  stats: MatchStats;
  otherMatchesLive: {
    fixtureId: string;
    homeShort: string;
    awayShort: string;
    homeColor: string;
    awayColor: string;
    homeGoals: number;
    awayGoals: number;
    minute: number;
    scheduleEvents: { minute: number; side: 'home' | 'away' }[];
  }[];
  speedMultiplier: number; // 1, 1.5, 2, 3
  paused: boolean;
  aiNextDecisionMinute: number;
  decisionCooldowns: Record<string, number>;
}
