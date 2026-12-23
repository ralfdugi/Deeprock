import type {
  BiomeDef,
  DwarfClassDef,
  DwarfClassId,
  ElementType,
  GameSettings,
  HudElementId,
  HudLayoutMap,
  Obstacle,
  PerkDef,
  WeaponDef,
  WeaponModifierDef,
} from './types';

export const ARENA_RADIUS = 72;

export const MAPS_DB: BiomeDef[] = [
  {
    id: 'crystalline',
    name: 'Kryształowe Wzgórza',
    desc: 'Nasłoneczniona dolina Hoxxes z trawiastymi wzgórzami, dymem horyzontu, Nitrą, Złotem i żyłami kwarcu.',
    bgHex: 0xa6c4d9,
    fogHex: 0xbecfd6,
    fogDensity: 0.0068,
    floorBase: '#4f5d38',
    floorMid: '#686e42',
    floorSpeck: '#7e6a4a',
    rockHex: 0x7b7870,
    rockAccentHex: 0x999286,
    crystalA: 0x4fc3f7,
    crystalB: 0xf4c44e,
    ambientSkyHex: 0xcfe7ff,
    ambientGroundHex: 0x4d4635,
    keyLightHex: 0xfff0cc,
    rimLightHex: 0x99ccff,
    hazard: 'Stabilne warunki',
    accentCss: '#fbbf24',
  },
  {
    id: 'magma',
    name: 'Wulkaniczny Krater',
    desc: 'Rozżarzone stoki bazaltowe pod bursztynowym niebem z chmurami popiołu i szczelinami lawy.',
    bgHex: 0x8a5f46,
    fogHex: 0x9a6d52,
    fogDensity: 0.0078,
    floorBase: '#463730',
    floorMid: '#5c463b',
    floorSpeck: '#7a5948',
    rockHex: 0x3b312c,
    rockAccentHex: 0x6b4735,
    crystalA: 0xff8c3a,
    crystalB: 0xff4b3a,
    ambientSkyHex: 0xffcfb0,
    ambientGroundHex: 0x3b261d,
    keyLightHex: 0xffe0ad,
    rimLightHex: 0xff884d,
    lavaGlowHex: 0xff5116,
    hazard: 'Ogień +15% obrażeń',
    accentCss: '#fb923c',
  },
  {
    id: 'glacial',
    name: 'Alpejskie Szczyty',
    desc: 'Słoneczna, mroźna przełęcz z zaspami śniegu, skałami łupkowymi i kryształami lodu.',
    bgHex: 0xb7d5e8,
    fogHex: 0xcde2ee,
    fogDensity: 0.0062,
    floorBase: '#a8bfd0',
    floorMid: '#cbdbe6',
    floorSpeck: '#6a7c8c',
    rockHex: 0x4f5f6e,
    rockAccentHex: 0x8fa8bd,
    crystalA: 0x38bdf8,
    crystalB: 0xe8f7ff,
    ambientSkyHex: 0xdff2ff,
    ambientGroundHex: 0x5c7285,
    keyLightHex: 0xfff5e0,
    rimLightHex: 0x8fd6ff,
    hazard: 'Lód +15% obrażeń',
    accentCss: '#38bdf8',
  },
  {
    id: 'radioactive',
    name: 'Skażone Stepowe Pola',
    desc: 'Wypalone słońcem stepy i mgliste rozpadliny pełne uranu oraz zmutowanych rojów.',
    bgHex: 0x9ab094,
    fogHex: 0xb1c2a5,
    fogDensity: 0.0072,
    floorBase: '#585c3a',
    floorMid: '#706b44',
    floorSpeck: '#85774f',
    rockHex: 0x4a4d3f,
    rockAccentHex: 0x6f7553,
    crystalA: 0x6de85d,
    crystalB: 0xc8f052,
    ambientSkyHex: 0xd2e8bd,
    ambientGroundHex: 0x3c402c,
    keyLightHex: 0xfff0c4,
    rimLightHex: 0x98e080,
    hazard: 'Fizyczne +15% obrażeń',
    accentCss: '#4ade80',
  },
];

