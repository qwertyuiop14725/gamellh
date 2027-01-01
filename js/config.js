/* ============================================================
 * config.js  ——  数值中枢（改玩法只动这里）
 * ============================================================ */

/* 每帧共享的时间戳，供动画使用（避免逐帧调用 performance.now） */
let NOW = 0;

const CFG = {
  W: 450,          // 逻辑宽
  H: 800,          // 逻辑高

  stars: 90,
  caps: {          // 实体上限，超了就不再生成，保证帧率稳定
    bullets: 320,    // 后期弹幕密度更高，放宽上限
    particles: 110,
    enemies: 42,
    powerups: 8
  },

  player: {
    r: 14,           // 绘制半径
    hitR: 7.5,       // 判定半径（略大于极小判定，配合扫掠碰撞保证命中一致性）
    speed: 340,      // 拖动跟随速度
    lives: 3,
    invuln: 1.6,
    startWeapon: 'vulcan'
  },

  combo: { window: 2.2, max: 6 },

  bomb: { start: 2, max: 5, damage: 14, scorePerCharge: 7000 },

  powerup: { dropChance: 0.17, fallSpeed: 95, life: 11 },

  shield: { max: 3 },

  bossEvery: 5
};

/* ---------------- 武器 ----------------
 * 4 种武器，各自独立 1~3 级；拾取同类升级，拾取异类切换
 * rate: 射击间隔（秒）；dmg: 单发伤害
 */
const WEAPONS = {
  vulcan: {
    name: '速射炮', icon: '🔫', color: '#7fd6ff',
    desc: '高频直射，稳定输出',
    rate: [0.15, 0.13, 0.11],
    dmg: [1.2, 1.2, 1.3],
    shots: [1, 2, 3],          // 弹数
    spread: [0, 0.16, 0.24]    // 弧度
  },
  spread: {
    name: '散射炮', icon: '💥', color: '#ffd54f',
    desc: '扇形覆盖，清理杂兵',
    rate: [0.34, 0.30, 0.26],
    dmg: [1.0, 1.1, 1.2],
    shots: [3, 5, 7],
    spread: [0.30, 0.42, 0.54]
  },
  laser: {
    name: '激光', icon: '⚡', color: '#b388ff',
    desc: '持续贯穿，无视弹幕',
    dps: [11, 16, 24],
    width: [10, 14, 22]
  },
  missile: {
    name: '追踪弹', icon: '🚀', color: '#ff8a65',
    desc: '自动追踪，高单发伤害',
    rate: [0.50, 0.42, 0.34],
    dmg: [3.2, 3.6, 4.2],
    shots: [1, 2, 3],
    homing: [3.2, 3.6, 4.2]
  }
};

const WEAPON_KEYS = ['vulcan', 'spread', 'laser', 'missile'];

/* ---------------- 武器无限升级 ----------------
 * 表中数值覆盖 1~3 级；3 级之后按百分比继续成长，等级无上限。
 * 伤害/射速/弹数/追踪强度随等级持续膨胀，永不封顶。
 */
const WEAPON_GROWTH = {
  dmg: 0.16,        // 每级伤害 +16%（复利，无上限）
  dps: 0.16,        // 激光每秒伤害 +16%（无上限）
  rate: 0.05,       // 每级射击间隔 -5%（射速提升，无上限）
  rateFloor: 0.05,  // 射速下限（秒），防止逐帧开火；火力由伤害与弹数补足
  homing: 0.12,     // 每级追踪强度 +12%（无上限）
  shotsEvery: 3,    // 每升 3 级弹数 +1（无上限）
  spreadAdd: 0.035, // 每级扇形张角 +0.035 rad
  spreadMax: 1.35,  // 张角上限（纯几何限制，不影响火力）
  widthAdd: 2.2,    // 激光每级加宽
  widthMax: 52      // 激光宽度上限（纯视觉，不影响 dps）
};

