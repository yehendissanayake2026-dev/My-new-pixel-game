import { INITIAL_QUESTS, NPC_DEFS, START_MINUTES, TILE_SIZE } from './data';
import { generateDailyOrders, rollWeather } from './rules';
import {
  AnimalEntity,
  EnemyEntity,
  NpcState,
  OreNode,
  SaveState,
  SkillId,
  SkillProgress,
  Tile,
  TileGround,
  ZoneId,
} from './types';

export const ZONE_SIZES: Record<ZoneId, { w: number; h: number; label: string }> = {
  manor: { w: 36, h: 28, label: 'Manor Farm' },
  town: { w: 34, h: 24, label: 'Harvest Town' },
  mine: { w: 24, h: 18, label: 'Ancient Mine' },
  cave: { w: 26, h: 20, label: 'Occult Cave' },
};

function makeTile(ground: TileGround, blocked = false): Tile {
  return {
    ground,
    tilled: false,
    watered: false,
    crop: null,
    debris: null,
    debrisHp: 0,
    ore: null,
    decorId: null,
    blocked,
  };
}

export function createManorMap(): Tile[][] {
  const { w, h } = ZONE_SIZES.manor;
  const grid: Tile[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < w; x++) {
      row.push(makeTile('grass'));
    }
    grid.push(row);
  }

  // Border trees & fences
  for (let x = 0; x < w; x++) {
    grid[0][x].debris = 'tree';
    grid[0][x].blocked = true;
    grid[h - 1][x].debris = 'tree';
    grid[h - 1][x].blocked = true;
  }
  for (let y = 0; y < h; y++) {
    grid[y][0].debris = 'tree';
    grid[y][0].blocked = true;
    grid[y][w - 1].debris = 'tree';
    grid[y][w - 1].blocked = true;
  }

  // River on the east side + waterfall at top
  for (let y = 1; y < h - 1; y++) {
    for (let x = 26; x <= 29; x++) {
      grid[y][x] = makeTile('water', true);
    }
  }
  // Wooden bridge leading to Mine/Cave trail
  for (let x = 25; x <= 30; x++) {
    grid[11][x] = makeTile('bridge', false);
    grid[12][x] = makeTile('bridge', false);
  }

  // North exit to Town
  for (let x = 15; x <= 18; x++) {
    grid[0][x] = makeTile('path', false);
    grid[0][x].portal = { to: 'town', tx: 16, ty: 21, label: 'Harvest Town' };
    grid[1][x] = makeTile('path', false);
  }

  // East exit to Ancient Mine & Occult Cave
  grid[11][w - 1] = makeTile('path', false);
  grid[11][w - 1].portal = { to: 'mine', tx: 11, ty: 15, label: 'Ancient Mine' };
  grid[12][w - 1] = makeTile('path', false);
  grid[12][w - 1].portal = { to: 'mine', tx: 11, ty: 15, label: 'Ancient Mine' };
  grid[12][w - 2] = makeTile('path', false);
  grid[12][w - 2].interact = { kind: 'shop', id: 'cave_portal', label: 'Occult Cave' };

  // Main courtyard paths
  for (let y = 2; y <= 14; y++) {
    grid[y][16] = makeTile('path');
    grid[y][17] = makeTile('path');
  }
  for (let x = 9; x <= 25; x++) {
    grid[11][x] = makeTile('path');
    grid[12][x] = makeTile('path');
  }

  // Cottage footprint (tx: 10..14, ty: 4..6)
  for (let y = 4; y <= 6; y++) {
    for (let x = 10; x <= 14; x++) {
      grid[y][x].blocked = true;
    }
  }
  // Cottage door interaction tile
  grid[7][12].interact = { kind: 'cottage', label: 'Sleep / Cottage' };
  // Farmhouse TV for Weather Forecast right beside porch
  grid[7][10].blocked = true;
  grid[7][10].interact = { kind: 'tv', label: 'Weather TV' };
  grid[7][10].decorId = 'tv';
  // Shipping bin beside cottage
  grid[7][14].blocked = true;
  grid[7][14].interact = { kind: 'shipping', label: 'Shipping Bin' };
  grid[7][14].decorId = 'shipping';

  // Starter fertile farm patch (tx: 7..16, ty: 14..21)
  for (let y = 14; y <= 21; y++) {
    for (let x = 7; x <= 16; x++) {
      grid[y][x].ground = 'soil';
    }
  }
  // Pre-tilled & planted cozy starter crops so the farm looks alive immediately!
  const starterPlot = [
    { x: 9, y: 15, cropId: 'turnip', stage: 3, ready: true, days: 3 },
    { x: 10, y: 15, cropId: 'turnip', stage: 3, ready: true, days: 3 },
    { x: 11, y: 15, cropId: 'biluochun', stage: 2, ready: false, days: 2 },
    { x: 12, y: 15, cropId: 'biluochun', stage: 2, ready: false, days: 2 },
    { x: 9, y: 16, cropId: 'strawberry', stage: 2, ready: false, days: 3 },
    { x: 10, y: 16, cropId: 'strawberry', stage: 1, ready: false, days: 1 },
  ];
  for (const p of starterPlot) {
    const t = grid[p.y][p.x];
    t.tilled = true;
    t.watered = p.ready ? false : true;
    t.crop = {
      cropId: p.cropId,
      daysGrown: p.days,
      stage: p.stage,
      harvestsDone: 0,
      ready: p.ready,
      fertilized: false,
    };
  }

  // Scatter natural starter debris (weeds, stones, branches, stumps, trees, herbs)
  const scatterSeed = [
    { x: 5, y: 8, d: 'tree' as const },
    { x: 4, y: 14, d: 'tree' as const },
    { x: 5, y: 20, d: 'tree' as const },
    { x: 20, y: 5, d: 'tree' as const },
    { x: 22, y: 7, d: 'tree' as const },
    { x: 21, y: 18, d: 'tree' as const },
    { x: 23, y: 21, d: 'tree' as const },
    { x: 32, y: 6, d: 'tree' as const },
    { x: 33, y: 17, d: 'tree' as const },
    { x: 32, y: 22, d: 'herb' as const },
    { x: 31, y: 15, d: 'herb' as const },
    { x: 14, y: 17, d: 'weed' as const },
    { x: 15, y: 18, d: 'weed' as const },
    { x: 13, y: 19, d: 'stone' as const },
    { x: 8, y: 19, d: 'branch' as const },
    { x: 12, y: 20, d: 'weed' as const },
    { x: 15, y: 20, d: 'stone' as const },
    { x: 8, y: 18, d: 'weed' as const },
    { x: 19, y: 15, d: 'stump' as const },
    { x: 20, y: 16, d: 'boulder' as const },
    { x: 22, y: 14, d: 'weed' as const },
    { x: 23, y: 15, d: 'branch' as const },
    { x: 19, y: 22, d: 'herb' as const },
    { x: 7, y: 23, d: 'weed' as const },
    { x: 10, y: 23, d: 'stone' as const },
    { x: 13, y: 24, d: 'branch' as const },
    { x: 6, y: 10, d: 'stone' as const },
    { x: 18, y: 8, d: 'weed' as const },
    { x: 19, y: 9, d: 'branch' as const },
  ];
  for (const s of scatterSeed) {
    const t = grid[s.y]?.[s.x];
    if (!t || t.blocked || t.ground === 'water' || t.ground === 'path' || t.crop) continue;
    t.debris = s.d;
    t.debrisHp = s.d === 'tree' ? 4 : s.d === 'boulder' || s.d === 'stump' ? 3 : 1;
    t.blocked = s.d === 'tree' || s.d === 'boulder' || s.d === 'stump' || s.d === 'stone';
  }

  // Keep player spawn area wide open
  for (let y = 8; y <= 13; y++) {
    for (let x = 11; x <= 17; x++) {
      if (grid[y][x].debris) {
        grid[y][x].debris = null;
        grid[y][x].blocked = false;
      }
    }
  }

  // Small decorative pond corner lantern / sign
  grid[10][13].decorId = 'lantern';
  grid[10][13].blocked = true;
  grid[13][19].decorId = 'lantern';
  grid[13][19].blocked = true;

  return grid;
}

