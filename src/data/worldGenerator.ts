import {
  AnimeAccessory,
  AnimeAppearance,
  BadgeShape,
  Club,
  Coach,
  EyeStyle,
  FacialExpression,
  Fixture,
  FormationId,
  GameState,
  HairStyle,
  JerseyPattern,
  Mentality,
  Player,
  PlayerRarity,
  PlayerStats,
  PlayerTrait,
  Position,
  Referee,
  SpecificRole,
} from '../types/game';
import { SPONSOR_POOL } from './animeTraits';

// Deterministic PRNG so world generation is fast and clean
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(v)));
}

const HAIR_STYLES: HairStyle[] = [
  'spiky',
  'swept',
  'long_flowing',
  'mohawk',
  'buzz',
  'afro',
  'undercut',
  'side_part',
  'wild_mane',
  'bob',
  'ponytail',
  'dreadlocks',
  'pompadour',
  'curtain',
  'messy_shonen',
  'twin_spike',
  'slick_back',
  'flat_top',
];

const HAIR_PALETTES: [string, string][] = [
  ['#18181b', '#3f3f46'], // Jet black
  ['#2e1a12', '#5c3a28'], // Dark chestnut
  ['#6b3e26', '#9a6343'], // Warm brown
  ['#b45309', '#f59e0b'], // Anime golden amber
  ['#d97706', '#fde047'], // Bright shonen blonde
  ['#991b1b', '#ef4444'], // Crimson anime red
  ['#1d4ed8', '#60a5fa'], // Cobalt anime blue
  ['#0f766e', '#2dd4bf'], // Teal anime hair
  ['#4c1d95', '#a78bfa'], // Violet prodigy
  ['#cbd5e1', '#f8fafc'], // Silver/white rival
  ['#065f46', '#34d399'], // Emerald wind
  ['#9d174d', '#f472b6'], // Magenta flair
];

const SKIN_TONES = ['#fde2c8', '#f5cba7', '#e6b089', '#c98a5b', '#9c6137', '#6f4223'];
const EYE_STYLES: EyeStyle[] = ['fierce', 'calm', 'sparkle', 'narrow', 'wide', 'determined', 'stoic'];
const EYE_COLORS = ['#1e293b', '#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#65a30d'];
const EXPRESSIONS: FacialExpression[] = ['determined', 'smirk', 'fierce', 'calm', 'happy', 'intense'];
const ACCESSORIES: AnimeAccessory[] = [
  'none',
  'none',
  'none',
  'none',
  'none',
  'headband',
  'bandana',
  'goggles',
  'scar_cheek',
  'scar_eye',
  'nose_bandage',
  'glasses',
  'earring',
];

const FIRST_NAMES = [
  'Kaio', 'Renzo', 'Dante', 'Hiro', 'Lúcio', 'Gael', 'Kenji', 'Yuri', 'Téo', 'Breno',
  'Sora', 'Matheus', 'Kaito', 'Rafael', 'Ícaro', 'Akira', 'Enzo', 'Bruno', 'Haru', 'Cauã',
  'Murilo', 'Riku', 'Tiago', 'Vitor', 'Daiki', 'Samuel', 'Heitor', 'Natan', 'Ryota', 'Felipe',
  'Arthur', 'Diego', 'Shun', 'Lucas', 'Otávio', 'Yuto', 'Caio', 'André', 'Toma', 'Gabriel',
  'Danilo', 'Leandro', 'Koji', 'Fábio', 'Gustavo', 'Taro', 'Rodrigo', 'Paulo', 'Ren', 'Sérgio',
  'Igor', 'Éder', 'Nando', 'Léo', 'Ciro', 'Zeca', 'Mário', 'Beto', 'Rômulo', 'Jonas',
  'Raí', 'Davi', 'Pietro', 'Luan', 'Thales', 'Kauan', 'Yago', 'Alex', 'Tsubasa', 'Isagi',
];

const LAST_NAMES = [
  'Takahashi', 'Valença', 'Mendes', 'Nakamura', 'Santoro', 'Alencar', 'Moreira', 'Castelo', 'Rocha', 'Barreto',
  'Sato', 'Ferreira', 'Monteiro', 'Kuroda', 'Nogueira', 'Silveira', 'Yamamoto', 'Peixoto', 'Bittencourt', 'Azevedo',
  'Hayashi', 'Cavalcanti', 'Tavares', 'Drummond', 'Fujimoto', 'Lacerda', 'Ribeiro', 'Teixeira', 'Mori', 'Cardoso',
  'Rezende', 'Vasconcelos', 'Shimizu', 'Duarte', 'Fonseca', 'Bastos', 'Tanaka', 'Queiroz', 'Machado', 'Pacheco',
  'Kobayashi', 'Coutinho', 'Borges', 'Sampaio', 'Guedes', 'Medeiros', 'Ito', 'Camargo', 'Brandão', 'Lopes',
  'Vargas', 'Salazar', 'Pinto', 'Melo', 'Farias', 'Diniz', 'Moura', 'Prado', 'Andrade', 'Ramos',
];

const NATIONALITIES = [
  'Brasil', 'Brasil', 'Brasil', 'Brasil', 'Brasil', 'Brasil',
  'Japão', 'Japão', 'Argentina', 'Uruguai', 'Colômbia', 'Portugal', 'Itália', 'Espanha', 'Coreia do Sul', 'Nigéria',
];

interface ClubTemplate {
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
  stadiumName: string;
  stadiumCapacity: number;
  budget: number;
  reputation: number;
  baseOvr: number;
  formation: FormationId;
  mentality: Mentality;
  coachName: string;
  coachNickname: string;
  coachBio: string;
}

