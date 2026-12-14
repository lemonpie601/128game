// 밤의 생존자 128 — 게임 데이터 (캐릭터, 무기, 진화, 패시브, 적, 메타 업그레이드)

export const CHARACTERS = [
  {
    id: 'allen',
    name: '알렌',
    title: '혈월의 기사',
    desc: '균형 잡힌 능력치와 넓은 성검 휩으로 초반 무리를 쓸어버립니다.',
    weapon: 'whip',
    color: '#e63946',
    accent: '#ffd166',
    cape: '#8d0801',
    stats: { maxHp: 120, moveSpeed: 155, might: 1.1, cooldown: 1.0, area: 1.0, amount: 0, magnet: 75, regen: 0.2, crit: 0.08, armor: 1 },
    badge: 'HP +20 · 공격력 +10%'
  },
  {
    id: 'selena',
    name: '셀레나',
    title: '서리 마도사',
    desc: '빠른 주문 시전과 추가 투사체로 원거리에서 적을 제압합니다.',
    weapon: 'wand',
    color: '#4cc9f0',
    accent: '#bde0fe',
    cape: '#3a0ca3',
    stats: { maxHp: 95, moveSpeed: 152, might: 1.0, cooldown: 0.88, area: 1.05, amount: 1, magnet: 85, regen: 0.1, crit: 0.06, armor: 0 },
    badge: '쿨다운 -12% · 투사체 +1'
  },
  {
    id: 'kain',
    name: '카인',
    title: '그림자 암살자',
    desc: '압도적인 기동력과 치명타로 보스와 엘리트 처치에 특화되어 있습니다.',
    weapon: 'knife',
    color: '#a8dadc',
    accent: '#ffbe0b',
    cape: '#1d3557',
    stats: { maxHp: 100, moveSpeed: 178, might: 1.05, cooldown: 0.95, area: 1.0, amount: 0, magnet: 80, regen: 0.1, crit: 0.22, armor: 0 },
    badge: '이속 +15% · 치명타 +15%'
  },
  {
    id: 'luna',
    name: '루나',
    title: '성녀의 수호',
    desc: '수호 성서와 강력한 체력 재생, 넓은 자석 범위로 안정적인 생존을 보장합니다.',
    weapon: 'bible',
    color: '#ffd166',
    accent: '#ffffff',
    cape: '#7209b7',
    stats: { maxHp: 110, moveSpeed: 150, might: 0.95, cooldown: 1.0, area: 1.15, amount: 0, magnet: 115, regen: 0.7, crit: 0.05, armor: 1 },
    badge: '범위 +15% · 자석 +45% · 재생'
  }
];