export function createTownMap(): Tile[][] {
  const { w, h } = ZONE_SIZES.town;
  const grid: Tile[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < w; x++) {
      row.push(makeTile('grass'));
    }
    grid.push(row);
  }

  for (let x = 0; x < w; x++) {
    grid[0][x].debris = 'tree';
    grid[0][x].blocked = true;
    grid[h - 1][x].debris = 'tree';
    grid[h - 1][x].blocked = true;
  }
  for (let y = 0; y < h; y++) {
    grid[y][0].debris = 'tree';
    grid[y][0].blocked = true;
    grid[y][w - 1].debris = 'tree';
    grid[y][w - 1].blocked = true;
  }

  // Return south portal to Manor
  for (let x = 15; x <= 18; x++) {
    grid[h - 1][x] = makeTile('path', false);
    grid[h - 1][x].portal = { to: 'manor', tx: 16, ty: 2, label: 'Manor Farm' };
    grid[h - 2][x] = makeTile('path', false);
  }

  // Town cobbled plaza
  for (let y = 8; y <= 21; y++) {
    for (let x = 14; x <= 19; x++) {
      grid[y][x] = makeTile('path', false);
    }
  }
  for (let y = 9; y <= 14; y++) {
    for (let x = 5; x <= 28; x++) {
      grid[y][x] = makeTile('path', false);
    }
  }

  // Town center wishing fountain
  for (let y = 11; y <= 12; y++) {
    for (let x = 16; x <= 17; x++) {
      grid[y][x].blocked = true;
    }
  }

  // Shop collision boxes & interaction doors
  const shops = [
    { x: 6, y: 4, w: 5, h: 3, doorX: 8, kind: 'shop' as const, id: 'grocery', label: 'Grocery Store' },
    { x: 14, y: 4, w: 5, h: 3, doorX: 16, kind: 'shop' as const, id: 'carpenter', label: "Carpenter's Shop" },
    { x: 22, y: 4, w: 5, h: 3, doorX: 24, kind: 'shop' as const, id: 'smithy', label: 'Smithy' },
    { x: 6, y: 15, w: 5, h: 3, doorX: 8, kind: 'shop' as const, id: 'ranch', label: 'Ranch & Mounts' },
    { x: 22, y: 15, w: 5, h: 3, doorX: 24, kind: 'sauna' as const, id: 'sauna', label: 'Sauna Club' },
  ];
  for (const s of shops) {
    for (let yy = s.y; yy < s.y + s.h; yy++) {
      for (let xx = s.x; xx < s.x + s.w; xx++) {
        grid[yy][xx].blocked = true;
      }
    }
    grid[s.y + s.h][s.doorX].interact = { kind: s.kind, id: s.id, label: s.label };
  }

  // Town Bulletin Board
  grid[14][13].blocked = true;
  grid[14][13].decorId = 'board';
  grid[15][13].interact = { kind: 'board', label: 'Order Board' };

  // Decorative trees around town
  const decoTrees = [
    [3, 4], [3, 12], [3, 19], [30, 4], [30, 12], [30, 19], [12, 20], [21, 20],
  ];
  for (const [tx, ty] of decoTrees) {
    grid[ty][tx].debris = 'tree';
    grid[ty][tx].blocked = true;
  }

  return grid;
}