export const CLASSES_DB: Record<DwarfClassId, DwarfClassDef> = {
  gunner: {
    id: 'gunner',
    name: 'Strzelec (Gunner)',
    shortName: 'Strzelec',
    bonus: '+15% obrażeń · +20 maks. HP',
    dmg: 1.15,
    spd: 1.0,
    hp: 140,
    color: 0x246e42,
    accentColor: 0xd9a13a,
    cssColor: '#34d399',
  },
  scout: {
    id: 'scout',
    name: 'Zwiadowca (Scout)',
    shortName: 'Zwiadowca',
    bonus: '+22% prędkości · +20% zasięgu',
    dmg: 1.0,
    spd: 1.22,
    hp: 115,
    color: 0x1c659c,
    accentColor: 0x67d9ff,
    cssColor: '#38bdf8',
  },
  driller: {
    id: 'driller',
    name: 'Wiercący (Driller)',
    shortName: 'Wiercący',
    bonus: '+25% szybkostrzelności · Wytrzymały',
    dmg: 1.05,
    spd: 1.05,
    hp: 130,
    color: 0xb87618,
    accentColor: 0xffe066,
    cssColor: '#fbbf24',
  },
  engineer: {
    id: 'engineer',
    name: 'Inżynier (Engineer)',
    shortName: 'Inżynier',
    bonus: '+1 pocisk w salwie · +15% celności',
    dmg: 1.0,
    spd: 1.02,
    hp: 125,
    color: 0x992626,
    accentColor: 0xf4b942,
    cssColor: '#f87171',
  },
};