export const WEAPONS = {
  whip: {
    id: 'whip',
    name: '성검 휩',
    icon: '⚔️',
    color: '#ff4d6d',
    maxLevel: 8,
    evoPassive: 'hollow_heart',
    evoId: 'bloody_tear',
    desc: '수평으로 강하게 베어 적을 밀쳐냅니다.',
    levels: [
      '전방으로 성검을 휘둘러 수평 타격',
      '전후방 양방향으로 동시 타격 (+1)',
      '기본 피해 +8, 타격 범위 +15%',
      '기본 피해 +8, 쿨다운 감소',
      '타격 수 +1 (상단 추가 타격)',
      '기본 피해 +10, 타격 범위 +15%',
      '기본 피해 +12, 넉백 강화',
      '기본 피해 +15, 광폭 연타 완성'
    ]
  },
  wand: {
    id: 'wand',
    name: '마력 화살',
    icon: '🪄',
    color: '#4cc9f0',
    maxLevel: 8,
    evoPassive: 'empty_tome',
    evoId: 'holy_wand',
    desc: '가장 가까운 적에게 유도 마력탄을 발사합니다.',
    levels: [
      '가장 가까운 적에게 마력 화살 발사',
      '투사체 +1 발사',
      '쿨다운 15% 감소, 피해 +5',
      '투사체 +1 발사',
      '기본 피해 +8, 관통 +1',
      '투사체 +1 발사',
      '쿨다운 15% 감소, 피해 +8',
      '투사체 +1, 관통 +1, 피해 +10'
    ]
  },
  bible: {
    id: 'bible',
    name: '수호 성서',
    icon: '📖',
    color: '#ffd166',
    maxLevel: 8,
    evoPassive: 'spellbinder',
    evoId: 'unholy_vespers',
    desc: '주위를 공전하며 다가오는 적을 갈아버립니다.',
    levels: [
      '주위를 공전하는 성서 1권 소환',
      '성서 +1권 추가',
      '회전 속도 +25%, 범위 +15%',
      '지속시간 +0.7초, 피해 +6',
      '성서 +1권 추가',
      '회전 속도 +25%, 범위 +15%',
      '지속시간 +0.8초, 피해 +8',
      '성서 +1권, 피해 +10 (압도적 방어막)'
    ]
  },
  garlic: {
    id: 'garlic',
    name: '마늘 결계',
    icon: '🧄',
    color: '#c7f9cc',
    maxLevel: 8,
    evoPassive: 'pummarola',
    evoId: 'soul_eater',
    desc: '주변에 성스러운 결계를 펼쳐 지속 피해와 넉백을 줍니다.',
    levels: [
      '주변 적에게 지속 피해와 넉백 부여',
      '결계 범위 +25%, 피해 +3',
      '타격 주기 단축, 피해 +3',
      '결계 범위 +20%, 피해 +4',
      '타격 주기 단축, 넉백 증가',
      '결계 범위 +20%, 피해 +5',
      '타격 주기 단축, 피해 +5',
      '결계 범위 +25%, 피해 +8'
    ]
  },
  lightning: {
    id: 'lightning',
    name: '번개 반지',
    icon: '⚡',
    color: '#ffe66d',
    maxLevel: 8,
    evoPassive: 'duplicator',
    evoId: 'thunder_loop',
    desc: '무작위 적의 머리 위로 강력한 벼락을 내립니다.',
    levels: [
      '무작위 적에게 광역 낙뢰 1회',
      '낙뢰 +1회, 범위 +15%',
      '기본 피해 +12, 쿨다운 감소',
      '낙뢰 +1회, 범위 +15%',
      '기본 피해 +15, 쿨다운 감소',
      '낙뢰 +1회',
      '기본 피해 +18, 범위 +20%',
      '낙뢰 +2회, 피해 +20'
    ]
  },
  knife: {
    id: 'knife',
    name: '단검 연사',
    icon: '🗡️',
    color: '#e0fbfc',
    maxLevel: 8,
    evoPassive: 'bracer',
    evoId: 'thousand_edge',
    desc: '바라보는 방향으로 초고속 단검을 연속 투척합니다.',
    levels: [
      '바라보는 방향으로 단검 투척',
      '단검 +1개 연사',
      '피해 +5, 단검 +1개 연사',
      '관통 +1, 쿨다운 감소',
      '단검 +1개 연사',
      '피해 +6, 단검 +1개 연사',
      '관통 +1, 피해 +7',
      '단검 +2개, 피해 +8 (폭풍 연사)'
    ]
  },
  fire: {
    id: 'fire',
    name: '화염 지팡이',
    icon: '🔥',
    color: '#ff6b35',
    maxLevel: 8,
    evoPassive: 'spinach',
    evoId: 'hellfire',
    desc: '폭발하는 고화력 화염구를 부채꼴로 발사합니다.',
    levels: [
      '적에게 폭발하는 화염구 2발 발사',
      '기본 피해 +12, 폭발 범위 증가',
      '화염구 +1발 발사',
      '기본 피해 +14, 쿨다운 감소',
      '화염구 +1발, 폭발 범위 증가',
      '기본 피해 +16, 관통 +1',
      '화염구 +1발, 피해 +15',
      '기본 피해 +22, 대형 폭발 완성'
    ]
  },
  water: {
    id: 'water',
    name: '성수 병',
    icon: '🧪',
    color: '#38bdf8',
    maxLevel: 8,
    evoPassive: 'attractorb',
    evoId: 'la_borra',
    desc: '적에게 떨어져 푸른 화염 지대를 생성합니다.',
    levels: [
      '성수 병 1개 투척, 지속 피해 지대 생성',
      '성수 병 +1개, 범위 +15%',
      '지속시간 +0.6초, 피해 +5',
      '성수 병 +1개, 범위 +15%',
      '지속시간 +0.7초, 피해 +6',
      '성수 병 +1개',
      '범위 +20%, 피해 +8',
      '성수 병 +1개, 피해 +10, 지속 +0.8초'
    ]
  }
};

