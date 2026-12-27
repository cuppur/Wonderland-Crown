/* 王权赐福（糖果烘焙屋风格）前端展示与抽卡交互模块；不改动后端战斗数值结算。 */
(() => {
'use strict';

const TIERS = {
  biscuit: {
    id: 'biscuit',
    name: '黄油曲奇',
    weight: 30,
    star: '•',
    order: 1,
    summary: '一阶 · 香脆日常增益（30%）'
  },
  cake: {
    id: 'cake',
    name: '奶油蛋糕',
    weight: 30,
    star: '✦',
    order: 2,
    summary: '二阶 · 核心强化与棋子专属（30%）'
  },
  starlight: {
    id: 'starlight',
    name: '琉璃星糖',
    weight: 40,
    star: '✧',
    order: 3,
    summary: '三阶 · 奇境秘宝质变（40%）'
  }
};

const TIER_ORDER = ['biscuit', 'cake', 'starlight'];
const SCHEDULE_SECONDS = [0, 120, 240, 360, 480];
const MAX_BLESSINGS = SCHEDULE_SECONDS.length;

const UNIT_BADGE = {
  snake: '🐍',
  lion: '🦁',
  elephant: '🐘',
  dragon: '🐉',
  deer: '🦌',
  gorilla: '🦍',
  ant: '🐜',
  fox: '🦊'
};

const CARDS = [
  // ================= 一阶：黄油曲奇（6张） =================
  {
    id: 'golden_realm',
    tier: 'biscuit',
    category: '通用强化',
    name: '黄金国度',
    icon: 'coins',
    effect: '金币增长速度提高 15%'
  },
  {
    id: 'spring_of_life',
    tier: 'biscuit',
    category: '通用强化',
    name: '生命之泉',
    icon: 'spring',
    effect: '全军基础回血速度提高 30%'
  },
  {
    id: 'swift_march',
    tier: 'biscuit',
    category: '通用强化',
    name: '疾风行军',
    icon: 'wing',
    effect: '全军移动速度提高 20%'
  },
  {
    id: 'iron_body',
    tier: 'biscuit',
    category: '通用强化',
    name: '钢铁之躯',
    icon: 'shield',
    effect: '全军受到的伤害降低 10%'
  },
  {
    id: 'rapid_draft',
    tier: 'biscuit',
    category: '通用强化',
    name: '高效征召',
    icon: 'hourglass',
    effect: '动物卡牌购买冷却缩短 20%'
  },
  {
    id: 'crown_thirst',
    tier: 'biscuit',
    category: '通用强化',
    name: '王权渴望',
    icon: 'crownUp',
    effect: '皇冠能量获取速度提高 20%'
  },

  // ================= 二阶：奶油蛋糕（7张通用 + 8张棋子专属） =================
  {
    id: 'fortress_wall',
    tier: 'cake',
    category: '通用强化',
    name: '坚固壁垒',
    icon: 'cannonRange',
    effect: '加农炮攻击范围 ×1.5'
  },
  {
    id: 'death_ember',
    tier: 'cake',
    category: '通用强化',
    name: '死亡余烬',
    icon: 'ember',
    effect: '棋子死亡时爆炸，对附近敌军造成阵亡棋子 30% 最大生命值的伤害'
  },
  {
    id: 'bounty_hunter',
    tier: 'cake',
    category: '通用强化',
    name: '赏金猎人',
    icon: 'bounty',
    effect: '每击杀 1 个敌军获得 1 金币'
  },
  {
    id: 'alchemist',
    tier: 'cake',
    category: '通用强化',
    name: '炼金术士',
    icon: 'alchemy',
    effect: '魔力药水冷却时间和购买费用降低 30%'
  },
  {
    id: 'last_stand',
    tier: 'cake',
    category: '通用强化',
    name: '背水一战',
    icon: 'bastion',
    effect: '己方领地内的友军获得额外 10% 减伤'
  },
  {
    id: 'press_advantage',
    tier: 'cake',
    category: '通用强化',
    name: '乘胜追击',
    icon: 'swords',
    effect: '敌方领地内的友军获得额外 30% 攻击力'
  },
  {
    id: 'war_machine',
    tier: 'cake',
    category: '通用强化',
    name: '战争机器',
    icon: 'warCannon',
    effect: '爆裂加农炮可以轰炸敌方半场的道路'
  },
  {
    id: 'snake_plague',
    tier: 'cake',
    category: '蛇-专属强化',
    unit: 'snake',
    name: '瘟疫之源',
    effect: '中毒单位死亡后，将剩余毒素扩散给附近最近的一名敌军'
  },
  {
    id: 'lion_king',
    tier: 'cake',
    category: '狮-专属强化',
    unit: 'lion',
    name: '百兽之王',
    effect: '参与击杀后永久提高狮子卡牌 5 点攻击力，可继承给后续棋子，无限叠加'
  },
  {
    id: 'elephant_quake',
    tier: 'cake',
    category: '象-专属强化',
    unit: 'elephant',
    name: '地动山摇',
    effect: '重击附带范围 2s 眩晕'
  },
  {
    id: 'dragon_eternal_flame',
    tier: 'cake',
    category: '龙-专属强化',
    unit: 'dragon',
    name: '不灭龙炎',
    effect: '被燃烧的敌人会永久燃烧直到阵亡，并且龙的火焰每秒额外扣除目标 2% 最大生命值'
  },
  {
    id: 'deer_revival',
    tier: 'cake',
    category: '鹿-专属强化',
    unit: 'deer',
    name: '万物复苏',
    effect: '鹿可附身于攻击范围内的任意友军，附身期间不会被攻击，直到攻击范围内无友军才会掉落'
  },
  {
    id: 'gorilla_undying',
    tier: 'cake',
    category: '猩猩-专属强化',
    unit: 'gorilla',
    name: '不死狂徒',
    effect: '生命值每降低 1% 就会获得 0.5% 的吸血能力（对敌人造成的伤害按该比例转化为自身生命值）'
  },
  {
    id: 'ant_sacrifice',
    tier: 'cake',
    category: '蚂蚁-专属强化',
    unit: 'ant',
    name: '献祭狂潮',
    effect: '蚂蚁队伍每阵亡一只蚂蚁，剩余蚂蚁就会获得 5% 的减伤、攻击速度、移动速度'
  },
  {
    id: 'fox_thousand_shadows',
    tier: 'cake',
    category: '狐狸-专属强化',
    unit: 'fox',
    name: '千影之术',
    effect: '每次参与击杀敌军后，可再次召唤分身；本体和分身都适用，不限次数'
  },

  // ================= 三阶：琉璃星糖（5张） =================
  {
    id: 'mirror_legion',
    tier: 'starlight',
    category: '通用强化',
    name: '镜像军团',
    icon: 'mirror',
    effect: '每次部署动物时，附带一个只有本体 30% 生命值的复制体'
  },
  {
    id: 'second_wind',
    tier: 'starlight',
    category: '通用强化',
    name: '起死回生',
    icon: 'revive',
    effect: '每只动物首次受到致命伤害时，恢复 40% 最大生命值，避免本次死亡'
  },
  {
    id: 'starfall_cataclysm',
    tier: 'starlight',
    category: '通用强化',
    name: '星陨之灾',
    icon: 'meteor',
    effect: '每 10 秒向敌军最密集处降下陨石，对命中的每名敌军造成其最大生命值 30% 的伤害'
  },
  {
    id: 'dual_sovereignty',
    tier: 'starlight',
    category: '通用强化',
    name: '双重王权',
    icon: 'dualCrown',
    effect: '获得皇冠时，同时触发两种不同的皇冠效果'
  },
  {
    id: 'counter_horn',
    tier: 'starlight',
    category: '通用强化',
    name: '反击号角',
    icon: 'horn',
    effect: '己方城墙血量每下降 5%，己方棋子就获得 1% 减伤'
  }
];

const CREST_SVG = {
  biscuit: `<svg viewBox="0 0 56 36" fill="none" aria-hidden="true">
    <path d="M21 21C22 12 27 8 34 6" stroke="#5b8c47" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M35 22C34 14 32 10 34 6" stroke="#5b8c47" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M34 6C39 4 44 6 45 10C40 12 36 10 34 6Z" fill="#82d97c" stroke="#47783a" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="20" cy="24" r="7.5" fill="#f76d85" stroke="#852b42" stroke-width="2.1"/>
    <circle cx="34" cy="25" r="7.5" fill="#ff7e95" stroke="#852b42" stroke-width="2.1"/>
    <circle cx="17.5" cy="21.5" r="2.1" fill="#ffffff" opacity=".85"/>
    <circle cx="31.5" cy="22.5" r="2.1" fill="#ffffff" opacity=".85"/>
  </svg>`,
  cake: `<svg viewBox="0 0 78 44" fill="none" aria-hidden="true">
    <path d="M22 36L15 21L29 26L39 14L49 26L63 21L56 36C45 40 33 40 22 36Z" fill="#ffd86e" stroke="#8f531a" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="39" cy="15" r="11.5" fill="#fff7fa" stroke="#a63c60" stroke-width="2.3"/>
    <path d="M39 15m-7 0a7 7 0 1 1 13.2 3.2A4.8 4.8 0 1 1 35.6 12.6a2.4 2.4 0 1 1 4.2 1.8" stroke="#f76b95" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="35.5" cy="10.5" r="2" fill="#ffffff" opacity=".9"/>
  </svg>`,
  starlight: `<svg viewBox="0 0 96 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rb_pc" x1="8" y1="6" x2="88" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffb5df"/><stop offset="28%" stop-color="#fff1ab"/><stop offset="56%" stop-color="#9ff7dc"/><stop offset="80%" stop-color="#9ad8ff"/><stop offset="100%" stop-color="#d5b3ff"/>
      </linearGradient>
    </defs>
    <path d="M22 33C11 31 5 24 4 17C11 19 17 21 23 26Z" fill="#f2ecff" stroke="#6c50b0" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M74 33C85 31 91 24 92 17C85 19 79 21 73 26Z" fill="#e6f5ff" stroke="#6c50b0" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M22 38L16 19L28 25L35 13L48 21L61 13L68 25L80 19L74 38C59 43 37 43 22 38Z" fill="url(#rb_pc)" stroke="#5b3e9e" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M48 6L54.5 21.5L48 25.5L41.5 21.5Z" fill="#fff8d6" stroke="#5b3e9e" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="48" cy="5.5" r="3.4" fill="#ffffff" stroke="#6c4eb5" stroke-width="1.8"/>
    <polygon points="48,20 55,28.5 48,36 41,28.5" fill="#92e3ff" stroke="#5b3e9e" stroke-width="1.6"/>
    <path d="M12 8L13.3 11L16.3 12.3L13.3 13.6L12 16.6L10.7 13.6L7.7 12.3L10.7 11Z" fill="#fff4b8" stroke="#8562c7" stroke-width=".9"/>
    <path d="M84 8L85.3 11L88.3 12.3L85.3 13.6L84 16.6L82.7 13.6L79.7 12.3L82.7 11Z" fill="#cff4ff" stroke="#8562c7" stroke-width=".9"/>
  </svg>`
};

const ICING_SVG = `<svg class="rb-icing" viewBox="0 0 260 74" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0,0 H260 V32 C244,32 242,50 228,50 C214,50 210,30 192,30 C174,30 170,58 152,58 C136,58 132,34 114,34 C96,34 92,52 76,52 C60,52 54,30 36,30 C20,30 14,44 0,42 Z" fill="#fffaf4" opacity=".95"/>
  <path d="M0,42 C14,44 20,30 36,30 C54,30 60,52 76,52 C92,52 96,34 114,34 C132,34 136,58 152,58 C170,58 174,30 192,30 C210,30 214,50 228,50 C242,50 244,32 260,32" fill="none" stroke="#f5bfd1" stroke-width="2.5"/>
</svg>`;

const ICON_SVG = {
  coins: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <ellipse cx="24" cy="36" rx="15" ry="5.8" fill="#d98c24" stroke="#694635" stroke-width="2.4"/>
    <ellipse cx="24" cy="32" rx="15" ry="5.8" fill="#ffcf54" stroke="#694635" stroke-width="2.4"/>
    <ellipse cx="24" cy="25" rx="14" ry="5.4" fill="#f2b238" stroke="#694635" stroke-width="2.4"/>
    <ellipse cx="24" cy="21" rx="14" ry="5.4" fill="#ffe57a" stroke="#694635" stroke-width="2.4"/>
    <ellipse cx="24" cy="14" rx="12" ry="4.6" fill="#fff2a8" stroke="#694635" stroke-width="2.4"/>
    <path d="M39 7L40.3 10.2L43.5 11.5L40.3 12.8L39 16L37.7 12.8L34.5 11.5L37.7 10.2Z" fill="#fff4a3" stroke="#b56c18" stroke-width="1"/>
  </svg>`,
  spring: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M24 8C24 8 11 21 11 30C11 37 16.8 41 24 41C31.2 41 37 37 37 30C37 21 24 8 24 8Z" fill="#7be8a8" stroke="#3c734f" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M24 22V34M18 28H30" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="17" cy="21" r="2.2" fill="#ffffff" opacity=".75"/>
  </svg>`,
  wing: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M9 32C9 19 20 10 39 10C36 17 31.5 20.5 26 21.5C31.5 22.5 33.5 25.5 32.5 28.5C27.5 29.5 22.5 30.5 19.5 34.5C14.5 36.5 10 35 9 32Z" fill="#c7e8ff" stroke="#4d688a" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M15 28.5C20 24.5 25.5 20 31.5 16" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M8 38.5H25M14 42.5H29" stroke="#76a6d6" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,
  shield: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M24 7L39 13V24C39 33 32.5 39 24 42C15.5 39 9 33 9 24V13L24 7Z" fill="#d9eafc" stroke="#536d8d" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M24 12L34 16V23.5C34 29.8 29.6 34.4 24 36.8C18.4 34.4 14 29.8 14 23.5V16L24 12Z" fill="#9bc5ee"/>
    <path d="M24 17L26 21.5L31 22L27.2 25.2L28.3 30L24 27.5L19.7 30L20.8 25.2L17 22L22 21.5Z" fill="#fff7cc" stroke="#6e5332" stroke-width="1.3"/>
  </svg>`,
  hourglass: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="12" y="7" width="24" height="5" rx="2.5" fill="#e8ab54" stroke="#6e4526" stroke-width="2.2"/>
    <rect x="12" y="36" width="24" height="5" rx="2.5" fill="#e8ab54" stroke="#6e4526" stroke-width="2.2"/>
    <path d="M16 12C16 19 22 22 24 24C26 22 32 19 32 12H16Z" fill="#fff2c2" stroke="#6e4526" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M16 36C16 29 22 26 24 24C26 26 32 29 32 36H16Z" fill="#ffd17a" stroke="#6e4526" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M37 15L38.3 18L41.3 19.3L38.3 20.6L37 23.6L35.7 20.6L32.7 19.3L35.7 18Z" fill="#ffe67a" stroke="#a66418" stroke-width="1"/>
  </svg>`,
  crownUp: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M11 35L7 19L18 25L24 13L30 25L41 19L37 35C29 38.5 19 38.5 11 35Z" fill="#ffd966" stroke="#7d4a18" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="24" cy="11.5" r="2.8" fill="#fff8cc" stroke="#7d4a18" stroke-width="1.8"/>
    <path d="M24 21V31M19.5 25.5L24 21L28.5 25.5" stroke="#fffef5" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  cannonRange: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <circle cx="33" cy="16" r="9" stroke="#ff7fa4" stroke-width="2.2" stroke-dasharray="3.5 3"/>
    <rect x="11" y="20" width="24" height="10" rx="5" fill="#777d8f" stroke="#4a3934" stroke-width="2.2" transform="rotate(-18 23 25)"/>
    <circle cx="17" cy="33" r="6.5" fill="#e8ab5e" stroke="#6e4426" stroke-width="2.2"/>
    <circle cx="17" cy="33" r="2.2" fill="#fff1a6"/>
    <circle cx="33" cy="16" r="3" fill="#ff668c"/>
  </svg>`,
  ember: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M24 7L28.5 16.5L39 14L33.5 23.5L42 30L31.5 32.5L32 42L24 35.5L16 42L16.5 32.5L6 30L14.5 23.5L9 14L19.5 16.5Z" fill="#ff9760" stroke="#853322" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="24" cy="25" r="6.5" fill="#fff2a3" stroke="#d45e1c" stroke-width="1.8"/>
  </svg>`,
  bounty: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M18 10H30L27 16H21L18 10Z" fill="#ffcae0" stroke="#7d3b54" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M15 17C10 21 9 31 13 37C16 41 32 41 35 37C39 31 38 21 33 17Z" fill="#ffe6f0" stroke="#7d3b54" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="16.5" y="15.5" width="15" height="4" rx="2" fill="#f27a9d" stroke="#7d3b54" stroke-width="1.8"/>
    <circle cx="24" cy="29.5" r="6" fill="#ffd966" stroke="#8a5a18" stroke-width="2.1"/>
    <path d="M24 26.5V32.5M21.5 29.5H26.5" stroke="#8a5a18" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  alchemy: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="19" y="8" width="10" height="5" rx="2" fill="#f5c67a" stroke="#6d4329" stroke-width="2.1"/>
    <path d="M20 13V20L11 33C9.6 35.4 11.2 39 14.3 39H33.7C36.8 39 38.4 35.4 37 33L28 20V13Z" fill="#f4e6ff" stroke="#664085" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M14.5 31.5L12.7 34.4C12.2 35.3 12.8 36.5 13.9 36.5H34.1C35.2 36.5 35.8 35.3 35.3 34.4L33.5 31.5C28 29 20 33.5 14.5 31.5Z" fill="#c77dff"/>
    <circle cx="22" cy="27" r="2.2" fill="#ff9bd2"/>
    <circle cx="27" cy="23.5" r="1.6" fill="#88d8ff"/>
  </svg>`,
  bastion: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M10 38V17H16V22H21V17H27V22H32V17H38V38H10Z" fill="#cce8ff" stroke="#396696" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M20 38V29C20 26.8 21.8 25 24 25C26.2 25 28 26.8 28 29V38Z" fill="#77b7f2" stroke="#396696" stroke-width="2"/>
    <path d="M8 14C14 8 34 8 40 14" stroke="#6cc4ff" stroke-width="2.8" stroke-linecap="round"/>
  </svg>`,
  swords: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <g stroke="#5b4032" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
      <path d="M11 10L18 11L34 27L29 32L13 16Z" fill="#e6f2ff"/>
      <path d="M27 34L36 25" stroke="#d98d28" stroke-width="4"/>
      <path d="M31.5 29.5L37.5 35.5" stroke="#a66224" stroke-width="3.8"/>
      <path d="M37 10L30 11L14 27L19 32L35 16Z" fill="#ffffff"/>
      <path d="M21 34L12 25" stroke="#d98d28" stroke-width="4"/>
      <path d="M16.5 29.5L10.5 35.5" stroke="#a66224" stroke-width="3.8"/>
    </g>
    <path d="M24 5L25.4 8.5L29 9.8L25.4 11.1L24 14.6L22.6 11.1L19 9.8L22.6 8.5Z" fill="#ffe169" stroke="#9e6216" stroke-width="1"/>
  </svg>`,
  warCannon: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="10" y="18" width="24" height="11" rx="5.5" fill="#676e80" stroke="#4a3833" stroke-width="2.2" transform="rotate(-14 22 23)"/>
    <circle cx="17" cy="33" r="6.8" fill="#e59e4c" stroke="#6e4222" stroke-width="2.2"/>
    <circle cx="17" cy="33" r="2.2" fill="#fff0a6"/>
    <path d="M35 12L38 15.5L43 14.5L40 18.5L43.5 22L38.5 21.5L36.5 26L35 21.5L30.5 20.5L34.5 17.5Z" fill="#ff9f54" stroke="#9e391b" stroke-width="1.5" stroke-linejoin="round"/>
  </svg>`,
  mirror: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rb_im" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffb2e2"/><stop offset="50%" stop-color="#a8e2ff"/><stop offset="100%" stop-color="#c9a5ff"/>
      </linearGradient>
    </defs>
    <polygon points="19,8 29,22 19,36 9,22" fill="url(#rb_im)" stroke="#5b3f9c" stroke-width="2.3" stroke-linejoin="round"/>
    <polygon points="29,12 39,26 29,40 19,26" fill="#ffffff" fill-opacity=".9" stroke="#6c4fb0" stroke-width="2.3" stroke-linejoin="round"/>
    <polygon points="29,18 34,26 29,34 24,26" fill="url(#rb_im)"/>
  </svg>`,
  revive: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <ellipse cx="24" cy="11" rx="11" ry="3.4" stroke="#ffd25a" stroke-width="2.6"/>
    <path d="M24 40C24 40 10 31.2 10 22.2C10 17.8 13.5 15 17.4 15C20.3 15 22.6 16.6 24 19C25.4 16.6 27.7 15 30.6 15C34.5 15 38 17.8 38 22.2C38 31.2 24 40 24 40Z" fill="#ff9ec8" stroke="#6c3a85" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M24 22.5V31.5M19.5 27H28.5" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  meteor: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rb_mt" x1="8" y1="38" x2="39" y2="9" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#88d4ff" stop-opacity=".25"/><stop offset="48%" stop-color="#ff9fd8"/><stop offset="100%" stop-color="#ffe785"/>
      </linearGradient>
    </defs>
    <path d="M8 38C13 28 21 19 32 13L36 17C28 26 19 34 8 38Z" fill="url(#rb_mt)" stroke="#6c4fb0" stroke-width="2" stroke-linejoin="round"/>
    <path d="M33 7L35.5 13L42 15.5L35.5 18L33 24L30.5 18L24 15.5L30.5 13Z" fill="#fff5b5" stroke="#5d3f9e" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="15" cy="17" r="2.5" fill="#92e8ff" stroke="#5d3f9e" stroke-width="1.4"/>
  </svg>`,
  dualCrown: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rb_dc" x1="6" y1="10" x2="42" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ff99d2"/><stop offset="38%" stop-color="#ffe785"/><stop offset="72%" stop-color="#87f3d1"/><stop offset="100%" stop-color="#8ecaff"/>
      </linearGradient>
    </defs>
    <path d="M12 29L9 16L17 20L22 10L27 20L35 16L32 29Z" fill="#d9c6ff" stroke="#5b3f9c" stroke-width="2" stroke-linejoin="round" opacity=".82"/>
    <path d="M14 37L10 22L20 27L26 15L32 27L42 22L38 37C30 40.5 22 40.5 14 37Z" fill="url(#rb_dc)" stroke="#543694" stroke-width="2.3" stroke-linejoin="round"/>
    <polygon points="26,23 30,29 26,34.5 22,29" fill="#ffffff" stroke="#6242a8" stroke-width="1.4"/>
  </svg>`,
  horn: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M10 29C17 27 25 22 33 13L38 25C28 29 19 32 12 34Z" fill="#ffe794" stroke="#62429c" stroke-width="2.3" stroke-linejoin="round"/>
    <ellipse cx="35.5" cy="19" rx="3.4" ry="7" transform="rotate(-22 35.5 19)" fill="#ffb0dc" stroke="#62429c" stroke-width="2.1"/>
    <path d="M10 31.5L7.5 32.5" stroke="#62429c" stroke-width="3" stroke-linecap="round"/>
    <path d="M40 12C42.5 14 43.5 17 42.5 20M43 8.5C46.5 11.5 47.5 16 46 21" stroke="#7dd2ff" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`
};

function scopeSvg(svg, key) {
  return svg
    .replace(/id="([^"]+)"/g, (_, id) => `id="${id}_${key}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${id}_${key})`);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightNumbers(text) {
  return escapeHtml(text).replace(
    /(\d+(?:\.\d+)?%|×\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:s|秒|点|个|金币|只)|两种)/g,
    '<strong>$1</strong>'
  );
}

function rollTier(rng = Math.random) {
  const total = TIER_ORDER.reduce((sum, id) => sum + TIERS[id].weight, 0);
  let pick = rng() * total;
  for (const id of TIER_ORDER) {
    pick -= TIERS[id].weight;
    if (pick <= 0) return id;
  }
  return TIER_ORDER[TIER_ORDER.length - 1];
}

function shuffle(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

class RoyalBlessingUI {
  constructor(hooks) {
    this.hooks = hooks;
    this.selectedBySide = {player: [], enemy: []};
    this.selected = this.selectedBySide.player;
    this.triggeredRounds = 0;
    this.pendingOffer = null;
    this.minimized = false;
    this.mode = 'closed'; // 'closed' | 'pick' | 'gallery'
    this.galleryTab = 'draw'; // 'draw' | 'all' | 'biscuit' | 'cake' | 'starlight'
    this.galleryTierFilter = 'random';
    this.galleryOffer = null;
    this.renderNonce = 0;

    this.overlay = document.getElementById('blessingOverlay');
    this.tray = document.getElementById('blessingTray');
    this.resumeBtn = document.getElementById('blessingResumeBtn');

    this.bindStatic();
    this.renderTray();
  }

  bindStatic() {
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay && this.mode === 'gallery') {
        this.closeGallery();
      }
    });
    this.resumeBtn.addEventListener('click', () => {
      if (this.pendingOffer) {
        this.minimized = false;
        this.openPickModal(false);
      }
    });
  }

  resetMatch() {
    this.selectedBySide = {player: [], enemy: []};
    this.selected = this.selectedBySide.player;
    this.triggeredRounds = 0;
    this.pendingOffer = null;
    this.minimized = false;
    this.mode = 'closed';
    this.overlay.classList.add('hidden');
    this.overlay.replaceChildren();
    this.hooks.onPauseChange(false, this.mode);
    this.renderTray();
    this.syncResumeBtn();
  }

  startMatchOpening() {
    this.resetMatch();
    this.triggerRound(1);
  }

  checkSchedule(elapsed, timeLeft, isTestMatch) {
    if (isTestMatch || this.pendingOffer || this.triggeredRounds >= MAX_BLESSINGS) return false;
    if (Number.isFinite(timeLeft) && timeLeft <= 1) return false;
    const nextThreshold = SCHEDULE_SECONDS[this.triggeredRounds];
    if (nextThreshold === undefined) return false;
    if (elapsed + 1e-6 >= nextThreshold) {
      this.triggerRound(this.triggeredRounds + 1);
      return true;
    }
    return false;
  }

  drawThree(forcedTier = null, excludeSelected = true) {
    const taken = excludeSelected ? new Set(this.selected.map((c) => c.id)) : new Set();
    let tier = forcedTier && TIERS[forcedTier] ? forcedTier : rollTier();
    const remaining = t => CARDS.filter(c=>c.tier===t && (!excludeSelected||this.hooks.eligible(c)) && !taken.has(c.id));
    // Both sides pick once per round from the same tier; switch tiers together if exhausted.
    if(remaining(tier).length<3) tier=TIER_ORDER.find(t=>remaining(t).length>=3);
    const pool=remaining(tier);
    return { tier, cards: shuffle(pool).slice(0, 3) };
  }

  triggerRound(roundNumber, forcedTier = null) {
    if (roundNumber > MAX_BLESSINGS) return false;
    this.triggeredRounds = Math.max(this.triggeredRounds, roundNumber);
    const offer = this.drawThree(forcedTier, true);
    this.pendingOffer = {
      round: roundNumber,
      tier: offer.tier,
      cards: offer.cards
    };
    this.minimized = false;
    this.openPickModal(true);
    return true;
  }

  openPickModal(animate = true) {
    if (!this.pendingOffer) return;
    this.mode = 'pick';
    this.hooks.onPauseChange(true, this.mode);
    this.overlay.classList.remove('hidden');
    this.overlay.dataset.mode = 'pick';
    this.syncResumeBtn();
    this.renderPickView(animate);
  }

  minimizePick() {
    if (this.mode !== 'pick' || !this.pendingOffer) return;
    this.minimized = true;
    this.mode = 'closed';
    this.overlay.classList.add('hidden');
    this.syncResumeBtn();
  }

  has(side,id) { return this.selectedBySide[side].some(card=>card.id===id); }

  grant(side,card,round) {
    if (!card || !this.selectedBySide[side] || this.has(side,card.id)) return false;
    this.selectedBySide[side].push({...card,round});
    this.hooks.onGrant(side,card);
    return true;
  }

  chooseCard(card) {
    if (!this.pendingOffer) return;
    const round = this.pendingOffer.round;
    this.grant('player',card,round);
    const available = CARDS.filter(c => c.tier===card.tier && this.hooks.eligible(c) && !this.has('enemy',c.id));
    const candidates = shuffle(available).slice(0,3);
    // Prefer cards supporting units already deployed by the AI, breaking ties by draw order.
    const choice=this.hooks.chooseEnemy(candidates);
    this.grant('enemy',choice,round);
    this.pendingOffer = null;
    this.minimized = false;
    this.mode = 'closed';
    this.overlay.classList.add('hidden');
    this.overlay.replaceChildren();
    this.syncResumeBtn();
    this.renderTray();
    this.hooks.onPauseChange(false, this.mode);
    this.hooks.onChosen(card, TIERS[card.tier]);
  }

  openGallery(initialTab = null) {
    this.mode = 'gallery';
    if (initialTab) this.galleryTab = initialTab;
    if (!this.galleryOffer) this.galleryOffer = this.drawThree(null, false);
    this.hooks.onPauseChange(true, this.mode);
    this.overlay.classList.remove('hidden');
    this.overlay.dataset.mode = 'gallery';
    this.syncResumeBtn();
    this.renderGalleryView(true);
  }

  closeGallery() {
    if (this.mode !== 'gallery') return false;
    this.mode = 'closed';
    this.overlay.classList.add('hidden');
    this.overlay.replaceChildren();
    if (!this.pendingOffer) {
      this.hooks.onPauseChange(false, this.mode);
    } else if (!this.minimized) {
      this.openPickModal(false);
    }
    this.syncResumeBtn();
    return true;
  }

  handleEscape() {
    if (this.mode === 'gallery') return this.closeGallery();
    if (this.mode === 'pick') {
      this.minimizePick();
      return true;
    }
    return false;
  }

  syncResumeBtn() {
    const show = Boolean(this.pendingOffer && this.minimized && this.mode === 'closed');
    this.resumeBtn.hidden = !show;
    if (show) {
      const tier = TIERS[this.pendingOffer.tier];
      this.resumeBtn.dataset.tier = tier.id;
      this.resumeBtn.textContent = `✦ 返回选择王权赐福（第 ${this.pendingOffer.round}/${MAX_BLESSINGS} 次 · ${tier.name}）`;
    }
  }

  renderTray() {
    this.renderSideTray('player',this.tray);
    this.renderSideTray('enemy',document.getElementById('enemyBlessingTray'));
  }

  renderSideTray(side,tray) {
    const enemy=side==='enemy';
    if (!tray) return;
    tray.replaceChildren();
    if (!this.selectedBySide[side].length) {
      tray.hidden = true;
      return;
    }
    tray.hidden = false;
    for (const item of this.selectedBySide[side]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rb-chip rb-chip-${item.tier}`;
      btn.dataset.id = item.id;
      btn.title = `${enemy?"敌方":"我方"} · 【${TIERS[item.tier].name}】${item.name}（${item.category}）\n${item.effect}`;
      btn.setAttribute("aria-label",btn.title);
      const badge = document.createElement('span');
      badge.className = 'rb-chip-icon';
      if (item.unit && UNIT_BADGE[item.unit]) {
        badge.textContent = UNIT_BADGE[item.unit];
      } else {
        badge.innerHTML = scopeSvg(ICON_SVG[item.icon] || ICON_SVG.coins, `chip_${++this.renderNonce}`);
      }
      const label = document.createElement('span');
      label.className = 'rb-chip-name';
      label.textContent = item.name;
      btn.append(badge, label);
      btn.addEventListener('click', () => this.openGallery(enemy?'enemySelected':'selected'));
      tray.appendChild(btn);
    }
    if (window.MobileEmoji) window.MobileEmoji.decorate(tray);
  }

  buildCardElement(card, options = {}) {
    const { interactive = true, buttonText = '选择', animate = false, delayMs = 0, onPick = null } = options;
    const tier = TIERS[card.tier];
    const uid = ++this.renderNonce;
    const isExclusive = Boolean(card.unit);
    const el = document.createElement('article');
    el.className = `rb-card rb-tier-${card.tier}${isExclusive ? ' rb-exclusive' : ''}${animate ? ' rb-entering' : ''}`;
    el.dataset.id = card.id;
    el.dataset.tier = card.tier;
    if (animate) el.style.setProperty('--rb-delay', `${delayMs}ms`);

    const extras =
      card.tier === 'biscuit'
        ? '<span class="rb-sprinkle s1" aria-hidden="true"></span><span class="rb-sprinkle s2" aria-hidden="true"></span><span class="rb-sprinkle s3" aria-hidden="true"></span><span class="rb-sprinkle s4" aria-hidden="true"></span>'
        : card.tier === 'cake'
          ? ICING_SVG
          : '<div class="rb-facets" aria-hidden="true"></div><div class="rb-read-veil" aria-hidden="true"></div><span class="rb-twk t1" aria-hidden="true">✦</span><span class="rb-twk t2" aria-hidden="true">✦</span><span class="rb-twk t3" aria-hidden="true">✧</span><span class="rb-twk t4" aria-hidden="true">✦</span>';

    const iconHtml =
      card.unit && UNIT_BADGE[card.unit]
        ? `<span class="rb-unit-emoji" aria-hidden="true">${UNIT_BADGE[card.unit]}</span>`
        : scopeSvg(ICON_SVG[card.icon] || ICON_SVG.coins, `ic_${uid}`);

    const catPrefix = card.unit && UNIT_BADGE[card.unit] ? `<span class="rb-cat-emoji" aria-hidden="true">${UNIT_BADGE[card.unit]}</span>` : '';

    el.innerHTML = `
      <div class="rb-crest">${scopeSvg(CREST_SVG[card.tier], `cr_${uid}`)}</div>
      <div class="rb-face">
        <div class="rb-inner-frame" aria-hidden="true"></div>
        ${extras}
        <div class="rb-tier-pill">
          <span aria-hidden="true">${tier.star}</span>
          <span>${tier.name}</span>
          <span aria-hidden="true">${tier.star}</span>
        </div>
        <div class="rb-emblem-wrap">
          ${card.tier === 'starlight' ? '<div class="rb-halo" aria-hidden="true"></div>' : ''}
          <div class="rb-medallion">${iconHtml}</div>
        </div>
        <h3 class="rb-card-name">${escapeHtml(card.name)}</h3>
        <div class="rb-divider" aria-hidden="true"><i></i><span>${card.tier === 'starlight' ? '◇ ✦ ◇' : tier.star}</span><i></i></div>
        <p class="rb-desc"><span>${highlightNumbers(card.effect)}</span></p>
        <div class="rb-cat-tag">${catPrefix}<span>${escapeHtml(card.category)}</span></div>
        ${interactive ? `<button type="button" class="rb-pick-btn">${escapeHtml(buttonText)}</button>` : ''}
      </div>
    `;

    if (interactive && onPick) {
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.setAttribute('aria-label', `${tier.name}王权赐福：${card.name}，${card.effect}`);
      const trigger = () => onPick(card, el);
      el.addEventListener('click', trigger);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          trigger();
        }
      });
    }

    if (window.MobileEmoji) window.MobileEmoji.decorate(el);
    return el;
  }

  renderPickView(animate) {
    const offer = this.pendingOffer;
    const tier = TIERS[offer.tier];
    const shell = document.createElement('section');
    shell.className = 'rb-modal rb-pick-modal';
    shell.setAttribute('role', 'dialog');
    shell.setAttribute('aria-modal', 'true');
    shell.setAttribute('aria-labelledby', 'rbHeading');

    shell.innerHTML = `
      <header class="rb-header">
        <div class="rb-eyebrow">ROYAL BLESSING · 第 ${offer.round} / ${MAX_BLESSINGS} 次</div>
        <h2 id="rbHeading" class="rb-heading"><span aria-hidden="true">✦</span><span>王权赐福</span><span aria-hidden="true">✦</span></h2>
        <p class="rb-sub">本轮品阶：<strong>${tier.name}</strong> · 从以下三项强化中选择一项</p>
      </header>
      <div class="rb-cards-row" role="list"></div>
      <footer class="rb-footer">
        <span class="rb-footer-tip">选择一项赐福，改变你的战斗策略</span>
        <button type="button" class="rb-peek-btn">查看战场</button>
      </footer>
    `;

    const row = shell.querySelector('.rb-cards-row');
    offer.cards.forEach((card, i) => {
      const cardEl = this.buildCardElement(card, {
        interactive: true,
        buttonText: '选择',
        animate,
        delayMs: i * 80,
        onPick: (chosen) => this.chooseCard(chosen)
      });
      cardEl.setAttribute('role', 'listitem');
      row.appendChild(cardEl);
    });

    shell.querySelector('.rb-peek-btn').addEventListener('click', () => this.minimizePick());
    this.overlay.replaceChildren(shell);
  }

  renderGalleryView(animate) {
    const shell = document.createElement('section');
    shell.className = 'rb-modal rb-gallery-modal';
    shell.setAttribute('role', 'dialog');
    shell.setAttribute('aria-modal', 'true');
    shell.setAttribute('aria-labelledby', 'rbGalleryHeading');

    const tabs = [
      { id: 'draw', label: '模拟三选一' },
      { id: 'biscuit', label: `黄油曲奇 (${CARDS.filter((c) => c.tier === 'biscuit').length})` },
      { id: 'cake', label: `奶油蛋糕 (${CARDS.filter((c) => c.tier === 'cake').length})` },
      { id: 'starlight', label: `琉璃星糖 (${CARDS.filter((c) => c.tier === 'starlight').length})` },
      { id: 'all', label: `全部图鉴 (${CARDS.length})` }
    ];
    if(this.selectedBySide.enemy.length) tabs.unshift({id:"enemySelected",label:"敌方已选 ("+this.selectedBySide.enemy.length+")"});
    if (this.selected.length) {
      tabs.unshift({ id: 'selected', label: `我方已选 (${this.selected.length}/${MAX_BLESSINGS})` });
    }
    if (!tabs.some((t) => t.id === this.galleryTab)) {
      this.galleryTab = 'draw';
    }

    shell.innerHTML = `
      <header class="rb-gallery-head">
        <div>
          <div class="rb-eyebrow">ROYAL BLESSING · 糖果烘焙屋</div>
          <h2 id="rbGalleryHeading" class="rb-heading rb-heading-sm"><span aria-hidden="true">✦</span><span>王权赐福图鉴</span><span aria-hidden="true">✦</span></h2>
        </div>
        <button type="button" class="rb-close-btn" aria-label="关闭王权赐福">返回</button>
      </header>
      <div class="rb-tabs" role="tablist"></div>
      <div class="rb-gallery-toolbar" hidden></div>
      <div class="rb-scroll blessing-scroll"></div>
      <footer class="rb-footer">
        <span class="rb-footer-tip">出现时机：开局及每 2 分钟一次（最多 5 次）· 概率：黄油曲奇 30% / 奶油蛋糕 30% / 琉璃星糖 40%</span>
      </footer>
    `;

    shell.querySelector('.rb-close-btn').addEventListener('click', () => this.closeGallery());

    const tabBar = shell.querySelector('.rb-tabs');
    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rb-tab' + (this.galleryTab === tab.id ? ' active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.galleryTab === tab.id));
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        this.galleryTab = tab.id;
        this.renderGalleryView(true);
      });
      tabBar.appendChild(btn);
    }

    const toolbar = shell.querySelector('.rb-gallery-toolbar');
    const scrollArea = shell.querySelector('.rb-scroll');

    if (this.galleryTab === 'draw') {
      toolbar.hidden = false;
      const tierBtns = [
        { id: 'random', label: '按概率随机抽取' },
        { id: 'biscuit', label: '抽黄油曲奇' },
        { id: 'cake', label: '抽奶油蛋糕' },
        { id: 'starlight', label: '抽琉璃星糖' }
      ];
      for (const opt of tierBtns) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rb-mini-btn' + (this.galleryTierFilter === opt.id ? ' active' : '');
        b.textContent = opt.label;
        b.addEventListener('click', () => {
          this.galleryTierFilter = opt.id;
          this.galleryOffer = this.drawThree(opt.id === 'random' ? null : opt.id, false);
          this.renderGalleryView(true);
        });
        toolbar.appendChild(b);
      }
      const offer = this.galleryOffer || this.drawThree(null, false);
      const row = document.createElement('div');
      row.className = 'rb-cards-row';
      offer.cards.forEach((card, i) => {
        row.appendChild(
          this.buildCardElement(card, {
            interactive: true,
            buttonText: '预览选择',
            animate,
            delayMs: i * 70,
            onPick: (chosen) => {
              this.hooks.onPreviewPick(chosen, TIERS[chosen.tier]);
              this.galleryOffer = this.drawThree(this.galleryTierFilter === 'random' ? null : this.galleryTierFilter, false);
              this.renderGalleryView(true);
            }
          })
        );
      });
      scrollArea.appendChild(row);
    } else {
      const list =
        this.galleryTab === 'selected'
          ? this.selected
          : this.galleryTab==='enemySelected' ? this.selectedBySide.enemy
          : this.galleryTab === 'all'
            ? CARDS
            : CARDS.filter((c) => c.tier === this.galleryTab);

      const grid = document.createElement('div');
      grid.className = 'rb-gallery-grid';
      list.forEach((card, i) => {
        grid.appendChild(
          this.buildCardElement(card, {
            interactive: false,
            animate: animate && i < 9,
            delayMs: Math.min(i, 8) * 35
          })
        );
      });
      scrollArea.appendChild(grid);
    }

    this.overlay.replaceChildren(shell);
  }

  state() {
    return {
      mode: this.mode,
      minimized: this.minimized,
      triggeredRounds: this.triggeredRounds,
      maxRounds: MAX_BLESSINGS,
      pendingTier: this.pendingOffer?.tier || null,
      pendingIds: this.pendingOffer ? this.pendingOffer.cards.map((c) => c.id) : [],
      selected: this.selected.map((c) => ({ id: c.id, name: c.name, tier: c.tier, category: c.category, round: c.round })),
      enemySelected: this.selectedBySide.enemy.map(({id,name,tier,round})=>({id,name,tier,round})),
      catalogSize: CARDS.length
    };
  }
}

window.RoyalBlessing = {
  TIERS,
  TIER_ORDER,
  SCHEDULE_SECONDS,
  MAX_BLESSINGS,
  CARDS,
  rollTier,
  create: (hooks) => new RoyalBlessingUI(hooks)
};
})();