export function createMineFloorMap(floor: number): Tile[][] {
  const { w, h } = ZONE_SIZES.mine;
  const grid: Tile[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < w; x++) {
      const border = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      row.push(makeTile(border ? 'wall' : 'stone_floor', border));
    }
    grid.push(row);
  }

  // Exit ladder back to Manor
  grid[h - 2][11].interact = { kind: 'ladder_up', label: 'Exit Mine' };
  // Elevator checkpoint every 5 floors
  grid[2][4].interact = { kind: 'elevator', label: 'Mine Elevator' };
  // Ladder deeper down
  grid[2][19].interact = { kind: 'ladder_down', label: `Floor ${floor + 1}` };

  // Populate ores scaling with floor depth
  for (let y = 3; y < h - 3; y++) {
    for (let x = 2; x < w - 2; x++) {
      if ((Math.abs(x - 11) <= 1 && y >= h - 4) || (Math.abs(x - 19) <= 1 && y <= 3) || (Math.abs(x - 4) <= 1 && y <= 3)) {
        continue;
      }
      if (Math.random() < 0.36) {
        let kind: OreNode['kind'] = 'rock';
        const r = Math.random();
        if (floor >= 20 && r < 0.14) kind = 'darkgold';
        else if (floor >= 12 && r < 0.22) kind = 'gold';
        else if (floor >= 6 && r < 0.32) kind = 'silver';
        else if (r < 0.42) kind = 'copper';
        else if (r < 0.54) kind = 'coal';
        else if (r < 0.64) kind = 'quartz';
        else if (r < 0.69) kind = 'gem';
        const maxHp =
          kind === 'darkgold' ? 5 : kind === 'gold' ? 4 : kind === 'silver' ? 3 : kind === 'copper' ? 3 : 2;
        grid[y][x].ore = { kind, hp: maxHp, maxHp };
        grid[y][x].blocked = true;
      }
    }
  }
  return grid;
}