/* 读武器属性：lv 超出表长时按百分比无限外推 */
function wstat(key, field, lv) {
  const arr = WEAPONS[key][field];
  if (!arr) return undefined;
  if (lv <= arr.length) return arr[lv - 1];
  const last = arr[arr.length - 1];
  const k = lv - arr.length;
  const G = WEAPON_GROWTH;
  switch (field) {
    case 'rate':   return Math.max(G.rateFloor, last * Math.pow(1 - G.rate, k));
    case 'dmg':
    case 'dps':    return last * Math.pow(1 + G.dmg, k);
    case 'homing': return last * Math.pow(1 + G.homing, k);
    case 'shots':  return last + Math.floor(k / G.shotsEvery);
    case 'spread': return Math.min(G.spreadMax, last + k * G.spreadAdd);
    case 'width':  return Math.min(G.widthMax, last + k * G.widthAdd);
  }
  return last;
}

/* ---------------- 敌人 ---------------- */
const ENEMIES = {
  scout: {
    name: '侦察机', hp: 2, r: 15, speed: 150, score: 10,
    color: '#ef5350', dark: '#b71c1c', light: '#ff8a80', pattern: 'dive'
  },
  fighter: {
    name: '战斗机', hp: 4, r: 18, speed: 88, score: 20,
    color: '#ffa726', dark: '#e65100', light: '#ffcc80', pattern: 'descend', fire: 2.4
  },
  weaver: {
    name: '织翼机', hp: 3, r: 16, speed: 105, score: 15,
    color: '#ab47bc', dark: '#4a148c', light: '#ce93d8', pattern: 'weave'
  },
  turret: {
    name: '炮台机', hp: 9, r: 20, speed: 75, score: 35,
    color: '#26c6da', dark: '#006064', light: '#80deea', pattern: 'hover', fire: 1.9, aimed: true
  },
  tank: {
    name: '重装舰', hp: 17, r: 27, speed: 42, score: 55,
    color: '#78909c', dark: '#37474f', light: '#b0bec5', pattern: 'slow', fire: 2.8, spread: 3
  },

  /* ---- 新增敌机（各自独特的移动 / 攻击方式） ---- */
  swarm: {
    name: '蜂群机', hp: 2, r: 11, speed: 172, score: 12,
    color: '#4dd0e1', dark: '#006064', light: '#b2ebf2',
    pattern: 'swarm', fire: 1.15, fireKind: 'rapid'      // 蛇行突进 + 高频快弹
  },
  sniper: {
    name: '狙击机', hp: 6, r: 17, speed: 72, score: 40,
    color: '#fdd835', dark: '#f57f17', light: '#fff59d',
    pattern: 'sniper', fire: 2.6, fireKind: 'snipe'      // 驻停蓄力 + 高速精准弹 + 瞬移换位
  },
  bomber: {
    name: '轰炸机', hp: 14, r: 24, speed: 55, score: 60,
    color: '#f06292', dark: '#880e4f', light: '#f8bbd0',
    pattern: 'bomber', fire: 2.2, fireKind: 'bomb'       // 投掷延时集束弹，爆散成环
  },
  ghost: {
    name: '幻影机', hp: 5, r: 16, speed: 98, score: 45,
    color: '#9fa8da', dark: '#283593', light: '#c5cae9',
    pattern: 'ghost', fire: 1.8, fireKind: 'fan'         // 周期虚化免疫 + 三向扇弹
  },
  spinner: {
    name: '回旋机', hp: 10, r: 19, speed: 64, score: 50,
    color: '#5c6bc0', dark: '#1a237e', light: '#9fa8da',
    pattern: 'spinner', fire: 0.17, fireKind: 'spiral'   // 悬停自旋，持续喷洒螺旋弹流
  }
};

const ENEMY_KEYS = ['scout', 'fighter', 'weaver', 'turret', 'tank',
                    'swarm', 'sniper', 'bomber', 'ghost', 'spinner'];