export const EVOLUTIONS = {
  bloody_tear: {
    id: 'bloody_tear',
    base: 'whip',
    passive: 'hollow_heart',
    name: '혈월의 채찍',
    icon: '🩸',
    color: '#ff0a54',
    desc: '[진화] 치명타가 터지며 타격 시 체력을 흡수합니다!'
  },
  holy_wand: {
    id: 'holy_wand',
    base: 'wand',
    passive: 'empty_tome',
    name: '성스러운 지팡이',
    icon: '✨',
    color: '#90e0ef',
    desc: '[진화] 쿨다운 없이 끊임없이 마력탄을 쏟아붓습니다!'
  },
  unholy_vespers: {
    id: 'unholy_vespers',
    base: 'bible',
    passive: 'spellbinder',
    name: '영원의 성서',
    icon: '📕',
    color: '#f72585',
    desc: '[진화] 사라지지 않고 영구히 초고속 회전하는 붉은 성서!'
  },
  soul_eater: {
    id: 'soul_eater',
    base: 'garlic',
    passive: 'pummarola',
    name: '영혼 포식자',
    icon: '💀',
    color: '#9d4edd',
    desc: '[진화] 적의 영혼을 흡수해 체력을 회복하고 파괴력이 증가합니다!'
  },
  thunder_loop: {
    id: 'thunder_loop',
    base: 'lightning',
    passive: 'duplicator',
    name: '천둥의 고리',
    icon: '🌩️',
    color: '#00f5d4',
    desc: '[진화] 낙뢰가 떨어진 곳에 2차 연쇄 번개 폭발이 발생합니다!'
  },
  thousand_edge: {
    id: 'thousand_edge',
    base: 'knife',
    passive: 'bracer',
    name: '천 개의 칼날',
    icon: '⚔️',
    color: '#00bbf9',
    desc: '[진화] 바라보는 방향으로 끝없는 칼날의 폭풍을 발사합니다!'
  },
  hellfire: {
    id: 'hellfire',
    base: 'fire',
    passive: 'spinach',
    name: '지옥불',
    icon: '☄️',
    color: '#ff4800',
    desc: '[진화] 모든 적을 관통하는 거대한 운석 화염구를 발사합니다!'
  },
  la_borra: {
    id: 'la_borra',
    base: 'water',
    passive: 'attractorb',
    name: '라 보라',
    icon: '🌊',
    color: '#00f5d4',
    desc: '[진화] 성수 지대가 거대해지며 플레이어를 따라 이동합니다!'
  }
};

export const PASSIVES = {
  spinach: {
    id: 'spinach',
    name: '시금치',
    icon: '🌿',
    maxLevel: 5,
    stat: 'might',
    perLevel: 0.12,
    evoFor: '화염 지팡이',
    desc: '모든 무기 공격력 +12% (레벨당)'
  },
  empty_tome: {
    id: 'empty_tome',
    name: '고대 마도서',
    icon: '📘',
    maxLevel: 5,
    stat: 'cooldown',
    perLevel: -0.08,
    evoFor: '마력 화살',
    desc: '모든 무기 쿨다운 -8% (레벨당)'
  },
  bracer: {
    id: 'bracer',
    name: '질풍의 장갑',
    icon: '🧤',
    maxLevel: 5,
    stat: 'speed',
    perLevel: 0.08,
    evoFor: '단검 연사',
    desc: '이동속도 +8%, 투사체 속도 +12% (레벨당)'
  },
  duplicator: {
    id: 'duplicator',
    name: '복제 반지',
    icon: '💍',
    maxLevel: 2,
    stat: 'amount',
    perLevel: 1,
    evoFor: '번개 반지',
    desc: '모든 무기 투사체/타격 수 +1 (레벨당)'
  },
  spellbinder: {
    id: 'spellbinder',
    name: '주문 결속기',
    icon: '🔮',
    maxLevel: 5,
    stat: 'area',
    perLevel: 0.12,
    evoFor: '수호 성서',
    desc: '공격 범위 & 지속시간 +12% (레벨당)'
  },
  hollow_heart: {
    id: 'hollow_heart',
    name: '공허의 심장',
    icon: '❤️',
    maxLevel: 5,
    stat: 'maxHp',
    perLevel: 0.22,
    evoFor: '성검 휩',
    desc: '최대 체력 +22% 및 즉시 회복 (레벨당)'
  },
  attractorb: {
    id: 'attractorb',
    name: '자석 오브',
    icon: '🧲',
    maxLevel: 5,
    stat: 'magnet',
    perLevel: 0.4,
    evoFor: '성수 병',
    desc: '경험치 보석 흡수 범위 +40% (레벨당)'
  },
  pummarola: {
    id: 'pummarola',
    name: '피의 성배',
    icon: '🍷',
    maxLevel: 5,
    stat: 'regen',
    perLevel: 0.65,
    evoFor: '마늘 결계',
    desc: '초당 체력 재생 +0.65, 방어력 +0.5 (레벨당)'
  }
};