export function createCaveFloorMap(floor: number): { grid: Tile[][]; enemies: EnemyEntity[] } {
  const { w, h } = ZONE_SIZES.cave;
  const grid: Tile[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < w; x++) {
      const border = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      row.push(makeTile(border ? 'wall' : 'cave_floor', border));
    }
    grid.push(row);
  }

  // Pillars for tactical dodging
  const pillars = [[6, 6], [19, 6], [6, 13], [19, 13]];
  for (const [px, py] of pillars) {
    grid[py][px] = makeTile('wall', true);
  }

  grid[h - 2][12].interact = { kind: 'ladder_up', label: 'Exit Cave' };
  grid[2][12].interact = { kind: 'ladder_down', label: `Cave Floor ${floor + 1}` };
  if (floor % 10 === 0) {
    grid[9][12].interact = { kind: 'chest', label: 'Treasure Chest' };
  }

  const enemies: EnemyEntity[] = [];
  const isBossFloor = floor % 10 === 9;
  const scale = 1 + (floor - 1) * 0.16;

  if (isBossFloor) {
    enemies.push({
      id: 9000 + floor,
      archetype: 'boss_slime',
      name: floor >= 19 ? 'Magic Slime King' : 'Elder Fluff Boss',
      variant: floor >= 19 ? 'Magic' : 'Dark',
      x: 13 * TILE_SIZE,
      y: 7 * TILE_SIZE,
      vx: 0,
      vy: 0,
      hp: Math.round(220 * scale),
      maxHp: Math.round(220 * scale),
      atk: Math.round(18 * scale),
      def: Math.round(6 + floor * 0.4),
      speed: 58,
      radius: 26,
      state: 'chase',
      stateTimer: 1.5,
      attackCooldown: 2.2,
      flashTimer: 0,
      telegraphX: 0,
      telegraphY: 0,
      telegraphRadius: 72,
      qteHits: 0,
      qteTarget: 5,
      canSplit: false,
      facing: 'down',
      enraged: false,
      koTimer: 0,
      lootDropped: false,
    });
  } else {
    const count = Math.min(7, 3 + Math.floor(floor / 3));
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      const archetype =
        i === 0 ? 'slime' : i === 1 && count >= 2 ? 'chubby' : roll < 0.42 ? 'slime' : roll < 0.72 ? 'chubby' : 'golem';
      const variant = floor >= 14 ? 'Dark' : floor >= 6 ? 'Magic' : 'Normal';
      const ex = (4 + ((i * 5 + Math.floor(Math.random() * 3)) % (w - 8))) * TILE_SIZE;
      const ey = (4 + ((i * 3 + Math.floor(Math.random() * 4)) % (h - 10))) * TILE_SIZE;
      const hpBase = archetype === 'golem' ? 75 : archetype === 'chubby' ? 58 : 38;
      enemies.push({
        id: Date.now() + i * 17 + floor * 100,
        archetype,
        name:
          archetype === 'slime'
            ? `${variant} Fluff Ball`
            : archetype === 'chubby'
              ? `${variant} Chubby`
              : `${variant} Horned Stone`,
        variant: archetype === 'slime' && i === 0 ? 'Divided' : variant,
        x: ex,
        y: ey,
        vx: 0,
        vy: 0,
        hp: Math.round(hpBase * scale),
        maxHp: Math.round(hpBase * scale),
        atk: Math.round((archetype === 'golem' ? 14 : archetype === 'chubby' ? 11 : 8) * scale),
        def: Math.round((archetype === 'golem' ? 6 : 2) + floor * 0.2),
        speed: archetype === 'chubby' ? 78 : archetype === 'slime' ? 56 : 42,
        radius: archetype === 'golem' ? 18 : 14,
        state: 'chase',
        stateTimer: 1 + Math.random(),
        attackCooldown: 1.5 + Math.random(),
        flashTimer: 0,
        telegraphX: 0,
        telegraphY: 0,
        telegraphRadius: 42,
        qteHits: 0,
        qteTarget: 0,
        canSplit: archetype === 'slime',
        facing: 'down',
        enraged: false,
        koTimer: 0,
        lootDropped: false,
      });
    }
  }

  return { grid, enemies };
}

export function createInitialSkills(): Record<SkillId, SkillProgress> {
  return {
    farming: { level: 1, xp: 0 },
    breeding: { level: 1, xp: 0 },
    logging: { level: 1, xp: 0 },
    pickup: { level: 1, xp: 0 },
    mining: { level: 1, xp: 0 },
    fishing: { level: 1, xp: 0 },
    cooking: { level: 1, xp: 0 },
    combat: { level: 1, xp: 0 },
  };
}

