import { CropState, Direction, OreNode, Season, TileGround, Weather } from './types';
import { CROP_DEFS, ITEM_DEFS } from './data';

const STORAGE_KEY = 'harvest_manor_custom_assets_v1';

export interface CustomAssetSlot {
  key: string;
  label: string;
  group: 'Tiles' | 'Buildings' | 'Characters' | 'Crops' | 'Monsters';
  hint: string;
}

export const CUSTOM_ASSET_SLOTS: CustomAssetSlot[] = [
  { key: 'tile_grass', label: 'Grass Tile', group: 'Tiles', hint: '16×16 or 32×32 PNG' },
  { key: 'tile_soil', label: 'Soil Tile', group: 'Tiles', hint: '16×16 or 32×32 PNG' },
  { key: 'tile_path', label: 'Path Tile', group: 'Tiles', hint: '16×16 or 32×32 PNG' },
  { key: 'tile_water', label: 'Water Tile', group: 'Tiles', hint: '16×16 or 32×32 PNG' },
  { key: 'building_cottage', label: 'Farm Cottage', group: 'Buildings', hint: '96×80+ top-down cottage sprite' },
  { key: 'building_fountain', label: 'Wishing Fountain', group: 'Buildings', hint: '64×64 sprite' },
  { key: 'building_coop', label: 'Poultry House', group: 'Buildings', hint: '96×64 sprite' },
  { key: 'building_barn', label: 'Livestock Barn', group: 'Buildings', hint: '96×96 sprite' },
  { key: 'char_player', label: 'Player Sprite', group: 'Characters', hint: '32×32 front character sprite' },
  { key: 'npc_ella', label: 'Ella Cole', group: 'Characters', hint: '32×32 NPC sprite' },
  { key: 'npc_foxy', label: 'Foxy', group: 'Characters', hint: '32×32 NPC sprite' },
  { key: 'npc_david', label: 'David Hanks', group: 'Characters', hint: '32×32 NPC sprite' },
  { key: 'animal_chicken', label: 'Chicken', group: 'Characters', hint: '24×24 sprite' },
  { key: 'animal_cow', label: 'Cow', group: 'Characters', hint: '32×32 sprite' },
  { key: 'crop_turnip', label: 'Turnip (Ripe)', group: 'Crops', hint: '32×32 crop sprite' },
  { key: 'crop_biluochun', label: 'Biluochun Tea (Ripe)', group: 'Crops', hint: '32×32 crop sprite' },
  { key: 'crop_strawberry', label: 'Strawberry (Ripe)', group: 'Crops', hint: '32×32 crop sprite' },
  { key: 'enemy_slime', label: 'Fluff Ball Slime', group: 'Monsters', hint: '32×32 sprite' },
  { key: 'enemy_golem', label: 'Horned Stone', group: 'Monsters', hint: '32×32 sprite' },
];

class AssetRegistry {
  private overrides = new Map<string, string>();
  private images = new Map<string, HTMLImageElement>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, string>;
          for (const [k, v] of Object.entries(parsed)) {
            this.setOverride(k, v, false);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  public setOverride(key: string, dataUrl: string, persist = true) {
    this.overrides.set(key, dataUrl);
    const img = new Image();
    img.src = dataUrl;
    this.images.set(key, img);
    if (persist) this.save();
  }

  public removeOverride(key: string) {
    this.overrides.delete(key);
    this.images.delete(key);
    this.save();
  }

  public clearAll() {
    this.overrides.clear();
    this.images.clear();
    this.save();
  }

  public getOverrideUrl(key: string): string | null {
    return this.overrides.get(key) ?? null;
  }

  public getImage(key: string): HTMLImageElement | null {
    const img = this.images.get(key);
    if (img && img.complete && img.naturalWidth > 0) return img;
    return null;
  }

  public listOverrides(): Record<string, string> {
    const out: Record<string, string> = {};
    this.overrides.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }

  private save() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.listOverrides()));
    } catch {
      // Might exceed quota if images are huge
    }
  }
}

export const assets = new AssetRegistry();

// Seasonal palettes inspired by Harvest Town
export const SEASON_PALETTES: Record<
  Season,
  {
    grassA: string;
    grassB: string;
    grassSpeck: string;
    treeLeafA: string;
    treeLeafB: string;
    treeLeafHighlight: string;
    blossom: string;
    pathA: string;
    pathB: string;
    waterA: string;
    waterB: string;
    ambientTint: string;
  }
