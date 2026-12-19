export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';
export type Weather = 'Sunny' | 'Rainy' | 'Stormy' | 'Dandelion' | 'Snowy';
export type ZoneId = 'manor' | 'town' | 'mine' | 'cave';
export type GamePhase = 'title' | 'playing' | 'paused' | 'sleep_summary' | 'gameover';
export type ToolTier = 0 | 1 | 2 | 3 | 4; // Starter, Copper, Silver, Golden, Darkgold
export type ToolId = 'hoe' | 'watering_can' | 'axe' | 'pickaxe' | 'rod' | 'sword';
export type QualityTier = 0 | 1 | 2 | 3; // Standard, White Star, Golden Star, Darkgold
export type SkillId =
  | 'farming'
  | 'breeding'
  | 'logging'
  | 'pickup'
  | 'mining'
  | 'fishing'
  | 'cooking'
  | 'combat';

export type Direction = 'down' | 'up' | 'left' | 'right';

export interface PlayerAvatar {
  name: string;
  gender: 'boy' | 'girl';
  hairStyle: 0 | 1 | 2;
  hairColor: string;
  outfitColor: string;
  skinColor: string;
}

export type TileGround =
  | 'grass'
  | 'soil'
  | 'path'
  | 'water'
  | 'bridge'
  | 'stone_floor'
  | 'cave_floor'
  | 'wall'
  | 'sand'
  | 'wood_floor';

export type DebrisType = 'weed' | 'stone' | 'branch' | 'stump' | 'boulder' | 'tree' | 'herb';

export interface CropState {
  cropId: string;
  daysGrown: number;
  stage: number; // 0..maxStage
  harvestsDone: number;
  ready: boolean;
  fertilized: boolean; // Scale Powder boost
  protected?: boolean;
}

export interface OreNode {
  kind: 'rock' | 'coal' | 'quartz' | 'copper' | 'silver' | 'gold' | 'darkgold' | 'gem';
  hp: number;
  maxHp: number;
}

export interface PlacedBuilding {
  id: string;
  defId: string;
  tx: number;
  ty: number;
  w: number;
  h: number;
  processing?: {
    recipeId: string;
    inputId: string;
    outputId: string;
    minutesLeft: number;
    totalMinutes: number;
    ready: boolean;
  };
}

export interface Tile {
  ground: TileGround;
  tilled: boolean;
  watered: boolean;
  crop: CropState | null;
  debris: DebrisType | null;
  debrisHp: number;
  ore: OreNode | null;
  decorId: string | null; // path, fence, lantern, scarecrow, sprinkler, fountain, chest
  blocked: boolean;
  portal?: { to: ZoneId; tx: number; ty: number; label: string };
  interact?: { kind: 'cottage' | 'tv' | 'shipping' | 'shop' | 'board' | 'sauna' | 'ladder_down' | 'ladder_up' | 'elevator' | 'well' | 'chest'; id?: string; label: string };
}

export interface InventorySlot {
  itemId: string;
  qty: number;
  quality: QualityTier;
}

export interface HotbarSlot {
  kind: 'tool' | 'item' | 'empty';
  id: string; // ToolId or itemId
  quality?: QualityTier;
}

export interface CropDef {
  id: string;
  name: string;
  seedId: string;
  seasons: Season[]; // empty or all 4 = any season
  initialDays: number;
  regrowDays: number; // 0 = single harvest
  maxHarvests: number;
  sellPrice: number;
  color: string;
  accent: string;
  isTea?: boolean;
  isMagic?: boolean;
}

export interface ItemDef {
  id: string;
  name: string;
  category: 'seed' | 'crop' | 'material' | 'ore' | 'ingot' | 'fish' | 'animal' | 'food' | 'artisan' | 'loot' | 'special' | 'weapon';
  buyPrice: number;
  sellPrice: number;
  vitality?: number;
  hp?: number;
  atk?: number;
  buff?: string;
  color: string;
  icon: string;
  description: string;
  cropId?: string;
  placeableId?: string;
}