const CLUB_TEMPLATES: ClubTemplate[] = [
  // --- SÉRIE A: LIGA ESTRELA (12 clubes) ---
  {
    id: 'cl_sol_nascente',
    name: 'Atlético Sol Nascente',
    shortName: 'SOL',
    city: 'Nova Tóquio Sul',
    division: 1,
    primaryColor: '#dc2626',
    secondaryColor: '#f8fafc',
    accentColor: '#fbbf24',
    pattern: 'sash',
    badgeShape: 'shield',
    stadiumName: 'Arena Aurora Imperial',
    stadiumCapacity: 48000,
    budget: 11_500_000,
    reputation: 90,
    baseOvr: 78,
    formation: '4-3-3',
    mentality: 'OFF',
    coachName: 'Takeshi Moraes',
    coachNickname: 'O Estrategista Solar',
    coachBio: 'Treinador lendário que fundiu o futebol arte brasileiro com a disciplina tática oriental.',
  },
  {
    id: 'cl_tempestade',
    name: 'Real Tempestade',
    shortName: 'TMP',
    city: 'Porto Trovão',
    division: 1,
    primaryColor: '#1d4ed8',
    secondaryColor: '#facc15',
    accentColor: '#38bdf8',
    pattern: 'stripes',
    badgeShape: 'crest',
    stadiumName: 'Estádio Ciclone Azul',
    stadiumCapacity: 52000,
    budget: 12_200_000,
    reputation: 92,
    baseOvr: 79,
    formation: '4-2-3-1',
    mentality: 'BALANCED',
    coachName: 'Hector Valdívia',
    coachNickname: 'Mestre do Furacão',
    coachBio: 'Ex-meia genial, monta equipes que sufocam o adversário com transições velozes.',
  },
  {
    id: 'cl_dragao_azul',
    name: 'EC Dragão Azul',
    shortName: 'DRG',
    city: 'Bahia Dourada',
    division: 1,
    primaryColor: '#0284c7',
    secondaryColor: '#0f172a',
    accentColor: '#38bdf8',
    pattern: 'hoops',
    badgeShape: 'diamond',
    stadiumName: 'Toca do Dragão',
    stadiumCapacity: 44000,
    budget: 9_800_000,
    reputation: 86,
    baseOvr: 77,
    formation: '4-4-2',
    mentality: 'OFF',
    coachName: 'Renato Kazama',
    coachNickname: 'Domador de Feras',
    coachBio: 'Famoso por transformar jovens rebeldes em campeões implacáveis.',
  },
  {
    id: 'cl_estrela_dourada',
    name: 'Grêmio Estrela Dourada',
    shortName: 'GED',
    city: 'Belo Horizonte Sul',
    division: 1,
    primaryColor: '#ca8a04',
    secondaryColor: '#18181b',
    accentColor: '#fef08a',
    pattern: 'half',
    badgeShape: 'shield',
    stadiumName: 'Monumental das Estrelas',
    stadiumCapacity: 46000,
    budget: 10_400_000,
    reputation: 87,
    baseOvr: 77,
    formation: '3-5-2',
    mentality: 'BALANCED',
    coachName: 'Cláudio "General" Nobre',
    coachNickname: 'O General de Ferro',
    coachBio: 'Obsessivo com organização defensiva e bolas paradas milimétricas.',
  },
  {
    id: 'cl_fenix',
    name: 'Ferroviária Fênix',
    shortName: 'FNX',
    city: 'Campinas Alta',
    division: 1,
    primaryColor: '#ea580c',
    secondaryColor: '#1c1917',
    accentColor: '#fde047',
    pattern: 'stripes',
    badgeShape: 'crest',
    stadiumName: 'Caldeirão das Cinzas',
    stadiumCapacity: 38000,
    budget: 8_400_000,
    reputation: 82,
    baseOvr: 75,
    formation: '4-3-3',
    mentality: 'ALL_OUT',
    coachName: 'Ignácio Fujii',
    coachNickname: 'Chama Eterna',
    coachBio: 'Nunca joga pelo empate. Seus times pressionam desde o primeiro segundo.',
  },
  {
    id: 'cl_relampago',
    name: 'União Relâmpago',
    shortName: 'REL',
    city: 'Curitiba Verde',
    division: 1,
    primaryColor: '#7c3aed',
    secondaryColor: '#f8fafc',
    accentColor: '#facc15',
    pattern: 'sash',
    badgeShape: 'diamond',
    stadiumName: 'Arena Volt',
    stadiumCapacity: 40000,
    budget: 8_900_000,
    reputation: 83,
    baseOvr: 76,
    formation: '4-2-3-1',
    mentality: 'BALANCED',
    coachName: 'Sílvia Kurosawa',
    coachNickname: 'A Mente Elétrica',
    coachBio: 'Pioneira em análise de dados táticos e futebol de altíssima velocidade.',
  },
  {
    id: 'cl_lobos_sul',
    name: 'Lobos do Sul EC',
    shortName: 'LOB',
    city: 'Serra Gaúcha',
    division: 1,
    primaryColor: '#334155',
    secondaryColor: '#e2e8f0',
    accentColor: '#38bdf8',
    pattern: 'solid',
    badgeShape: 'shield',
    stadiumName: 'Alcateia Park',
    stadiumCapacity: 36000,
    budget: 7_500_000,
    reputation: 79,
    baseOvr: 74,
    formation: '4-1-4-1',
    mentality: 'DEF',
    coachName: 'Osvaldo "Lobo" Prates',
    coachNickname: 'O Alfa da Serra',
    coachBio: 'Especialista em mata-matas e jogos pegados sob neblina intensa.',
  },
  {
    id: 'cl_imperador',
    name: 'Imperador Paulista',
    shortName: 'IMP',
    city: 'Metrópole Central',
    division: 1,
    primaryColor: '#991b1b',
    secondaryColor: '#09090b',
    accentColor: '#f59e0b',
    pattern: 'hoops',
    badgeShape: 'crest',
    stadiumName: 'Coliseu do Imperador',
    stadiumCapacity: 50000,
    budget: 10_800_000,
    reputation: 88,
    baseOvr: 77,
    formation: '4-4-2',
    mentality: 'OFF',
    coachName: 'Rogério "César" Dantas',
    coachNickname: 'O Centurião',
    coachBio: 'Exige postura imperial e mentalidade vencedora em todas as rodadas.',
  },
  {
    id: 'cl_vitoria_celeste',
    name: 'Vitória Celeste',
    shortName: 'CEL',
    city: 'Recife Azul',
    division: 1,
    primaryColor: '#06b6d4',
    secondaryColor: '#ffffff',
    accentColor: '#0284c7',
    pattern: 'solid',
    badgeShape: 'circle',
    stadiumName: 'Estádio do Horizonte',
    stadiumCapacity: 34000,
    budget: 7_100_000,
    reputation: 77,
    baseOvr: 73,
    formation: '4-3-3',
    mentality: 'BALANCED',
    coachName: 'Celso Shimada',
    coachNickname: 'Brisa Tática',
    coachBio: 'Adepto do toque de bola envolvente e triangulações elegantes.',
  },
  {
    id: 'cl_corvo_negro',
    name: 'Corvo Negro AC',
    shortName: 'CRV',
    city: 'Vila Sombria',
    division: 1,
    primaryColor: '#18181b',
    secondaryColor: '#a855f7',
    accentColor: '#e879f9',
    pattern: 'half',
    badgeShape: 'diamond',
    stadiumName: 'Ninho Noturno',
    stadiumCapacity: 32000,
    budget: 6_600_000,
    reputation: 75,
    baseOvr: 73,
    formation: '5-3-2',
    mentality: 'DEF',
    coachName: 'Damião "Corvo" Sato',
    coachNickname: 'O Sombra',
    coachBio: 'Armador de contra-ataques cirúrgicos que punem qualquer descuido.',
  },
  {
    id: 'cl_esmeralda',
    name: 'Esmeralda Futebol Clube',
    shortName: 'ESM',
    city: 'Goiás Jardim',
    division: 1,
    primaryColor: '#059669',
    secondaryColor: '#ecfdf5',
    accentColor: '#34d399',
    pattern: 'stripes',
    badgeShape: 'shield',
    stadiumName: 'Arena Floresta Viva',
    stadiumCapacity: 33000,
    budget: 6_400_000,
    reputation: 74,
    baseOvr: 72,
    formation: '4-4-2',
    mentality: 'BALANCED',
    coachName: 'Mário "Jardineiro" Lopes',
    coachNickname: 'Cultivador de Joias',
    coachBio: 'Revela craques da base como ninguém no continente.',
  },
  {
    id: 'cl_tita_aco',
    name: 'Titã de Aço SC',
    shortName: 'TIT',
    city: 'Volta Férrea',
    division: 1,
    primaryColor: '#475569',
    secondaryColor: '#f97316',
    accentColor: '#cbd5e1',
    pattern: 'sash',
    badgeShape: 'crest',
    stadiumName: 'Forja dos Titãs',
    stadiumCapacity: 30000,
    budget: 5_900_000,
    reputation: 72,
    baseOvr: 71,
    formation: '5-3-2',
    mentality: 'DEF',
    coachName: 'Brutus "Bigorna" Silva',
    coachNickname: 'A Bigorna',
    coachBio: 'Futebol físico, intenso e incansável durante os 90 minutos.',
  },

  // --- SÉRIE B: LIGA ASCENSÃO (12 clubes) ---
  {
    id: 'cl_aguia_branca',
    name: 'Águia Branca FC',
    shortName: 'AGU',
    city: 'Florianópolis Norte',
    division: 2,
    primaryColor: '#e2e8f0',
    secondaryColor: '#1e3a8a',
    accentColor: '#3b82f6',
    pattern: 'sash',
    badgeShape: 'shield',
    stadiumName: 'Ninho das Águias',
    stadiumCapacity: 24000,
    budget: 4_200_000,
    reputation: 67,
    baseOvr: 68,
    formation: '4-3-3',
    mentality: 'OFF',
    coachName: 'Fábio Nakamura',
    coachNickname: 'Voo Alto',
    coachBio: 'Busca devolver a Águia Branca à elite nacional com futebol jovem.',
  },
  {
    id: 'cl_tigre_fogo',
    name: 'Tigre de Fogo EC',
    shortName: 'TIG',
    city: 'Ribeirão Rubro',
    division: 2,
    primaryColor: '#f59e0b',
    secondaryColor: '#18181b',
    accentColor: '#ef4444',
    pattern: 'stripes',
    badgeShape: 'crest',
    stadiumName: 'Arena das Garras',
    stadiumCapacity: 22000,
    budget: 3_800_000,
    reputation: 65,
    baseOvr: 67,
    formation: '4-4-2',
    mentality: 'OFF',
    coachName: 'Rui "Tigrão" Medeiros',
    coachNickname: 'Garra Selvagem',
    coachBio: 'Incendeia o vestiário com discursos épicos antes de cada rodada.',
  },
  {
    id: 'cl_samurai_verde',
    name: 'Samurai Verde AC',
    shortName: 'SAM',
    city: 'Londrina Nova',
    division: 2,
    primaryColor: '#15803d',
    secondaryColor: '#fef08a',
    accentColor: '#4ade80',
    pattern: 'solid',
    badgeShape: 'circle',
    stadiumName: 'Dojo do Gramado',
    stadiumCapacity: 21000,
    budget: 3_600_000,
    reputation: 64,
    baseOvr: 67,
    formation: '4-1-4-1',
    mentality: 'BALANCED',
    coachName: 'Hideo Carvalho',
    coachNickname: 'Lâmina Serena',
    coachBio: 'Disciplina absoluta nos treinos e respeito máximo às regras do jogo.',
  },
  {
    id: 'cl_cometa_azul',
    name: 'Cometa Azul SC',
    shortName: 'COM',
    city: 'Santos Mar',
    division: 2,
    primaryColor: '#2563eb',
    secondaryColor: '#ffffff',
    accentColor: '#93c5fd',
    pattern: 'hoops',
    badgeShape: 'diamond',
    stadiumName: 'Estádio Órbita',
    stadiumCapacity: 23000,
    budget: 3_900_000,
    reputation: 66,
    baseOvr: 67,
    formation: '4-2-3-1',
    mentality: 'BALANCED',
    coachName: 'Léo "Astrônomo" Dias',
    coachNickname: 'O Visionário',
    coachBio: 'Enxerga espaços no campo que ninguém mais percebe.',
  },
  {
    id: 'cl_leao_dourado',
    name: 'Leão Dourado FC',
    shortName: 'LEO',
    city: 'Fortaleza Sol',
    division: 2,
    primaryColor: '#b45309',
    secondaryColor: '#fef3c7',
    accentColor: '#f59e0b',
    pattern: 'half',
    badgeShape: 'shield',
    stadiumName: 'Arena da Savana',
    stadiumCapacity: 25000,
    budget: 3_500_000,
    reputation: 63,
    baseOvr: 66,
    formation: '4-4-2',
    mentality: 'OFF',
    coachName: 'Valdir "Juba" Costa',
    coachNickname: 'Rei do Nordeste',
    coachBio: 'Torcida fanática e mando de campo praticamente invencível.',
  },
  {
    id: 'cl_falcao_prata',
    name: 'Falcão de Prata',
    shortName: 'FAL',
    city: 'Brasília Planalto',
    division: 2,
    primaryColor: '#64748b',
    secondaryColor: '#0ea5e9',
    accentColor: '#f8fafc',
    pattern: 'solid',
    badgeShape: 'crest',
    stadiumName: 'Estádio Planalto',
    stadiumCapacity: 20000,
    budget: 3_200_000,
    reputation: 60,
    baseOvr: 65,
    formation: '3-5-2',
    mentality: 'BALANCED',
    coachName: 'Amaro Kenji',
    coachNickname: 'Olho Clínico',
    coachBio: 'Especialista em recuperar jogadores desacreditados.',
  },
  {
    id: 'cl_ciclone_rosa',
    name: 'Sakura Ciclone EC',
    shortName: 'SAK',
    city: 'Maringá Flor',
    division: 2,
    primaryColor: '#db2777',
    secondaryColor: '#fdf2f8',
    accentColor: '#f472b6',
    pattern: 'sash',
    badgeShape: 'circle',
    stadiumName: 'Parque das Cerejeiras',
    stadiumCapacity: 19500,
    budget: 3_400_000,
    reputation: 62,
    baseOvr: 66,
    formation: '4-3-3',
    mentality: 'OFF',
    coachName: 'Yuki Santana',
    coachNickname: 'Tempestade de Pétalas',
    coachBio: 'O clube mais carismático da Série B, joga leve e encantador.',
  },
  {
    id: 'cl_guardioes',
    name: 'Guardiões do Vale',
    shortName: 'GDV',
    city: 'São José Real',
    division: 2,
    primaryColor: '#0f766e',
    secondaryColor: '#f8fafc',
    accentColor: '#2dd4bf',
    pattern: 'stripes',
    badgeShape: 'shield',
    stadiumName: 'Fortaleza do Vale',
    stadiumCapacity: 18500,
    budget: 2_900_000,
    reputation: 58,
    baseOvr: 64,
    formation: '5-3-2',
    mentality: 'DEF',
    coachName: 'Geraldo "Muro" Neves',
    coachNickname: 'O Cadeado',
    coachBio: 'Seu lema é simples: zero gols sofridos garante pelo menos um ponto.',
  },
  {
    id: 'cl_piratas_mar',
    name: 'Piratas do Atlântico',
    shortName: 'PIR',
    city: 'Vitória Costa',
    division: 2,
    primaryColor: '#be123c',
    secondaryColor: '#1e293b',
    accentColor: '#fb7185',
    pattern: 'hoops',
    badgeShape: 'diamond',
    stadiumName: 'Estádio Galeão',
    stadiumCapacity: 19000,
    budget: 3_100_000,
    reputation: 59,
    baseOvr: 65,
    formation: '4-4-2',
    mentality: 'ALL_OUT',
    coachName: 'Capitão Bento Moraes',
    coachNickname: 'Barba Ruiva',
    coachBio: 'Imprevisível e audacioso, adora roubar pontos dos favoritos fora de casa.',
  },
  {
    id: 'cl_trovao_norte',
    name: 'Trovão do Norte FC',
    shortName: 'TRV',
    city: 'Manaus Rio',
    division: 2,
    primaryColor: '#4338ca',
    secondaryColor: '#fbbf24',
    accentColor: '#818cf8',
    pattern: 'half',
    badgeShape: 'crest',
    stadiumName: 'Arena Amazônica Sul',
    stadiumCapacity: 24000,
    budget: 3_000_000,
    reputation: 59,
    baseOvr: 64,
    formation: '4-2-3-1',
    mentality: 'BALANCED',
    coachName: 'Sandro "Relâmpago" Cruz',
    coachNickname: 'Força da Selva',
    coachBio: 'Usa o calor e a intensidade física para cansar os visitantes.',
  },
  {
    id: 'cl_aurora_fc',
    name: 'Nova Aurora FC',
    shortName: 'AUR',
    city: 'Joinville Luz',
    division: 2,
    primaryColor: '#0284c7',
    secondaryColor: '#facc15',
    accentColor: '#7dd3fc',
    pattern: 'solid',
    badgeShape: 'circle',
    stadiumName: 'Estádio Alvorada',
    stadiumCapacity: 17500,
    budget: 2_600_000,
    reputation: 55,
    baseOvr: 63,
    formation: '4-4-2',
    mentality: 'BALANCED',
    coachName: 'Tadeu Kimura',
    coachNickname: 'Amanhecer',
    coachBio: 'Projeto comunitário focado em futebol honesto e coletivo.',
  },
  {
    id: 'cl_juventude_estrela',
    name: 'Estrela Jovem AC',
    shortName: 'EJV',
    city: 'Pelotas Sul',
    division: 2,
    primaryColor: '#16a34a',
    secondaryColor: '#ffffff',
    accentColor: '#86efac',
    pattern: 'stripes',
    badgeShape: 'shield',
    stadiumName: 'Estádio Promessa',
    stadiumCapacity: 16000,
    budget: 2_400_000,
    reputation: 53,
    baseOvr: 62,
    formation: '4-3-3',
    mentality: 'OFF',
    coachName: 'Matias "Garoto" Luz',
    coachNickname: 'Caçador de Talentos',
    coachBio: 'O elenco mais jovem do campeonato, cheio de energia anime.',
  },
];

