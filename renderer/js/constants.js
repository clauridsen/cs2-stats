export const MAX_FRIENDS = 8;
export const POSITIVE_COLOR = '#22c55e';
export const NEGATIVE_COLOR = '#ef4444';
export const PLAYER_COLORS = [
  '#3b82f6',
  '#f59e0b',
  '#22c55e',
  '#ec4899',
  '#a855f7',
  '#06b6d4',
  '#ef4444',
  '#14b8a6',
  '#eab308',
];

const SOURCE_LABELS = {
  all: 'Alle kilder',
  matchmaking: 'Matchmaking',
  premier: 'Premier',
  matchmaking_competitive: 'Competitive',
  matchmaking_wingman: 'Wingman',
  faceit: 'FACEIT',
  renown: 'Renown',
  gamersclub: 'Gamers Club',
};

export function sourceLabel(source) {
  if (SOURCE_LABELS[source]) return SOURCE_LABELS[source];
  if (!source) return 'Ukendt';
  return source.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// Index = rank number returned by the API (1–18).
export const COMPETITIVE_RANKS = [
  '',
  'Silver I',
  'Silver II',
  'Silver III',
  'Silver IV',
  'Silver Elite',
  'Silver Elite Master',
  'Gold Nova I',
  'Gold Nova II',
  'Gold Nova III',
  'Gold Nova Master',
  'Master Guardian I',
  'Master Guardian II',
  'Master Guardian Elite',
  'Distinguished Master Guardian',
  'Legendary Eagle',
  'Legendary Eagle Master',
  'Supreme Master First Class',
  'Global Elite',
];

export const competitiveRankName = (rank) => COMPETITIVE_RANKS[rank] || String(rank);

const PREMIER_TIERS = [
  [5000, '#b0c3d9'],
  [10000, '#5e98d9'],
  [15000, '#4b69ff'],
  [20000, '#8847ff'],
  [25000, '#d32ce6'],
  [30000, '#eb4b4b'],
];

export function premierColor(rating) {
  const tier = PREMIER_TIERS.find(([limit]) => rating < limit);
  return tier ? tier[1] : '#e4ae39';
}

export function faceitColor(level) {
  if (level <= 1) return '#eeeeee';
  if (level <= 3) return '#1ce400';
  if (level <= 7) return '#ffc800';
  if (level <= 9) return '#ff6309';
  return '#fe1f00';
}

// Goals are rough estimates per Premier bracket on Leetify's 0–100 scale.
// Leetify does not publish its benchmarks.
export const PREMIER_BRACKETS = [
  { label: '< 5.000', min: 0, max: 4999, goal: { aim: 30, positioning: 35, utility: 30 } },
  { label: '5.000 – 9.999', min: 5000, max: 9999, goal: { aim: 40, positioning: 42, utility: 38 } },
  {
    label: '10.000 – 14.999',
    min: 10000,
    max: 14999,
    goal: { aim: 50, positioning: 48, utility: 46 },
  },
  {
    label: '15.000 – 19.999',
    min: 15000,
    max: 19999,
    goal: { aim: 60, positioning: 55, utility: 55 },
  },
  {
    label: '20.000 – 24.999',
    min: 20000,
    max: 24999,
    goal: { aim: 68, positioning: 61, utility: 63 },
  },
  {
    label: '25.000 – 29.999',
    min: 25000,
    max: 29999,
    goal: { aim: 76, positioning: 67, utility: 70 },
  },
  { label: '30.000+', min: 30000, max: Infinity, goal: { aim: 85, positioning: 74, utility: 78 } },
];

// Keys match Steam's "total_kills_<key>" stats.
export const WEAPONS = {
  ak47: { name: 'AK-47', category: 'Rifle' },
  m4a1: { name: 'M4A4 / M4A1-S', category: 'Rifle' },
  famas: { name: 'FAMAS', category: 'Rifle' },
  galilar: { name: 'Galil AR', category: 'Rifle' },
  aug: { name: 'AUG', category: 'Rifle' },
  sg556: { name: 'SG 553', category: 'Rifle' },
  awp: { name: 'AWP', category: 'Sniper' },
  ssg08: { name: 'SSG 08', category: 'Sniper' },
  scar20: { name: 'SCAR-20', category: 'Sniper' },
  g3sg1: { name: 'G3SG1', category: 'Sniper' },
  deagle: { name: 'Desert Eagle', category: 'Pistol' },
  glock: { name: 'Glock-18', category: 'Pistol' },
  hkp2000: { name: 'P2000 / USP-S', category: 'Pistol' },
  p250: { name: 'P250', category: 'Pistol' },
  elite: { name: 'Dual Berettas', category: 'Pistol' },
  fiveseven: { name: 'Five-SeveN', category: 'Pistol' },
  tec9: { name: 'Tec-9', category: 'Pistol' },
  cz75a: { name: 'CZ75-Auto', category: 'Pistol' },
  revolver: { name: 'R8 Revolver', category: 'Pistol' },
  mac10: { name: 'MAC-10', category: 'SMG' },
  mp9: { name: 'MP9', category: 'SMG' },
  mp7: { name: 'MP7 / MP5-SD', category: 'SMG' },
  ump45: { name: 'UMP-45', category: 'SMG' },
  p90: { name: 'P90', category: 'SMG' },
  bizon: { name: 'PP-Bizon', category: 'SMG' },
  nova: { name: 'Nova', category: 'Heavy' },
  xm1014: { name: 'XM1014', category: 'Heavy' },
  mag7: { name: 'MAG-7', category: 'Heavy' },
  sawedoff: { name: 'Sawed-Off', category: 'Heavy' },
  m249: { name: 'M249', category: 'Heavy' },
  negev: { name: 'Negev', category: 'Heavy' },
  knife: { name: 'Kniv', category: 'Andet' },
  hegrenade: { name: 'HE-granat', category: 'Andet' },
  molotov: { name: 'Molotov / Incendiary', category: 'Andet' },
  taser: { name: 'Zeus x27', category: 'Andet' },
};

export const WEAPON_CATEGORY_COLORS = {
  Rifle: '#3b82f6',
  Sniper: '#a855f7',
  Pistol: '#22c55e',
  SMG: '#f59e0b',
  Heavy: '#ef4444',
  Andet: '#64748b',
};