/* ---------------- Boss ---------------- */
const BOSSES = [
  {
    key: 'dreadnought', name: '无畏级战舰', hp: 240, r: 62,
    color: '#78909c', dark: '#37474f', light: '#cfd8dc', score: 800
  },
  {
    key: 'weaver', name: '织网者', hp: 320, r: 58,
    color: '#ab47bc', dark: '#4a148c', light: '#e1bee7', score: 1200
  },
  {
    key: 'fortress', name: '要塞核心', hp: 440, r: 66,
    color: '#26c6da', dark: '#006064', light: '#b2ebf2', score: 1800
  }
];

/* ---------------- 道具 ---------------- */
const POWERUPS = {
  weapon: { icon: 'W', color: '#7fd6ff', label: '武器' },
  shield: { icon: 'S', color: '#76ff03', label: '护盾' },
  bomb:   { icon: 'B', color: '#ff5252', label: '炸弹' }
};

/* ---------------- 波次生成 ----------------
 * 随机编排，每局都不一样；每 5 波一个 Boss
 */
function buildWave(n) {
  const ev = [];
  if (n % CFG.bossEvery === 0) {
    const bi = (Math.floor(n / CFG.bossEvery) - 1) % BOSSES.length;
    ev.push({ t: 0.8, kind: 'boss', boss: bi });
    return { ev, boss: true };
  }

  const pool = ['scout'];
  if (n >= 2) pool.push('fighter');
  if (n >= 3) pool.push('weaver', 'swarm');
  if (n >= 4) pool.push('turret', 'sniper');
  if (n >= 5) pool.push('bomber');
  if (n >= 6) pool.push('tank');
  if (n >= 7) pool.push('ghost');
  if (n >= 8) pool.push('spinner');
  // 10 波之后敌型越多，编组越密集（无上限压力来源之一）
  if (n >= 10 && n % 5 !== 0) pool.push('swarm', 'ghost', 'sniper');

  const forms = ['line', 'arc', 'column'];
  if (n >= 3) forms.push('sides');

  const groups = Math.min(3 + Math.floor(n / 2.5), 10);
  let t = 0.5;
  for (let g = 0; g < groups; g++) {
    const type = pool[Math.floor(Math.random() * pool.length)];
    // 单组数量随波次快速上升：后期同屏压力更大
    const count = Math.min(2 + Math.floor(Math.random() * 3 + n / 4), 9 + Math.floor(n / 8));
    const form = forms[Math.floor(Math.random() * forms.length)];
    ev.push({ t, kind: 'group', type, count, form });
    // 编组间隔随波次压缩：敌潮一波接一波
    t += Math.max(0.75, 1.5 - n * 0.02) + Math.random() * 1.1;
  }
  return { ev, boss: false };
}

/* ============================================================
 * 敌人无限成长（核心机制）
 * 所有属性按波次百分比复利增长，没有任何上限：
 * 血量 / 移速 / 弹速 / 射速 / 连射数 全部持续膨胀，
 * 且成长曲线后期反超玩家，最终形成碾压级压力。
 * ============================================================ */
const GROWTH = {
  hp: 0.13,         // 每波血量 +13%（复利，无上限）
  accelFrom: 11,    // 该波之后血量再叠加加速膨胀
  accel: 0.09,      // 加速段每波额外 +9%（复利）
  speed: 0.015,     // 每波移速 +1.5%（复利，无上限）
  fire: 0.035,      // 每波射击间隔 -3.5%（射速提升，无上限）
  fireFloor: 0.30,  // 通用射击间隔下限（防极端卡帧；强度由连射数与弹速补足）
  fastFloor: 0.08,  // 高频武器的绝对下限（蜂群 / 回旋）
  bulletSpeed: 0.02,  // 每波弹速 +2%（复利，无上限）
  volleyFrom: 6,    // 该波起攻击附带瞄准连射
  volleyEvery: 5,   // 之后每 5 波连射数 +1（无上限）
  eliteBudget: 10   // 单波精英预算上限（架）
};