// 36 Hand-Crafted Iconic Anime Characters distributed across clubs & free agents
interface IconicPlayerBlueprint {
  clubId: string | null;
  name: string;
  nickname: string;
  age: number;
  nationality: string;
  position: Position;
  role: SpecificRole;
  shirtNumber: number;
  overall: number;
  potential: number;
  rarity: PlayerRarity;
  traits: PlayerTrait[];
  bio: string;
  appearance: AnimeAppearance;
}

const ICONIC_BLUEPRINTS: IconicPlayerBlueprint[] = [
  {
    clubId: 'cl_sol_nascente',
    name: 'Renzo Takahashi',
    nickname: 'Cometa Carmesim',
    age: 21,
    nationality: 'Japão',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 10,
    overall: 89,
    potential: 95,
    rarity: 'LEGEND',
    traits: ['METEOR_SHOT', 'CLINICAL_FINISHER'],
    bio: 'Prodígio nipo-brasileiro cujo Chute Meteoro já rasgou redes em três campeonatos consecutivos.',
    appearance: {
      hairStyle: 'spiky',
      hairColor: '#991b1b',
      hairHighlight: '#ff5757',
      skinTone: '#fde2c8',
      eyeStyle: 'fierce',
      eyeColor: '#f59e0b',
      expression: 'determined',
      accessory: 'headband',
      accessoryColor: '#facc15',
      auraColor: '#ef4444',
    },
  },
  {
    clubId: 'cl_sol_nascente',
    name: 'Soraia & Akira Lin' .replace('Soraia & ', ''),
    nickname: 'Vento Cortante',
    age: 23,
    nationality: 'Brasil',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 8,
    overall: 84,
    potential: 89,
    rarity: 'ELITE',
    traits: ['EAGLE_EYE', 'ENGINE'],
    bio: 'O cérebro do Sol Nascente. Seus passes em curva chegam no pé do atacante como teleguiados.',
    appearance: {
      hairStyle: 'swept',
      hairColor: '#18181b',
      hairHighlight: '#60a5fa',
      skinTone: '#f5cba7',
      eyeStyle: 'calm',
      eyeColor: '#38bdf8',
      expression: 'smirk',
      accessory: 'none',
      accessoryColor: '#38bdf8',
      auraColor: '#38bdf8',
    },
  },
  {
    clubId: 'cl_tempestade',
    name: 'Dante Valença',
    nickname: 'Muralha de Titânio',
    age: 26,
    nationality: 'Brasil',
    position: 'GK',
    role: 'GOL',
    shirtNumber: 1,
    overall: 88,
    potential: 91,
    rarity: 'LEGEND',
    traits: ['CAT_REFLEX', 'CAPTAIN_SPIRIT'],
    bio: 'Capitão inabalável do Real Tempestade. Dizem que ele consegue ler a trajetória do chute antes do toque.',
    appearance: {
      hairStyle: 'slick_back',
      hairColor: '#cbd5e1',
      hairHighlight: '#ffffff',
      skinTone: '#e6b089',
      eyeStyle: 'stoic',
      eyeColor: '#2563eb',
      expression: 'calm',
      accessory: 'scar_cheek',
      accessoryColor: '#ef4444',
      auraColor: '#3b82f6',
    },
  },
  {
    clubId: 'cl_tempestade',
    name: 'Kaito Relâmpago',
    nickname: 'Trovão Dourado',
    age: 22,
    nationality: 'Japão',
    position: 'FWD',
    role: 'PON',
    shirtNumber: 7,
    overall: 87,
    potential: 93,
    rarity: 'LEGEND',
    traits: ['LIGHTNING_DRIBBLE', 'METEOR_SHOT'],
    bio: 'Rival histórico de Renzo Takahashi. Corre pelos flancos deixando rastros elétricos.',
    appearance: {
      hairStyle: 'twin_spike',
      hairColor: '#d97706',
      hairHighlight: '#fef08a',
      skinTone: '#fde2c8',
      eyeStyle: 'fierce',
      eyeColor: '#0284c7',
      expression: 'smirk',
      accessory: 'goggles',
      accessoryColor: '#38bdf8',
      auraColor: '#facc15',
    },
  },
  {
    clubId: 'cl_dragao_azul',
    name: 'Kairo Mendes',
    nickname: 'Dragão dos Mares',
    age: 24,
    nationality: 'Brasil',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 10,
    overall: 87,
    potential: 91,
    rarity: 'LEGEND',
    traits: ['EAGLE_EYE', 'FREE_KICK_MASTER'],
    bio: 'Maestro elegante de cabelos azuis longos; suas cobranças de falta desafiam a gravidade.',
    appearance: {
      hairStyle: 'long_flowing',
      hairColor: '#1d4ed8',
      hairHighlight: '#60a5fa',
      skinTone: '#c98a5b',
      eyeStyle: 'narrow',
      eyeColor: '#38bdf8',
      expression: 'calm',
      accessory: 'earring',
      accessoryColor: '#facc15',
      auraColor: '#0ea5e9',
    },
  },
  {
    clubId: 'cl_dragao_azul',
    name: 'Bruno "Tubarão" Rocha',
    nickname: 'Tubarão da Área',
    age: 27,
    nationality: 'Brasil',
    position: 'DEF',
    role: 'ZAG',
    shirtNumber: 4,
    overall: 84,
    potential: 85,
    rarity: 'ELITE',
    traits: ['IRON_WALL', 'SLIDE_REAPER'],
    bio: 'Zagueiro xerife que domina o jogo aéreo e nunca perde uma dividida.',
    appearance: {
      hairStyle: 'mohawk',
      hairColor: '#18181b',
      hairHighlight: '#38bdf8',
      skinTone: '#9c6137',
      eyeStyle: 'fierce',
      eyeColor: '#1e293b',
      expression: 'fierce',
      accessory: 'nose_bandage',
      accessoryColor: '#ffffff',
    },
  },
  {
    clubId: 'cl_estrela_dourada',
    name: 'Lúcio Santoro',
    nickname: 'Escudo Dourado',
    age: 28,
    nationality: 'Itália',
    position: 'DEF',
    role: 'ZAG',
    shirtNumber: 3,
    overall: 86,
    potential: 87,
    rarity: 'LEGEND',
    traits: ['IRON_WALL', 'CAPTAIN_SPIRIT'],
    bio: 'Líder carismático do Grêmio Estrela Dourada. Comanda a linha de impedimento com perfeição.',
    appearance: {
      hairStyle: 'wild_mane',
      hairColor: '#b45309',
      hairHighlight: '#fde047',
      skinTone: '#f5cba7',
      eyeStyle: 'determined',
      eyeColor: '#d97706',
      expression: 'determined',
      accessory: 'scar_eye',
      accessoryColor: '#dc2626',
      auraColor: '#f59e0b',
    },
  },
  {
    clubId: 'cl_estrela_dourada',
    name: 'Matheus Estrela',
    nickname: 'Príncipe do Gol',
    age: 20,
    nationality: 'Brasil',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 9,
    overall: 83,
    potential: 92,
    rarity: 'ELITE',
    traits: ['CLINICAL_FINISHER', 'ENGINE'],
    bio: 'Joia da base com faro de gol sobrenatural e sorriso confiante antes de cada chute.',
    appearance: {
      hairStyle: 'messy_shonen',
      hairColor: '#2e1a12',
      hairHighlight: '#f59e0b',
      skinTone: '#e6b089',
      eyeStyle: 'sparkle',
      eyeColor: '#f59e0b',
      expression: 'happy',
      accessory: 'none',
      accessoryColor: '#f59e0b',
    },
  },
  {
    clubId: 'cl_fenix',
    name: 'Hiroshi Nakamura',
    nickname: 'Asas da Fênix',
    age: 23,
    nationality: 'Japão',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 11,
    overall: 86,
    potential: 91,
    rarity: 'LEGEND',
    traits: ['METEOR_SHOT', 'ENGINE'],
    bio: 'Superou uma lesão grave na juventude e voltou ainda mais letal, com chutes em chamas.',
    appearance: {
      hairStyle: 'wild_mane',
      hairColor: '#c2410c',
      hairHighlight: '#fde047',
      skinTone: '#fde2c8',
      eyeStyle: 'fierce',
      eyeColor: '#dc2626',
      expression: 'intense',
      accessory: 'bandana',
      accessoryColor: '#ef4444',
      auraColor: '#f97316',
    },
  },
  {
    clubId: 'cl_relampago',
    name: 'Tsubaki Alencar',
    nickname: 'Olhos de Falcão',
    age: 22,
    nationality: 'Brasil',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 10,
    overall: 85,
    potential: 91,
    rarity: 'LEGEND',
    traits: ['EAGLE_EYE', 'LIGHTNING_DRIBBLE'],
    bio: 'Usa óculos esportivos especiais; enxerga todo o campo como um tabuleiro de xadrez em tempo real.',
    appearance: {
      hairStyle: 'curtain',
      hairColor: '#4c1d95',
      hairHighlight: '#c084fc',
      skinTone: '#f5cba7',
      eyeStyle: 'narrow',
      eyeColor: '#a855f7',
      eyeColorRight: '#facc15',
      expression: 'smirk',
      accessory: 'glasses',
      accessoryColor: '#facc15',
      auraColor: '#a855f7',
    },
  },
  {
    clubId: 'cl_lobos_sul',
    name: 'Gael Moreira',
    nickname: 'Lobo Prateado',
    age: 25,
    nationality: 'Uruguai',
    position: 'FWD',
    role: 'PON',
    shirtNumber: 7,
    overall: 84,
    potential: 87,
    rarity: 'ELITE',
    traits: ['LIGHTNING_DRIBBLE', 'ENGINE'],
    bio: 'Corredor solitário da serra, implacável nos contra-ataques em alta velocidade.',
    appearance: {
      hairStyle: 'ponytail',
      hairColor: '#94a3b8',
      hairHighlight: '#f8fafc',
      skinTone: '#fde2c8',
      eyeStyle: 'stoic',
      eyeColor: '#0ea5e9',
      expression: 'calm',
      accessory: 'scar_cheek',
      accessoryColor: '#64748b',
      auraColor: '#94a3b8',
    },
  },
  {
    clubId: 'cl_imperador',
    name: 'Vitor Castelo',
    nickname: 'O Imperador',
    age: 27,
    nationality: 'Brasil',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 9,
    overall: 86,
    potential: 88,
    rarity: 'LEGEND',
    traits: ['CLINICAL_FINISHER', 'CAPTAIN_SPIRIT'],
    bio: 'Artilheiro imponente que manda na grande área com força física e presença intimidadora.',
    appearance: {
      hairStyle: 'pompadour',
      hairColor: '#18181b',
      hairHighlight: '#f59e0b',
      skinTone: '#c98a5b',
      eyeStyle: 'fierce',
      eyeColor: '#dc2626',
      expression: 'smirk',
      accessory: 'earring',
      accessoryColor: '#f59e0b',
      auraColor: '#dc2626',
    },
  },
  {
    clubId: 'cl_imperador',
    name: 'Rafael "Fera" Drummond',
    nickname: 'Pantera Negra',
    age: 25,
    nationality: 'Brasil',
    position: 'GK',
    role: 'GOL',
    shirtNumber: 1,
    overall: 83,
    potential: 86,
    rarity: 'ELITE',
    traits: ['CAT_REFLEX'],
    bio: 'Goleiro acrobático que voa de trave a trave com reflexos impressionantes.',
    appearance: {
      hairStyle: 'dreadlocks',
      hairColor: '#18181b',
      hairHighlight: '#dc2626',
      skinTone: '#6f4223',
      eyeStyle: 'determined',
      eyeColor: '#f59e0b',
      expression: 'fierce',
      accessory: 'headband',
      accessoryColor: '#dc2626',
    },
  },
  {
    clubId: 'cl_vitoria_celeste',
    name: 'Kenji Rocha',
    nickname: 'Samurai Celeste',
    age: 24,
    nationality: 'Japão',
    position: 'MID',
    role: 'VOL',
    shirtNumber: 5,
    overall: 83,
    potential: 87,
    rarity: 'ELITE',
    traits: ['SLIDE_REAPER', 'ENGINE'],
    bio: 'Volante incansável que desarma limpo e inicia o contra-ataque em um único toque.',
    appearance: {
      hairStyle: 'ponytail',
      hairColor: '#0f766e',
      hairHighlight: '#2dd4bf',
      skinTone: '#fde2c8',
      eyeStyle: 'calm',
      eyeColor: '#06b6d4',
      expression: 'determined',
      accessory: 'headband',
      accessoryColor: '#ffffff',
    },
  },
  {
    clubId: 'cl_corvo_negro',
    name: 'Yuri Barreto',
    nickname: 'Sombra Fantasma',
    age: 21,
    nationality: 'Argentina',
    position: 'FWD',
    role: 'PON',
    shirtNumber: 17,
    overall: 82,
    potential: 90,
    rarity: 'ELITE',
    traits: ['LIGHTNING_DRIBBLE', 'CLINICAL_FINISHER'],
    bio: 'Desaparece da marcação e surge livre nas costas da zaga sem fazer barulho.',
    appearance: {
      hairStyle: 'bob',
      hairColor: '#18181b',
      hairHighlight: '#a855f7',
      skinTone: '#fde2c8',
      eyeStyle: 'narrow',
      eyeColor: '#a855f7',
      expression: 'calm',
      accessory: 'none',
      accessoryColor: '#a855f7',
      auraColor: '#a855f7',
    },
  },
  {
    clubId: 'cl_esmeralda',
    name: 'Cauã "Furacão" Silveira',
    nickname: 'Furacão Verde',
    age: 19,
    nationality: 'Brasil',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 10,
    overall: 80,
    potential: 92,
    rarity: 'ELITE',
    traits: ['FREE_KICK_MASTER', 'EAGLE_EYE'],
    bio: 'Sensação adolescente do futebol nacional, já disputado pelos gigantes da Série A.',
    appearance: {
      hairStyle: 'spiky',
      hairColor: '#065f46',
      hairHighlight: '#34d399',
      skinTone: '#e6b089',
      eyeStyle: 'sparkle',
      eyeColor: '#10b981',
      expression: 'happy',
      accessory: 'nose_bandage',
      accessoryColor: '#ffffff',
      auraColor: '#10b981',
    },
  },
  {
    clubId: 'cl_tita_aco',
    name: 'Hércules Bastos',
    nickname: 'Colosso de Ferro',
    age: 29,
    nationality: 'Brasil',
    position: 'DEF',
    role: 'ZAG',
    shirtNumber: 2,
    overall: 81,
    potential: 81,
    rarity: 'ELITE',
    traits: ['IRON_WALL', 'CAPTAIN_SPIRIT'],
    bio: 'Gigante de 1,96m que bloqueia chutes canhão como se fossem bolinhas de papel.',
    appearance: {
      hairStyle: 'flat_top',
      hairColor: '#334155',
      hairHighlight: '#94a3b8',
      skinTone: '#9c6137',
      eyeStyle: 'fierce',
      eyeColor: '#f97316',
      expression: 'fierce',
      accessory: 'scar_cheek',
      accessoryColor: '#f97316',
    },
  },
  // --- Série B Iconic Stars ---
  {
    clubId: 'cl_aguia_branca',
    name: 'Haru Oliveira',
    nickname: 'Asas do Sul',
    age: 19,
    nationality: 'Brasil',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 10,
    overall: 77,
    potential: 90,
    rarity: 'ELITE',
    traits: ['LIGHTNING_DRIBBLE', 'METEOR_SHOT'],
    bio: 'O grande sonho da Série B: veloz, ousado e pronto para brilhar na elite.',
    appearance: {
      hairStyle: 'messy_shonen',
      hairColor: '#cbd5e1',
      hairHighlight: '#38bdf8',
      skinTone: '#fde2c8',
      eyeStyle: 'sparkle',
      eyeColor: '#2563eb',
      expression: 'determined',
      accessory: 'goggles',
      accessoryColor: '#3b82f6',
      auraColor: '#38bdf8',
    },
  },
  {
    clubId: 'cl_tigre_fogo',
    name: 'Ryota "Presa" Farias',
    nickname: 'Tigre Flamejante',
    age: 22,
    nationality: 'Japão',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 9,
    overall: 76,
    potential: 86,
    rarity: 'RARE',
    traits: ['METEOR_SHOT'],
    bio: 'Atacante explosivo que comemora cada gol com um rugido que ecoa no estádio.',
    appearance: {
      hairStyle: 'wild_mane',
      hairColor: '#d97706',
      hairHighlight: '#ef4444',
      skinTone: '#f5cba7',
      eyeStyle: 'fierce',
      eyeColor: '#ef4444',
      expression: 'fierce',
      accessory: 'bandana',
      accessoryColor: '#f59e0b',
    },
  },
  {
    clubId: 'cl_samurai_verde',
    name: 'Shun Monteiro',
    nickname: 'Katana de Jade',
    age: 21,
    nationality: 'Japão',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 8,
    overall: 75,
    potential: 87,
    rarity: 'RARE',
    traits: ['EAGLE_EYE', 'SLIDE_REAPER'],
    bio: 'Meia de precisão cirúrgica; raramente erra um passe durante os 90 minutos.',
    appearance: {
      hairStyle: 'side_part',
      hairColor: '#065f46',
      hairHighlight: '#4ade80',
      skinTone: '#fde2c8',
      eyeStyle: 'calm',
      eyeColor: '#16a34a',
      expression: 'calm',
      accessory: 'none',
      accessoryColor: '#4ade80',
    },
  },
  {
    clubId: 'cl_cometa_azul',
    name: 'Téo "Órbita" Cavalcanti',
    nickname: 'Cometa Veloz',
    age: 20,
    nationality: 'Brasil',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 10,
    overall: 76,
    potential: 88,
    rarity: 'RARE',
    traits: ['FREE_KICK_MASTER', 'ENGINE'],
    bio: 'Especialista em bolas paradas com trajetória imprevisível.',
    appearance: {
      hairStyle: 'undercut',
      hairColor: '#1d4ed8',
      hairHighlight: '#93c5fd',
      skinTone: '#e6b089',
      eyeStyle: 'determined',
      eyeColor: '#3b82f6',
      expression: 'smirk',
      accessory: 'earring',
      accessoryColor: '#60a5fa',
    },
  },
  {
    clubId: 'cl_leao_dourado',
    name: 'Zeca "Rei" Sampaio',
    nickname: 'Rugido do Sol',
    age: 25,
    nationality: 'Brasil',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 9,
    overall: 75,
    potential: 80,
    rarity: 'RARE',
    traits: ['CLINICAL_FINISHER', 'CAPTAIN_SPIRIT'],
    bio: 'Ídolo absoluto da torcida do Leão Dourado, artilheiro nato.',
    appearance: {
      hairStyle: 'afro',
      hairColor: '#b45309',
      hairHighlight: '#fde047',
      skinTone: '#9c6137',
      eyeStyle: 'wide',
      eyeColor: '#d97706',
      expression: 'happy',
      accessory: 'headband',
      accessoryColor: '#f59e0b',
    },
  },
  {
    clubId: 'cl_ciclone_rosa',
    name: 'Kira "Sakura" Prado',
    nickname: 'Flor Veloz',
    age: 19,
    nationality: 'Brasil',
    position: 'FWD',
    role: 'PON',
    shirtNumber: 11,
    overall: 75,
    potential: 89,
    rarity: 'ELITE',
    traits: ['LIGHTNING_DRIBBLE'],
    bio: 'Ponta habilidoso que dribla dançando pelo gramado com estilo inconfundível.',
    appearance: {
      hairStyle: 'curtain',
      hairColor: '#9d174d',
      hairHighlight: '#f472b6',
      skinTone: '#fde2c8',
      eyeStyle: 'sparkle',
      eyeColor: '#ec4899',
      expression: 'happy',
      accessory: 'none',
      accessoryColor: '#f472b6',
      auraColor: '#ec4899',
    },
  },
  {
    clubId: 'cl_falcao_prata',
    name: 'Breno "Gavião" Queiroz',
    nickname: 'Asas de Prata',
    age: 23,
    nationality: 'Brasil',
    position: 'GK',
    role: 'GOL',
    shirtNumber: 1,
    overall: 75,
    potential: 83,
    rarity: 'RARE',
    traits: ['CAT_REFLEX'],
    bio: 'Defende pênaltis com uma frieza que desconcerta os batedores.',
    appearance: {
      hairStyle: 'swept',
      hairColor: '#64748b',
      hairHighlight: '#e2e8f0',
      skinTone: '#e6b089',
      eyeStyle: 'narrow',
      eyeColor: '#0ea5e9',
      expression: 'calm',
      accessory: 'none',
      accessoryColor: '#0ea5e9',
    },
  },
  {
    clubId: 'cl_guardioes',
    name: 'Murilo "Bastião" Nogueira',
    nickname: 'Guardião Eterno',
    age: 26,
    nationality: 'Brasil',
    position: 'DEF',
    role: 'ZAG',
    shirtNumber: 4,
    overall: 74,
    potential: 78,
    rarity: 'RARE',
    traits: ['IRON_WALL'],
    bio: 'Xerife do Vale, conhecido por seus bloqueios heroicos em cima da linha.',
    appearance: {
      hairStyle: 'buzz',
      hairColor: '#18181b',
      hairHighlight: '#2dd4bf',
      skinTone: '#c98a5b',
      eyeStyle: 'stoic',
      eyeColor: '#0f766e',
      expression: 'determined',
      accessory: 'scar_cheek',
      accessoryColor: '#0f766e',
    },
  },
  {
    clubId: 'cl_piratas_mar',
    name: 'Diego "Corsário" Vargas',
    nickname: 'Corsário Rubro',
    age: 24,
    nationality: 'Colômbia',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 10,
    overall: 75,
    potential: 82,
    rarity: 'RARE',
    traits: ['LIGHTNING_DRIBBLE', 'FREE_KICK_MASTER'],
    bio: 'Meia rebelde e genial, mestre das cavadinhas e chapéus desconcertantes.',
    appearance: {
      hairStyle: 'dreadlocks',
      hairColor: '#991b1b',
      hairHighlight: '#fb7185',
      skinTone: '#c98a5b',
      eyeStyle: 'fierce',
      eyeColor: '#dc2626',
      expression: 'smirk',
      accessory: 'bandana',
      accessoryColor: '#18181b',
    },
  },
  {
    clubId: 'cl_trovao_norte',
    name: 'Ícaro "Raio" Amazônia',
    nickname: 'Trovão Vivo',
    age: 20,
    nationality: 'Brasil',
    position: 'FWD',
    role: 'PON',
    shirtNumber: 7,
    overall: 74,
    potential: 86,
    rarity: 'RARE',
    traits: ['ENGINE', 'LIGHTNING_DRIBBLE'],
    bio: 'Velocista puro capaz de cruzar o campo inteiro em menos de dez segundos.',
    appearance: {
      hairStyle: 'twin_spike',
      hairColor: '#4338ca',
      hairHighlight: '#facc15',
      skinTone: '#9c6137',
      eyeStyle: 'wide',
      eyeColor: '#facc15',
      expression: 'happy',
      accessory: 'nose_bandage',
      accessoryColor: '#ffffff',
    },
  },
  {
    clubId: 'cl_aurora_fc',
    name: 'Daiki "Alvorada" Sato',
    nickname: 'Luz da Manhã',
    age: 18,
    nationality: 'Japão',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 14,
    overall: 72,
    potential: 88,
    rarity: 'RARE',
    traits: ['EAGLE_EYE'],
    bio: 'Jovem prodígio japonês recém-chegado ao Brasil para evoluir seu futebol.',
    appearance: {
      hairStyle: 'messy_shonen',
      hairColor: '#18181b',
      hairHighlight: '#38bdf8',
      skinTone: '#fde2c8',
      eyeStyle: 'sparkle',
      eyeColor: '#0284c7',
      expression: 'determined',
      accessory: 'none',
      accessoryColor: '#38bdf8',
    },
  },
  {
    clubId: 'cl_juventude_estrela',
    name: 'Luan "Promessa" Luz',
    nickname: 'Garoto Estrela',
    age: 17,
    nationality: 'Brasil',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 10,
    overall: 72,
    potential: 93,
    rarity: 'ELITE',
    traits: ['CLINICAL_FINISHER', 'LIGHTNING_DRIBBLE'],
    bio: 'Aos 17 anos já carrega a camisa 10 com o sonho de conquistar a Liga Estrela.',
    appearance: {
      hairStyle: 'spiky',
      hairColor: '#6b3e26',
      hairHighlight: '#4ade80',
      skinTone: '#e6b089',
      eyeStyle: 'sparkle',
      eyeColor: '#16a34a',
      expression: 'happy',
      accessory: 'headband',
      accessoryColor: '#16a34a',
      auraColor: '#4ade80',
    },
  },
  // --- Iconic Free Agents (available immediately in Transfer Market!) ---
  {
    clubId: null,
    name: 'Kojiro "Lenda" Hyuga-Silva',
    nickname: 'Tigre Solitário',
    age: 26,
    nationality: 'Japão',
    position: 'FWD',
    role: 'ATA',
    shirtNumber: 9,
    overall: 85,
    potential: 88,
    rarity: 'LEGEND',
    traits: ['METEOR_SHOT', 'CLINICAL_FINISHER'],
    bio: 'Sem clube após passagem brilhante pela Europa; espera um projeto ambicioso para voltar a rugir.',
    appearance: {
      hairStyle: 'wild_mane',
      hairColor: '#18181b',
      hairHighlight: '#f97316',
      skinTone: '#c98a5b',
      eyeStyle: 'fierce',
      eyeColor: '#f97316',
      expression: 'fierce',
      accessory: 'scar_eye',
      accessoryColor: '#f97316',
      auraColor: '#f97316',
    },
  },
  {
    clubId: null,
    name: 'Enzo "Oráculo" Bianchi',
    nickname: 'Maestro Livre',
    age: 29,
    nationality: 'Itália',
    position: 'MID',
    role: 'MEI',
    shirtNumber: 21,
    overall: 83,
    potential: 83,
    rarity: 'ELITE',
    traits: ['EAGLE_EYE', 'FREE_KICK_MASTER'],
    bio: 'Veterano refinado com visão de jogo absurda. Transforma qualquer meio-campo instantaneamente.',
    appearance: {
      hairStyle: 'long_flowing',
      hairColor: '#6b3e26',
      hairHighlight: '#cbd5e1',
      skinTone: '#fde2c8',
      eyeStyle: 'calm',
      eyeColor: '#059669',
      expression: 'calm',
      accessory: 'glasses',
      accessoryColor: '#cbd5e1',
    },
  },
  {
    clubId: null,
    name: 'Yuto "Gato" Tanaka',
    nickname: 'Mãos de Vento',
    age: 22,
    nationality: 'Japão',
    position: 'GK',
    role: 'GOL',
    shirtNumber: 12,
    overall: 80,
    potential: 88,
    rarity: 'ELITE',
    traits: ['CAT_REFLEX'],
    bio: 'Goleiro ágil descoberto em torneios universitários, pronto para assumir a titularidade.',
    appearance: {
      hairStyle: 'curtain',
      hairColor: '#0f766e',
      hairHighlight: '#5eead4',
      skinTone: '#fde2c8',
      eyeStyle: 'wide',
      eyeColor: '#14b8a6',
      expression: 'determined',
      accessory: 'goggles',
      accessoryColor: '#2dd4bf',
    },
  },
  {
    clubId: null,
    name: 'Raí "Aço" Vasconcelos',
    nickname: 'Tranca-Rua',
    age: 24,
    nationality: 'Brasil',
    position: 'DEF',
    role: 'ZAG',
    shirtNumber: 5,
    overall: 81,
    potential: 86,
    rarity: 'ELITE',
    traits: ['IRON_WALL', 'SLIDE_REAPER'],
    bio: 'Zagueiro técnico e veloz que saiu do exterior buscando o título nacional.',
    appearance: {
      hairStyle: 'undercut',
      hairColor: '#18181b',
      hairHighlight: '#64748b',
      skinTone: '#9c6137',
      eyeStyle: 'determined',
      eyeColor: '#1e293b',
      expression: 'determined',
      accessory: 'none',
      accessoryColor: '#64748b',
    },
  },
  {
    clubId: null,
    name: 'Ren "Chispa" Koga',
    nickname: 'Estrela Cadente',
    age: 18,
    nationality: 'Coreia do Sul',
    position: 'FWD',
    role: 'PON',
    shirtNumber: 19,
    overall: 76,
    potential: 92,
    rarity: 'ELITE',
    traits: ['LIGHTNING_DRIBBLE', 'ENGINE'],
    bio: 'Jovem prodígio livre no mercado. Uma contratação de ouro para quem pensa no futuro.',
    appearance: {
      hairStyle: 'spiky',
      hairColor: '#4c1d95',
      hairHighlight: '#38bdf8',
      skinTone: '#fde2c8',
      eyeStyle: 'sparkle',
      eyeColor: '#38bdf8',
      expression: 'happy',
      accessory: 'earring',
      accessoryColor: '#38bdf8',
      auraColor: '#38bdf8',
    },
  },
  {
    clubId: null,
    name: 'Beto "Canhão" Lacerda',
    nickname: 'Bomba da Serra',
    age: 27,
    nationality: 'Brasil',
    position: 'DEF',
    role: 'LAT',
    shirtNumber: 6,
    overall: 79,
    potential: 80,
    rarity: 'RARE',
    traits: ['FREE_KICK_MASTER', 'ENGINE'],
    bio: 'Lateral esquerdo famoso por cobranças de falta a 120 km/h.',
    appearance: {
      hairStyle: 'buzz',
      hairColor: '#2e1a12',
      hairHighlight: '#9a6343',
      skinTone: '#c98a5b',
      eyeStyle: 'fierce',
      eyeColor: '#2e1a12',
      expression: 'smirk',
      accessory: 'headband',
      accessoryColor: '#fbbf24',
    },
  },
];

