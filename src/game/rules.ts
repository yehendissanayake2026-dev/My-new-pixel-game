import {
  CROP_DEFS,
  DAYS_PER_SEASON,
  ITEM_DEFS,
  NPC_DEFS,
  QUALITY_MULTIPLIERS,
  SEASONS,
} from './data';
import {
  CropState,
  DailyOrder,
  InventorySlot,
  QualityTier,
  Season,
  SkillId,
  SkillProgress,
  ToolId,
  ToolTier,
  Weather,
} from './types';

export function formatClock(totalMinutes: number): string {
  const normalized = Math.floor(totalMinutes) % (24 * 60);
  const hour24 = Math.floor(normalized / 60);
  const min = Math.floor(normalized % 60 / 5) * 5;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(min).padStart(2, '0')} ${suffix}`;
}

export function nextSeason(season: Season): Season {
  const idx = SEASONS.indexOf(season);
  return SEASONS[(idx + 1) % SEASONS.length];
}

export function rollWeather(season: Season, rng: () => number = Math.random): Weather {
  const r = rng();
  if (season === 'Winter') {
    if (r < 0.45) return 'Snowy';
    if (r < 0.85) return 'Sunny';
    return 'Stormy';
  }
  if (r < 0.52) return 'Sunny';
  if (r < 0.72) return 'Rainy';
  if (r < 0.84) return 'Dandelion';
  return 'Stormy';
}

export function shouldSpawnRainbow(prevWeather: Weather, nextWeather: Weather): boolean {
  return prevWeather === 'Stormy' && (nextWeather === 'Sunny' || nextWeather === 'Dandelion');
}

export function advanceCalendar(
  year: number,
  season: Season,
  day: number,
): { year: number; season: Season; day: number } {
  if (day < DAYS_PER_SEASON) {
    return { year, season, day: day + 1 };
  }
  const newSeason = nextSeason(season);
  const newYear = newSeason === 'Spring' ? year + 1 : year;
  return { year: newYear, season: newSeason, day: 1 };
}

export function getEnergyCost(tool: ToolId, tier: ToolTier, skillLevel: number): number {
  const base: Record<ToolId, number> = {
    hoe: 5,
    watering_can: 4,
    axe: 6,
    pickaxe: 6,
    rod: 4,
    sword: 2,
  };
  const tierReduction = tier * 0.6;
  const skillReduction = Math.min(1.5, skillLevel * 0.04);
  return Math.max(1, Math.round(base[tool] - tierReduction - skillReduction));
}

export function getToolAoeOffsets(
  tool: ToolId,
  tier: ToolTier,
  facing: 'down' | 'up' | 'left' | 'right',
): { dx: number; dy: number }[] {
  if (tool !== 'hoe' && tool !== 'watering_can') return [{ dx: 0, dy: 0 }];
  if (tier === 0) return [{ dx: 0, dy: 0 }];
  const fx = facing === 'right' ? 1 : facing === 'left' ? -1 : 0;
  const fy = facing === 'down' ? 1 : facing === 'up' ? -1 : 0;
  if (tier === 1) {
    return [
      { dx: 0, dy: 0 },
      { dx: fx, dy: fy },
    ];
  }
  if (tier === 2) {
    return [
      { dx: 0, dy: 0 },
      { dx: fx, dy: fy },
      { dx: fx * 2, dy: fy * 2 },
    ];
  }
  if (tier === 3) {
    const out: { dx: number; dy: number }[] = [];
    for (let x = -1; x <= 1; x++) {
      for (let y = 0; y <= 1; y++) {
        if (facing === 'up') out.push({ dx: x, dy: -y });
        else if (facing === 'down') out.push({ dx: x, dy: y });
        else if (facing === 'left') out.push({ dx: -y, dy: x });
        else out.push({ dx: y, dy: x });
      }
    }
    return out;
  }
  // Darkgold 3x3!
  const all: { dx: number; dy: number }[] = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      all.push({ dx: x, dy: y });
    }
  }
  return all;
}

export function rollQualityTier(skillLevel: number, rng: () => number = Math.random): QualityTier {
  const r = rng();
  const darkChance = Math.min(0.28, Math.max(0, (skillLevel - 10) * 0.008));
  const goldChance = Math.min(0.38, 0.03 + skillLevel * 0.009);
  const whiteChance = Math.min(0.45, 0.14 + skillLevel * 0.01);
  if (r < darkChance) return 3;
  if (r < darkChance + goldChance) return 2;
  if (r < darkChance + goldChance + whiteChance) return 1;
  return 0;
}

export function getItemSellPrice(itemId: string, quality: QualityTier): number {
  const def = ITEM_DEFS[itemId];
  if (!def) return 0;
  return Math.round(def.sellPrice * QUALITY_MULTIPLIERS[quality]);
}

export function canGrowInSeason(cropId: string, season: Season): boolean {
  const def = CROP_DEFS[cropId];
  if (!def) return false;
  return def.seasons.includes(season);
}

export function advanceCropDay(
  crop: CropState,
  wasWatered: boolean,
  currentSeason: Season,
): { crop: CropState | null; grew: boolean; withered: boolean } {
  const def = CROP_DEFS[crop.cropId];
  if (!def) return { crop: null, grew: false, withered: true };
  if (!def.isMagic && !def.seasons.includes(currentSeason)) {
    return { crop: null, grew: false, withered: true };
  }
  if (crop.ready || !wasWatered) {
    return { crop, grew: false, withered: false };
  }
  const growthStep = crop.fertilized ? 2 : 1;
  const nextDays = crop.daysGrown + growthStep;
  const isRegrow = crop.harvestsDone > 0 && def.regrowDays > 0;
  const needed = isRegrow ? def.regrowDays : def.initialDays;
  const ratio = Math.min(1, nextDays / needed);
  const ready = nextDays >= needed;
  const stage = ready ? 3 : ratio < 0.34 ? 1 : 2;
  return {
    crop: {
      ...crop,
      daysGrown: nextDays,
      stage,
      ready,
    },
    grew: true,
    withered: false,
  };
}

export function harvestCrop(crop: CropState): { remaining: CropState | null; harvestedCropId: string } {
  const def = CROP_DEFS[crop.cropId];
  if (!def || !crop.ready) return { remaining: crop, harvestedCropId: crop.cropId };
  const harvestsDone = crop.harvestsDone + 1;
  if (def.regrowDays > 0 && harvestsDone < def.maxHarvests) {
    return {
      remaining: {
        ...crop,
        daysGrown: 0,
        stage: 2,
        harvestsDone,
        ready: false,
      },
      harvestedCropId: def.id,
    };
  }
  return { remaining: null, harvestedCropId: def.id };
}

export function calculateGiftFondness(
  npcId: string,
  itemId: string,
  season: Season,
  day: number,
  rng: () => number = Math.random,
): { points: number; reaction: 'favorite' | 'like' | 'neutral' | 'dislike'; isBirthday: boolean } {
  const npc = NPC_DEFS[npcId];
  if (!npc) return { points: 5, reaction: 'neutral', isBirthday: false };
  const isBirthday = npc.birthday.season === season && npc.birthday.day === day;
  let base = 10;
  let reaction: 'favorite' | 'like' | 'neutral' | 'dislike' = 'neutral';
  if (npc.favorites.includes(itemId)) {
    base = Math.round(86 + rng() * 6); // 86 to 92
    reaction = 'favorite';
  } else if (npc.likes.includes(itemId)) {
    base = Math.round(43 + rng() * 4); // 43 to 47
    reaction = 'like';
  } else if (npc.dislikes.includes(itemId)) {
    base = -10;
    reaction = 'dislike';
  }
  const points = isBirthday && base > 0 ? base * 2 : base;
  return { points, reaction, isBirthday };
}

export function getXpForNextLevel(level: number): number {
  return Math.round(50 + level * 35 + level * level * 4);
}

export function addSkillXp(
  progress: SkillProgress,
  amount: number,
): { progress: SkillProgress; leveledUp: boolean } {
  let { level, xp } = progress;
  if (level >= 50) return { progress: { level: 50, xp: 0 }, leveledUp: false };
  xp += amount;
  let leveledUp = false;
  while (level < 50 && xp >= getXpForNextLevel(level)) {
    xp -= getXpForNextLevel(level);
    level += 1;
    leveledUp = true;
  }
  return { progress: { level, xp }, leveledUp };
}

export function calcManorLevel(prosperity: number): number {
  // Reaches Lv 29+ smoothly as player restores manor, farms, builds workshops & finishes quests
  return Math.max(1, Math.min(35, 1 + Math.floor(prosperity / 110)));
}

export function countItem(inventory: InventorySlot[], itemId: string): number {
  let total = 0;
  for (const s of inventory) {
    if (s.itemId === itemId) total += s.qty;
  }
  return total;
}

export function addItemToInventory(
  inventory: InventorySlot[],
  itemId: string,
  qty: number,
  quality: QualityTier = 0,
): InventorySlot[] {
  const next = inventory.map((s) => ({ ...s }));
  const existing = next.find((s) => s.itemId === itemId && s.quality === quality);
  if (existing) {
    existing.qty += qty;
  } else {
    next.push({ itemId, qty, quality });
  }
  return next;
}

export function removeItemFromInventory(
  inventory: InventorySlot[],
  itemId: string,
  qty: number,
): InventorySlot[] | null {
  if (countItem(inventory, itemId) < qty) return null;
  let remaining = qty;
  const next: InventorySlot[] = [];
  // Prefer lower quality first
  const sorted = [...inventory].sort((a, b) => a.quality - b.quality);
  for (const slot of sorted) {
    if (slot.itemId === itemId && remaining > 0) {
      const take = Math.min(slot.qty, remaining);
      remaining -= take;
      if (slot.qty - take > 0) {
        next.push({ ...slot, qty: slot.qty - take });
      }
    } else {
      next.push({ ...slot });
    }
  }
  return next;
}

export function applyPassOutPenalty(
  inventory: InventorySlot[],
  rng: () => number = Math.random,
): { inventory: InventorySlot[]; lostItems: string[] } {
  const eligible = inventory.filter((s) => {
    const def = ITEM_DEFS[s.itemId];
    return def && def.category !== 'weapon' && s.qty > 0;
  });
  if (eligible.length === 0) return { inventory, lostItems: [] };
  const target = eligible[Math.floor(rng() * eligible.length)];
  const lostQty = Math.min(target.qty, Math.max(1, Math.ceil(target.qty * 0.25)));
  const updated = removeItemFromInventory(inventory, target.itemId, lostQty) ?? inventory;
  const name = ITEM_DEFS[target.itemId]?.name ?? target.itemId;
  return { inventory: updated, lostItems: [`${name} ×${lostQty}`] };
}

export function rollFishCatch(
  fishingLevel: number,
  usedBait: boolean,
  rng: () => number = Math.random,
): { fishId: string; quality: QualityTier } {
  const r = rng() + (usedBait ? -0.14 : 0) - fishingLevel * 0.004;
  let fishId = 'river_carp';
  if (r < 0.06) fishId = 'fish_king';
  else if (r < 0.26) fishId = 'golden_koi';
  else if (r < 0.58) fishId = 'silver_bream';
  return { fishId, quality: rollQualityTier(fishingLevel, rng) };
}

export function calculateCombatDamage(
  rawAtk: number,
  defenderDef: number,
  critChance: number,
  isShielded: boolean,
  rng: () => number = Math.random,
): { dmg: number; crit: boolean; reflected: number } {
  if (isShielded) {
    return { dmg: 0, crit: false, reflected: Math.max(3, Math.round(rawAtk * 0.45)) };
  }
  const crit = rng() < critChance;
  const base = Math.max(2, rawAtk - defenderDef * 0.45);
  const dmg = Math.max(2, Math.round(base * (crit ? 1.75 : 1) * (0.9 + rng() * 0.2)));
  return { dmg, crit, reflected: 0 };
}

export function generateDailyOrders(season: Season, day: number, rng: () => number = Math.random): DailyOrder[] {
  const npcIds = Object.keys(NPC_DEFS);
  const pool =
    season === 'Spring'
      ? ['turnip', 'biluochun', 'strawberry', 'wood', 'stone', 'river_carp', 'wild_herb']
      : season === 'Summer'
        ? ['tomato', 'maojian', 'copper_ore', 'silver_bream', 'wild_herb']
        : season === 'Autumn'
          ? ['pumpkin', 'dahongpao', 'cotton', 'egg', 'gold_ore']
          : ['jinjunmei', 'coal', 'quartz', 'silver_ingot', 'golden_koi'];

  const orders: DailyOrder[] = [];
  for (let i = 0; i < 3; i++) {
    const npcId = npcIds[(day + i * 2) % npcIds.length];
    const itemId = pool[Math.floor(rng() * pool.length)];
    const qty = itemId === 'wood' || itemId === 'stone' || itemId === 'fiber' ? 6 : 2;
    const def = ITEM_DEFS[itemId];
    const baseVal = (def?.sellPrice ?? 30) * qty;
    orders.push({
      id: `order_${season}_${day}_${i}`,
      npcId,
      itemId,
      qty,
      rewardCoins: Math.round(baseVal * 1.65 + 90),
      rewardXp: 35 + qty * 8,
      rewardFondness: 30,
      completed: false,
    });
  }
  return orders;
}

export function getMaxVitalityForState(cottageLevel: number, farmingSkill: number, loggingSkill: number): number {
  return 200 + (cottageLevel - 1) * 20 + Math.floor((farmingSkill + loggingSkill - 2) * 3);
}

export function getMaxHpForState(combatSkill: number): number {
  return 100 + (combatSkill - 1) * 8;
}

export function getPlayerAttack(weaponId: string, combatSkill: number): number {
  const base = ITEM_DEFS[weaponId]?.atk ?? 14;
  return base + Math.floor((combatSkill - 1) * 2.5);
}

export function hasSkillsToLabel(skills: Record<SkillId, SkillProgress>): number {
  return Object.values(skills).reduce((sum, s) => sum + s.level, 0);
}