export interface RecipeDef {
  id: string;
  name: string;
  station: 'craft' | 'cook' | 'smelt' | 'workshop';
  workshopId?: string;
  outputId: string;
  outputQty: number;
  ingredients: { itemId: string; qty: number }[];
  unlockLevel?: number;
  unlockCottage?: number;
  processMinutes?: number;
  description: string;
}

export interface BuildingDef {
  id: string;
  name: string;
  category: 'decor' | 'animal' | 'workshop' | 'utility';
  w: number;
  h: number;
  manorLevelReq: number;
  prosperity: number;
  costCoins: number;
  materials: { itemId: string; qty: number }[];
  description: string;
  color: string;
  accent: string;
}

export interface AnimalEntity {
  id: string;
  kind: 'chicken' | 'duck' | 'cow' | 'sheep' | 'pig' | 'dog' | 'cat';
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  waitTimer: number;
  hearts: number; // 0..10
  fedToday: boolean;
  pettedToday: boolean;
  productReady: boolean;
  daysOld: number;
  adultDays: number;
  facing: Direction;
}

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  romanceable: boolean;
  maxHearts: number;
  birthday: { season: Season; day: number };
  homeZone: ZoneId;
  homeTx: number;
  homeTy: number;
  hairColor: string;
  outfitColor: string;
  skinColor: string;
  favorites: string[];
  likes: string[];
  dislikes: string[];
  milestoneGift?: { hearts: number; itemId: string; message: string };
  dialogues: string[];
}

export interface NpcState {
  id: string;
  fondness: number; // 100 pts per heart
  talkedToday: boolean;
  giftedToday: boolean;
  milestoneClaimed: boolean;
  x: number;
  y: number;
  facing: Direction;
  scheduleTargetX: number;
  scheduleTargetY: number;
}

export interface DailyOrder {
  id: string;
  npcId: string;
  itemId: string;
  qty: number;
  rewardCoins: number;
  rewardXp: number;
  rewardFondness: number;
  completed: boolean;
}

export interface QuestState {
  id: string;
  title: string;
  description: string;
  targetType: 'till' | 'water' | 'harvest' | 'clear' | 'mine' | 'fish' | 'gift' | 'order' | 'cave' | 'upgrade_cottage' | 'build';
  goal: number;
  progress: number;
  rewardCoins: number;
  rewardProsperity: number;
  rewardItems?: { itemId: string; qty: number }[];
  completed: boolean;
  claimed: boolean;
}

export type EnemyArchetype = 'slime' | 'chubby' | 'golem' | 'boss_slime';

export interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  variant: 'Normal' | 'Dark' | 'Magic' | 'Divided';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  radius: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'shielded' | 'stun_qte' | 'stunned' | 'ko';
  stateTimer: number;
  attackCooldown: number;
  flashTimer: number;
  telegraphX: number;
  telegraphY: number;
  telegraphRadius: number;
  qteHits: number;
  qteTarget: number;
  canSplit: boolean;
  facing: Direction;
  enraged: boolean;
  koTimer: number;
  lootDropped: boolean;
}

export interface GroundDrop {
  id: number;
  itemId: string;
  qty: number;
  quality: QualityTier;
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  vy: number;
  life: number;
}

export interface SkillProgress {
  level: number; // 1..50
  xp: number;
}

export interface FishingState {
  active: boolean;
  phase: 'casting' | 'waiting' | 'bite' | 'minigame';
  timer: number;
  bobberX: number;
  bobberY: number;
  progress: number; // 0..100
  cursor: number; // 0..100
  cursorDir: number;
  targetStart: number;
  targetWidth: number;
  fishId: string;
  biteQuality: QualityTier;
}

export interface SleepSummary {
  dayFinished: number;
  seasonFinished: Season;
  passedOut: boolean;
  lostItems: string[];
  cropsGrown: number;
  cropsWateredByRain: number;
  animalProducts: number;
  shippedCoins: number;
  newWeather: Weather;
  rainbowActive: boolean;
  tomorrowWeather: Weather;
  newSeason: Season;
  newDay: number;
  newYear: number;
}