> = {
  Spring: {
    grassA: '#6ab04c',
    grassB: '#62a545',
    grassSpeck: '#82cc66',
    treeLeafA: '#2d7a36',
    treeLeafB: '#44a047',
    treeLeafHighlight: '#f9a8d4',
    blossom: '#fbcfe8',
    pathA: '#d4b483',
    pathB: '#c3a271',
    waterA: '#3296c8',
    waterB: '#4fb0de',
    ambientTint: 'rgba(255, 224, 210, 0.04)',
  },
  Summer: {
    grassA: '#4e9e3e',
    grassB: '#469137',
    grassSpeck: '#6ac455',
    treeLeafA: '#1e6b2e',
    treeLeafB: '#2d8e41',
    treeLeafHighlight: '#7ed957',
    blossom: '#fef08a',
    pathA: '#cca975',
    pathB: '#bc9864',
    waterA: '#2287b8',
    waterB: '#3da9d9',
    ambientTint: 'rgba(255, 245, 180, 0.06)',
  },
  Autumn: {
    grassA: '#9a9e42',
    grassB: '#8e923a',
    grassSpeck: '#c2a648',
    treeLeafA: '#b4481d',
    treeLeafB: '#dc6f22',
    treeLeafHighlight: '#f5b041',
    blossom: '#fdba74',
    pathA: '#c49d72',
    pathB: '#b08b61',
    waterA: '#2f7da3',
    waterB: '#479ac2',
    ambientTint: 'rgba(255, 168, 92, 0.08)',
  },
  Winter: {
    grassA: '#d9e7ee',
    grassB: '#cbdbe5',
    grassSpeck: '#eff6fa',
    treeLeafA: '#476878',
    treeLeafB: '#668c9e',
    treeLeafHighlight: '#f0f9ff',
    blossom: '#e0f2fe',
    pathA: '#a3998f',
    pathB: '#93887e',
    waterA: '#3a7c9c',
    waterB: '#62a4c2',
    ambientTint: 'rgba(180, 220, 255, 0.1)',
  },
};