// 12 Distinct Anime Referees with unique personalities & rule tolerances
function createReferees(rng: () => number): Referee[] {
  const specs = [
    {
      name: 'Arnaldo Ferro',
      nickname: 'Linha Dura',
      nationality: 'Brasil',
      age: 44,
      strictness: 90,
      foulTolerance: 28,
      offsideAccuracy: 96,
      bio: 'Não tolera simulações nem carrinhos atrasados. Cartão no bolso sempre pronto.',
      hairStyle: 'slick_back' as HairStyle,
      hairColor: '#334155',
      eyeColor: '#dc2626',
      accessory: 'glasses' as AnimeAccessory,
    },
    {
      name: 'Soraia Linhares',
      nickname: 'Olho de Laser',
      nationality: 'Brasil',
      age: 35,
      strictness: 72,
      foulTolerance: 52,
      offsideAccuracy: 99,
      bio: 'Considerada a melhor árbitra da Liga Estrela. Impecável na lei da vantagem e impedimentos.',
      hairStyle: 'ponytail' as HairStyle,
      hairColor: '#18181b',
      eyeColor: '#0284c7',
      accessory: 'none' as AnimeAccessory,
    },
    {
      name: 'Kenzo Sato',
      nickname: 'Apito Relâmpago',
      nationality: 'Japão',
      age: 39,
      strictness: 84,
      foulTolerance: 36,
      offsideAccuracy: 97,
      bio: 'Acompanha cada lance em velocidade máxima; raramente está longe da jogada.',
      hairStyle: 'spiky' as HairStyle,
      hairColor: '#1e293b',
      eyeColor: '#f59e0b',
      accessory: 'none' as AnimeAccessory,
    },
    {
      name: 'Donato Braga',
      nickname: 'Deixa Jogar',
      nationality: 'Uruguai',
      age: 47,
      strictness: 42,
      foulTolerance: 82,
      offsideAccuracy: 91,
      bio: 'Adora jogo fluido e aplica a Lei da Vantagem sempre que possível.',
      hairStyle: 'side_part' as HairStyle,
      hairColor: '#64748b',
      eyeColor: '#059669',
      accessory: 'none' as AnimeAccessory,
    },
    {
      name: 'Helena Kuroda',
      nickname: 'Justiça Serena',
      nationality: 'Japão',
      age: 33,
      strictness: 68,
      foulTolerance: 58,
      offsideAccuracy: 95,
      bio: 'Controla clássicos tensos com autoridade calma e decisões equilibradas.',
      hairStyle: 'bob' as HairStyle,
      hairColor: '#4c1d95',
      eyeColor: '#7c3aed',
      accessory: 'earring' as AnimeAccessory,
    },
    {
      name: 'Valter "Xerife" Neves',
      nickname: 'O Xerife',
      nationality: 'Brasil',
      age: 49,
      strictness: 80,
      foulTolerance: 44,
      offsideAccuracy: 93,
      bio: 'Veterano de mil finais; impõe respeito no primeiro apito.',
      hairStyle: 'flat_top' as HairStyle,
      hairColor: '#94a3b8',
      eyeColor: '#1e293b',
      accessory: 'scar_cheek' as AnimeAccessory,
    },
    {
      name: 'Mateo Herrera',
      nickname: 'Mestre da Vantagem',
      nationality: 'Argentina',
      age: 41,
      strictness: 58,
      foulTolerance: 70,
      offsideAccuracy: 94,
      bio: 'Gosta de futebol ofensivo e só interrompe quando a falta realmente trava o lance.',
      hairStyle: 'curtain' as HairStyle,
      hairColor: '#2e1a12',
      eyeColor: '#d97706',
      accessory: 'none' as AnimeAccessory,
    },
    {
      name: 'Beatriz Alvim',
      nickname: 'Regra de Ouro',
      nationality: 'Portugal',
      age: 36,
      strictness: 76,
      foulTolerance: 48,
      offsideAccuracy: 98,
      bio: 'Aplica o livro de regras ao pé da letra, especialmente em substituições e acréscimos.',
      hairStyle: 'swept' as HairStyle,
      hairColor: '#991b1b',
      eyeColor: '#0891b2',
      accessory: 'glasses' as AnimeAccessory,
    },
    {
      name: 'Gerson "Apito" Lima',
      nickname: 'Fôlego Infinito',
      nationality: 'Brasil',
      age: 38,
      strictness: 64,
      foulTolerance: 60,
      offsideAccuracy: 92,
      bio: 'Corre mais que muitos volantes para não perder nenhum detalhe na área.',
      hairStyle: 'buzz' as HairStyle,
      hairColor: '#18181b',
      eyeColor: '#1e293b',
      accessory: 'none' as AnimeAccessory,
    },
    {
      name: 'Takumi Aoki',
      nickname: 'Cronômetro',
      nationality: 'Japão',
      age: 42,
      strictness: 74,
      foulTolerance: 50,
      offsideAccuracy: 97,
      bio: 'Precisão milimétrica nos acréscimos e controle rigoroso de cera.',
      hairStyle: 'undercut' as HairStyle,
      hairColor: '#1d4ed8',
      eyeColor: '#2563eb',
      accessory: 'glasses' as AnimeAccessory,
    },
    {
      name: 'César "Cartão" Moura',
      nickname: 'Mão Quente',
      nationality: 'Brasil',
      age: 45,
      strictness: 93,
      foulTolerance: 25,
      offsideAccuracy: 90,
      bio: 'Famoso por distribuir cartões amarelos logo no primeiro tempo em jogos nervosos.',
      hairStyle: 'pompadour' as HairStyle,
      hairColor: '#18181b',
      eyeColor: '#dc2626',
      accessory: 'none' as AnimeAccessory,
    },
    {
      name: 'Lucas "Paz" Ribeiro',
      nickname: 'Diplomata',
      nationality: 'Brasil',
      age: 37,
      strictness: 50,
      foulTolerance: 74,
      offsideAccuracy: 94,
      bio: 'Conversa bastante com os capitães antes de recorrer aos cartões.',
      hairStyle: 'messy_shonen' as HairStyle,
      hairColor: '#6b3e26',
      eyeColor: '#059669',
      accessory: 'none' as AnimeAccessory,
    },
  ];

  return specs.map((s, idx) => ({
    id: `ref_${idx + 1}`,
    name: s.name,
    nickname: s.nickname,
    nationality: s.nationality,
    age: s.age,
    strictness: s.strictness,
    foulTolerance: s.foulTolerance,
    offsideAccuracy: s.offsideAccuracy,
    bio: s.bio,
    appearance: {
      hairStyle: s.hairStyle,
      hairColor: s.hairColor,
      hairHighlight: '#94a3b8',
      skinTone: pick(SKIN_TONES, rng),
      eyeStyle: s.strictness > 75 ? 'fierce' : 'calm',
      eyeColor: s.eyeColor,
      expression: s.strictness > 75 ? 'determined' : 'calm',
      accessory: s.accessory,
      accessoryColor: '#facc15',
    },
  }));
}