export function createInitialNpcs(): Record<string, NpcState> {
  const npcs: Record<string, NpcState> = {};
  for (const def of Object.values(NPC_DEFS)) {
    npcs[def.id] = {
      id: def.id,
      fondness: 40,
      talkedToday: false,
      giftedToday: false,
      milestoneClaimed: false,
      x: def.homeTx * TILE_SIZE + TILE_SIZE / 2,
      y: def.homeTy * TILE_SIZE + TILE_SIZE / 2,
      facing: 'down',
      scheduleTargetX: def.homeTx * TILE_SIZE + TILE_SIZE / 2,
      scheduleTargetY: def.homeTy * TILE_SIZE + TILE_SIZE / 2,
    };
  }
  return npcs;
}

export function createNewSaveState(): SaveState {
  const initialWeather = 'Sunny';
  const animals: AnimalEntity[] = [
    {
      id: 'pet_dog_1',
      kind: 'dog',
      name: 'Milo',
      x: 15 * TILE_SIZE,
      y: 9 * TILE_SIZE,
      targetX: 15 * TILE_SIZE,
      targetY: 9 * TILE_SIZE,
      waitTimer: 2,
      hearts: 2,
      fedToday: true,
      pettedToday: false,
      productReady: false,
      daysOld: 10,
      adultDays: 1,
      facing: 'down',
    },
  ];

  return {
    version: 1,
    avatar: {
      name: 'Alex',
      gender: 'boy',
      hairStyle: 0,
      hairColor: '#5b3a29',
      outfitColor: '#2563eb',
      skinColor: '#f5cfa8',
    },
    year: 1,
    season: 'Spring',
    day: 1,
    minutes: START_MINUTES + 120, // 8:00 AM bright sunny morning
    weather: initialWeather,
    tomorrowWeather: rollWeather('Spring'),
    rainbowActive: false,
    zone: 'manor',
    playerX: 12 * TILE_SIZE + TILE_SIZE / 2,
    playerY: 11 * TILE_SIZE + TILE_SIZE / 2,
    facing: 'down',
    hp: 100,
    maxHp: 100,
    vitality: 200,
    maxVitality: 200,
    waterCanLevel: 100,
    coins: 650,
    diamonds: 25,
    harvestCoins: 40,
    manorLevel: 1,
    prosperity: 50,
    cottageLevel: 1,
    equippedWeaponId: 'rusty_blade',
    toolTiers: {
      hoe: 0,
      watering_can: 0,
      axe: 0,
      pickaxe: 0,
      rod: 0,
      sword: 0,
    },
    skills: createInitialSkills(),
    inventory: [
      { itemId: 'seed_turnip', qty: 6, quality: 0 },
      { itemId: 'seed_biluochun', qty: 3, quality: 0 },
      { itemId: 'strawberry', qty: 2, quality: 1 },
      { itemId: 'milk', qty: 2, quality: 0 },
      { itemId: 'bait', qty: 5, quality: 0 },
      { itemId: 'wood', qty: 12, quality: 0 },
      { itemId: 'stone', qty: 10, quality: 0 },
      { itemId: 'rusty_blade', qty: 1, quality: 0 },
    ],
    hotbar: [
      { kind: 'tool', id: 'hoe' },
      { kind: 'tool', id: 'watering_can' },
      { kind: 'tool', id: 'axe' },
      { kind: 'tool', id: 'pickaxe' },
      { kind: 'tool', id: 'rod' },
      { kind: 'tool', id: 'sword' },
      { kind: 'item', id: 'seed_turnip' },
      { kind: 'item', id: 'seed_biluochun' },
    ],
    selectedHotbar: 0,
    shippingBin: [],
    mineFloor: 1,
    maxMineFloor: 1,
    caveFloor: 1,
    maxCaveFloor: 1,
    hasHorse: false,
    ridingHorse: false,
    animals,
    buildings: [
      {
        id: 'starter_well',
        defId: 'well',
        tx: 21,
        ty: 9,
        w: 2,
        h: 2,
      },
    ],
    npcs: createInitialNpcs(),
    orders: generateDailyOrders('Spring', 1),
    quests: INITIAL_QUESTS.map((q) => ({ ...q })),
    manorTiles: createManorMap(),
    stats: {
      cropsHarvested: 0,
      oresMined: 0,
      fishCaught: 0,
      monstersDefeated: 0,
      totalEarned: 0,
    },
  };
}