function hash2d(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function drawTile(
  ctx: CanvasRenderingContext2D,
  ground: TileGround,
  tx: number,
  ty: number,
  px: number,
  py: number,
  size: number,
  season: Season,
  time: number,
  tilled: boolean,
  watered: boolean,
  weather: Weather,
) {
  const pal = SEASON_PALETTES[season];
  const h = hash2d(tx, ty);

  // Check custom override first
  const customKey =
    ground === 'grass' ? 'tile_grass' : ground === 'soil' ? 'tile_soil' : ground === 'path' ? 'tile_path' : ground === 'water' ? 'tile_water' : null;
  if (customKey) {
    const customImg = assets.getImage(customKey);
    if (customImg && !tilled) {
      ctx.drawImage(customImg, px, py, size, size);
      return;
    }
  }

  if (ground === 'grass' || ground === 'soil') {
    // Organic meadow turf without harsh checkerboard contrast
    ctx.fillStyle = h > 0.72 ? pal.grassB : pal.grassA;
    ctx.fillRect(px, py, size, size);
    if (h > 0.56) {
      ctx.fillStyle = pal.grassSpeck;
      const gx = Math.floor(((h * 73) % 1) * 18) + 4;
      const gy = Math.floor(((h * 31) % 1) * 16) + 5;
      ctx.fillRect(px + gx, py + gy, 2, 5);
      ctx.fillRect(px + gx + 3, py + gy + 2, 2, 3);
      ctx.fillRect(px + gx - 2, py + gy + 3, 2, 2);
    }
    if (h < 0.14 && !tilled && season !== 'Winter') {
      ctx.fillStyle = h < 0.06 ? pal.blossom : '#fef08a';
      const fx = Math.floor(((h * 97) % 1) * 18) + 6;
      const fy = Math.floor(((h * 53) % 1) * 18) + 6;
      ctx.fillRect(px + fx, py + fy, 4, 4);
      ctx.fillStyle = h < 0.06 ? '#fef08a' : '#ffffff';
      ctx.fillRect(px + fx + 1, py + fy + 1, 2, 2);
    }
    if (ground === 'soil' && !tilled) {
      ctx.fillStyle = season === 'Winter' ? 'rgba(130,115,96,0.28)' : 'rgba(122,82,42,0.28)';
      ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
      ctx.fillStyle = 'rgba(72,46,22,0.16)';
      if (h > 0.4) ctx.fillRect(px + 7, py + 9, 3, 2);
      if (h > 0.7) ctx.fillRect(px + 19, py + 21, 3, 2);
    }
  } else if (ground === 'path') {
    ctx.fillStyle = pal.pathA;
    ctx.fillRect(px, py, size, size);
    // Varied natural cobble pebbles
    const ox = Math.floor(h * 6);
    const oy = Math.floor(((h * 19) % 1) * 6);
    ctx.fillStyle = pal.pathB;
    ctx.fillRect(px + 2 + ox, py + 4 + oy, 9, 7);
    ctx.fillRect(px + 16, py + 17 - Math.floor(oy / 2), 10, 8);
    ctx.fillStyle = 'rgba(255,244,218,0.25)';
    ctx.fillRect(px + 3 + ox, py + 5 + oy, 5, 2);
    ctx.fillRect(px + 17, py + 18 - Math.floor(oy / 2), 6, 2);
    if (h < 0.35) {
      ctx.fillStyle = 'rgba(120,88,52,0.22)';
      ctx.fillRect(px + 6, py + 22, 4, 3);
    }
  } else if (ground === 'bridge') {
    ctx.fillStyle = '#8b5e34';
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = '#5c3a1d';
    for (let i = 0; i < size; i += 8) {
      ctx.fillRect(px, py + i, size, 2);
    }
    ctx.fillStyle = '#a97748';
    ctx.fillRect(px + 2, py + 2, size - 4, 3);
    // Bridge side railing accent
    if (ty === 11) {
      ctx.fillStyle = '#4a2e19';
      ctx.fillRect(px, py, size, 4);
      ctx.fillStyle = '#b07f4f';
      ctx.fillRect(px, py + 1, size, 2);
    } else if (ty === 12) {
      ctx.fillStyle = '#4a2e19';
      ctx.fillRect(px, py + size - 4, size, 4);
    }
  } else if (ground === 'water') {
    const wave = Math.sin(time * 2.2 + tx * 0.8 + ty * 0.5) > 0;
    ctx.fillStyle = pal.waterA;
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = pal.waterB;
    if (wave) {
      ctx.fillRect(px + 4, py + 8, 12, 3);
      ctx.fillRect(px + 16, py + 22, 10, 2);
    } else {
      ctx.fillRect(px + 10, py + 14, 14, 2);
      ctx.fillRect(px + 2, py + 24, 9, 2);
    }
    // Riverbank foam trim on west/east edges
    if (tx === 26) {
      ctx.fillStyle = '#e7cfa0';
      ctx.fillRect(px, py, 3, size);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(px + 3, py, 2, size);
    } else if (tx === 29) {
      ctx.fillStyle = '#e7cfa0';
      ctx.fillRect(px + size - 3, py, 3, size);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(px + size - 5, py, 2, size);
    }
    if (weather === 'Rainy' || weather === 'Stormy') {
      const ripple = (time * 3 + h * 10) % 1;
      if (ripple < 0.35) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 12 - ripple * 10, py + 12 - ripple * 10, 4 + ripple * 20, 4 + ripple * 16);
      }
    }
  } else if (ground === 'sand') {
    ctx.fillStyle = '#e7cfa0';
    ctx.fillRect(px, py, size, size);
    if (h > 0.7) {
      ctx.fillStyle = '#d3b680';
      ctx.fillRect(px + 8, py + 14, 4, 2);
    }
  } else if (ground === 'stone_floor') {
    ctx.fillStyle = (tx + ty) % 2 === 0 ? '#4d4847' : '#45403f';
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = '#5c5553';
    ctx.fillRect(px + 2, py + 2, size - 4, 2);
    if (h > 0.72) {
      ctx.fillStyle = '#383433';
      ctx.fillRect(px + 10, py + 16, 6, 4);
    }
  } else if (ground === 'cave_floor') {
    ctx.fillStyle = (tx + ty) % 2 === 0 ? '#2b2438' : '#262032';
    ctx.fillRect(px, py, size, size);
    if (h > 0.78) {
      ctx.fillStyle = '#3c3152';
      ctx.fillRect(px + 8, py + 10, 8, 6);
    }
    if (h < 0.08) {
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(px + 14, py + 14, 3, 3);
    }
  } else if (ground === 'wall') {
    ctx.fillStyle = '#1d171c';
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = '#362c33';
    ctx.fillRect(px, py + 4, size, size - 8);
    ctx.fillStyle = '#4e3f49';
    ctx.fillRect(px + 2, py + 6, size - 4, 4);
  } else if (ground === 'wood_floor') {
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = '#754d2f';
    ctx.fillRect(px, py + 10, size, 2);
    ctx.fillRect(px, py + 22, size, 2);
  }

  if (tilled) {
    ctx.fillStyle = watered ? '#3d2518' : '#7a5230';
    ctx.fillRect(px + 2, py + 2, size - 4, size - 4);
    ctx.fillStyle = watered ? '#2a180e' : '#5e3c20';
    ctx.fillRect(px + 4, py + 7, size - 8, 3);
    ctx.fillRect(px + 4, py + 15, size - 8, 3);
    ctx.fillRect(px + 4, py + 23, size - 8, 3);
    if (watered) {
      ctx.fillStyle = 'rgba(120, 200, 255, 0.14)';
      ctx.fillRect(px + 4, py + 4, size - 8, 2);
    }
  }
}