function generateAppearance(rng: () => number, isStar = false): AnimeAppearance {
  const [hairColor, hairHighlight] = pick(HAIR_PALETTES, rng);
  const eyeColor = pick(EYE_COLORS, rng);
  const accessory = pick(ACCESSORIES, rng);
  return {
    hairStyle: pick(HAIR_STYLES, rng),
    hairColor,
    hairHighlight,
    skinTone: pick(SKIN_TONES, rng),
    eyeStyle: pick(EYE_STYLES, rng),
    eyeColor,
    eyeColorRight: isStar && rng() < 0.2 ? pick(EYE_COLORS, rng) : undefined,
    expression: pick(EXPRESSIONS, rng),
    accessory,
    accessoryColor: pick(['#facc15', '#ef4444', '#38bdf8', '#ffffff', '#10b981', '#a855f7'], rng),
    auraColor: isStar ? hairHighlight : undefined,
  };
}

function generateStatsForPosition(position: Position, overall: number, rng: () => number): PlayerStats {
  const jitter = () => Math.round((rng() - 0.5) * 14);
  if (position === 'GK') {
    return {
      pace: clamp(overall * 0.55 + jitter(), 30, 72),
      shooting: clamp(overall * 0.35 + jitter(), 18, 55),
      passing: clamp(overall * 0.72 + jitter(), 40, 88),
      dribbling: clamp(overall * 0.45 + jitter(), 22, 65),
      defending: clamp(overall * 0.65 + jitter(), 35, 80),
      physical: clamp(overall * 0.92 + jitter(), 45, 95),
      goalkeeping: clamp(overall + Math.round((rng() - 0.3) * 8), 48, 98),
    };
  }
  if (position === 'DEF') {
    return {
      pace: clamp(overall * 0.9 + jitter(), 45, 94),
      shooting: clamp(overall * 0.58 + jitter(), 28, 78),
      passing: clamp(overall * 0.85 + jitter(), 45, 90),
      dribbling: clamp(overall * 0.74 + jitter(), 40, 86),
      defending: clamp(overall + Math.round((rng() - 0.3) * 8), 50, 97),
      physical: clamp(overall * 0.98 + jitter(), 52, 97),
      goalkeeping: clamp(18 + rng() * 14, 12, 35),
    };
  }
  if (position === 'MID') {
    return {
      pace: clamp(overall * 0.92 + jitter(), 48, 95),
      shooting: clamp(overall * 0.86 + jitter(), 45, 93),
      passing: clamp(overall + Math.round((rng() - 0.3) * 8), 52, 98),
      dribbling: clamp(overall * 0.96 + jitter(), 50, 96),
      defending: clamp(overall * 0.82 + jitter(), 42, 92),
      physical: clamp(overall * 0.88 + jitter(), 48, 94),
      goalkeeping: clamp(16 + rng() * 14, 12, 35),
    };
  }
  // FWD
  return {
    pace: clamp(overall * 0.98 + jitter(), 52, 98),
    shooting: clamp(overall + Math.round((rng() - 0.25) * 8), 54, 98),
    passing: clamp(overall * 0.84 + jitter(), 45, 92),
    dribbling: clamp(overall * 0.96 + jitter(), 52, 97),
    defending: clamp(overall * 0.48 + jitter(), 25, 70),
    physical: clamp(overall * 0.88 + jitter(), 45, 94),
    goalkeeping: clamp(14 + rng() * 14, 10, 32),
  };
}