/* 血量：百分比复利，11 波后再叠加加速段，永无上限 */
function hpScale(n) {
  const g = Math.max(0, n - 1);
  let m = Math.pow(1 + GROWTH.hp, g);
  if (n > GROWTH.accelFrom) m *= Math.pow(1 + GROWTH.accel, n - GROWTH.accelFrom);
  return m;
}
/* 移速 / 弹速：百分比复利，无上限 */
function speedScale(n) { return Math.pow(1 + GROWTH.speed, Math.max(0, n - 1)); }
function bspdScale(n)  { return Math.pow(1 + GROWTH.bulletSpeed, Math.max(0, n - 1)); }
/* 射速：射击间隔按百分比缩短，无上限 */
function fireScale(n)  { return Math.pow(1 - GROWTH.fire, Math.max(0, n - 1)); }
/* 连射数：每 7 波 +1，无上限 */
function volleyCount(n) {
  return n < GROWTH.volleyFrom ? 1
       : 2 + Math.floor((n - GROWTH.volleyFrom) / GROWTH.volleyEvery);
}

/* ============================================================
 * 机体：3 种，基础属性与定位各不相同
 * ============================================================ */
const SHIPS = {
  falcon: {
    name: '游隼', icon: '🦅', color: '#90a4ae',
    desc: '3 命 · 速射起手',
    lives: 3, speed: 340, startWeapon: 'vulcan',
    dmgMul: 1.0, rateMul: 1.0, scoreMul: 1.0, comboBonus: 0, startShield: 0
  },
  aegis: {
    name: '神盾', icon: '🛡️', color: '#66bb6a',
    desc: '4 命 · 带 1 护盾',
    lives: 4, speed: 300, startWeapon: 'spread',
    dmgMul: 0.9, rateMul: 0.95, scoreMul: 0.95, comboBonus: 0, startShield: 1
  },
  wasp: {
    name: '黄蜂', icon: '🐝', color: '#ffca28',
    desc: '2 命 · 得分 +20%',
    lives: 2, speed: 395, startWeapon: 'missile',
    dmgMul: 1.1, rateMul: 1.1, scoreMul: 1.2, comboBonus: 0.6, startShield: 0
  }
};
const SHIP_KEYS = ['falcon', 'aegis', 'wasp'];

/* ---------------- 僚机 ----------------
 * 最多 2 架，跟随玩家自动开火；1~3 级各自提升射速与伤害
 */
const DRONE = {
  max: 2,
  rate: [0.42, 0.34, 0.26],
  dmg: [0.8, 1.1, 1.5],
  offset: [-34, 34],        // 左右侧后方
  followY: 34
};

/* ---------------- 超载（Overdrive） ----------------
 * 击杀积攒能量，满了可主动激活：射速 / 伤害大幅提升且短时无敌
 */
const OVERDRIVE = {
  perKill: 4,
  perBossKill: 30,
  max: 100,
  dur: 6,
  rateMul: 0.5,      // 射击间隔 ×0.5（即翻倍）
  dmgMul: 1.6,
  speedMul: 1.25
};

/* ---------------- 精英敌机 ---------------- */
const ELITE = {
  hpMul: 4.0,
  scoreMul: 4,
  rMul: 1.25,
  fromWave: 4,
  chance: 0.14,
  fireMul: 0.65      // 射击间隔更短
};

/* ---------------- 波次间三选一词条 ----------------
 * 每 2 波给一次（含 Boss 波后），从池中随机不重复地抽 3 个
 */