export function drawDebris(
  ctx: CanvasRenderingContext2D,
  debris: string,
  px: number,
  py: number,
  size: number,
  season: Season,
  time: number,
) {
  const pal = SEASON_PALETTES[season];
  if (debris === 'weed') {
    const sway = Math.sin(time * 2.5 + px * 0.1) * 1.2;
    ctx.fillStyle = '#2d5a27';
    ctx.fillRect(px + 8, py + 18, 16, 8);
    ctx.fillStyle = '#4f9e3d';
    ctx.fillRect(px + 10 + sway, py + 10, 4, 10);
    ctx.fillRect(px + 16 - sway * 0.6, py + 12, 4, 8);
    ctx.fillRect(px + 20 + sway, py + 14, 3, 7);
  } else if (debris === 'stone') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(px + 6, py + 22, 20, 6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(px + 7, py + 12, 18, 12);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(px + 9, py + 11, 10, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(px + 10, py + 12, 5, 3);
  } else if (debris === 'boulder') {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(px + 2, py + 22, 28, 8);
    ctx.fillStyle = '#475569';
    ctx.fillRect(px + 3, py + 6, 26, 20);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(px + 6, py + 4, 18, 12);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(px + 8, py + 6, 9, 5);
  } else if (debris === 'branch') {
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(px + 5, py + 16, 22, 6);
    ctx.fillStyle = '#7c4d2b';
    ctx.fillRect(px + 6, py + 15, 18, 3);
    ctx.fillRect(px + 18, py + 11, 5, 5);
  } else if (debris === 'stump') {
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(px + 5, py + 22, 22, 6);
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(px + 7, py + 12, 18, 13);
    ctx.fillStyle = '#b08454';
    ctx.fillRect(px + 8, py + 10, 16, 6);
    ctx.fillStyle = '#8b5e34';
    ctx.fillRect(px + 12, py + 12, 8, 2);
  } else if (debris === 'herb') {
    const bob = Math.sin(time * 3 + px) * 1;
    ctx.fillStyle = '#15803d';
    ctx.fillRect(px + 13, py + 16 + bob, 5, 10);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(px + 8, py + 12 + bob, 7, 7);
    ctx.fillRect(px + 16, py + 10 + bob, 7, 7);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(px + 13, py + 8 + bob, 5, 5);
  } else if (debris === 'tree') {
    const sway = Math.sin(time * 1.4 + px * 0.05) * 1.8;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(px + size / 2, py + size - 3, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Trunk
    ctx.fillStyle = '#4a2e19';
    ctx.fillRect(px + 11, py + 8, 10, 22);
    ctx.fillStyle = '#6f4526';
    ctx.fillRect(px + 13, py + 8, 4, 20);
    // Canopy
    ctx.fillStyle = pal.treeLeafA;
    ctx.beginPath();
    ctx.arc(px + 16 + sway * 0.5, py - 4, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.treeLeafB;
    ctx.beginPath();
    ctx.arc(px + 12 + sway * 0.7, py - 10, 14, 0, Math.PI * 2);
    ctx.arc(px + 22 + sway * 0.6, py - 7, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.treeLeafHighlight;
    ctx.fillRect(px + 6 + sway, py - 18, 6, 5);
    ctx.fillRect(px + 18 + sway, py - 14, 5, 5);
    ctx.fillRect(px + 10 + sway, py - 6, 4, 4);
  }
}

export function drawOreNode(ctx: CanvasRenderingContext2D, ore: OreNode, px: number, py: number, size: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(px + 4, py + 23, size - 8, 6);

  const base = '#52525b';
  const hi = '#71717a';
  ctx.fillStyle = base;
  ctx.fillRect(px + 5, py + 8, 22, 18);
  ctx.fillStyle = hi;
  ctx.fillRect(px + 7, py + 6, 16, 10);

  if (ore.kind !== 'rock') {
    const colorMap: Record<string, string> = {
      coal: '#111827',
      quartz: '#f1f5f9',
      copper: '#d97706',
      silver: '#e2e8f0',
      gold: '#facc15',
      darkgold: '#818cf8',
      gem: '#f43f5e',
    };
    ctx.fillStyle = colorMap[ore.kind] ?? '#facc15';
    ctx.fillRect(px + 9, py + 11, 5, 5);
    ctx.fillRect(px + 18, py + 15, 5, 5);
    ctx.fillRect(px + 12, py + 18, 4, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(px + 10, py + 12, 2, 2);
  }

  if (ore.hp < ore.maxHp) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px + 6, py + 2, 20, 4);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(px + 7, py + 3, Math.floor(18 * (ore.hp / ore.maxHp)), 2);
  }
}

export function drawCrop(
  ctx: CanvasRenderingContext2D,
  crop: CropState,
  px: number,
  py: number,
  time: number,
) {
  const def = CROP_DEFS[crop.cropId];
  if (!def) return;

  if (crop.ready) {
    const custom = assets.getImage(`crop_${crop.cropId}`);
    if (custom) {
      ctx.drawImage(custom, px, py - 6, 32, 32);
      return;
    }
  }

  const sway = Math.sin(time * 2.8 + px * 0.2) * (crop.ready ? 1.5 : 0.7);
  if (crop.stage === 0) {
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(px + 10, py + 14, 3, 3);
    ctx.fillRect(px + 19, py + 18, 3, 3);
    ctx.fillRect(px + 14, py + 22, 3, 3);
  } else if (crop.stage === 1) {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(px + 14, py + 12, 4, 12);
    ctx.fillRect(px + 10 + sway, py + 12, 5, 4);
    ctx.fillRect(px + 17 + sway, py + 14, 5, 4);
  } else if (crop.stage === 2) {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(px + 10, py + 10, 12, 14);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(px + 8 + sway, py + 8, 8, 8);
    ctx.fillRect(px + 16 + sway, py + 10, 8, 7);
  } else {
    // Ripe!
    const bob = Math.sin(time * 4 + px * 0.3) * 1.3;
    ctx.fillStyle = '#15803d';
    ctx.fillRect(px + 8, py + 10, 16, 14);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(px + 6 + sway, py + 8, 8, 8);
    ctx.fillRect(px + 18 + sway, py + 8, 8, 8);
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(px + 16, py + 12 + bob, def.isTea ? 6 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(px + 13, py + 8 + bob, 4, 4);
    // Sparkle cue
    if (Math.sin(time * 6 + px) > 0.45) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(px + 22, py + 3 + bob, 3, 3);
      ctx.fillRect(px + 23, py + 1 + bob, 1, 7);
    }
  }
  if (crop.fertilized && !crop.ready) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.fillRect(px + 24, py + 24, 4, 4);
  }
}

export function drawCottage(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  level: number,
  time: number,
) {
  const custom = assets.getImage('building_cottage');
  if (custom) {
    ctx.drawImage(custom, px, py - 24, 160, 128);
    return;
  }

  const w = 160;
  const h = 96;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(px + 6, py + h - 4, w - 6, 14);

  // Walls (upgrade appearance!)
  const wallColor = level >= 4 ? '#f3e7d3' : level >= 2 ? '#e2cfa8' : '#b89f7c';
  const trimColor = level >= 5 ? '#7c2d12' : level >= 3 ? '#5c3419' : '#4f3a2a';
  const roofColor = level >= 6 ? '#7f1d1d' : level >= 4 ? '#9a3412' : level >= 2 ? '#b45309' : '#6b7280';
  const roofLight = level >= 6 ? '#b91c1c' : level >= 4 ? '#c2410c' : level >= 2 ? '#d97706' : '#9ca3af';

  // Main body
  ctx.fillStyle = wallColor;
  ctx.fillRect(px + 12, py + 30, w - 24, h - 28);
  // Stone foundation
  ctx.fillStyle = '#64748b';
  ctx.fillRect(px + 10, py + h - 10, w - 20, 12);
  // Corner beams
  ctx.fillStyle = trimColor;
  ctx.fillRect(px + 12, py + 30, 8, h - 40);
  ctx.fillRect(px + w - 20, py + 30, 8, h - 40);

  // Door
  ctx.fillStyle = '#4a2e19';
  ctx.fillRect(px + 64, py + 58, 32, 34);
  ctx.fillStyle = '#704423';
  ctx.fillRect(px + 68, py + 62, 24, 28);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(px + 86, py + 76, 4, 4);

  // Windows (glow warmly)
  const winPositions = [28, 108];
  for (const wx of winPositions) {
    ctx.fillStyle = trimColor;
    ctx.fillRect(px + wx, py + 52, 26, 22);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(px + wx + 3, py + 55, 20, 16);
    ctx.fillStyle = trimColor;
    ctx.fillRect(px + wx + 12, py + 55, 2, 16);
    ctx.fillRect(px + wx + 3, py + 62, 20, 2);
  }

  // Chimney
  ctx.fillStyle = '#57534e';
  ctx.fillRect(px + 114, py - 18, 18, 30);
  ctx.fillStyle = '#a8a29e';
  ctx.fillRect(px + 112, py - 20, 22, 5);
  // Smoke puffs
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.7 + i * 0.33) % 1;
    ctx.fillStyle = `rgba(245, 245, 245, ${(1 - t) * 0.55})`;
    ctx.beginPath();
    ctx.arc(px + 123 + Math.sin(t * 5 + i) * 5 + t * 10, py - 26 - t * 28, 5 + t * 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Second floor dormer on Lv 4+
  if (level >= 4) {
    ctx.fillStyle = wallColor;
    ctx.fillRect(px + 54, py - 6, 52, 24);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(px + 68, py + 2, 24, 14);
    ctx.fillStyle = roofColor;
    ctx.fillRect(px + 48, py - 14, 64, 10);
  }

  // Roof
  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.moveTo(px - 2, py + 38);
  ctx.lineTo(px + w / 2, py - 12);
  ctx.lineTo(px + w + 2, py + 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = roofLight;
  ctx.beginPath();
  ctx.moveTo(px + 12, py + 34);
  ctx.lineTo(px + w / 2, py - 6);
  ctx.lineTo(px + w - 12, py + 34);
  ctx.closePath();
  ctx.fill();

  // Horizontal roof ridge shingles
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(px + 16, py + 20, w - 32, 3);
  ctx.fillRect(px + 34, py + 8, w - 68, 3);

  // Lv 1 Rundown patches
  if (level === 1) {
    ctx.fillStyle = '#4d7c0f';
    ctx.fillRect(px + 28, py + 24, 16, 6);
    ctx.fillRect(px + 98, py + 36, 12, 8);
  }

  // Small level banner
  ctx.fillStyle = 'rgba(44,30,22,0.85)';
  ctx.fillRect(px + w / 2 - 22, py + 42, 44, 13);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`LV.${level}`, px + w / 2, py + 52);
  ctx.textAlign = 'left';
}

export function drawTownBuilding(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  w: number,
  h: number,
  label: string,
  roofColor: string,
  wallColor: string,
  signColor: string,
) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(px + 4, py + h - 4, w, 10);
  ctx.fillStyle = wallColor;
  ctx.fillRect(px + 4, py + 24, w - 8, h - 24);
  ctx.fillStyle = '#4a2e19';
  ctx.fillRect(px + w / 2 - 12, py + h - 28, 24, 28);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(px + 12, py + h - 30, 18, 16);
  ctx.fillRect(px + w - 30, py + h - 30, 18, 16);
  ctx.fillStyle = roofColor;
  ctx.fillRect(px - 2, py + 6, w + 4, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(px + 2, py + 9, w - 4, 6);
  // Signboard
  ctx.fillStyle = signColor;
  ctx.fillRect(px + 10, py + 24, w - 20, 16);
  ctx.strokeStyle = '#2c1e16';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 10, py + 24, w - 20, 16);
  ctx.fillStyle = '#fefce8';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, px + w / 2, py + 36);
  ctx.textAlign = 'left';
}