export function calculatePlayerValue(overall: number, age: number, potential: number): number {
  const ovrFactor = Math.pow(Math.max(1, overall - 46), 2.55) * 260;
  const ageMult = age <= 21 ? 1.35 : age <= 26 ? 1.15 : age <= 30 ? 0.92 : 0.62;
  const potBonus = Math.max(0, potential - overall) * 32_000;
  return Math.max(85_000, Math.round((ovrFactor * ageMult + potBonus) / 5_000) * 5_000);
}

export function calculatePlayerWage(overall: number): number {
  const base = Math.pow(Math.max(1, overall - 48), 2.1) * 32;
  return Math.max(4_500, Math.round(base / 500) * 500);
}

function getRarity(overall: number, potential: number): PlayerRarity {
  if (overall >= 85) return 'LEGEND';
  if (overall >= 78 || potential >= 88) return 'ELITE';
  if (overall >= 71) return 'RARE';
  return 'COMMON';
}

function pickRandomTraits(position: Position, overall: number, rng: () => number): PlayerTrait[] {
  const pool: Record<Position, PlayerTrait[]> = {
    GK: ['CAT_REFLEX', 'CAPTAIN_SPIRIT'],
    DEF: ['IRON_WALL', 'SLIDE_REAPER', 'ENGINE', 'CAPTAIN_SPIRIT'],
    MID: ['EAGLE_EYE', 'ENGINE', 'FREE_KICK_MASTER', 'LIGHTNING_DRIBBLE', 'SLIDE_REAPER'],
    FWD: ['METEOR_SHOT', 'CLINICAL_FINISHER', 'LIGHTNING_DRIBBLE', 'FREE_KICK_MASTER', 'ENGINE'],
  };
  const traits: PlayerTrait[] = [];
  if (overall >= 76 && rng() < 0.65) {
    traits.push(pick(pool[position], rng));
  } else if (overall >= 68 && rng() < 0.28) {
    traits.push(pick(pool[position], rng));
  }
  if (overall >= 83 && rng() < 0.45) {
    const second = pick(pool[position], rng);
    if (!traits.includes(second)) traits.push(second);
  }
  return traits;
}