export interface SaveState {
  version: number;
  avatar: PlayerAvatar;
  year: number;
  season: Season;
  day: number;
  minutes: number; // 360 (6:00 AM) to 1620 (3:00 AM next day)
  weather: Weather;
  tomorrowWeather: Weather;
  rainbowActive: boolean;
  zone: ZoneId;
  playerX: number;
  playerY: number;
  facing: Direction;
  hp: number;
  maxHp: number;
  vitality: number;
  maxVitality: number;
  waterCanLevel: number; // 0..100
  coins: number;
  diamonds: number;
  harvestCoins: number;
  manorLevel: number;
  prosperity: number;
  cottageLevel: number; // 1..6
  equippedWeaponId: string;
  toolTiers: Record<ToolId, ToolTier>;
  skills: Record<SkillId, SkillProgress>;
  inventory: InventorySlot[];
  hotbar: HotbarSlot[];
  selectedHotbar: number;
  shippingBin: InventorySlot[];
  mineFloor: number;
  maxMineFloor: number;
  caveFloor: number;
  maxCaveFloor: number;
  hasHorse: boolean;
  ridingHorse: boolean;
  animals: AnimalEntity[];
  buildings: PlacedBuilding[];
  npcs: Record<string, NpcState>;
  orders: DailyOrder[];
  quests: QuestState[];
  manorTiles: Tile[][];
  stats: {
    cropsHarvested: number;
    oresMined: number;
    fishCaught: number;
    monstersDefeated: number;
    totalEarned: number;
  };
}

export type ActivePanel =
  | null
  | 'bag'
  | 'diary'
  | 'skills'
  | 'shop_grocery'
  | 'shop_carpenter'
  | 'shop_smithy'
  | 'shop_ranch'
  | 'board'
  | 'npc'
  | 'customize'
  | 'assets'
  | 'build_menu'
  | 'workshop'
  | 'tv'
  | 'zones';

export interface HudSnapshot {
  phase: GamePhase;
  zone: ZoneId;
  year: number;
  season: Season;
  day: number;
  minutes: number;
  weather: Weather;
  tomorrowWeather: Weather;
  rainbowActive: boolean;
  hp: number;
  maxHp: number;
  vitality: number;
  maxVitality: number;
  waterCanLevel: number;
  coins: number;
  diamonds: number;
  harvestCoins: number;
  manorLevel: number;
  prosperity: number;
  cottageLevel: number;
  selectedHotbar: number;
  hotbar: HotbarSlot[];
  toolTiers: Record<ToolId, ToolTier>;
  inventory: InventorySlot[];
  shippingCount: number;
  mineFloor: number;
  maxMineFloor: number;
  caveFloor: number;
  maxCaveFloor: number;
  caveEnemiesLeft: number;
  caveEnraged: boolean;
  bossQte: { name: string; hits: number; target: number; timeLeft: number } | null;
  fishing: FishingState | null;
  interactPrompt: string | null;
  muted: boolean;
  showJoystick: boolean;
  controlMode: 'both' | 'wasd' | 'click';
  hasSave: boolean;
  hasHorse: boolean;
  ridingHorse: boolean;
  equippedWeaponId: string;
  avatar: PlayerAvatar;
  playerNormX: number;
  playerNormY: number;
  npcMinimapDots: { x: number; y: number; name: string }[];
  skills: Record<SkillId, SkillProgress>;
  npcs: Record<string, NpcState>;
  orders: DailyOrder[];
  quests: QuestState[];
  animals: AnimalEntity[];
  buildings: PlacedBuilding[];
  toast: string | null;
  sleepSummary: SleepSummary | null;
  stats: SaveState['stats'];
  activeNpcId: string | null;
  activeWorkshopId: string | null;
  placingBuildingId: string | null;
  dayOverReason?: string;
}