export const WEAPONS_DB: WeaponDef[] = [
  { id: 1, arch: 'shotgun', name: 'Strzelba Warthog Auto 210', range: 'Bliski', rangeVal: 9.5, element: 'Fizyczne', dmg: 26, cd: 0.92, speed: 27, count: 5, spread: 0.35, type: 'pellet', desc: 'Taktyczna strzelba bębnowa z celownikiem kolimatorowym i osłoną termiczną.' },
  { id: 2, arch: 'flamer', name: 'Miotacz Ognia CRSPR', range: 'Bliski', rangeVal: 8.5, element: 'Ogień', dmg: 10, cd: 0.14, speed: 17, count: 1, spread: 0.28, type: 'flame', desc: 'Przemysłowy miotacz ze zbiornikiem paliwa pod ciśnieniem i dyszą zapalającą.' },
  { id: 3, arch: 'cryo', name: 'Działo Kriogeniczne', range: 'Bliski', rangeVal: 8.8, element: 'Lód', dmg: 11, cd: 0.16, speed: 17, count: 1, spread: 0.30, type: 'frost', desc: 'Kriogeniczny generator z podwójnym zbiornikiem ciekłego azotu.' },
  { id: 4, arch: 'saw', name: 'Piła Tarczowa Ripper', range: 'Bliski', rangeVal: 10.0, element: 'Fizyczne', dmg: 36, cd: 1.12, speed: 19, count: 1, spread: 0.05, type: 'saw', desc: 'Wyrzutnia zębatych wirników wolframowych przecinających pancerze.' },
  { id: 5, arch: 'shotgun', name: 'Obrzyn Jury-Rigged Boomstick', range: 'Bliski', rangeVal: 8.0, element: 'Ogień', dmg: 34, cd: 1.20, speed: 25, count: 6, spread: 0.44, type: 'pellet', desc: 'Dwulufowy obrzyn z amunicją fosforową o potężnym odrzucie.' },
  { id: 6, arch: 'heavy', name: 'Młot Sejsmiczny', range: 'Bliski', rangeVal: 7.5, element: 'Fizyczne', dmg: 48, cd: 1.35, speed: 15, count: 1, spread: 0.0, type: 'wave', desc: 'Generator fal uderzeniowych rozbijający pancerze chitynowe.' },
  { id: 7, arch: 'plasma', name: 'Palnik Plazmowy EPC', range: 'Bliski', rangeVal: 9.0, element: 'Ogień', dmg: 24, cd: 0.62, speed: 20, count: 2, spread: 0.22, type: 'plasma', desc: 'Eksperymentalny pistolet plazmowy z miedzianymi cewkami chłodzącymi.' },
  { id: 8, arch: 'cryo', name: 'Kriogeniczny Rozpylacz', range: 'Bliski', rangeVal: 8.8, element: 'Lód', dmg: 20, cd: 0.68, speed: 21, count: 3, spread: 0.30, type: 'shard', desc: 'Wystrzeliwuje wachlarz krystalicznych odłamków lodu.' },
  { id: 9, arch: 'smg', name: 'Wiertła Tytanowe', range: 'Bliski', rangeVal: 7.4, element: 'Fizyczne', dmg: 17, cd: 0.26, speed: 23, count: 2, spread: 0.18, type: 'pellet', desc: 'Szybkostrzelne bolce penetrujące na bliskim dystansie.' },
  { id: 10, arch: 'flamer', name: 'Kocioł Magmowy', range: 'Bliski', rangeVal: 8.2, element: 'Ogień', dmg: 29, cd: 0.88, speed: 16, count: 3, spread: 0.36, type: 'flame', desc: 'Rozpryskuje płonące ładunki termitowe.' },

  { id: 11, arch: 'rifle', name: 'Karabin Szturmowy GK2', range: 'Średni', rangeVal: 15.5, element: 'Fizyczne', dmg: 19, cd: 0.30, speed: 34, count: 1, spread: 0.07, type: 'bullet', desc: 'Modułowy karabin z lunetą holograficzną i tłumikiem płomieni.' },
  { id: 12, arch: 'minigun', name: 'Minigun "Lead Storm"', range: 'Średni', rangeVal: 14.5, element: 'Fizyczne', dmg: 13, cd: 0.13, speed: 36, count: 1, spread: 0.15, type: 'bullet', desc: 'Sześciolufowe działko obrotowe zasilane taśmą amunicyjną.' },
  { id: 13, arch: 'plasma', name: 'Karabin Plazmowy DRAK-25', range: 'Średni', rangeVal: 15.0, element: 'Ogień', dmg: 16, cd: 0.21, speed: 28, count: 1, spread: 0.11, type: 'plasma', desc: 'Szybkostrzelny karabin energetyczny z otwartym rdzeniem termicznym.' },
  { id: 14, arch: 'saw', name: 'Bumerang Kriogeniczny', range: 'Średni', rangeVal: 14.0, element: 'Lód', dmg: 25, cd: 0.82, speed: 22, count: 1, spread: 0.05, type: 'saw', desc: 'Wirujące ostrze kriogeniczne zamrażające całe roje.' },
  { id: 15, arch: 'smg', name: 'Pistolety Maszynowe Zhukov', range: 'Średni', rangeVal: 13.5, element: 'Fizyczne', dmg: 12, cd: 0.17, speed: 32, count: 2, spread: 0.16, type: 'bullet', desc: 'Lekkie PM-y z powiększonymi magazynkami pudełkowymi.' },
  { id: 16, arch: 'flamer', name: 'Miotacz Magmy Hellfire', range: 'Średni', rangeVal: 14.8, element: 'Ogień', dmg: 30, cd: 0.76, speed: 26, count: 1, spread: 0.06, type: 'plasma', desc: 'Skupiona wiązka roztopionej plazmy przepalająca pancerze.' },
  { id: 17, arch: 'rifle', name: 'Karabin Lodowy Sub-Zero', range: 'Średni', rangeVal: 15.0, element: 'Lód', dmg: 18, cd: 0.32, speed: 31, count: 1, spread: 0.07, type: 'shard', desc: 'Karabin taktyczny strzelający pociskami kriogenicznymi.' },
  { id: 18, arch: 'minigun', name: 'Działko Automatyczne Thunderhead', range: 'Średni', rangeVal: 16.0, element: 'Fizyczne', dmg: 26, cd: 0.45, speed: 29, count: 1, spread: 0.13, type: 'bullet', desc: 'Dwulufowe ciężkie działko kalibru 30mm.' },
  { id: 19, arch: 'launcher', name: 'Wyrzutnia Granatów PGL', range: 'Średni', rangeVal: 15.0, element: 'Ogień', dmg: 50, cd: 1.30, speed: 23, count: 1, spread: 0.05, type: 'rocket', desc: 'Jednostrzałowa wyrzutnia granatów odłamkowo-zapalających 40mm.' },
  { id: 20, arch: 'cryo', name: 'Emitery Mrozu Cryo-Arc', range: 'Średni', rangeVal: 14.2, element: 'Lód', dmg: 21, cd: 0.52, speed: 25, count: 2, spread: 0.20, type: 'shard', desc: 'Podwójne cewki kriogeniczne generujące sople lodu.' },

  { id: 21, arch: 'sniper', name: 'Snajperka M1000 Classic', range: 'Daleki', rangeVal: 22.5, element: 'Fizyczne', dmg: 60, cd: 1.12, speed: 48, count: 1, spread: 0.01, type: 'laser', desc: 'Precyzyjny karabin wyborowy z długą lufą i lunetą 8x.' },
  { id: 22, arch: 'railgun', name: 'Działo Gaussa ArmsKore', range: 'Daleki', rangeVal: 23.5, element: 'Fizyczne', dmg: 68, cd: 1.30, speed: 52, count: 1, spread: 0.01, type: 'laser', desc: 'Elektromagnetyczne działo szynowe o ekstremalnej przebijalności.' },
  { id: 23, arch: 'launcher', name: 'Wyrzutnia Rakiet Hurricane', range: 'Daleki', rangeVal: 21.5, element: 'Ogień', dmg: 44, cd: 0.92, speed: 27, count: 1, spread: 0.06, type: 'rocket', desc: 'Wieloprowadnicowa wyrzutnia pocisków kierowanych.' },
  { id: 24, arch: 'railgun', name: 'Lanca Kriogeniczna', range: 'Daleki', rangeVal: 23.0, element: 'Lód', dmg: 48, cd: 1.02, speed: 44, count: 1, spread: 0.02, type: 'laser', desc: 'Dalekosiężny emiter wiązki absolutnego zera.' },
  { id: 25, arch: 'rifle', name: 'Karabin LOK-1 Smart Rifle', range: 'Daleki', rangeVal: 20.5, element: 'Lód', dmg: 23, cd: 0.40, speed: 38, count: 1, spread: 0.03, type: 'shard', desc: 'Inteligentny karabin z komputerem balistycznym i pociskami krio.' },
  { id: 26, arch: 'railgun', name: 'Laser Shard Diffractor', range: 'Daleki', rangeVal: 22.0, element: 'Ogień', dmg: 37, cd: 0.65, speed: 46, count: 1, spread: 0.02, type: 'laser', desc: 'Działo laserowe zasilane kryształem rdzenia Ommoran.' },
  { id: 27, arch: 'launcher', name: 'Moździerz Lodowy Avalanche', range: 'Daleki', rangeVal: 21.0, element: 'Lód', dmg: 46, cd: 1.15, speed: 26, count: 1, spread: 0.05, type: 'rocket', desc: 'Ciężka wyrzutnia głowic kriogenicznych dalekiego zasięgu.' },
  { id: 28, arch: 'sniper', name: 'Kusza Nishanka Boltshark', range: 'Daleki', rangeVal: 21.5, element: 'Lód', dmg: 42, cd: 0.85, speed: 40, count: 1, spread: 0.02, type: 'shard', desc: 'Taktyczna kusza bloczkowa wystrzeliwująca kriogeniczne bełty.' },
  { id: 29, arch: 'plasma', name: 'Działo Solarne Helios', range: 'Daleki', rangeVal: 23.5, element: 'Ogień', dmg: 58, cd: 1.22, speed: 46, count: 1, spread: 0.02, type: 'plasma', desc: 'Akcelerator plazmy słonecznej o zasięgu artyleryjskim.' },
  { id: 30, arch: 'sniper', name: 'Snajperka Krio-Railgun', range: 'Daleki', rangeVal: 24.5, element: 'Lód', dmg: 64, cd: 1.25, speed: 50, count: 1, spread: 0.01, type: 'laser', desc: 'Najdalszy zasięg w arsenale z natychmiastowym zamrożeniem celu.' },
];