const BOONS = [
  { id: 'dmg',   icon: '⚔️', name: '火力增幅',  desc: '所有武器伤害 +18%',        apply: p => { p.mods.dmg *= 1.18; } },
  { id: 'rate',  icon: '⏩', name: '高速装填',  desc: '射击间隔 -14%',            apply: p => { p.mods.rate *= 0.86; } },
  { id: 'drone', icon: '🛩️', name: '增派僚机',  desc: '获得 1 架僚机（已满则升 1 级）', apply: p => p.addDrone() },
  { id: 'shield',icon: '🛡️', name: '护盾扩容',  desc: '立即 +1 护盾，上限 +1',    apply: p => { p.shieldMax++; p.shield = Math.min(p.shieldMax, p.shield + 1); } },
  { id: 'bomb',  icon: '💣', name: '弹药补给',  desc: '立即 +2 炸弹，上限 +1',    apply: p => { p.bombMax++; p.bombs = Math.min(p.bombMax, p.bombs + 2); } },
  { id: 'life',  icon: '❤️', name: '备用机体',  desc: '生命 +1',                  apply: p => { p.lives++; } },
  { id: 'combo', icon: '🔥', name: '连击专家',  desc: '连击窗口 +0.8s，上限 +1',  apply: p => { p.comboMax++; p.comboWindow += 0.8; } },
  { id: 'crit',  icon: '🎯', name: '精准核心',  desc: '暴击率 +12%（暴击 2 倍伤害）', apply: p => { p.mods.crit = Math.min(0.6, p.mods.crit + 0.12); } },
  { id: 'magnet',icon: '🧲', name: '磁力牵引',  desc: '道具自动吸附',              apply: p => { p.magnet = true; } },
  { id: 'od',    icon: '⚡', name: '超载回路',  desc: '超载充能 +35%，持续 +1.5s', apply: p => { p.odGain *= 1.35; p.odDur += 1.5; } },
  { id: 'pierce',icon: '🗡️',name: '穿甲弹头',  desc: '子弹无视目标 30% 减伤',      apply: p => { p.mods.pierce += 0.3; } },
  { id: 'ricochet', icon: '🌀', name: '溅射弹',  desc: '击杀时小范围溅射伤害',      apply: p => { p.splash = true; } }
];

/* ---------------- 成就（localStorage 持久化） ---------------- */
const ACHIEVEMENTS = [
  { id: 'first_blood', name: '首杀',        desc: '击落第 1 架敌机',        test: s => s.kills >= 1 },
  { id: 'wave5',       name: '深入敌后',    desc: '抵达第 5 波',            test: s => s.wave >= 5 },
  { id: 'boss1',       name: '猎杀者',      desc: '击破第 1 个 Boss',       test: s => s.bossKills >= 1 },
  { id: 'boss3',       name: 'Boss 终结者', desc: '击破 3 个 Boss',         test: s => s.bossKills >= 3 },
  { id: 'score10k',    name: '万分达成',    desc: '单局得分突破 10000',     test: s => s.score >= 10000 },
  { id: 'score30k',    name: '星辰征服者',  desc: '单局得分突破 30000',     test: s => s.score >= 30000 },
  { id: 'combo6',      name: '连锁大师',    desc: '达成 ×6 连击',           test: s => s.maxCombo >= 6 },
  { id: 'elite5',      name: '精英猎手',    desc: '击破 5 架精英敌机',      test: s => s.eliteKills >= 5 },
  { id: 'noHit15',     name: '零伤突进',    desc: '前 15 波未损失生命',     test: s => s.wave >= 15 && s.damageTaken === 0 },
  { id: 'allWeapons',  name: '军火全解',    desc: '单局解锁全部 4 种武器',  test: s => s.weaponsUnlocked >= 4 },
  { id: 'drones2',     name: '编队指挥',    desc: '同时拥有 2 架满级僚机',  test: s => s.droneMaxLevel >= 3 && s.drones >= 2 },
  { id: 'od3',         name: '超载狂人',    desc: '单局激活 3 次超载',      test: s => s.odUses >= 3 }
];