const BIO_TEMPLATES: Record<Position, string[]> = {
  GK: [
    'Goleiro seguro sob as traves e especialista em saídas rápidas no contra-ataque.',
    'Formado na base, destaca-se pela frieza em lances cara a cara.',
    'Comanda a zaga no grito e transmite confiança nos momentos de pressão.',
  ],
  DEF: [
    'Defensor combativo que antecipa passes e protege a grande área com firmeza.',
    'Veloz na cobertura, gosta de apoiar a saída de bola com passes limpos.',
    'Zagueiro de imposição física que raramente perde duelos pelo alto.',
  ],
  MID: [
    'Meio-campista dinâmico que dita o ritmo entre a defesa e o ataque.',
    'Dono de passes verticais precisos e ótima chegada à entrada da área.',
    'Incansável na marcação e criativo na construção de jogadas.',
  ],
  FWD: [
    'Atacante incisivo que busca as diagonais nas costas da defesa rival.',
    'Finalizador oportunista, sempre bem posicionado para empurrar para as redes.',
    'Habilidoso no um contra um, adora cortar para dentro e bater colocado.',
  ],
};

function generateFixturesForDivision(
  clubIds: string[],
  division: 1 | 2,
  referees: Referee[],
  rng: () => number
): Fixture[] {
  // Circle method (Berger tables) for n=12 teams -> 11 rounds first half + 11 rounds return = 22 rounds
  const teams = [...clubIds];
  const n = teams.length;
  const half = n / 2;
  const firstHalfRounds: [string, string][][] = [];

  const rot = teams.slice(1);
  for (let r = 0; r < n - 1; r++) {
    const roundPairs: [string, string][] = [];
    const fixed = teams[0];
    const firstOpp = rot[0];
    if (r % 2 === 0) {
      roundPairs.push([fixed, firstOpp]);
    } else {
      roundPairs.push([firstOpp, fixed]);
    }
    for (let i = 1; i < half; i++) {
      const a = rot[i];
      const b = rot[n - 1 - i];
      if ((r + i) % 2 === 0) {
        roundPairs.push([a, b]);
      } else {
        roundPairs.push([b, a]);
      }
    }
    firstHalfRounds.push(roundPairs);
    // Rotate
    const last = rot.pop()!;
    rot.unshift(last);
  }

  const fixtures: Fixture[] = [];
  // Turno (rounds 1..11)
  firstHalfRounds.forEach((pairs, rIdx) => {
    const round = rIdx + 1;
    pairs.forEach(([home, away], mIdx) => {
      fixtures.push({
        id: `fix_d${division}_r${round}_m${mIdx + 1}`,
        round,
        division,
        homeClubId: home,
        awayClubId: away,
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        refereeId: pick(referees, rng).id,
        events: [],
        attendance: 0,
      });
    });
  });

  // Returno (rounds 12..22)
  firstHalfRounds.forEach((pairs, rIdx) => {
    const round = rIdx + 1 + (n - 1);
    pairs.forEach(([home, away], mIdx) => {
      fixtures.push({
        id: `fix_d${division}_r${round}_m${mIdx + 1}`,
        round,
        division,
        homeClubId: away,
        awayClubId: home,
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        refereeId: pick(referees, rng).id,
        events: [],
        attendance: 0,
      });
    });
  });

  return fixtures;
}

export function autoPickStarters(clubPlayers: Player[]): void {
  // Picks best 11 available (1 GK, 4 DEF, 4 MID, 2 FWD fallback)
  const available = clubPlayers.filter((p) => p.suspendedMatches === 0 && p.injuredMatches === 0);
  const pool = available.length >= 11 ? available : clubPlayers;

  clubPlayers.forEach((p) => {
    p.isStarter = false;
  });

  const pickBest = (pos: Position, count: number, chosen: Set<string>) => {
    const candidates = pool
      .filter((p) => p.position === pos && !chosen.has(p.id))
      .sort((a, b) => b.overall * (0.7 + b.stamina / 333) - a.overall * (0.7 + a.stamina / 333));
    for (let i = 0; i < count && i < candidates.length; i++) {
      candidates[i].isStarter = true;
      chosen.add(candidates[i].id);
    }
  };

  const chosen = new Set<string>();
  pickBest('GK', 1, chosen);
  pickBest('DEF', 4, chosen);
  pickBest('MID', 4, chosen);
  pickBest('FWD', 2, chosen);

  // Fill any remaining slots up to 11
  if (chosen.size < 11) {
    const rest = pool
      .filter((p) => !chosen.has(p.id))
      .sort((a, b) => b.overall - a.overall);
    for (const p of rest) {
      if (chosen.size >= 11) break;
      p.isStarter = true;
      chosen.add(p.id);
    }
  }
}