export const STARTER_WEAPONS: WeaponDef[] = [WEAPONS_DB[0], WEAPONS_DB[10], WEAPONS_DB[20]];

export const ELEMENT_META: Record<ElementType, { label: string; color: string; reaction: string }> = {
  Fizyczne: { label: 'Kinetyczna', color: '#e5d8b8', reaction: 'Penetracja i rozbijanie zamrożonych celów' },
  Ogień: { label: 'Ogień', color: '#fb923c', reaction: 'Podpalenie i szok termiczny na lodzie' },
  Lód: { label: 'Krio', color: '#53d1ff', reaction: 'Spowolnienie i zamrażanie wrogów' },
};

export const WEAPON_MODIFIERS: Record<ElementType, WeaponModifierDef[]> = {
  Fizyczne: [
    { name: 'Pociski penetrujące', desc: '+1 przebijany cel', apply: st => { st.pierceBonus += 1; } },
    { name: 'Wolframowy rdzeń', desc: '+12% obrażeń', apply: st => { st.damageBonus += 0.12; } },
    { name: 'Stabilizator odrzutu', desc: '+10% szybkostrzelności', apply: st => { st.rateBonus += 0.10; } },
  ],
  Ogień: [
    { name: 'Napalm', desc: '+20% obrażeń podpalenia', apply: st => { st.statusBonus += 0.20; } },
    { name: 'Rozprysk termiczny', desc: '+15% zasięgu efektu', apply: st => { st.areaBonus += 0.15; } },
    { name: 'Zapłon łańcuchowy', desc: 'Podpalenie trwa dłużej', apply: st => { st.statusDuration += 1.0; } },
  ],
  Lód: [
    { name: 'Głębokie chłodzenie', desc: '+20% siły spowolnienia', apply: st => { st.statusBonus += 0.20; } },
    { name: 'Krystaliczny rdzeń', desc: '+12% obrażeń', apply: st => { st.damageBonus += 0.12; } },
    { name: 'Szron łańcuchowy', desc: 'Dłuższe zamrożenie', apply: st => { st.statusDuration += 1.0; } },
  ],
};