export function drawPlacedBuilding(
  ctx: CanvasRenderingContext2D,
  defId: string,
  px: number,
  py: number,
  wPx: number,
  hPx: number,
  time: number,
  ready = false,
) {
  if (defId === 'wishing_fountain') {
    const custom = assets.getImage('building_fountain');
    if (custom) {
      ctx.drawImage(custom, px, py, wPx, hPx);
      return;
    }
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(px + wPx / 2, py + hPx / 2 + 4, wPx * 0.45, hPx * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(px + wPx / 2, py + hPx / 2 + 2, wPx * 0.36, hPx * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(px + wPx / 2 - 7, py + 10, 14, 24);
    const sp = (Math.sin(time * 8) + 1) * 3;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(px + wPx / 2 - 10, py + 6 - sp, 4, 8);
    ctx.fillRect(px + wPx / 2 + 6, py + 6 - sp, 4, 8);
    ctx.fillRect(px + wPx / 2 - 2, py + 2 + sp * 0.5, 4, 6);
    return;
  }

  if (defId === 'scarecrow') {
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(px + 14, py + 8, 4, 22);
    ctx.fillRect(px + 6, py + 12, 20, 4);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(px + 10, py + 11, 12, 12);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(px + 11, py + 3, 10, 9);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(px + 7, py + 1, 18, 4);
    return;
  }

  if (defId === 'sprinkler') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(px + 8, py + 12, 16, 12);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(px + 12, py + 6, 8, 10);
    const angle = time * 4;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(px + 15 + Math.cos(angle) * 9, py + 10 + Math.sin(angle) * 7, 3, 3);
    ctx.fillRect(px + 15 - Math.cos(angle) * 9, py + 10 - Math.sin(angle) * 7, 3, 3);
    return;
  }

  if (defId === 'lantern') {
    ctx.fillStyle = '#4a2e19';
    ctx.fillRect(px + 14, py + 14, 4, 15);
    const glow = 0.25 + Math.sin(time * 4 + px) * 0.06;
    ctx.fillStyle = `rgba(251, 191, 36, ${glow})`;
    ctx.beginPath();
    ctx.arc(px + 16, py + 10, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.fillRect(px + 10, py + 4, 12, 12);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(px + 12, py + 6, 8, 8);
    return;
  }

  if (defId === 'well') {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(px + 12, py + 24, wPx - 24, hPx - 26);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(px + 18, py + 30, wPx - 36, 16);
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(px + 14, py + 6, 6, 24);
    ctx.fillRect(px + wPx - 20, py + 6, 6, 24);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(px + 8, py + 2, wPx - 16, 12);
    return;
  }

  const labels: Record<string, { name: string; roof: string; wall: string }> = {
    poultry_house: { name: 'Coop', roof: '#b45309', wall: '#f1e1c4' },
    barn: { name: 'Barn', roof: '#991b1b', wall: '#c2410c' },
    melt_workshop: { name: 'Smelter', roof: '#44403c', wall: '#78716c' },
    tea_workshop: { name: 'Tea Mill', roof: '#166534', wall: '#e7e5e4' },
    dairy_workshop: { name: 'Dairy', roof: '#ca8a04', wall: '#fef3c7' },
    cloth_workshop: { name: 'Loom', roof: '#9d174d', wall: '#fce7f3' },
  };
  const customKey = defId === 'poultry_house' ? 'building_coop' : defId === 'barn' ? 'building_barn' : null;
  if (customKey) {
    const custom = assets.getImage(customKey);
    if (custom) {
      ctx.drawImage(custom, px, py, wPx, hPx);
      return;
    }
  }
  const style = labels[defId] ?? { name: 'Shop', roof: '#57534e', wall: '#d6d3d1' };
  drawTownBuilding(ctx, px, py - 8, wPx, hPx + 8, style.name, style.roof, style.wall, '#3d281a');

  if (ready) {
    const bob = Math.sin(time * 6) * 3;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(px + wPx / 2, py - 18 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c1e16';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', px + wPx / 2, py - 14 + bob);
    ctx.textAlign = 'left';
  }
}

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: Direction,
  walkPhase: number,
  skinColor: string,
  hairColor: string,
  outfitColor: string,
  options?: {
    customKey?: string;
    isPlayer?: boolean;
    ridingHorse?: boolean;
    nameLabel?: string;
    swingProgress?: number;
  },
) {
  if (options?.customKey) {
    const custom = assets.getImage(options.customKey);
    if (custom) {
      ctx.drawImage(custom, x - 16, y - 34, 32, 36);
      return;
    }
  }

  const bob = Math.abs(Math.sin(walkPhase)) * 2.5;
  const leg = Math.sin(walkPhase) * 3;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, options?.ridingHorse ? 16 : 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (options?.ridingHorse) {
    ctx.fillStyle = '#7c4522';
    ctx.fillRect(x - 14, y - 14 - bob * 0.5, 28, 12);
    ctx.fillStyle = '#5c3115';
    ctx.fillRect(x - 12 + leg * 0.6, y - 3, 5, 6);
    ctx.fillRect(x + 7 - leg * 0.6, y - 3, 5, 6);
    ctx.fillStyle = '#92542b';
    const hx = facing === 'left' ? x - 18 : facing === 'right' ? x + 10 : x - 5;
    ctx.fillRect(hx, y - 22 - bob * 0.5, 10, 12);
    y -= 9;
  }

  // Legs
  ctx.fillStyle = '#334155';
  ctx.fillRect(x - 6, y - 8 + leg * 0.5, 5, 9);
  ctx.fillRect(x + 1, y - 8 - leg * 0.5, 5, 9);

  // Body / Outfit
  ctx.fillStyle = outfitColor;
  ctx.fillRect(x - 8, y - 19 - bob, 16, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(x - 6, y - 18 - bob, 4, 8);

  // Head
  ctx.fillStyle = skinColor;
  ctx.fillRect(x - 8, y - 32 - bob, 16, 14);
  // Dark crisp outline accent
  ctx.strokeStyle = '#241711';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 8, y - 32 - bob, 16, 14);

  // Hair
  ctx.fillStyle = hairColor;
  ctx.fillRect(x - 9, y - 35 - bob, 18, 7);
  if (facing === 'up') {
    ctx.fillRect(x - 9, y - 33 - bob, 18, 12);
  } else {
    ctx.fillRect(x - 9, y - 31 - bob, 3, 8);
    ctx.fillRect(x + 6, y - 31 - bob, 3, 8);
    // Eyes
    ctx.fillStyle = '#1e1b18';
    const exOff = facing === 'left' ? -2 : facing === 'right' ? 2 : 0;
    ctx.fillRect(x - 4 + exOff, y - 25 - bob, 2, 3);
    ctx.fillRect(x + 2 + exOff, y - 25 - bob, 2, 3);
    // Cozy blush
    ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
    ctx.fillRect(x - 6 + exOff, y - 22 - bob, 3, 2);
    ctx.fillRect(x + 4 + exOff, y - 22 - bob, 3, 2);
  }

  // Tool/weapon swing arc
  if (options?.swingProgress && options.swingProgress > 0) {
    const p = 1 - options.swingProgress;
    const baseAngle = facing === 'right' ? 0 : facing === 'down' ? Math.PI / 2 : facing === 'left' ? Math.PI : -Math.PI / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 245, 200, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 14, 24, baseAngle - 0.9 + p * 0.4, baseAngle + 0.9 - p * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  if (options?.nameLabel) {
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30, 20, 14, 0.78)';
    const w = ctx.measureText(options.nameLabel).width + 8;
    ctx.fillRect(x - w / 2, y - 50 - bob, w, 13);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(options.nameLabel, x, y - 40 - bob);
    ctx.textAlign = 'left';
  }
}

export function drawAnimal(
  ctx: CanvasRenderingContext2D,
  kind: string,
  x: number,
  y: number,
  time: number,
  productReady: boolean,
) {
  const custom = assets.getImage(`animal_${kind}`);
  if (custom) {
    ctx.drawImage(custom, x - 14, y - 20, 28, 24);
    return;
  }
  const hop = Math.abs(Math.sin(time * 3 + x)) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'chicken' || kind === 'duck') {
    ctx.fillStyle = kind === 'chicken' ? '#fff8e7' : '#d1fae5';
    ctx.fillRect(x - 7, y - 12 - hop, 14, 11);
    ctx.fillStyle = kind === 'chicken' ? '#ef4444' : '#f59e0b';
    ctx.fillRect(x - 2, y - 15 - hop, 4, 3);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x + 6, y - 9 - hop, 4, 3);
  } else if (kind === 'cow') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x - 13, y - 18 - hop, 26, 16);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 8, y - 15 - hop, 7, 7);
    ctx.fillRect(x + 4, y - 12 - hop, 6, 5);
    ctx.fillStyle = '#f9a8d4';
    ctx.fillRect(x + 10, y - 11 - hop, 5, 5);
  } else if (kind === 'sheep') {
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.arc(x, y - 10 - hop, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 7, y - 13 - hop, 6, 6);
  } else if (kind === 'pig') {
    ctx.fillStyle = '#f9a8d4';
    ctx.fillRect(x - 11, y - 14 - hop, 22, 13);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(x + 9, y - 10 - hop, 4, 5);
  } else {
    // Dog / Cat pet with cute ears & wagging tail
    const wag = Math.sin(time * 9) * 2;
    ctx.fillStyle = kind === 'dog' ? '#c26d1f' : '#475569';
    ctx.fillRect(x - 12, y - 10 - hop + wag * 0.4, 5, 3); // tail
    ctx.fillStyle = kind === 'dog' ? '#d9822b' : '#64748b';
    ctx.fillRect(x - 8, y - 11 - hop, 15, 9); // body
    ctx.fillStyle = kind === 'dog' ? '#a85514' : '#334155';
    ctx.fillRect(x - 7, y - 3, 3, 4); // back leg
    ctx.fillRect(x + 3, y - 3, 3, 4); // front leg
    ctx.fillStyle = kind === 'dog' ? '#e59942' : '#94a3b8';
    ctx.fillRect(x + 3, y - 17 - hop, 9, 8); // head
    ctx.fillStyle = kind === 'dog' ? '#7c3a0f' : '#334155';
    ctx.fillRect(x + 3, y - 19 - hop, 3, 4); // ear
    ctx.fillRect(x + 9, y - 19 - hop, 3, 4); // ear
    ctx.fillStyle = '#1e1b18';
    ctx.fillRect(x + 8, y - 14 - hop, 2, 2); // eye
    ctx.fillRect(x + 11, y - 12 - hop, 2, 2); // nose
  }

  if (productReady) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(x, y - 24 - hop, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c1e16';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('★', x, y - 21 - hop);
    ctx.textAlign = 'left';
  }
}

export function drawItemSprite(ctx: CanvasRenderingContext2D, itemId: string, x: number, y: number, size = 16) {
  const def = ITEM_DEFS[itemId];
  const color = def?.color ?? '#fbbf24';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c1e16';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(x - size * 0.18, y - size * 0.22, size * 0.2, size * 0.16);
}