export const ENEMY_TYPES = {
  bat: {
    id: 'bat',
    name: '피박쥐',
    hp: 14,
    speed: 78,
    damage: 7,
    radius: 11,
    xp: 2,
    color: '#9d4edd',
    eyeColor: '#ff0a54',
    shape: 'bat',
    knockbackRes: 0.0
  },
  skeleton: {
    id: 'skeleton',
    name: '해골 병사',
    hp: 34,
    speed: 58,
    damage: 10,
    radius: 13,
    xp: 4,
    color: '#e2e8f0',
    eyeColor: '#38bdf8',
    shape: 'skeleton',
    knockbackRes: 0.1
  },
  zombie: {
    id: 'zombie',
    name: '역병 좀비',
    hp: 62,
    speed: 44,
    damage: 13,
    radius: 15,
    xp: 6,
    color: '#65a30d',
    eyeColor: '#facc15',
    shape: 'zombie',
    knockbackRes: 0.25
  },
  ghost: {
    id: 'ghost',
    name: '심연의 망령',
    hp: 46,
    speed: 68,
    damage: 12,
    radius: 14,
    xp: 7,
    color: '#67e8f9',
    eyeColor: '#ffffff',
    shape: 'ghost',
    knockbackRes: 0.35
  },
  werewolf: {
    id: 'werewolf',
    name: '광포한 늑대인간',
    hp: 95,
    speed: 96,
    damage: 16,
    radius: 16,
    xp: 12,
    color: '#a16207',
    eyeColor: '#ef4444',
    shape: 'wolf',
    knockbackRes: 0.35
  },
  vampire: {
    id: 'vampire',
    name: '뱀파이어 귀족',
    hp: 155,
    speed: 66,
    damage: 18,
    radius: 16,
    xp: 18,
    color: '#be123c',
    eyeColor: '#fde047',
    shape: 'vampire',
    ranged: true,
    knockbackRes: 0.5
  },
  golem: {
    id: 'golem',
    name: '흑요석 골렘',
    hp: 320,
    speed: 40,
    damage: 24,
    radius: 22,
    xp: 28,
    color: '#475569',
    eyeColor: '#f97316',
    shape: 'golem',
    knockbackRes: 0.8
  },
  miniboss: {
    id: 'miniboss',
    name: '고대의 사신 기사',
    hp: 850,
    speed: 74,
    damage: 25,
    radius: 27,
    xp: 60,
    color: '#f59e0b',
    eyeColor: '#ff0054',
    shape: 'boss',
    isElite: true,
    dropsChest: true,
    knockbackRes: 0.85
  },
  finalboss: {
    id: 'finalboss',
    name: '적월의 군주 노스페라투',
    hp: 6500,
    speed: 82,
    damage: 34,
    radius: 36,
    xp: 300,
    color: '#dc2626',
    eyeColor: '#fef08a',
    shape: 'finalboss',
    isFinalBoss: true,
    ranged: true,
    dropsChest: true,
    knockbackRes: 0.95
  }
};

export const META_UPGRADES = [
  { id: 'might', name: '공격력 강화', icon: '⚔️', maxLevel: 5, baseCost: 120, desc: '기본 공격력 +8% (레벨당)' },
  { id: 'maxHp', name: '생명력 강화', icon: '❤️', maxLevel: 5, baseCost: 100, desc: '최대 체력 +15 (레벨당)' },
  { id: 'speed', name: '기동력 강화', icon: '👟', maxLevel: 5, baseCost: 110, desc: '이동속도 +5% (레벨당)' },
  { id: 'magnet', name: '영혼 자석', icon: '🧲', maxLevel: 5, baseCost: 90, desc: '보석 획득 범위 +15% (레벨당)' },
  { id: 'greed', name: '탐욕의 축복', icon: '🪙', maxLevel: 5, baseCost: 130, desc: '골드 & 경험치 획득 +10% (레벨당)' },
  { id: 'revival', name: '불사의 계약', icon: '🪽', maxLevel: 2, baseCost: 400, desc: '사망 시 체력 50%로 부활 +1회' }
];

// Wave timeline (seconds)
export const WAVE_SCHEDULE = [
  { start: 0,   end: 45,  pool: ['bat', 'skeleton'], spawnRate: 1.0, maxEnemies: 45, hpScale: 1.0 },
  { start: 45,  end: 90,  pool: ['bat', 'skeleton', 'zombie'], spawnRate: 1.45, maxEnemies: 70, hpScale: 1.25 },
  { start: 90,  end: 150, pool: ['skeleton', 'zombie', 'ghost'], spawnRate: 1.85, maxEnemies: 95, hpScale: 1.6 },
  { start: 150, end: 240, pool: ['zombie', 'ghost', 'werewolf', 'bat'], spawnRate: 2.3, maxEnemies: 125, hpScale: 2.1 },
  { start: 240, end: 330, pool: ['werewolf', 'ghost', 'vampire', 'skeleton'], spawnRate: 2.8, maxEnemies: 155, hpScale: 2.8 },
  { start: 330, end: 450, pool: ['werewolf', 'vampire', 'golem', 'ghost'], spawnRate: 3.3, maxEnemies: 185, hpScale: 3.8 },
  { start: 450, end: 600, pool: ['vampire', 'golem', 'werewolf'], spawnRate: 4.0, maxEnemies: 220, hpScale: 5.0 },
  { start: 600, end: 99999, pool: ['vampire', 'golem', 'werewolf', 'ghost'], spawnRate: 4.8, maxEnemies: 260, hpScale: 6.5 }
];