export const PERKS_POOL: PerkDef[] = [
  { id: 'dmg', title: 'Wzmocniona amunicja', desc: '+20% obrażeń wszystkich broni' },
  { id: 'rate', title: 'Szybszy spust', desc: '+18% szybkości ataku wszystkich broni' },
  { id: 'range', title: 'Optyka dalekiego zasięgu', desc: '+22% zasięgu wykrywania i strzału' },
  { id: 'acc', title: 'Stabilizator lufy', desc: '+30% celności (mniejszy rozrzut)' },
  { id: 'projSpd', title: 'Nadciśnienie w lufie', desc: '+25% prędkości pocisków' },
  { id: 'multi', title: 'Rozdzielacz pocisków', desc: '+1 dodatkowy pocisk do każdej salwy' },
  { id: 'speed', title: 'Buty odrzutowe', desc: '+15% prędkości ruchu krasnoluda' },
  { id: 'hp', title: 'Wzmocniony pancerz', desc: '+35 maks. HP oraz leczenie +35 HP' },
];

export const PREMIUM_PERKS_POOL: PerkDef[] = [
  { id: 'prem_dmg', title: 'Rdzeń nadkalibrowy', desc: '+35% obrażeń wszystkich broni' },
  { id: 'prem_salvo', title: 'Podwójny zasobnik', desc: '+1 pocisk do salwy oraz +18% szybkostrzelności' },
  { id: 'prem_titan', title: 'Pancerz Tytanowy', desc: '+60 maks. HP i pełne leczenie pancerza' },
  { id: 'prem_optic', title: 'Skaner Balistyczny', desc: '+30% zasięgu, +35% celności i +20% prędkości pocisków' },
  { id: 'prem_boots', title: 'Turbiny Skokowe', desc: '+22% prędkości ruchu i +15% szybkostrzelności' },
];

