import { FormationId, Mentality, PlayerTrait, Position, PressingStyle, SponsorContract } from '../types/game';

export const CURRENCY_NAME = 'Craques';
export const CURRENCY_SYMBOL = 'Cr$';
export const GAME_TITLE = 'LIGA ESTRELA';
export const GAME_SUBTITLE = 'Anime Foot Manager';

export function formatMoney(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${CURRENCY_SYMBOL} ${(abs / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${CURRENCY_SYMBOL} ${Math.round(abs / 1_000).toLocaleString('pt-BR')} mil`;
  }
  return `${sign}${CURRENCY_SYMBOL} ${Math.round(abs).toLocaleString('pt-BR')}`;
}

export function formatMoneyExact(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}${CURRENCY_SYMBOL} ${Math.abs(Math.round(amount)).toLocaleString('pt-BR')}`;
}

export const TRAIT_INFO: Record<
  PlayerTrait,
  { name: string; short: string; description: string; color: string; icon: string }
> = {
  METEOR_SHOT: {
    name: 'Chute Meteoro',
    short: 'Meteoro',
    description: 'Disparos de longa distância com potência flamejante e precisão letal.',
    color: '#ff4d4d',
    icon: '🔥',
  },
  IRON_WALL: {
    name: 'Muralha de Aço',
    short: 'Muralha',
    description: 'Domínio aéreo e bloqueios impenetráveis na grande área.',
    color: '#60a5fa',
    icon: '🛡️',
  },
  EAGLE_EYE: {
    name: 'Visão de Águia',
    short: 'Águia',
    description: 'Enxerga passes em profundidade impossíveis que rasgam a defesa.',
    color: '#fbbf24',
    icon: '🦅',
  },
  LIGHTNING_DRIBBLE: {
    name: 'Drible Relâmpago',
    short: 'Relâmpago',
    description: 'Aceleração explosiva e cortes secos que deixam marcadores para trás.',
    color: '#38bdf8',
    icon: '⚡',
  },
  CAT_REFLEX: {
    name: 'Reflexo Felino',
    short: 'Felino',
    description: 'Saltos impossíveis e defesas à queima-roupa de puro instinto.',
    color: '#34d399',
    icon: '🐆',
  },
  ENGINE: {
    name: 'Motorzinho Incansável',
    short: 'Motor',
    description: 'Perde 35% menos energia durante a partida, correndo até os acréscimos.',
    color: '#a3e635',
    icon: '⚙️',
  },
  FREE_KICK_MASTER: {
    name: 'Mestre da Bola Parada',
    short: 'Bola Parada',
    description: 'Curva venenosa em faltas diretas, escanteios e pênaltis.',
    color: '#c084fc',
    icon: '🎯',
  },
  CAPTAIN_SPIRIT: {
    name: 'Espírito de Capitão',
    short: 'Capitão',
    description: 'Eleva a moral e a reação dos companheiros em momentos decisivos.',
    color: '#f59e0b',
    icon: '👑',
  },
  CLINICAL_FINISHER: {
    name: 'Matador Frio',
    short: 'Matador',
    description: 'Gelado cara a cara com o goleiro; quase nunca desperdiça chances claras.',
    color: '#f43f5e',
    icon: '❄️',
  },
  SLIDE_REAPER: {
    name: 'Ceifador Limpo',
    short: 'Desarme',
    description: 'Carrinhos cirúrgicos com alta taxa de recuperação sem cometer falta.',
    color: '#2dd4bf',
    icon: '⚔️',
  },
};

export interface FormationSlot {
  label: string;
  position: Position;
  // Normalized coordinates for home attacking left -> right (x: 0..105, y: 0..68)
  baseX: number;
  baseY: number;
}

export const FORMATIONS: Record<FormationId, { name: string; description: string; slots: FormationSlot[] }> = {
  '4-4-2': {
    name: '4-4-2 Clássico',
    description: 'Equilíbrio tradicional com duas linhas de quatro e dupla de ataque letal.',
    slots: [
      { label: 'GOL', position: 'GK', baseX: 6, baseY: 34 },
      { label: 'LD', position: 'DEF', baseX: 24, baseY: 58 },
      { label: 'ZAG', position: 'DEF', baseX: 20, baseY: 42 },
      { label: 'ZAG', position: 'DEF', baseX: 20, baseY: 26 },
      { label: 'LE', position: 'DEF', baseX: 24, baseY: 10 },
      { label: 'MD', position: 'MID', baseX: 46, baseY: 58 },
      { label: 'MC', position: 'MID', baseX: 43, baseY: 41 },
      { label: 'MC', position: 'MID', baseX: 43, baseY: 27 },
      { label: 'ME', position: 'MID', baseX: 46, baseY: 10 },
      { label: 'ATA', position: 'FWD', baseX: 69, baseY: 42 },
      { label: 'ATA', position: 'FWD', baseX: 69, baseY: 26 },
    ],
  },
  '4-3-3': {
    name: '4-3-3 Ofensivo',
    description: 'Tridente ofensivo agressivo com pontas rápidos abrindo a defesa.',
    slots: [
      { label: 'GOL', position: 'GK', baseX: 6, baseY: 34 },
      { label: 'LD', position: 'DEF', baseX: 25, baseY: 58 },
      { label: 'ZAG', position: 'DEF', baseX: 20, baseY: 42 },
      { label: 'ZAG', position: 'DEF', baseX: 20, baseY: 26 },
      { label: 'LE', position: 'DEF', baseX: 25, baseY: 10 },
      { label: 'VOL', position: 'MID', baseX: 39, baseY: 34 },
      { label: 'MC', position: 'MID', baseX: 49, baseY: 48 },
      { label: 'MC', position: 'MID', baseX: 49, baseY: 20 },
      { label: 'PD', position: 'FWD', baseX: 68, baseY: 56 },
      { label: 'CA', position: 'FWD', baseX: 73, baseY: 34 },
      { label: 'PE', position: 'FWD', baseX: 68, baseY: 12 },
    ],
  },
  '3-5-2': {
    name: '3-5-2 Brasileiro',
    description: 'Domínio absoluto no meio-campo com alas incisivos e três zagueiros.',
    slots: [
      { label: 'GOL', position: 'GK', baseX: 6, baseY: 34 },
      { label: 'ZAG', position: 'DEF', baseX: 21, baseY: 50 },
      { label: 'ZAG', position: 'DEF', baseX: 18, baseY: 34 },
      { label: 'ZAG', position: 'DEF', baseX: 21, baseY: 18 },
      { label: 'ALD', position: 'MID', baseX: 45, baseY: 60 },
      { label: 'VOL', position: 'MID', baseX: 38, baseY: 42 },
      { label: 'VOL', position: 'MID', baseX: 38, baseY: 26 },
      { label: 'MEI', position: 'MID', baseX: 54, baseY: 34 },
      { label: 'ALE', position: 'MID', baseX: 45, baseY: 8 },
      { label: 'ATA', position: 'FWD', baseX: 71, baseY: 43 },
      { label: 'ATA', position: 'FWD', baseX: 71, baseY: 25 },
    ],
  },
  '4-2-3-1': {
    name: '4-2-3-1 Moderno',
    description: 'Dois volantes protetores e uma linha de três criadores atrás do centroavante.',
    slots: [
      { label: 'GOL', position: 'GK', baseX: 6, baseY: 34 },
      { label: 'LD', position: 'DEF', baseX: 24, baseY: 58 },
      { label: 'ZAG', position: 'DEF', baseX: 20, baseY: 42 },
      { label: 'ZAG', position: 'DEF', baseX: 20, baseY: 26 },
      { label: 'LE', position: 'DEF', baseX: 24, baseY: 10 },
      { label: 'VOL', position: 'MID', baseX: 37, baseY: 43 },
      { label: 'VOL', position: 'MID', baseX: 37, baseY: 25 },
      { label: 'MD', position: 'MID', baseX: 56, baseY: 55 },
      { label: 'MEI', position: 'MID', baseX: 56, baseY: 34 },
      { label: 'ME', position: 'MID', baseX: 56, baseY: 13 },
      { label: 'CA', position: 'FWD', baseX: 73, baseY: 34 },
    ],
  },
  '5-3-2': {
    name: '5-3-2 Retranca Rápida',
    description: 'Fortaleza defensiva armada para contra-ataques fulminantes.',
    slots: [
      { label: 'GOL', position: 'GK', baseX: 6, baseY: 34 },
      { label: 'LD', position: 'DEF', baseX: 25, baseY: 60 },
      { label: 'ZAG', position: 'DEF', baseX: 19, baseY: 47 },
      { label: 'ZAG', position: 'DEF', baseX: 17, baseY: 34 },
      { label: 'ZAG', position: 'DEF', baseX: 19, baseY: 21 },
      { label: 'LE', position: 'DEF', baseX: 25, baseY: 8 },
      { label: 'MC', position: 'MID', baseX: 43, baseY: 48 },
      { label: 'VOL', position: 'MID', baseX: 38, baseY: 34 },
      { label: 'MC', position: 'MID', baseX: 43, baseY: 20 },
      { label: 'ATA', position: 'FWD', baseX: 68, baseY: 43 },
      { label: 'ATA', position: 'FWD', baseX: 68, baseY: 25 },
    ],
  },
  '4-1-4-1': {
    name: '4-1-4-1 Compacto',
    description: 'Pressão no meio-campo com um cabeça de área controlando o ritmo.',
    slots: [
      { label: 'GOL', position: 'GK', baseX: 6, baseY: 34 },
      { label: 'LD', position: 'DEF', baseX: 24, baseY: 58 },
      { label: 'ZAG', position: 'DEF', baseX: 20, baseY: 42 },
      { label: 'ZAG', position: 'DEF', baseX: 20, baseY: 26 },
      { label: 'LE', position: 'DEF', baseX: 24, baseY: 10 },
      { label: 'VOL', position: 'MID', baseX: 35, baseY: 34 },
      { label: 'MD', position: 'MID', baseX: 50, baseY: 57 },
      { label: 'MC', position: 'MID', baseX: 49, baseY: 41 },
      { label: 'MC', position: 'MID', baseX: 49, baseY: 27 },
      { label: 'ME', position: 'MID', baseX: 50, baseY: 11 },
      { label: 'CA', position: 'FWD', baseX: 73, baseY: 34 },
    ],
  },
};

export const MENTALITY_CONFIG: Record<
  Mentality,
  { label: string; short: string; lineShift: number; riskFactor: number; color: string }
> = {
  ULTRA_DEF: { label: 'Retranca Total', short: 'Retranca', lineShift: -12, riskFactor: 0.65, color: '#3b82f6' },
  DEF: { label: 'Defensivo', short: 'Defensivo', lineShift: -6, riskFactor: 0.82, color: '#06b6d4' },
  BALANCED: { label: 'Equilibrado', short: 'Equilibrado', lineShift: 0, riskFactor: 1.0, color: '#10b981' },
  OFF: { label: 'Ofensivo', short: 'Ofensivo', lineShift: 7, riskFactor: 1.2, color: '#f59e0b' },
  ALL_OUT: { label: 'Pressão Total', short: 'Tudo ou Nada', lineShift: 14, riskFactor: 1.42, color: '#ef4444' },
};

export const PRESSING_CONFIG: Record<PressingStyle, { label: string; drainMult: number; pressRadius: number }> = {
  LOW: { label: 'Marcação Baixa', drainMult: 0.78, pressRadius: 11 },
  MEDIUM: { label: 'Pressão Média', drainMult: 1.0, pressRadius: 16 },
  HIGH: { label: 'Pressão Alta (Gegenpress)', drainMult: 1.32, pressRadius: 24 },
};

export const SPONSOR_POOL: Omit<SponsorContract, 'roundsLeft'>[] = [
  {
    id: 'sp_sakura',
    name: 'Sakura Motors',
    tagline: 'Estabilidade japonesa rodada após rodada',
    perRoundIncome: 195_000,
    winBonus: 45_000,
    goalBonus: 10_000,
  },
  {
    id: 'sp_relampago',
    name: 'Energético Relâmpago X',
    tagline: 'Paga pesado por vitórias e futebol ofensivo',
    perRoundIncome: 120_000,
    winBonus: 155_000,
    goalBonus: 35_000,
  },
  {
    id: 'sp_ouro',
    name: 'Banco Estrela Dourada',
    tagline: 'Contrato equilibrado para clubes ambiciosos',
    perRoundIncome: 160_000,
    winBonus: 90_000,
    goalBonus: 18_000,
  },
  {
    id: 'sp_cyber',
    name: 'Kitsune Tech Gaming',
    tagline: 'Bônus explosivo para times goleadores',
    perRoundIncome: 135_000,
    winBonus: 105_000,
    goalBonus: 50_000,
  },
];

export const POSITION_COLORS: Record<Position, string> = {
  GK: '#f59e0b',
  DEF: '#38bdf8',
  MID: '#10b981',
  FWD: '#f43f5e',
};

export const POSITION_LABELS: Record<Position, string> = {
  GK: 'Goleiro',
  DEF: 'Defensor',
  MID: 'Meio-Campista',
  FWD: 'Atacante',
};