export function createInitialGameState(
  managerName: string,
  userClubId: string,
  seed = 20261211
): GameState {
  const rng = createRng(seed);
  const referees = createReferees(rng);
  const clubs: Record<string, Club> = {};
  const players: Record<string, Player> = {};

  let playerCounter = 1;
  const usedNames = new Set<string>();

  const uniqueName = () => {
    for (let i = 0; i < 40; i++) {
      const candidate = `${pick(FIRST_NAMES, rng)} ${pick(LAST_NAMES, rng)}`;
      if (!usedNames.has(candidate)) {
        usedNames.add(candidate);
        return candidate;
      }
    }
    return `${pick(FIRST_NAMES, rng)} ${pick(LAST_NAMES, rng)} Jr.`;
  };

  // 1. Build Clubs + Coaches
  CLUB_TEMPLATES.forEach((tpl, idx) => {
    const sponsorBase = SPONSOR_POOL[idx % SPONSOR_POOL.length];
    const divScale = tpl.division === 1 ? 1.0 : 0.58;
    const coach: Coach = {
      id: `coach_${tpl.id}`,
      name: tpl.coachName,
      nickname: tpl.coachNickname,
      nationality: idx % 3 === 0 ? 'Japão' : 'Brasil',
      age: 38 + Math.floor(rng() * 18),
      preferredFormation: tpl.formation,
      preferredMentality: tpl.mentality,
      tacticalSkill: clamp(tpl.baseOvr + 2 + Math.floor(rng() * 10), 62, 95),
      bio: tpl.coachBio,
      appearance: {
        ...generateAppearance(rng, false),
        accessory: idx % 2 === 0 ? 'glasses' : 'none',
        expression: 'determined',
      },
    };

    clubs[tpl.id] = {
      id: tpl.id,
      name: tpl.name,
      shortName: tpl.shortName,
      city: tpl.city,
      division: tpl.division,
      primaryColor: tpl.primaryColor,
      secondaryColor: tpl.secondaryColor,
      accentColor: tpl.accentColor,
      pattern: tpl.pattern,
      badgeShape: tpl.badgeShape,
      budget: tpl.budget,
      stadiumName: tpl.stadiumName,
      stadiumCapacity: tpl.stadiumCapacity,
      ticketPrice: tpl.division === 1 ? 65 : 40,
      facilities: {
        stadiumLevel: tpl.division === 1 ? 2 : 1,
        trainingLevel: tpl.division === 1 ? 2 : 1,
        medicalLevel: tpl.division === 1 ? 2 : 1,
        youthLevel: tpl.division === 1 ? 2 : 1,
      },
      sponsor: {
        ...sponsorBase,
        perRoundIncome: Math.round(sponsorBase.perRoundIncome * divScale),
        winBonus: Math.round(sponsorBase.winBonus * divScale),
        goalBonus: Math.round(sponsorBase.goalBonus * divScale),
        roundsLeft: 22,
      },
      formation: tpl.formation,
      mentality: tpl.mentality,
      pressing: 'MEDIUM',
      coach,
      boardConfidence: 76,
      reputation: tpl.reputation,
      financeHistory: [
        {
          id: `fin_init_${tpl.id}`,
          round: 0,
          label: 'Orçamento inicial da temporada',
          amount: tpl.budget,
          type: 'income',
        },
      ],
      loanDebt: 0,
    };
  });

  // 2. Place Iconic Blueprint Players
  const clubRosterCounts: Record<string, Record<Position, number>> = {};
  const clubUsedNumbers: Record<string, Set<number>> = {};
  CLUB_TEMPLATES.forEach((c) => {
    clubRosterCounts[c.id] = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
    clubUsedNumbers[c.id] = new Set();
  });

  ICONIC_BLUEPRINTS.forEach((bp) => {
    const id = `pl_iconic_${playerCounter++}`;
    usedNames.add(bp.name);
    const stats = generateStatsForPosition(bp.position, bp.overall, rng);
    const player: Player = {
      id,
      name: bp.name,
      nickname: bp.nickname,
      age: bp.age,
      nationality: bp.nationality,
      position: bp.position,
      role: bp.role,
      shirtNumber: bp.shirtNumber,
      overall: bp.overall,
      potential: bp.potential,
      rarity: bp.rarity,
      stats,
      stamina: 100,
      morale: 85,
      form: 78,
      value: calculatePlayerValue(bp.overall, bp.age, bp.potential),
      wage: calculatePlayerWage(bp.overall),
      contractSeasons: 3,
      yellowCardsSeason: 0,
      suspendedMatches: 0,
      injuredMatches: 0,
      goalsSeason: 0,
      assistsSeason: 0,
      matchesPlayed: 0,
      ratingSum: 0,
      traits: bp.traits,
      bio: bp.bio,
      appearance: bp.appearance,
      clubId: bp.clubId,
      isStarter: false,
      isIconic: true,
    };
    players[id] = player;
    if (bp.clubId) {
      clubRosterCounts[bp.clubId][bp.position]++;
      clubUsedNumbers[bp.clubId].add(bp.shirtNumber);
    }
  });

  // 3. Fill every club to 18 players (2 GK, 6 DEF, 6 MID, 4 FWD)
  const targetComposition: { pos: Position; roles: SpecificRole[]; count: number }[] = [
    { pos: 'GK', roles: ['GOL'], count: 2 },
    { pos: 'DEF', roles: ['ZAG', 'ZAG', 'LAT', 'LAT', 'ZAG', 'LAT'], count: 6 },
    { pos: 'MID', roles: ['VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'VOL'], count: 6 },
    { pos: 'FWD', roles: ['ATA', 'ATA', 'PON', 'PON'], count: 4 },
  ];

  CLUB_TEMPLATES.forEach((tpl) => {
    const usedNums = clubUsedNumbers[tpl.id];
    const nextShirtNumber = (pos: Position) => {
      const preferred =
        pos === 'GK'
          ? [1, 12, 23]
          : pos === 'DEF'
            ? [2, 3, 4, 6, 13, 14, 15, 22]
            : pos === 'MID'
              ? [5, 8, 10, 16, 18, 20, 21, 25]
              : [7, 9, 11, 17, 19, 27, 29];
      for (const n of preferred) {
        if (!usedNums.has(n)) {
          usedNums.add(n);
          return n;
        }
      }
      for (let n = 1; n <= 99; n++) {
        if (!usedNums.has(n)) {
          usedNums.add(n);
          return n;
        }
      }
      return 99;
    };

    targetComposition.forEach(({ pos, roles, count }) => {
      const existing = clubRosterCounts[tpl.id][pos];
      for (let i = existing; i < count; i++) {
        const isBenchDepth = i >= Math.ceil(count * 0.65);
        const age = clamp(17 + Math.floor(rng() * 17), 17, 34);
        const ovrDelta = isBenchDepth ? -6 + Math.floor(rng() * 6) : -3 + Math.floor(rng() * 8);
        const overall = clamp(tpl.baseOvr + ovrDelta, 54, 85);
        const potential = clamp(overall + (age <= 22 ? Math.floor(rng() * 13) + 3 : Math.floor(rng() * 4)), overall, 93);
        const role = roles[i % roles.length];
        const id = `pl_${playerCounter++}`;
        const player: Player = {
          id,
          name: uniqueName(),
          age,
          nationality: pick(NATIONALITIES, rng),
          position: pos,
          role,
          shirtNumber: nextShirtNumber(pos),
          overall,
          potential,
          rarity: getRarity(overall, potential),
          stats: generateStatsForPosition(pos, overall, rng),
          stamina: 95 + Math.floor(rng() * 6),
          morale: 72 + Math.floor(rng() * 18),
          form: 65 + Math.floor(rng() * 20),
          value: calculatePlayerValue(overall, age, potential),
          wage: calculatePlayerWage(overall),
          contractSeasons: 1 + Math.floor(rng() * 4),
          yellowCardsSeason: 0,
          suspendedMatches: 0,
          injuredMatches: 0,
          goalsSeason: 0,
          assistsSeason: 0,
          matchesPlayed: 0,
          ratingSum: 0,
          traits: pickRandomTraits(pos, overall, rng),
          bio: pick(BIO_TEMPLATES[pos], rng),
          appearance: generateAppearance(rng, overall >= 79),
          clubId: tpl.id,
          isStarter: false,
        };
        players[id] = player;
      }
    });

    const clubPlayers = Object.values(players).filter((p) => p.clubId === tpl.id);
    autoPickStarters(clubPlayers);
  });

  // 4. Add 34 additional Free Agents across all positions & tiers (total 40 Free Agents!)
  const freePositions: { pos: Position; role: SpecificRole }[] = [
    { pos: 'GK', role: 'GOL' },
    { pos: 'DEF', role: 'ZAG' },
    { pos: 'DEF', role: 'LAT' },
    { pos: 'MID', role: 'VOL' },
    { pos: 'MID', role: 'MEI' },
    { pos: 'FWD', role: 'PON' },
    { pos: 'FWD', role: 'ATA' },
  ];
  for (let i = 0; i < 34; i++) {
    const spec = freePositions[i % freePositions.length];
    const age = clamp(17 + Math.floor(rng() * 16), 17, 33);
    const overall = clamp(60 + Math.floor(rng() * 18), 60, 79);
    const potential = clamp(overall + (age <= 21 ? 6 + Math.floor(rng() * 10) : Math.floor(rng() * 4)), overall, 91);
    const id = `pl_free_${playerCounter++}`;
    players[id] = {
      id,
      name: uniqueName(),
      age,
      nationality: pick(NATIONALITIES, rng),
      position: spec.pos,
      role: spec.role,
      shirtNumber: 1 + Math.floor(rng() * 30),
      overall,
      potential,
      rarity: getRarity(overall, potential),
      stats: generateStatsForPosition(spec.pos, overall, rng),
      stamina: 95,
      morale: 75,
      form: 70,
      value: calculatePlayerValue(overall, age, potential),
      wage: calculatePlayerWage(overall),
      contractSeasons: 2,
      yellowCardsSeason: 0,
      suspendedMatches: 0,
      injuredMatches: 0,
      goalsSeason: 0,
      assistsSeason: 0,
      matchesPlayed: 0,
      ratingSum: 0,
      traits: pickRandomTraits(spec.pos, overall, rng),
      bio: `Agente livre em busca de uma chance para mostrar seu futebol na Liga Estrela.`,
      appearance: generateAppearance(rng, overall >= 76),
      clubId: null,
      isStarter: false,
    };
  }

  // 5. Generate full season fixtures for Série A & Série B
  const serieAIds = CLUB_TEMPLATES.filter((c) => c.division === 1).map((c) => c.id);
  const serieBIds = CLUB_TEMPLATES.filter((c) => c.division === 2).map((c) => c.id);
  const fixtures = [
    ...generateFixturesForDivision(serieAIds, 1, referees, rng),
    ...generateFixturesForDivision(serieBIds, 2, referees, rng),
  ];

  const userClub = clubs[userClubId] || clubs['cl_sol_nascente'];

  return {
    saveVersion: 1,
    managerName: managerName || 'Técnico Estrela',
    userClubId: userClub.id,
    season: 2026,
    currentRound: 1,
    totalRounds: 22,
    clubs,
    players,
    referees,
    fixtures,
    incomingOffers: [],
    newsFeed: [
      {
        id: 'news_welcome',
        round: 1,
        title: `${managerName || 'Novo Técnico'} assume o comando do ${userClub.name}!`,
        body: `A diretoria confia em você para levar o ${userClub.name} ao topo com orçamento inicial de Cr$ ${(userClub.budget / 1_000_000).toFixed(2).replace('.', ',')}M. A bola vai rolar na Liga Estrela!`,
        category: 'league',
      },
      {
        id: 'news_stars',
        round: 1,
        title: 'Temporada promete duelo épico de craques',
        body: 'Renzo Takahashi, Dante Valença, Kairo Mendes e mais de 470 atletas entram em campo nesta temporada histórica.',
        category: 'league',
      },
    ],
    history: [],
    soundEnabled: true,
  };
}

export function regenerateSeasonFixtures(state: GameState): Fixture[] {
  const rng = createRng(state.season * 7919 + 1337);
  const serieAIds = Object.values(state.clubs)
    .filter((c) => c.division === 1)
    .map((c) => c.id);
  const serieBIds = Object.values(state.clubs)
    .filter((c) => c.division === 2)
    .map((c) => c.id);
  return [
    ...generateFixturesForDivision(serieAIds, 1, state.referees, rng),
    ...generateFixturesForDivision(serieBIds, 2, state.referees, rng),
  ];
}

export function getClubListForSetup() {
  return CLUB_TEMPLATES.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    city: c.city,
    division: c.division,
    primaryColor: c.primaryColor,
    secondaryColor: c.secondaryColor,
    accentColor: c.accentColor,
    pattern: c.pattern,
    badgeShape: c.badgeShape,
    stadiumName: c.stadiumName,
    stadiumCapacity: c.stadiumCapacity,
    budget: c.budget,
    reputation: c.reputation,
    baseOvr: c.baseOvr,
  }));
}