export const RESOLUTION_PRESETS: Array<{ id: string; label: string; width: number; height: number; renderScale: number }> = [
  { id: '1920x1080', label: '1920×1080 (Full HD · 60 FPS)', width: 1920, height: 1080, renderScale: 1.0 },
  { id: '1920x1080_perf', label: '1920×1080 (Skala 80% · Ultra 60)', width: 1920, height: 1080, renderScale: 0.8 },
  { id: '1600x900', label: '1600×900 (HD+)', width: 1600, height: 900, renderScale: 0.9 },
  { id: '1280x720', label: '1280×720 (HD · Maks FPS)', width: 1280, height: 720, renderScale: 0.75 },
  { id: 'native', label: 'Natywna okna przeglądarki', width: 0, height: 0, renderScale: 1.0 },
];

export const DEFAULT_SETTINGS: GameSettings = {
  resolution: '1920x1080',
  customWidth: 1920,
  customHeight: 1080,
  renderScale: 1.0,
  targetFps: 60,
  dpr: 1.0,
  uiScale: 1.0,
  hudScale: 1.0,
  hudOpacity: 0.94,
  cameraZoom: 1.0,
  deviceProfile: 'gamepad',
  touchAnalogMode: 'auto',
  showFpsGame: false,
  showFpsMenu: false,
  showFrametime: false,
  performanceMode: false,
  performanceRestoreDpr: 1.0,
  shadows: true,
  shadowMapSize: 1024,
  fxQuality: 'medium',
  lights: true,
  dustEnabled: true,
  fogMultiplier: 1.0,
  maxEnemies: 48,
  postFx: false,
  renderBackend: 'auto',
  fov: 74,
  aimSensitivity: 1.0,
  aimAssist: true,
  aimAssistStrength: 0.7,
  autoFire: true,
  invertY: false,
  dynamicTouchStick: true,
  showCrosshair: true,
  cameraBob: true,
  hudLayout: {
    fire: { id: 'fire', x: 94, y: 62, scale: 1.0, opacity: 0.92, visible: true },
    dash: { id: 'dash', x: 95, y: 84, scale: 1.0, opacity: 0.95, visible: true },
    flare: { id: 'flare', x: 18, y: 94, scale: 1.0, opacity: 0.95, visible: true },
    minimap: { id: 'minimap', x: 4, y: 92, scale: 1.0, opacity: 0.95, visible: true },
    joystick: { id: 'joystick', x: 6, y: 84, scale: 1.0, opacity: 0.85, visible: true },
    vitals: { id: 'vitals', x: 3, y: 5, scale: 1.0, opacity: 0.95, visible: true },
    weapons: { id: 'weapons', x: 97, y: 20, scale: 1.0, opacity: 0.95, visible: true },
    ads: { id: 'ads', x: 82, y: 58, scale: 1.0, opacity: 0.9, visible: false },
    shopBtn: { id: 'shopBtn', x: 80, y: 82, scale: 0.95, opacity: 0.92, visible: false },
    turn180: { id: 'turn180', x: 72, y: 74, scale: 0.95, opacity: 0.9, visible: false },
  },
  volMaster: 0.75,
  volMusic: 0.4,
  volWeapons: 0.85,
  volMonsters: 0.7,
};

export const DEFAULT_HUD_LAYOUT: HudLayoutMap = DEFAULT_SETTINGS.hudLayout;

export const HUD_ELEMENT_META: Record<
  HudElementId,
  { label: string; short: string; kind: 'core' | 'extra'; desc: string }
> = {
  fire: { label: 'Przycisk Strzału', short: 'STRZAŁ', kind: 'core', desc: 'Główny przycisk ognia i celowania' },
  dash: { label: 'Przycisk Skoku [Space]', short: 'SKOK', kind: 'core', desc: 'Heroiczny skok taktyczny / unik' },
  flare: { label: 'Flara [F]', short: 'FLARA', kind: 'core', desc: 'Rzut flary rozświetlającej' },
  minimap: { label: 'Radar / Minimapa', short: 'RADAR', kind: 'core', desc: 'Podgląd wrogów i złóż rudy' },
  joystick: { label: 'Lewy Analog Chodzenia', short: 'ANALOG', kind: 'core', desc: 'Pozycja, rozmiar i widoczność analoga' },
  vitals: { label: 'Pancerz HP, XP i Ruda', short: 'HP / XP', kind: 'core', desc: 'Lewy panel życia, poziomu i surowców' },
  weapons: { label: 'Lista Broni', short: 'BRONIE', kind: 'core', desc: 'Aktywny arsenał i żywioły' },
  ads: { label: 'Przybliżenie (ADS Scope)', short: 'ADS ZOOM', kind: 'extra', desc: 'Dodatkowy przycisk celowania z zoomem kolimatora' },
  shopBtn: { label: 'Kapsuła Nitry (Szybki Sklep)', short: 'KAPSUŁA', kind: 'extra', desc: 'Dotykowy skrót do sklepu za 40 Nitry' },
  turn180: { label: 'Szybki Obrót 180°', short: 'OBRÓT 180°', kind: 'extra', desc: 'Błyskawiczny zwrot za plecy (jak w CoD Mobile)' },
};

export const HUD_LAYOUT_PRESETS: Array<{ id: string; name: string; layout: HudLayoutMap }> = [
  {
    id: 'standard',
    name: 'Standard (2 palce)',
    layout: DEFAULT_HUD_LAYOUT,
  },
  {
    id: 'claw',
    name: 'Claw (3-4 palce CoD)',
    layout: {
      ...DEFAULT_HUD_LAYOUT,
      fire: { id: 'fire', x: 14, y: 27, scale: 1.15, opacity: 0.92, visible: true },
      ads: { id: 'ads', x: 88, y: 56, scale: 1.1, opacity: 0.92, visible: true },
      turn180: { id: 'turn180', x: 78, y: 74, scale: 0.95, opacity: 0.9, visible: true },
      dash: { id: 'dash', x: 94, y: 81, scale: 1.05, opacity: 0.95, visible: true },
    },
  },
  {
    id: 'minimal',
    name: 'Minimalistyczny',
    layout: {
      ...DEFAULT_HUD_LAYOUT,
      fire: { id: 'fire', x: 94, y: 65, scale: 0.85, opacity: 0.65, visible: true },
      dash: { id: 'dash', x: 94, y: 84, scale: 0.85, opacity: 0.65, visible: true },
      flare: { id: 'flare', x: 18, y: 94, scale: 0.85, opacity: 0.6, visible: true },
      minimap: { id: 'minimap', x: 4, y: 92, scale: 0.85, opacity: 0.7, visible: true },
      joystick: { id: 'joystick', x: 6, y: 84, scale: 0.9, opacity: 0.55, visible: true },
      vitals: { id: 'vitals', x: 3, y: 5, scale: 0.88, opacity: 0.75, visible: true },
      weapons: { id: 'weapons', x: 97, y: 20, scale: 0.85, opacity: 0.68, visible: false },
    },
  },
];

export function createArenaObstacles(): Obstacle[] {
  const obstacles: Obstacle[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.14;
    const dist = 18 + (i % 4) * 11.5;
    const rad = 1.65 + (i % 3) * 0.55;
    obstacles.push({
      x: Math.cos(a) * dist,
      z: Math.sin(a) * dist,
      r: rad * 0.9,
    });
  }
  return obstacles;
}
