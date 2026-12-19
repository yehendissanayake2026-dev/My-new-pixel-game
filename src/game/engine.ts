import {
  BUILDING_DEFS,
  COTTAGE_UPGRADES,
  CROP_DEFS,
  ITEM_DEFS,
  NPC_DEFS,
  PASS_OUT_MINUTES,
  QUALITY_NAMES,
  RANCH_ANIMALS,
  RECIPES,
  START_MINUTES,
  TILE_SIZE,
  TOOL_UPGRADE_COSTS,
} from './data';
import {
  SEASON_PALETTES,
  drawAnimal,
  drawCharacter,
  drawCottage,
  drawCrop,
  drawDebris,
  drawItemSprite,
  drawOreNode,
  drawPlacedBuilding,
  drawTile,
  drawTownBuilding,
} from './assets';
import { sfx } from './audio';
import {
  addItemToInventory,
  addSkillXp,
  advanceCalendar,
  advanceCropDay,
  applyPassOutPenalty,
  calcManorLevel,
  calculateCombatDamage,
  calculateGiftFondness,
  canGrowInSeason,
  countItem,
  generateDailyOrders,
  getEnergyCost,
  getItemSellPrice,
  getMaxHpForState,
  getMaxVitalityForState,
  getPlayerAttack,
  getToolAoeOffsets,
  harvestCrop,
  removeItemFromInventory,
  rollFishCatch,
  rollQualityTier,
  rollWeather,
  shouldSpawnRainbow,
} from './rules';
import {
  AnimalEntity,
  Direction,
  EnemyEntity,
  FishingState,
  GamePhase,
  GroundDrop,
  HudSnapshot,
  PlayerAvatar,
  QualityTier,
  SaveState,
  SkillId,
  SleepSummary,
  Tile,
  ToolId,
  ToolTier,
  ZoneId,
} from './types';
import {
  ZONE_SIZES,
  createCaveFloorMap,
  createMineFloorMap,
  createNewSaveState,
  createTownMap,
} from './world';

const SAVE_KEY = 'harvest_manor_save_v1';
const PARTICLE_POOL_SIZE = 220;

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface FloatingText {
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

interface AmbientDrop {
  x: number;
  y: number;
  speed: number;
  drift: number;
  size: number;
}

export class HarvestEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHud: (snap: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private hudEmitAccum = 0;
  private time = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private swingTimer = 0;
  private lightningTimer = 0;
  private stepSoundTimer = 0;
  private clockAccum = 0;

  private phase: GamePhase = 'title';
  private state: SaveState;
  private townMap: Tile[][];
  private mineMap: Tile[][];
  private caveMap: Tile[][];
  private enemies: EnemyEntity[] = [];
  private drops: GroundDrop[] = [];
  private dropIdSeq = 1;
  private enemyIdSeq = 5000;

  private camX = 0;
  private camY = 0;
  private viewW = 1280;
  private viewH = 720;
  private zoom = 1.65;

  private keysHeld = new Set<string>();
  private moveTarget: { x: number; y: number; actionOnArrive?: boolean } | null = null;
  private joystickVec = { x: 0, y: 0 };
  private walkPhase = 0;
  private invulnTimer = 0;
  private playerFlashTimer = 0;

  private fishing: FishingState | null = null;
  private interactPrompt: string | null = null;
  private interactTarget: { kind: string; id?: string; tx?: number; ty?: number; npcId?: string; animalId?: string; buildingId?: string; label: string } | null = null;
  private toastText: string | null = null;
  private toastTimer = 0;
  private sleepSummary: SleepSummary | null = null;
  private dayOverReason = '';

  private showJoystick = false;
  private controlMode: 'both' | 'wasd' | 'click' = 'both';
  private activeNpcId: string | null = null;
  private activeWorkshopId: string | null = null;
  private placingBuildingId: string | null = null;
  private mouseTile: { tx: number; ty: number } | null = null;

  private particles: Particle[] = [];
  private particleCursor = 0;
  private floatingTexts: FloatingText[] = [];
  private ambient: AmbientDrop[] = [];

  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, onHud: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onHud = onHud;

    // Pre-allocate pooled particle ring buffer
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#fff',
        alpha: 1,
        life: 0,
        maxLife: 1,
        gravity: 0,
      });
    }

    for (let i = 0; i < 36; i++) {
      this.ambient.push({
        x: Math.random() * 1400,
        y: Math.random() * 900,
        speed: 22 + Math.random() * 40,
        drift: 10 + Math.random() * 22,
        size: 2 + Math.random() * 2.5,
      });
    }

    const loaded = this.loadSaveFromStorage();
    this.state = loaded ?? createNewSaveState();
    this.townMap = createTownMap();
    this.mineMap = createMineFloorMap(this.state.mineFloor);
    const cave = createCaveFloorMap(this.state.caveFloor);
    this.caveMap = cave.grid;
    this.enemies = cave.enemies;

    this.camX = this.state.playerX;
    this.camY = this.state.playerY;

    this.bindEvents();
    this.handleResize();

    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      this.startGame(false);
    } else {
      document.body.dataset.state = 'title';
      this.emitHud();
    }

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.resizeObserver?.disconnect();
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private handleResize() {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, w);
    this.viewH = Math.max(240, h);
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.zoom = w < 640 ? 1.35 : w < 1024 ? 1.55 : 1.75;
  }

  private onWindowBlur = () => {
    this.keysHeld.clear();
    this.joystickVec = { x: 0, y: 0 };
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.joystickVec = { x: 0, y: 0 };
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
      return;
    }
    const key = e.key.toLowerCase();

    if (this.phase === 'title') {
      if (key === 'enter' || key === ' ') {
        e.preventDefault();
        this.startGame(this.hasSave());
      }
      return;
    }

    if (key === 'm') {
      this.toggleMute();
      return;
    }

    if (key === 'escape' || key === 'p') {
      if (this.placingBuildingId) {
        this.placingBuildingId = null;
        this.emitHud();
        return;
      }
      if (this.fishing) {
        this.fishing = null;
        this.emitHud();
        return;
      }
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      e.preventDefault();
    }

    // Fishing reel press!
    if (this.fishing && (key === ' ' || key === 'e' || key === 'enter')) {
      this.handleFishingPress();
      return;
    }

    // Boss QTE stun mash!
    const qteBoss = this.enemies.find((en) => en.state === 'stun_qte');
    if (qteBoss && (key === ' ' || key === 'e' || key === 'f')) {
      this.triggerQteHit();
      return;
    }

    if (key >= '1' && key <= '8') {
      this.selectHotbar(parseInt(key, 10) - 1);
      return;
    }

    if (key === ' ' && !this.keysHeld.has(key)) {
      this.useActiveTool();
    } else if (key === 'e' && !this.keysHeld.has(key)) {
      this.triggerInteract();
    } else if (key === 'h' && !this.keysHeld.has(key)) {
      this.toggleHorse();
    }

    this.keysHeld.add(key);
    this.moveTarget = null;
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.key.toLowerCase());
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: this.camX + (sx - this.viewW / 2) / this.zoom,
      y: this.camY + (sy - this.viewH / 2) / this.zoom,
    };
  }

  private onPointerMove = (e: PointerEvent) => {
    const world = this.screenToWorld(e.clientX, e.clientY);
    this.mouseTile = {
      tx: Math.floor(world.x / TILE_SIZE),
      ty: Math.floor(world.y / TILE_SIZE),
    };
  };

  private onPointerDown = (e: PointerEvent) => {
    sfx.unlock();
    if (this.phase !== 'playing') return;

    if (this.fishing) {
      this.handleFishingPress();
      return;
    }

    const qteBoss = this.enemies.find((en) => en.state === 'stun_qte');
    if (qteBoss) {
      this.triggerQteHit();
      return;
    }

    const world = this.screenToWorld(e.clientX, e.clientY);
    const tx = Math.floor(world.x / TILE_SIZE);
    const ty = Math.floor(world.y / TILE_SIZE);

    if (this.placingBuildingId) {
      this.tryPlaceBuilding(this.placingBuildingId, tx, ty);
      return;
    }

    const dist = Math.hypot(world.x - this.state.playerX, world.y - this.state.playerY);
    if (dist <= TILE_SIZE * 2.15) {
      this.facePoint(world.x, world.y);
      // Check if clicking directly on interactable crop/npc/animal/building
      const map = this.getActiveMap();
      const tile = map[ty]?.[tx];
      if (tile?.crop?.ready) {
        this.harvestTile(tx, ty);
        return;
      }
      if (this.interactTarget && dist <= TILE_SIZE * 2.0) {
        const hitInteract =
          tile?.interact ||
          (this.interactTarget.npcId && Math.hypot(this.state.npcs[this.interactTarget.npcId].x - world.x, this.state.npcs[this.interactTarget.npcId].y - world.y) < 28) ||
          (this.interactTarget.animalId && dist < 44);
        if (hitInteract) {
          this.triggerInteract();
          return;
        }
      }
      this.useActiveTool(tx, ty);
    } else if (this.controlMode !== 'wasd') {
      this.moveTarget = { x: world.x, y: world.y };
    }
  };

  private facePoint(wx: number, wy: number) {
    const dx = wx - this.state.playerX;
    const dy = wy - this.state.playerY;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.state.facing = dx >= 0 ? 'right' : 'left';
    } else {
      this.state.facing = dy >= 0 ? 'down' : 'up';
    }
  }

  // Public API for React UI
  public hasSave(): boolean {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch {
      return false;
    }
  }

  private loadSaveFromStorage(): SaveState | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveState;
      if (parsed && parsed.manorTiles && parsed.inventory) return parsed;
    } catch {
      // Ignore corrupt saves
    }
    return null;
  }

  public saveGame() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
      this.showToast('Game saved.');
    } catch {
      this.showToast('Save storage full.');
    }
  }

  public startGame(continueSave: boolean) {
    sfx.unlock();
    sfx.click();
    if (!continueSave) {
      this.state = createNewSaveState();
      this.mineMap = createMineFloorMap(1);
      const cave = createCaveFloorMap(1);
      this.caveMap = cave.grid;
      this.enemies = cave.enemies;
      this.drops = [];
      this.saveGame();
    } else {
      const loaded = this.loadSaveFromStorage();
      if (loaded) this.state = loaded;
    }
    this.camX = this.state.playerX;
    this.camY = this.state.playerY;
    this.keysHeld.clear();
    this.moveTarget = null;
    this.fishing = null;
    this.sleepSummary = null;
    this.setPhase('playing');
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.canvas.focus();
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    document.body.dataset.state =
      phase === 'title'
        ? 'title'
        : phase === 'paused'
          ? 'paused'
          : phase === 'gameover'
            ? 'gameover'
            : 'playing';
    this.keysHeld.clear();
    this.emitHud();
  }

  public setAvatar(avatar: PlayerAvatar) {
    this.state.avatar = { ...avatar };
    this.saveGame();
    this.emitHud();
  }

  public toggleMute() {
    sfx.muted = !sfx.muted;
    this.emitHud();
  }

  public setControlMode(mode: 'both' | 'wasd' | 'click') {
    this.controlMode = mode;
    this.emitHud();
  }

  public toggleJoystick() {
    this.showJoystick = !this.showJoystick;
    this.emitHud();
  }

  public setJoystickVector(x: number, y: number) {
    this.joystickVec = { x, y };
  }

  public selectHotbar(index: number) {
    if (index < 0 || index > 7) return;
    this.state.selectedHotbar = index;
    sfx.click();
    this.emitHud();
  }

  public assignHotbarItem(slotIndex: number, itemId: string) {
    if (slotIndex < 0 || slotIndex > 7) return;
    this.state.hotbar[slotIndex] = { kind: 'item', id: itemId };
    sfx.click();
    this.emitHud();
  }

  public toggleHorse() {
    if (!this.state.hasHorse) {
      this.showToast('Buy a Horse at the Ranch in Town first.');
      return;
    }
    this.state.ridingHorse = !this.state.ridingHorse;
    sfx.click();
    this.showToast(this.state.ridingHorse ? 'Mounted Horse!' : 'Dismounted.');
    this.emitHud();
  }

  public travelToZone(zone: ZoneId, floor?: number) {
    sfx.click();
    this.fishing = null;
    this.moveTarget = null;
    this.drops = [];
    this.state.zone = zone;
    if (zone === 'manor') {
      this.state.playerX = 16 * TILE_SIZE + 16;
      this.state.playerY = 10 * TILE_SIZE + 16;
    } else if (zone === 'town') {
      this.state.playerX = 16 * TILE_SIZE + 16;
      this.state.playerY = 19 * TILE_SIZE + 16;
    } else if (zone === 'mine') {
      this.state.mineFloor = floor ?? this.state.mineFloor;
      this.state.maxMineFloor = Math.max(this.state.maxMineFloor, this.state.mineFloor);
      this.mineMap = createMineFloorMap(this.state.mineFloor);
      this.state.playerX = 11 * TILE_SIZE + 16;
      this.state.playerY = 14 * TILE_SIZE + 16;
    } else if (zone === 'cave') {
      this.state.caveFloor = floor ?? this.state.caveFloor;
      this.state.maxCaveFloor = Math.max(this.state.maxCaveFloor, this.state.caveFloor);
      const cave = createCaveFloorMap(this.state.caveFloor);
      this.caveMap = cave.grid;
      this.enemies = cave.enemies;
      this.state.playerX = 12 * TILE_SIZE + 16;
      this.state.playerY = 16 * TILE_SIZE + 16;
    }
    this.camX = this.state.playerX;
    this.camY = this.state.playerY;
    this.showToast(`Entered ${ZONE_SIZES[zone].label}${zone === 'mine' ? ` F${this.state.mineFloor}` : zone === 'cave' ? ` F${this.state.caveFloor}` : ''}`);
    this.emitHud();
  }

  public triggerSleep(passedOut = false) {
    sfx.sleep();
    this.fishing = null;
    let lostItems: string[] = [];
    if (passedOut) {
      const pen = applyPassOutPenalty(this.state.inventory);
      this.state.inventory = pen.inventory;
      lostItems = pen.lostItems;
    }

    // Ship items in bin
    let shippedCoins = 0;
    for (const s of this.state.shippingBin) {
      shippedCoins += getItemSellPrice(s.itemId, s.quality) * s.qty;
    }
    this.state.coins += shippedCoins;
    this.state.stats.totalEarned += shippedCoins;
    this.state.shippingBin = [];

    const prevWeather = this.state.weather;
    const prevDay = this.state.day;
    const prevSeason = this.state.season;
    const nextCal = advanceCalendar(this.state.year, this.state.season, this.state.day);
    this.state.year = nextCal.year;
    this.state.season = nextCal.season;
    this.state.day = nextCal.day;
    this.state.minutes = START_MINUTES;

    const newWeather = this.state.tomorrowWeather;
    this.state.weather = newWeather;
    this.state.rainbowActive = shouldSpawnRainbow(prevWeather, newWeather);
    this.state.tomorrowWeather = rollWeather(this.state.season);

    // Sprinklers & Rain auto-water
    const { w, h } = ZONE_SIZES.manor;
    let cropsWateredByRain = 0;
    let cropsGrown = 0;
    const autoWaterAll = newWeather === 'Rainy' || newWeather === 'Stormy';

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tile = this.state.manorTiles[y][x];
        if (tile.crop) {
          const res = advanceCropDay(tile.crop, tile.watered, this.state.season);
          tile.crop = res.crop;
          if (res.grew) cropsGrown++;
        }
        tile.watered = false;
      }
    }

    if (autoWaterAll) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const t = this.state.manorTiles[y][x];
          if (t.tilled || t.crop) {
            t.watered = true;
            cropsWateredByRain++;
          }
        }
      }
    }

    // Sprinklers auto-water surrounding 8 tiles
    for (const b of this.state.buildings) {
      if (b.defId === 'sprinkler') {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nt = this.state.manorTiles[b.ty + dy]?.[b.tx + dx];
            if (nt && (nt.tilled || nt.crop)) {
              nt.watered = true;
            }
          }
        }
      }
    }

    // Animals daily produce (with Wishing Fountain 10% double chance!)
    let animalProducts = 0;
    for (const a of this.state.animals) {
      a.daysOld++;
      a.pettedToday = false;
      a.fedToday = true;
      if (a.kind !== 'dog' && a.kind !== 'cat' && a.daysOld >= a.adultDays) {
        a.productReady = true;
        animalProducts++;
      }
    }

    // Reset NPC daily flags
    for (const n of Object.values(this.state.npcs)) {
      n.talkedToday = false;
      n.giftedToday = false;
    }

    // Generate new daily orders
    this.state.orders = generateDailyOrders(this.state.season, this.state.day);

    // Restore HP & Vitality
    this.state.maxVitality = getMaxVitalityForState(
      this.state.cottageLevel,
      this.state.skills.farming.level,
      this.state.skills.logging.level,
    );
    this.state.maxHp = getMaxHpForState(this.state.skills.combat.level);
    this.state.vitality = passedOut ? Math.round(this.state.maxVitality * 0.65) : this.state.maxVitality;
    this.state.hp = this.state.maxHp;

    this.state.zone = 'manor';
    this.state.playerX = 12 * TILE_SIZE + 16;
    this.state.playerY = 9 * TILE_SIZE + 16;
    this.camX = this.state.playerX;
    this.camY = this.state.playerY;

    this.sleepSummary = {
      dayFinished: prevDay,
      seasonFinished: prevSeason,
      passedOut,
      lostItems,
      cropsGrown,
      cropsWateredByRain,
      animalProducts,
      shippedCoins,
      newWeather,
      rainbowActive: this.state.rainbowActive,
      tomorrowWeather: this.state.tomorrowWeather,
      newSeason: this.state.season,
      newDay: this.state.day,
      newYear: this.state.year,
    };

    this.saveGame();
    this.setPhase('sleep_summary');
  }

  public closeSleepSummary() {
    this.sleepSummary = null;
    this.setPhase('playing');
  }

  public recoverFromFaint() {
    this.state.hp = Math.round(this.state.maxHp * 0.7);
    this.state.vitality = Math.round(this.state.maxVitality * 0.5);
    this.state.zone = 'manor';
    this.state.playerX = 12 * TILE_SIZE + 16;
    this.state.playerY = 9 * TILE_SIZE + 16;
    this.camX = this.state.playerX;
    this.camY = this.state.playerY;
    this.drops = [];
    this.setPhase('playing');
    this.showToast('You woke up safely back at the manor.');
  }

  public buyItem(itemId: string, qty = 1) {
    const def = ITEM_DEFS[itemId];
    if (!def || def.buyPrice <= 0) return;
    const cost = def.buyPrice * qty;
    if (this.state.coins < cost) {
      sfx.error();
      this.showToast('Not enough Coins.');
      return;
    }
    this.state.coins -= cost;
    this.state.inventory = addItemToInventory(this.state.inventory, itemId, qty, 0);
    sfx.coin();
    this.showToast(`Bought ${def.name} ×${qty}.`);
    this.emitHud();
  }

  public sellItem(itemId: string, quality: QualityTier, qty = 1) {
    const def = ITEM_DEFS[itemId];
    if (!def || def.category === 'weapon') return;
    const idx = this.state.inventory.findIndex((s) => s.itemId === itemId && s.quality === quality && s.qty >= qty);
    if (idx === -1) return;
    this.state.inventory[idx].qty -= qty;
    if (this.state.inventory[idx].qty <= 0) this.state.inventory.splice(idx, 1);
    const earned = getItemSellPrice(itemId, quality) * qty;
    this.state.coins += earned;
    this.state.stats.totalEarned += earned;
    sfx.coin();
    this.showToast(`Sold ${def.name} for ${earned}g.`);
    this.emitHud();
  }

  public shipItem(itemId: string, quality: QualityTier) {
    const idx = this.state.inventory.findIndex((s) => s.itemId === itemId && s.quality === quality && s.qty > 0);
    if (idx === -1) return;
    this.state.inventory[idx].qty -= 1;
    if (this.state.inventory[idx].qty <= 0) this.state.inventory.splice(idx, 1);
    this.state.shippingBin = addItemToInventory(this.state.shippingBin, itemId, 1, quality);
    sfx.click();
    this.showToast(`Placed ${ITEM_DEFS[itemId]?.name ?? itemId} in Shipping Bin.`);
    this.emitHud();
  }

  public consumeItem(itemId: string, quality: QualityTier) {
    const def = ITEM_DEFS[itemId];
    if (!def) return;
    if (def.category === 'weapon') {
      this.state.equippedWeaponId = itemId;
      sfx.click();
      this.showToast(`Equipped ${def.name}!`);
      this.emitHud();
      return;
    }
    if (itemId === 'weather_fruit') {
      const removed = removeItemFromInventory(this.state.inventory, itemId, 1);
      if (!removed) return;
      this.state.inventory = removed;
      this.state.tomorrowWeather = 'Rainy';
      sfx.heart();
      this.showToast("Tomorrow's weather changed to Rainy!");
      this.emitHud();
      return;
    }
    if (!def.vitality && !def.hp) return;
    const idx = this.state.inventory.findIndex((s) => s.itemId === itemId && s.quality === quality && s.qty > 0);
    if (idx === -1) return;
    this.state.inventory[idx].qty -= 1;
    if (this.state.inventory[idx].qty <= 0) this.state.inventory.splice(idx, 1);
    if (def.vitality) this.state.vitality = Math.min(this.state.maxVitality, this.state.vitality + def.vitality);
    if (def.hp) this.state.hp = Math.min(this.state.maxHp, this.state.hp + def.hp);
    sfx.harvest();
    this.showToast(`Used ${def.name} (+${def.vitality ?? 0} VIT${def.hp ? `, +${def.hp} HP` : ''}).`);
    this.emitHud();
  }

  public craftRecipe(recipeId: string) {
    const rec = RECIPES.find((r) => r.id === recipeId);
    if (!rec) return;
    if (rec.unlockCottage && this.state.cottageLevel < rec.unlockCottage) {
      sfx.error();
      this.showToast(`Requires Cottage Lv.${rec.unlockCottage}.`);
      return;
    }
    for (const ing of rec.ingredients) {
      if (countItem(this.state.inventory, ing.itemId) < ing.qty) {
        sfx.error();
        this.showToast(`Missing ${ITEM_DEFS[ing.itemId]?.name ?? ing.itemId}.`);
        return;
      }
    }
    let inv = this.state.inventory;
    for (const ing of rec.ingredients) {
      inv = removeItemFromInventory(inv, ing.itemId, ing.qty)!;
    }
    this.state.inventory = addItemToInventory(inv, rec.outputId, rec.outputQty, 0);
    if (rec.station === 'cook') this.gainSkill('cooking', 24);
    else if (rec.station === 'smelt') this.gainSkill('mining', 18);
    else this.gainSkill('farming', 12);
    sfx.harvest();
    this.showToast(`Crafted ${rec.name}!`);
    this.emitHud();
  }

  public upgradeTool(toolId: ToolId) {
    const current = this.state.toolTiers[toolId];
    if (current >= 4) return;
    const nextTier = (current + 1) as Exclude<ToolTier, 0>;
    const req = TOOL_UPGRADE_COSTS[nextTier];
    if (this.state.coins < req.coins) {
      sfx.error();
      this.showToast('Not enough Coins.');
      return;
    }
    for (const ing of req.ingots) {
      if (countItem(this.state.inventory, ing.itemId) < ing.qty) {
        sfx.error();
        this.showToast(`Need ${ing.qty} ${ITEM_DEFS[ing.itemId]?.name ?? ing.itemId}.`);
        return;
      }
    }
    let inv = this.state.inventory;
    for (const ing of req.ingots) {
      inv = removeItemFromInventory(inv, ing.itemId, ing.qty)!;
    }
    this.state.inventory = inv;
    this.state.coins -= req.coins;
    this.state.toolTiers[toolId] = nextTier;
    sfx.levelUp();
    this.showToast(`Upgraded ${toolId.replace('_', ' ')}!`);
    this.emitHud();
  }

  public upgradeCottage() {
    const nextLevel = this.state.cottageLevel + 1;
    const def = COTTAGE_UPGRADES.find((u) => u.level === nextLevel);
    if (!def) return;
    if (this.state.coins < def.coins) {
      sfx.error();
      this.showToast('Not enough Coins.');
      return;
    }
    for (const mat of def.materials) {
      if (countItem(this.state.inventory, mat.itemId) < mat.qty) {
        sfx.error();
        this.showToast(`Need ${mat.qty} ${ITEM_DEFS[mat.itemId]?.name ?? mat.itemId}.`);
        return;
      }
    }
    let inv = this.state.inventory;
    for (const mat of def.materials) {
      inv = removeItemFromInventory(inv, mat.itemId, mat.qty)!;
    }
    this.state.inventory = inv;
    this.state.coins -= def.coins;
    this.state.cottageLevel = nextLevel;
    this.addProsperity(nextLevel === 6 ? 500 : 120);
    this.state.maxVitality = getMaxVitalityForState(
      this.state.cottageLevel,
      this.state.skills.farming.level,
      this.state.skills.logging.level,
    );
    this.state.vitality = this.state.maxVitality;
    sfx.levelUp();
    this.showToast(`Cottage upgraded to ${def.name}!`);
    this.emitHud();
  }

  public startPlacingBuilding(defId: string) {
    const def = BUILDING_DEFS.find((b) => b.id === defId);
    if (!def) return;
    if (this.state.manorLevel < def.manorLevelReq) {
      sfx.error();
      this.showToast(`Requires Manor Lv.${def.manorLevelReq}.`);
      return;
    }
    if (this.state.coins < def.costCoins) {
      sfx.error();
      this.showToast('Not enough Coins.');
      return;
    }
    for (const m of def.materials) {
      if (countItem(this.state.inventory, m.itemId) < m.qty) {
        sfx.error();
        this.showToast(`Need ${m.qty} ${ITEM_DEFS[m.itemId]?.name ?? m.itemId}.`);
        return;
      }
    }
    if (this.state.zone !== 'manor') {
      this.travelToZone('manor');
    }
    this.placingBuildingId = defId;
    this.showToast(`Click an open tile on your farm to place ${def.name}.`);
    this.emitHud();
  }

  public cancelPlacingBuilding() {
    this.placingBuildingId = null;
    this.emitHud();
  }

  private tryPlaceBuilding(defId: string, tx: number, ty: number) {
    const def = BUILDING_DEFS.find((b) => b.id === defId);
    if (!def) return;
    const { w, h } = ZONE_SIZES.manor;
    if (tx < 1 || ty < 1 || tx + def.w >= w - 1 || ty + def.h >= h - 1) {
      sfx.error();
      this.showToast('Cannot place near border.');
      return;
    }
    for (let yy = ty; yy < ty + def.h; yy++) {
      for (let xx = tx; xx < tx + def.w; xx++) {
        const tile = this.state.manorTiles[yy][xx];
        if (tile.blocked || tile.ground === 'water' || tile.ground === 'path' || tile.crop) {
          sfx.error();
          this.showToast('Area is blocked.');
          return;
        }
      }
    }
    let inv = this.state.inventory;
    for (const m of def.materials) {
      inv = removeItemFromInventory(inv, m.itemId, m.qty) ?? inv;
    }
    this.state.inventory = inv;
    this.state.coins -= def.costCoins;
    const id = `bld_${Date.now()}`;
    this.state.buildings.push({ id, defId: def.id, tx, ty, w: def.w, h: def.h });
    for (let yy = ty; yy < ty + def.h; yy++) {
      for (let xx = tx; xx < tx + def.w; xx++) {
        this.state.manorTiles[yy][xx].blocked = true;
      }
    }
    this.addProsperity(def.prosperity);
    this.placingBuildingId = null;
    sfx.levelUp();
    this.showToast(`Built ${def.name}! (+${def.prosperity} Prosperity)`);
    this.emitHud();
  }

  public buyAnimal(kind: 'chicken' | 'duck' | 'cow' | 'sheep' | 'pig') {
    const def = RANCH_ANIMALS.find((a) => a.kind === kind);
    if (!def) return;
    const hasBuilding = this.state.buildings.some((b) => b.defId === def.buildingReq);
    if (!hasBuilding) {
      sfx.error();
      this.showToast(`Build a ${def.buildingReq === 'barn' ? 'Livestock Barn' : 'Poultry House'} first.`);
      return;
    }
    if (this.state.coins < def.cost) {
      sfx.error();
      this.showToast('Not enough Coins.');
      return;
    }
    this.state.coins -= def.cost;
    const bld = this.state.buildings.find((b) => b.defId === def.buildingReq)!;
    const spawnX = (bld.tx + 1) * TILE_SIZE;
    const spawnY = (bld.ty + bld.h + 1) * TILE_SIZE;
    this.state.animals.push({
      id: `an_${Date.now()}`,
      kind,
      name: `${def.name} #${this.state.animals.length}`,
      x: spawnX,
      y: spawnY,
      targetX: spawnX + 20,
      targetY: spawnY + 12,
      waitTimer: 2,
      hearts: 1,
      fedToday: true,
      pettedToday: false,
      productReady: true,
      daysOld: def.adultDays,
      adultDays: def.adultDays,
      facing: 'down',
    });
    sfx.heart();
    this.showToast(`Adopted a ${def.name}! Find it at your Manor.`);
    this.emitHud();
  }

  public buyHorse() {
    if (this.state.hasHorse) return;
    if (this.state.coins < 2200) {
      sfx.error();
      this.showToast('Need 2,200 Coins for a Horse.');
      return;
    }
    this.state.coins -= 2200;
    this.state.hasHorse = true;
    this.state.ridingHorse = true;
    sfx.levelUp();
    this.showToast('Horse purchased! Press H to mount/dismount.');
    this.emitHud();
  }

  public giftNpc(npcId: string, itemId: string) {
    const npcState = this.state.npcs[npcId];
    const npcDef = NPC_DEFS[npcId];
    if (!npcState || !npcDef) return;
    if (npcState.giftedToday) {
      sfx.error();
      this.showToast(`${npcDef.name} already got a gift today.`);
      return;
    }
    const removed = removeItemFromInventory(this.state.inventory, itemId, 1);
    if (!removed) return;
    this.state.inventory = removed;
    npcState.giftedToday = true;

    const res = calculateGiftFondness(npcId, itemId, this.state.season, this.state.day);
    npcState.fondness = Math.max(0, Math.min(npcDef.maxHearts * 100, npcState.fondness + res.points));
    this.advanceQuest('gift', 1);

    const hearts = Math.floor(npcState.fondness / 100);
    if (npcDef.milestoneGift && !npcState.milestoneClaimed && hearts >= npcDef.milestoneGift.hearts) {
      npcState.milestoneClaimed = true;
      this.state.inventory = addItemToInventory(this.state.inventory, npcDef.milestoneGift.itemId, 1, 0);
      this.state.equippedWeaponId = npcDef.milestoneGift.itemId;
      sfx.levelUp();
      this.showToast(npcDef.milestoneGift.message);
    } else {
      if (res.reaction === 'dislike') sfx.error();
      else sfx.heart();
      this.showToast(
        `${npcDef.name}: ${res.reaction === 'favorite' ? 'Loved it!' : res.reaction === 'like' ? 'Liked it!' : res.reaction === 'dislike' ? 'Disliked...' : 'Thanks!'} (${res.points >= 0 ? '+' : ''}${res.points}${res.isBirthday ? ' · 2× Birthday!' : ''})`,
      );
    }
    this.emitHud();
  }

  public fulfillOrder(orderId: string) {
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order || order.completed) return;
    const removed = removeItemFromInventory(this.state.inventory, order.itemId, order.qty);
    if (!removed) {
      sfx.error();
      this.showToast(`Need ${order.qty} ${ITEM_DEFS[order.itemId]?.name ?? order.itemId}.`);
      return;
    }
    this.state.inventory = removed;
    order.completed = true;
    this.state.coins += order.rewardCoins;
    this.state.stats.totalEarned += order.rewardCoins;
    this.addProsperity(25);
    this.gainSkill('farming', order.rewardXp);
    const npc = this.state.npcs[order.npcId];
    if (npc) npc.fondness += order.rewardFondness;
    sfx.coin();
    this.showToast(`Order complete! +${order.rewardCoins}g & +25 Prosperity.`);
    this.emitHud();
  }

  public claimQuest(questId: string) {
    const q = this.state.quests.find((x) => x.id === questId);
    if (!q || !q.completed || q.claimed) return;
    q.claimed = true;
    this.state.coins += q.rewardCoins;
    this.addProsperity(q.rewardProsperity);
    if (q.rewardItems) {
      for (const it of q.rewardItems) {
        this.state.inventory = addItemToInventory(this.state.inventory, it.itemId, it.qty, 0);
      }
    }
    sfx.levelUp();
    this.showToast(`Quest reward claimed! +${q.rewardCoins}g`);
    this.emitHud();
  }

  public useSauna() {
    if (this.state.coins < 50) {
      sfx.error();
      this.showToast('Sauna costs 50 Coins.');
      return;
    }
    this.state.coins -= 50;
    this.state.vitality = this.state.maxVitality;
    this.state.hp = this.state.maxHp;
    sfx.heart();
    this.showToast('Relaxing steam! Vitality & HP fully restored.');
    this.emitHud();
  }

  public startWorkshopRecipe(buildingId: string, recipeId: string) {
    const b = this.state.buildings.find((x) => x.id === buildingId);
    const rec = RECIPES.find((r) => r.id === recipeId);
    if (!b || !rec) return;
    if (b.processing) {
      if (b.processing.ready) {
        this.state.inventory = addItemToInventory(this.state.inventory, b.processing.outputId, rec.outputQty, 0);
        b.processing = undefined;
        sfx.harvest();
        this.showToast('Collected workshop output!');
        this.emitHud();
      }
      return;
    }
    for (const ing of rec.ingredients) {
      if (countItem(this.state.inventory, ing.itemId) < ing.qty) {
        sfx.error();
        this.showToast(`Need ${ing.qty} ${ITEM_DEFS[ing.itemId]?.name ?? ing.itemId}.`);
        return;
      }
    }
    let inv = this.state.inventory;
    for (const ing of rec.ingredients) {
      inv = removeItemFromInventory(inv, ing.itemId, ing.qty)!;
    }
    this.state.inventory = inv;
    b.processing = {
      recipeId: rec.id,
      inputId: rec.ingredients[0].itemId,
      outputId: rec.outputId,
      minutesLeft: rec.processMinutes ?? 30,
      totalMinutes: rec.processMinutes ?? 30,
      ready: false,
    };
    sfx.click();
    this.showToast(`Started ${rec.name}!`);
    this.emitHud();
  }

  public collectWorkshop(buildingId: string) {
    const b = this.state.buildings.find((x) => x.id === buildingId);
    if (!b?.processing?.ready) return;
    const rec = RECIPES.find((r) => r.id === b.processing!.recipeId);
    this.state.inventory = addItemToInventory(this.state.inventory, b.processing.outputId, rec?.outputQty ?? 1, 0);
    b.processing = undefined;
    sfx.harvest();
    this.showToast('Collected artisan item!');
    this.emitHud();
  }

  private addProsperity(amount: number) {
    this.state.prosperity += amount;
    const nextLv = calcManorLevel(this.state.prosperity);
    if (nextLv > this.state.manorLevel) {
      this.state.manorLevel = nextLv;
      sfx.levelUp();
      this.spawnFloat(`Manor Lv.${nextLv}!`, this.state.playerX, this.state.playerY - 40, '#facc15', true);
    }
  }

  private gainSkill(skill: SkillId, amount: number) {
    const res = addSkillXp(this.state.skills[skill], amount);
    this.state.skills[skill] = res.progress;
    if (res.leveledUp) {
      this.state.maxVitality = getMaxVitalityForState(
        this.state.cottageLevel,
        this.state.skills.farming.level,
        this.state.skills.logging.level,
      );
      this.state.maxHp = getMaxHpForState(this.state.skills.combat.level);
      sfx.levelUp();
      this.spawnFloat(`${skill.toUpperCase()} LV.${res.progress.level}!`, this.state.playerX, this.state.playerY - 42, '#4ade80', true);
    }
  }

  private advanceQuest(type: SaveState['quests'][number]['targetType'], amount: number) {
    for (const q of this.state.quests) {
      if (!q.completed && q.targetType === type) {
        q.progress = Math.min(q.goal, q.progress + amount);
        if (q.progress >= q.goal) {
          q.completed = true;
          sfx.levelUp();
          this.showToast(`Quest Ready: ${q.title}! Open Diary to claim.`);
        }
      }
    }
  }

  private showToast(msg: string) {
    this.toastText = msg;
    this.toastTimer = 3.2;
  }

  private getActiveMap(): Tile[][] {
    if (this.state.zone === 'manor') return this.state.manorTiles;
    if (this.state.zone === 'town') return this.townMap;
    if (this.state.zone === 'mine') return this.mineMap;
    return this.caveMap;
  }

  private getFacingTile(): { tx: number; ty: number } {
    const px = Math.floor(this.state.playerX / TILE_SIZE);
    const py = Math.floor(this.state.playerY / TILE_SIZE);
    const dx = this.state.facing === 'right' ? 1 : this.state.facing === 'left' ? -1 : 0;
    const dy = this.state.facing === 'down' ? 1 : this.state.facing === 'up' ? -1 : 0;
    return { tx: px + dx, ty: py + dy };
  }

  private spawnParticles(x: number, y: number, color: string, count = 6, speed = 70, gravity = 140) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd - 35;
      p.size = 2 + Math.random() * 3;
      p.color = color;
      p.alpha = 1;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.34;
      p.gravity = gravity;
    }
  }

  private spawnFloat(text: string, x: number, y: number, color = '#fef08a', big = false) {
    this.floatingTexts.push({
      text,
      x,
      y,
      vy: big ? -32 : -26,
      color,
      life: 0,
      maxLife: big ? 1.5 : 1.0,
      big,
    });
  }

  private spawnDrop(itemId: string, qty: number, quality: QualityTier, x: number, y: number) {
    const angle = Math.random() * Math.PI * 2;
    this.drops.push({
      id: this.dropIdSeq++,
      itemId,
      qty,
      quality,
      x,
      y,
      z: 6,
      vz: 80 + Math.random() * 35,
      vx: Math.cos(angle) * 38,
      vy: Math.sin(angle) * 38,
      life: 25,
    });
  }

  public triggerInteract() {
    if (this.fishing) {
      this.handleFishingPress();
      return;
    }
    if (!this.interactTarget) {
      // Fallback: check facing tile for ripe crop or action
      const ft = this.getFacingTile();
      const t = this.getActiveMap()[ft.ty]?.[ft.tx];
      if (t?.crop?.ready) {
        this.harvestTile(ft.tx, ft.ty);
        return;
      }
      this.useActiveTool();
      return;
    }

    const target = this.interactTarget;
    if (target.kind === 'cottage') {
      this.triggerSleep(false);
    } else if (target.kind === 'tv') {
      this.onHudOpenPanel('tv');
    } else if (target.kind === 'shipping') {
      this.onHudOpenPanel('bag');
    } else if (target.kind === 'board') {
      this.onHudOpenPanel('board');
    } else if (target.kind === 'sauna') {
      this.useSauna();
    } else if (target.kind === 'shop') {
      if (target.id === 'grocery') this.onHudOpenPanel('shop_grocery');
      else if (target.id === 'carpenter') this.onHudOpenPanel('shop_carpenter');
      else if (target.id === 'smithy') this.onHudOpenPanel('shop_smithy');
      else if (target.id === 'ranch') this.onHudOpenPanel('shop_ranch');
      else if (target.id === 'cave_portal') this.travelToZone('cave');
    } else if (target.kind === 'ladder_up') {
      this.travelToZone('manor');
    } else if (target.kind === 'ladder_down') {
      if (this.state.zone === 'mine') {
        this.travelToZone('mine', this.state.mineFloor + 1);
      } else if (this.state.zone === 'cave') {
        if (this.enemies.some((e) => e.state !== 'ko')) {
          sfx.error();
          this.showToast('Defeat all monsters on this floor to unlock the stairs!');
          return;
        }
        this.travelToZone('cave', this.state.caveFloor + 1);
      }
    } else if (target.kind === 'elevator') {
      const next = this.state.mineFloor + 5 <= this.state.maxMineFloor + 5 ? Math.max(1, Math.floor(this.state.mineFloor / 5) * 5 + 5) : 1;
      this.travelToZone('mine', Math.min(25, next));
    } else if (target.kind === 'chest') {
      this.state.coins += 650;
      this.state.inventory = addItemToInventory(this.state.inventory, 'ruby_gem', 1, 2);
      this.state.inventory = addItemToInventory(this.state.inventory, 'dark_essence', 3, 0);
      this.caveMap[9][12].interact = undefined;
      sfx.levelUp();
      this.showToast('Treasure Chest! +650g, Ruby Gem & Dark Essence!');
      this.emitHud();
    } else if (target.kind === 'npc' && target.npcId) {
      this.activeNpcId = target.npcId;
      const nState = this.state.npcs[target.npcId];
      if (nState && !nState.talkedToday) {
        nState.talkedToday = true;
        nState.fondness += 15;
      }
      sfx.click();
      this.onHudOpenPanel('npc');
    } else if (target.kind === 'animal' && target.animalId) {
      this.interactAnimal(target.animalId);
    } else if (target.kind === 'building' && target.buildingId) {
      const b = this.state.buildings.find((x) => x.id === target.buildingId);
      if (!b) return;
      if (b.defId === 'well' || b.defId === 'wishing_fountain') {
        this.state.waterCanLevel = 100;
        sfx.water();
        this.showToast('Watering Can refilled!');
      } else if (b.processing?.ready) {
        this.collectWorkshop(b.id);
      } else if (['melt_workshop', 'tea_workshop', 'dairy_workshop', 'cloth_workshop'].includes(b.defId)) {
        this.activeWorkshopId = b.id;
        this.onHudOpenPanel('workshop');
      }
    }
  }

  private panelCallback: ((panel: string | null) => void) | null = null;
  public setPanelOpener(fn: (panel: string | null) => void) {
    this.panelCallback = fn;
  }
  private onHudOpenPanel(panel: string) {
    this.panelCallback?.(panel);
    this.emitHud();
  }

  private interactAnimal(animalId: string) {
    const a = this.state.animals.find((x) => x.id === animalId);
    if (!a) return;
    if (!a.pettedToday) {
      a.pettedToday = true;
      a.hearts = Math.min(10, a.hearts + 1);
      sfx.heart();
      this.gainSkill('breeding', 14);
      this.spawnFloat('♥', a.x, a.y - 26, '#f472b6', true);
    }
    if (a.productReady) {
      a.productReady = false;
      const productMap: Record<string, string> = {
        chicken: 'egg',
        duck: 'duck_feather',
        cow: 'milk',
        sheep: 'wool',
        pig: 'truffle',
      };
      const prod = productMap[a.kind];
      if (prod) {
        const hasFountain = this.state.buildings.some((b) => b.defId === 'wishing_fountain');
        const qty = hasFountain && Math.random() < 0.1 ? 2 : 1;
        const qual = rollQualityTier(this.state.skills.breeding.level + a.hearts * 2);
        this.state.inventory = addItemToInventory(this.state.inventory, prod, qty, qual);
        sfx.harvest();
        this.showToast(`Collected ${ITEM_DEFS[prod]?.name ?? prod} ×${qty}!`);
      }
    }
    this.emitHud();
  }

  public useActiveTool(explicitTx?: number, explicitTy?: number) {
    if (this.phase !== 'playing' || this.fishing) return;
    const slot = this.state.hotbar[this.state.selectedHotbar];
    const target = explicitTx !== undefined && explicitTy !== undefined ? { tx: explicitTx, ty: explicitTy } : this.getFacingTile();
    const map = this.getActiveMap();

    // Check ripe crop harvest anywhere in front first if not using sword
    if (slot.kind !== 'tool' || slot.id !== 'sword') {
      const checkT = map[target.ty]?.[target.tx];
      if (checkT?.crop?.ready) {
        this.harvestTile(target.tx, target.ty);
        return;
      }
      if (checkT?.debris === 'herb') {
        checkT.debris = null;
        this.state.inventory = addItemToInventory(this.state.inventory, 'wild_herb', 1, rollQualityTier(this.state.skills.pickup.level));
        this.gainSkill('pickup', 18);
        sfx.harvest();
        this.spawnParticles(target.tx * TILE_SIZE + 16, target.ty * TILE_SIZE + 16, '#4ade80', 8);
        this.showToast('Foraged Wild Herb!');
        this.emitHud();
        return;
      }
    }

    if (slot.kind === 'item') {
      const def = ITEM_DEFS[slot.id];
      if (!def) return;
      if (def.category === 'seed' && def.cropId) {
        this.plantSeed(slot.id, def.cropId, target.tx, target.ty);
      } else if (slot.id === 'scale_powder') {
        this.applyFertilizer(target.tx, target.ty);
      } else if (slot.id === 'small_bomb') {
        this.useBomb(target.tx, target.ty);
      } else if (def.vitality || def.hp || slot.id === 'weather_fruit') {
        this.consumeItem(slot.id, slot.quality ?? 0);
      }
      return;
    }

    if (slot.kind !== 'tool') return;
    const tool = slot.id as ToolId;
    const tier = this.state.toolTiers[tool];
    this.swingTimer = 0.18;

    if (tool === 'sword') {
      this.performMeleeSwing();
      return;
    }

    if (tool === 'rod') {
      this.tryCastRod(target.tx, target.ty);
      return;
    }

    const skillKey: SkillId =
      tool === 'hoe' || tool === 'watering_can' ? 'farming' : tool === 'axe' ? 'logging' : 'mining';
    const cost = getEnergyCost(tool, tier, this.state.skills[skillKey].level);
    if (this.state.vitality < cost) {
      sfx.error();
      this.showToast('Low Vitality! Eat food, visit Sauna, or Sleep.');
      return;
    }

    if (tool === 'hoe') {
      const offsets = getToolAoeOffsets('hoe', tier, this.state.facing);
      let tilledAny = false;
      for (const off of offsets) {
        const nx = target.tx + off.dx;
        const ny = target.ty + off.dy;
        const t = map[ny]?.[nx];
        if (!t) continue;
        if (t.debris === 'weed') {
          t.debris = null;
          this.spawnDrop('fiber', 1, 0, nx * TILE_SIZE + 16, ny * TILE_SIZE + 16);
          this.advanceQuest('clear', 1);
          this.gainSkill('pickup', 8);
          tilledAny = true;
        }
        if ((t.ground === 'grass' || t.ground === 'soil') && !t.blocked && !t.debris && !t.tilled && !t.crop) {
          t.tilled = true;
          t.watered = this.state.weather === 'Rainy' || this.state.weather === 'Stormy';
          this.spawnParticles(nx * TILE_SIZE + 16, ny * TILE_SIZE + 16, '#8b5e34', 5);
          this.advanceQuest('till', 1);
          this.gainSkill('farming', 6);
          tilledAny = true;
        }
      }
      if (tilledAny) {
        this.state.vitality -= cost;
        sfx.till();
      }
    } else if (tool === 'watering_can') {
      const checkT = map[target.ty]?.[target.tx];
      if (checkT?.ground === 'water' || this.isNearWater()) {
        this.state.waterCanLevel = 100;
        sfx.water();
        this.showToast('Watering Can refilled!');
        this.emitHud();
        return;
      }
      if (this.state.waterCanLevel <= 0) {
        sfx.error();
        this.showToast('Watering Can empty! Refill at the river or well.');
        return;
      }
      const offsets = getToolAoeOffsets('watering_can', tier, this.state.facing);
      let wateredAny = false;
      for (const off of offsets) {
        const nx = target.tx + off.dx;
        const ny = target.ty + off.dy;
        const t = map[ny]?.[nx];
        if (t && (t.tilled || t.crop)) {
          t.watered = true;
          this.spawnParticles(nx * TILE_SIZE + 16, ny * TILE_SIZE + 16, '#38bdf8', 5, 50, 90);
          wateredAny = true;
        }
      }
      if (wateredAny) {
        this.state.waterCanLevel = Math.max(0, this.state.waterCanLevel - 6);
        this.state.vitality -= cost;
        sfx.water();
      }
    } else if (tool === 'axe') {
      const t = map[target.ty]?.[target.tx];
      if (t && (t.debris === 'tree' || t.debris === 'stump' || t.debris === 'branch' || t.debris === 'weed')) {
        const power = 1 + tier;
        t.debrisHp -= power;
        this.state.vitality -= cost;
        sfx.chop();
        this.trauma = Math.min(1, this.trauma + 0.14);
        this.spawnParticles(target.tx * TILE_SIZE + 16, target.ty * TILE_SIZE + 16, '#92400e', 7);
        if (t.debrisHp <= 0) {
          const kind = t.debris;
          t.debris = null;
          t.blocked = false;
          const dropId = kind === 'weed' ? 'fiber' : 'wood';
          const dropQty = kind === 'tree' ? 4 + Math.floor(this.state.skills.logging.level / 10) : kind === 'stump' ? 3 : 1;
          this.spawnDrop(dropId, dropQty, 0, target.tx * TILE_SIZE + 16, target.ty * TILE_SIZE + 16);
          if (kind === 'tree' && Math.random() < 0.25) {
            this.spawnDrop('mahogany', 1, 0, target.tx * TILE_SIZE + 16, target.ty * TILE_SIZE + 16);
          }
          this.gainSkill('logging', kind === 'tree' ? 22 : 10);
          this.advanceQuest('clear', 1);
        }
      }
    } else if (tool === 'pickaxe') {
      const t = map[target.ty]?.[target.tx];
      if (t?.ore) {
        t.ore.hp -= 1 + tier;
        this.state.vitality -= cost;
        sfx.mine();
        this.trauma = Math.min(1, this.trauma + 0.18);
        this.hitstopTimer = 0.03;
        this.spawnParticles(target.tx * TILE_SIZE + 16, target.ty * TILE_SIZE + 16, '#cbd5e1', 8);
        if (t.ore.hp <= 0) {
          const kind = t.ore.kind;
          t.ore = null;
          t.blocked = false;
          const itemMap: Record<string, string> = {
            rock: 'stone',
            coal: 'coal',
            quartz: 'quartz',
            copper: 'copper_ore',
            silver: 'silver_ore',
            gold: 'gold_ore',
            darkgold: 'darkgold_ore',
            gem: 'ruby_gem',
          };
          const dropId = itemMap[kind] ?? 'stone';
          const qty = kind === 'rock' ? 2 : 2 + (Math.random() < this.state.skills.mining.level * 0.02 ? 1 : 0);
          this.spawnDrop(dropId, qty, rollQualityTier(this.state.skills.mining.level), target.tx * TILE_SIZE + 16, target.ty * TILE_SIZE + 16);
          this.gainSkill('mining', kind === 'rock' ? 10 : 22);
          this.state.stats.oresMined++;
          this.advanceQuest('mine', 1);
        }
      } else if (t && (t.debris === 'stone' || t.debris === 'boulder')) {
        t.debrisHp -= 1 + tier;
        this.state.vitality -= cost;
        sfx.mine();
        this.trauma = Math.min(1, this.trauma + 0.15);
        this.spawnParticles(target.tx * TILE_SIZE + 16, target.ty * TILE_SIZE + 16, '#94a3b8', 7);
        if (t.debrisHp <= 0) {
          const isBoulder = t.debris === 'boulder';
          t.debris = null;
          t.blocked = false;
          this.spawnDrop('stone', isBoulder ? 4 : 2, 0, target.tx * TILE_SIZE + 16, target.ty * TILE_SIZE + 16);
          this.gainSkill('mining', isBoulder ? 18 : 9);
          this.advanceQuest('clear', 1);
        }
      }
    }

    this.emitHud();
  }

  private plantSeed(seedId: string, cropId: string, tx: number, ty: number) {
    const t = this.getActiveMap()[ty]?.[tx];
    if (!t || !t.tilled || t.crop) return;
    if (!canGrowInSeason(cropId, this.state.season)) {
      sfx.error();
      this.showToast(`${CROP_DEFS[cropId]?.name ?? cropId} cannot grow in ${this.state.season}.`);
      return;
    }
    const removed = removeItemFromInventory(this.state.inventory, seedId, 1);
    if (!removed) {
      sfx.error();
      this.showToast('Out of seeds!');
      return;
    }
    this.state.inventory = removed;
    t.crop = {
      cropId,
      daysGrown: 0,
      stage: 0,
      harvestsDone: 0,
      ready: false,
      fertilized: false,
    };
    sfx.plant();
    this.spawnParticles(tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, '#86efac', 5);
    this.emitHud();
  }

  private applyFertilizer(tx: number, ty: number) {
    const t = this.getActiveMap()[ty]?.[tx];
    if (!t?.crop || t.crop.fertilized) return;
    const removed = removeItemFromInventory(this.state.inventory, 'scale_powder', 1);
    if (!removed) return;
    this.state.inventory = removed;
    t.crop.fertilized = true;
    sfx.heart();
    this.spawnParticles(tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, '#38bdf8', 10);
    this.showToast('Scale Powder applied! 2× growth speed.');
    this.emitHud();
  }

  private useBomb(tx: number, ty: number) {
    const removed = removeItemFromInventory(this.state.inventory, 'small_bomb', 1);
    if (!removed) return;
    this.state.inventory = removed;
    sfx.explosion();
    this.trauma = 0.7;
    this.hitstopTimer = 0.06;
    const wx = tx * TILE_SIZE + 16;
    const wy = ty * TILE_SIZE + 16;
    this.spawnParticles(wx, wy, '#f97316', 24, 150, 90);
    this.spawnParticles(wx, wy, '#fef08a', 14, 110, 40);

    const map = this.getActiveMap();
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = map[ty + dy]?.[tx + dx];
        if (t?.ore) {
          const itemMap: Record<string, string> = {
            rock: 'stone', coal: 'coal', quartz: 'quartz', copper: 'copper_ore',
            silver: 'silver_ore', gold: 'gold_ore', darkgold: 'darkgold_ore', gem: 'ruby_gem',
          };
          this.spawnDrop(itemMap[t.ore.kind] ?? 'stone', 2, 0, (tx + dx) * TILE_SIZE + 16, (ty + dy) * TILE_SIZE + 16);
          t.ore = null;
          t.blocked = false;
          this.advanceQuest('mine', 1);
        }
      }
    }
    for (const e of this.enemies) {
      if (e.state !== 'ko' && Math.hypot(e.x - wx, e.y - wy) < 88) {
        this.damageEnemy(e, 55, true);
      }
    }
    this.emitHud();
  }

  private harvestTile(tx: number, ty: number) {
    const t = this.getActiveMap()[ty]?.[tx];
    if (!t?.crop?.ready) return;
    const res = harvestCrop(t.crop);
    t.crop = res.remaining;
    const qual = rollQualityTier(this.state.skills.farming.level);
    const doubleChance = Math.min(0.35, this.state.skills.farming.level * 0.012);
    const qty = Math.random() < doubleChance ? 2 : 1;
    this.state.inventory = addItemToInventory(this.state.inventory, res.harvestedCropId, qty, qual);
    this.state.stats.cropsHarvested += qty;
    this.gainSkill('farming', 22);
    this.advanceQuest('harvest', qty);
    sfx.harvest();
    this.spawnParticles(tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, '#facc15', 10);
    const name = ITEM_DEFS[res.harvestedCropId]?.name ?? res.harvestedCropId;
    this.spawnFloat(`+${qty} ${name}${qual > 0 ? ` (${QUALITY_NAMES[qual]})` : ''}`, tx * TILE_SIZE + 16, ty * TILE_SIZE, '#fef08a');
    this.emitHud();
  }

  private isNearWater(): boolean {
    const map = this.getActiveMap();
    const px = Math.floor(this.state.playerX / TILE_SIZE);
    const py = Math.floor(this.state.playerY / TILE_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (map[py + dy]?.[px + dx]?.ground === 'water') return true;
      }
    }
    return false;
  }

  private tryCastRod(tx: number, ty: number) {
    const map = this.getActiveMap();
    let waterTx = tx;
    let waterTy = ty;
    if (map[ty]?.[tx]?.ground !== 'water') {
      if (!this.isNearWater()) {
        sfx.error();
        this.showToast('Face the river or pond to fish!');
        return;
      }
      const px = Math.floor(this.state.playerX / TILE_SIZE);
      const py = Math.floor(this.state.playerY / TILE_SIZE);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (map[py + dy]?.[px + dx]?.ground === 'water') {
            waterTx = px + dx;
            waterTy = py + dy;
          }
        }
      }
    }

    const usedBait = countItem(this.state.inventory, 'bait') > 0;
    if (usedBait) {
      this.state.inventory = removeItemFromInventory(this.state.inventory, 'bait', 1)!;
    }
    const catchRoll = rollFishCatch(this.state.skills.fishing.level, usedBait);
    const waitTime = Math.max(0.8, (usedBait ? 1.4 : 2.6) - this.state.skills.fishing.level * 0.04);
    this.fishing = {
      active: true,
      phase: 'waiting',
      timer: waitTime,
      bobberX: waterTx * TILE_SIZE + 16,
      bobberY: waterTy * TILE_SIZE + 16,
      progress: 35,
      cursor: 50,
      cursorDir: 1,
      targetStart: 30,
      targetWidth: 28,
      fishId: catchRoll.fishId,
      biteQuality: catchRoll.quality,
    };
    sfx.splash();
    this.showToast(usedBait ? 'Cast line with Bait! Wait for a bite...' : 'Cast line! Wait for a bite...');
    this.emitHud();
  }

  public handleFishingPress() {
    if (!this.fishing) return;
    if (this.fishing.phase === 'waiting') {
      this.fishing = null;
      this.showToast('Reeled in too early.');
      this.emitHud();
      return;
    }
    if (this.fishing.phase === 'bite') {
      this.fishing.phase = 'minigame';
      this.fishing.progress = 38;
      this.fishing.cursor = 20;
      sfx.bite();
      this.emitHud();
      return;
    }
    if (this.fishing.phase === 'minigame') {
      const f = this.fishing;
      const hit = f.cursor >= f.targetStart && f.cursor <= f.targetStart + f.targetWidth;
      if (hit) {
        f.progress = Math.min(100, f.progress + 28);
        f.targetStart = 12 + Math.random() * 58;
        sfx.harvest();
        if (f.progress >= 100) {
          this.state.inventory = addItemToInventory(this.state.inventory, f.fishId, 1, f.biteQuality);
          this.state.stats.fishCaught++;
          this.gainSkill('fishing', 28);
          this.advanceQuest('fish', 1);
          const fishName = ITEM_DEFS[f.fishId]?.name ?? f.fishId;
          this.spawnFloat(`Caught ${fishName}!`, this.state.playerX, this.state.playerY - 36, '#7dd3fc', true);
          this.showToast(`Caught ${fishName} (${QUALITY_NAMES[f.biteQuality]})!`);
          this.fishing = null;
        }
      } else {
        f.progress = Math.max(0, f.progress - 18);
        sfx.error();
        if (f.progress <= 0) {
          this.showToast('The fish got away!');
          this.fishing = null;
        }
      }
      this.emitHud();
    }
  }

  private performMeleeSwing() {
    sfx.swing();
    const atk = getPlayerAttack(this.state.equippedWeaponId, this.state.skills.combat.level);
    const critChance = 0.14 + this.state.skills.combat.level * 0.008;
    const fx = this.state.facing === 'right' ? 1 : this.state.facing === 'left' ? -1 : 0;
    const fy = this.state.facing === 'down' ? 1 : this.state.facing === 'up' ? -1 : 0;
    const hitX = this.state.playerX + fx * 28;
    const hitY = this.state.playerY + fy * 28;

    let hitAny = false;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      if (Math.hypot(e.x - hitX, e.y - hitY) <= e.radius + 32) {
        if (e.state === 'stun_qte') {
          this.triggerQteHit();
          return;
        }
        const res = calculateCombatDamage(atk, e.def, critChance, e.state === 'shielded');
        if (res.reflected > 0) {
          this.damagePlayer(res.reflected);
          sfx.shieldReflect();
          this.spawnFloat(`REFLECT -${res.reflected}`, this.state.playerX, this.state.playerY - 32, '#f87171');
        } else {
          this.damageEnemy(e, res.dmg, res.crit);
        }
        hitAny = true;
      }
    }
    if (hitAny) this.emitHud();
  }

  public triggerQteHit() {
    const boss = this.enemies.find((e) => e.state === 'stun_qte');
    if (!boss) return;
    boss.qteHits++;
    sfx.hit(false);
    this.spawnParticles(boss.x, boss.y - 10, '#facc15', 8);
    if (boss.qteHits >= boss.qteTarget) {
      boss.state = 'stunned';
      boss.stateTimer = 3.0;
      boss.qteHits = 0;
      sfx.stun();
      this.hitstopTimer = 0.07;
      this.trauma = 0.45;
      this.spawnFloat('STUNNED!', boss.x, boss.y - 38, '#facc15', true);
    }
    this.emitHud();
  }

  private damageEnemy(e: EnemyEntity, dmg: number, crit: boolean) {
    e.hp -= dmg;
    e.flashTimer = 0.1;
    const dx = e.x - this.state.playerX;
    const dy = e.y - this.state.playerY;
    const len = Math.max(1, Math.hypot(dx, dy));
    e.vx = (dx / len) * (crit ? 190 : 120);
    e.vy = (dy / len) * (crit ? 190 : 120);
    this.hitstopTimer = crit ? 0.055 : 0.032;
    this.trauma = Math.min(1, this.trauma + (crit ? 0.35 : 0.18));
    sfx.hit(crit);
    this.spawnParticles(e.x, e.y - 8, crit ? '#facc15' : '#f472b6', crit ? 14 : 7);
    this.spawnFloat(crit ? `${dmg}!` : `${dmg}`, e.x, e.y - 24, crit ? '#fde047' : '#fff', crit);

    if (e.hp <= 0 && e.state !== 'ko') {
      e.hp = 0;
      e.state = 'ko';
      e.koTimer = 0.38;
      this.state.stats.monstersDefeated++;
      this.gainSkill('combat', e.archetype === 'boss_slime' ? 120 : 28);
      this.advanceQuest('cave', 1);

      // Divided Fluff Ball split mechanic!
      if (e.canSplit) {
        e.canSplit = false;
        for (let i = 0; i < 2; i++) {
          this.enemies.push({
            ...e,
            id: this.enemyIdSeq++,
            name: 'Mini Fluff',
            x: e.x + (i === 0 ? -18 : 18),
            y: e.y + 8,
            hp: Math.round(e.maxHp * 0.45),
            maxHp: Math.round(e.maxHp * 0.45),
            radius: 10,
            state: 'chase',
            stateTimer: 0.6,
            koTimer: 0,
            canSplit: false,
            lootDropped: false,
          });
        }
      }
      if (!e.lootDropped) {
        e.lootDropped = true;
        this.spawnDrop(e.archetype === 'golem' ? 'carapace' : 'slime_gel', 1, 0, e.x, e.y);
        if (Math.random() < 0.55 || e.archetype === 'boss_slime') {
          this.spawnDrop('dark_essence', e.archetype === 'boss_slime' ? 4 : 1, 0, e.x + 8, e.y);
        }
        if (e.archetype === 'boss_slime') {
          this.spawnDrop('diary_page', 1, 2, e.x - 8, e.y);
          this.state.coins += 500;
          this.showToast('Boss defeated! +500g & stairs unlocked!');
        }
      }
    }
  }

  private damagePlayer(amount: number) {
    if (this.invulnTimer > 0) return;
    this.state.hp = Math.max(0, this.state.hp - amount);
    this.invulnTimer = 0.65;
    this.playerFlashTimer = 0.16;
    this.trauma = Math.min(1, this.trauma + 0.45);
    this.hitstopTimer = 0.045;
    sfx.hurt();
    this.spawnFloat(`-${amount}`, this.state.playerX, this.state.playerY - 34, '#f87171', true);
    if (this.state.hp <= 0) {
      this.dayOverReason = `Overwhelmed on Occult Cave Floor ${this.state.caveFloor}.`;
      this.setPhase('gameover');
    }
  }

  // Main 60Hz loop
  private loop = (ts: number) => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.playerFlashTimer = Math.max(0, this.playerFlashTimer - dt);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updatePlaying(dt);
      }
    } else if (this.phase === 'title') {
      // Gentle scenic camera tour framing the full Manor cottage, garden, lanterns, and river bridge
      this.camX = 485 + Math.sin(this.time * 0.2) * 95;
      this.camY = 278 + Math.cos(this.time * 0.15) * 32;
    }

    this.updateParticles(dt);
    this.updateAmbient(dt);
    this.render();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.22) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updatePlaying(dt: number) {
    // Advance in-game clock (1 game minute per 0.6 real second)
    this.clockAccum += dt;
    if (this.clockAccum >= 0.6) {
      this.clockAccum -= 0.6;
      this.state.minutes += 1;
      for (const b of this.state.buildings) {
        if (b.processing && !b.processing.ready) {
          b.processing.minutesLeft--;
          if (b.processing.minutesLeft <= 0) {
            b.processing.ready = true;
            this.showToast(`${BUILDING_DEFS.find((d) => d.id === b.defId)?.name ?? 'Workshop'} output is ready!`);
          }
        }
      }
      if (this.state.minutes >= PASS_OUT_MINUTES) {
        this.triggerSleep(true);
        return;
      }
    }

    // Lightning flash on stormy days
    if (this.state.weather === 'Stormy' && this.state.zone !== 'mine' && this.state.zone !== 'cave') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= -0.15) {
        this.lightningTimer = 4 + Math.random() * 8;
      }
    }

    // Fishing simulation
    if (this.fishing) {
      if (this.fishing.phase === 'waiting') {
        this.fishing.timer -= dt;
        if (this.fishing.timer <= 0) {
          this.fishing.phase = 'bite';
          this.fishing.timer = 2.0;
          sfx.bite();
          this.spawnFloat('!', this.fishing.bobberX, this.fishing.bobberY - 22, '#facc15', true);
          this.emitHud();
        }
      } else if (this.fishing.phase === 'bite') {
        this.fishing.timer -= dt;
        if (this.fishing.timer <= 0) {
          this.fishing = null;
          this.showToast('Missed the bite!');
        }
      } else if (this.fishing.phase === 'minigame') {
        this.fishing.cursor += this.fishing.cursorDir * dt * 88;
        if (this.fishing.cursor >= 98) {
          this.fishing.cursor = 98;
          this.fishing.cursorDir = -1;
        } else if (this.fishing.cursor <= 2) {
          this.fishing.cursor = 2;
          this.fishing.cursorDir = 1;
        }
      }
      return;
    }

    // Player movement
    let vx = 0;
    let vy = 0;
    if (this.controlMode !== 'click') {
      if (this.keysHeld.has('w') || this.keysHeld.has('arrowup')) vy -= 1;
      if (this.keysHeld.has('s') || this.keysHeld.has('arrowdown')) vy += 1;
      if (this.keysHeld.has('a') || this.keysHeld.has('arrowleft')) vx -= 1;
      if (this.keysHeld.has('d') || this.keysHeld.has('arrowright')) vx += 1;
    }
    if (Math.hypot(this.joystickVec.x, this.joystickVec.y) > 0.12) {
      vx = this.joystickVec.x;
      vy = this.joystickVec.y;
      this.moveTarget = null;
    }
    if (vx === 0 && vy === 0 && this.moveTarget) {
      const dx = this.moveTarget.x - this.state.playerX;
      const dy = this.moveTarget.y - this.state.playerY;
      const d = Math.hypot(dx, dy);
      if (d < 8) {
        this.moveTarget = null;
      } else {
        vx = dx / d;
        vy = dy / d;
      }
    }

    if (vx !== 0 || vy !== 0) {
      const mag = Math.hypot(vx, vy);
      vx /= mag;
      vy /= mag;
      const speed = this.state.ridingHorse && (this.state.zone === 'manor' || this.state.zone === 'town') ? 195 : 132;
      const nextX = this.state.playerX + vx * speed * dt;
      const nextY = this.state.playerY + vy * speed * dt;

      if (!this.collidesWorld(nextX, this.state.playerY)) this.state.playerX = nextX;
      if (!this.collidesWorld(this.state.playerX, nextY)) this.state.playerY = nextY;

      if (Math.abs(vx) > Math.abs(vy)) {
        this.state.facing = vx > 0 ? 'right' : 'left';
      } else {
        this.state.facing = vy > 0 ? 'down' : 'up';
      }
      this.walkPhase += dt * (this.state.ridingHorse ? 14 : 11);
      this.stepSoundTimer -= dt;
      if (this.stepSoundTimer <= 0) {
        this.stepSoundTimer = 0.28;
        sfx.step();
      }
    } else {
      this.walkPhase = 0;
    }

    // Check tile portal walk-in
    const ptx = Math.floor(this.state.playerX / TILE_SIZE);
    const pty = Math.floor(this.state.playerY / TILE_SIZE);
    const standTile = this.getActiveMap()[pty]?.[ptx];
    if (standTile?.portal) {
      const p = standTile.portal;
      this.state.zone = p.to;
      if (p.to === 'mine') {
        this.mineMap = createMineFloorMap(this.state.mineFloor);
      }
      this.state.playerX = p.tx * TILE_SIZE + 16;
      this.state.playerY = p.ty * TILE_SIZE + 16;
      this.camX = this.state.playerX;
      this.camY = this.state.playerY;
      this.moveTarget = null;
      this.showToast(`Entered ${p.label}`);
      this.emitHud();
      return;
    }

    // Smooth camera follow
    const damp = 1 - Math.exp(-8 * dt);
    this.camX += (this.state.playerX - this.camX) * damp;
    this.camY += (this.state.playerY - this.camY) * damp;

    // Update Animals in Manor
    if (this.state.zone === 'manor') {
      this.updateAnimals(dt);
    }

    // Update NPC wandering in Town
    if (this.state.zone === 'town') {
      this.updateNpcs(dt);
    }

    // Update Enemies in Occult Cave
    if (this.state.zone === 'cave') {
      this.updateEnemies(dt);
    }

    // Update Ground Drops
    this.updateDrops(dt);

    // Update Contextual Interact Prompt
    this.computeInteractPrompt();
  }

  private collidesWorld(wx: number, wy: number): boolean {
    const map = this.getActiveMap();
    const h = map.length;
    const w = map[0].length;
    const r = 10;
    const corners = [
      [wx - r, wy - 4],
      [wx + r, wy - 4],
      [wx - r, wy + 7],
      [wx + r, wy + 7],
    ];
    for (const [cx, cy] of corners) {
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) return true;
      if (map[ty][tx].blocked) return true;
    }
    return false;
  }

  private updateAnimals(dt: number) {
    for (const a of this.state.animals) {
      if ((a.kind === 'dog' || a.kind === 'cat') && a.hearts >= 4) {
        // Pet follows player!
        const d = Math.hypot(this.state.playerX - a.x, this.state.playerY - a.y);
        if (d > 48) {
          a.x += ((this.state.playerX - a.x) / d) * 85 * dt;
          a.y += ((this.state.playerY - a.y) / d) * 85 * dt;
        }
        continue;
      }
      a.waitTimer -= dt;
      if (a.waitTimer <= 0) {
        a.waitTimer = 2 + Math.random() * 3.5;
        a.targetX = a.x + (Math.random() - 0.5) * 90;
        a.targetY = a.y + (Math.random() - 0.5) * 70;
      }
      const dx = a.targetX - a.x;
      const dy = a.targetY - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const nx = a.x + (dx / d) * 28 * dt;
        const ny = a.y + (dy / d) * 28 * dt;
        if (!this.collidesWorld(nx, ny)) {
          a.x = nx;
          a.y = ny;
        } else {
          a.targetX = a.x;
          a.targetY = a.y;
        }
      }
    }
  }

  private updateNpcs(dt: number) {
    for (const def of Object.values(NPC_DEFS)) {
      const n = this.state.npcs[def.id];
      if (!n) continue;
      if (Math.random() < dt * 0.18) {
        n.scheduleTargetX = (def.homeTx + (Math.random() - 0.5) * 3) * TILE_SIZE + 16;
        n.scheduleTargetY = (def.homeTy + (Math.random() - 0.5) * 2.5) * TILE_SIZE + 16;
      }
      const dx = n.scheduleTargetX - n.x;
      const dy = n.scheduleTargetY - n.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const nx = n.x + (dx / d) * 24 * dt;
        const ny = n.y + (dy / d) * 24 * dt;
        if (!this.collidesWorld(nx, ny)) {
          n.x = nx;
          n.y = ny;
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    const enraged = this.state.minutes >= 20 * 60;
    const speedMul = enraged ? 1.25 : 1;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.flashTimer = Math.max(0, e.flashTimer - dt);
      e.enraged = enraged;

      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= 0.88;
        e.vy *= 0.88;
        if (e.koTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= 0.85;
      e.vy *= 0.85;

      const dx = this.state.playerX - e.x;
      const dy = this.state.playerY - e.y;
      const dist = Math.hypot(dx, dy);
      e.stateTimer -= dt;
      e.attackCooldown -= dt;

      if (e.state === 'stunned') {
        if (e.stateTimer <= 0) e.state = 'chase';
        continue;
      }

      if (e.state === 'stun_qte') {
        if (e.stateTimer <= 0) {
          // Player failed QTE — boss slams!
          e.state = 'chase';
          e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.08));
          if (dist < e.telegraphRadius + 24) this.damagePlayer(Math.round(e.atk * 1.4));
          this.trauma = 0.6;
          sfx.explosion();
        }
        continue;
      }

      if (e.state === 'shielded') {
        if (e.stateTimer <= 0) e.state = 'chase';
        continue;
      }

      if (e.state === 'windup') {
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.25;
          this.spawnParticles(e.telegraphX, e.telegraphY, '#ef4444', 12, 95);
          if (Math.hypot(this.state.playerX - e.telegraphX, this.state.playerY - e.telegraphY) <= e.telegraphRadius) {
            this.damagePlayer(e.atk);
          }
          sfx.hit(true);
        }
        continue;
      }

      if (e.state === 'attack') {
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.attackCooldown = 1.9;
        }
        continue;
      }

      // Distinct policies per archetype!
      if (e.archetype === 'boss_slime') {
        if (e.attackCooldown <= 0) {
          const r = Math.random();
          if (r < 0.35) {
            e.state = 'stun_qte';
            e.stateTimer = 2.6;
            e.qteHits = 0;
            e.qteTarget = 4;
            sfx.qteAlert();
            this.showToast('Boss charging! Tap/Press SPACE rapidly to STUN!');
          } else if (r < 0.65) {
            e.state = 'shielded';
            e.stateTimer = 2.4;
            this.showToast('Boss raised Spiked Shield! Wait before attacking.');
          } else {
            e.state = 'windup';
            e.stateTimer = 0.78;
            e.telegraphX = this.state.playerX;
            e.telegraphY = this.state.playerY;
            e.telegraphRadius = 70;
            sfx.qteAlert();
          }
          e.attackCooldown = 3.2;
        } else if (dist > 40) {
          e.x += (dx / dist) * e.speed * speedMul * dt;
          e.y += (dy / dist) * e.speed * speedMul * dt;
        }
      } else if (e.archetype === 'golem') {
        // Slow armored Horned Stone: periodically triggers spiked shield & red slam telegraph
        if (e.attackCooldown <= 0 && dist < 85) {
          if (Math.random() < 0.4) {
            e.state = 'shielded';
            e.stateTimer = 2.0;
          } else {
            e.state = 'windup';
            e.stateTimer = 0.72;
            e.telegraphX = e.x;
            e.telegraphY = e.y;
            e.telegraphRadius = 52;
          }
          e.attackCooldown = 2.8;
        } else if (dist > 28) {
          const nx = e.x + (dx / dist) * e.speed * speedMul * dt;
          const ny = e.y + (dy / dist) * e.speed * speedMul * dt;
          if (!this.collidesWorld(nx, ny)) {
            e.x = nx;
            e.y = ny;
          }
        }
      } else if (e.archetype === 'chubby') {
        // Dash charger with windup telegraph
        if (e.attackCooldown <= 0 && dist < 130) {
          e.state = 'windup';
          e.stateTimer = 0.55;
          e.telegraphX = this.state.playerX;
          e.telegraphY = this.state.playerY;
          e.telegraphRadius = 38;
          e.attackCooldown = 2.4;
        } else if (dist > 26) {
          const nx = e.x + (dx / dist) * e.speed * speedMul * dt;
          const ny = e.y + (dy / dist) * e.speed * speedMul * dt;
          if (!this.collidesWorld(nx, ny)) {
            e.x = nx;
            e.y = ny;
          }
        }
      } else {
        // Fluff Ball Slime: bouncy pursuit
        const bounce = 0.65 + Math.abs(Math.sin(this.time * 5 + e.id)) * 0.7;
        if (dist > 18) {
          const nx = e.x + (dx / dist) * e.speed * bounce * speedMul * dt;
          const ny = e.y + (dy / dist) * e.speed * bounce * speedMul * dt;
          if (!this.collidesWorld(nx, ny)) {
            e.x = nx;
            e.y = ny;
          }
        }
        if (dist < e.radius + 14) {
          this.damagePlayer(e.atk);
        }
      }
    }
  }

  private updateDrops(dt: number) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.9;
      d.vy *= 0.9;
      if (d.z > 0 || d.vz > 0) {
        d.z += d.vz * dt;
        d.vz -= 260 * dt;
        if (d.z < 0) {
          d.z = 0;
          d.vz = 0;
        }
      }
      const dist = Math.hypot(this.state.playerX - d.x, this.state.playerY - d.y);
      if (dist < 48) {
        d.x += (this.state.playerX - d.x) * 8 * dt;
        d.y += (this.state.playerY - d.y) * 8 * dt;
      }
      if (dist < 18) {
        this.state.inventory = addItemToInventory(this.state.inventory, d.itemId, d.qty, d.quality);
        sfx.harvest();
        const name = ITEM_DEFS[d.itemId]?.name ?? d.itemId;
        this.spawnFloat(`+${d.qty} ${name}`, d.x, d.y - 16, '#fde68a');
        this.drops.splice(i, 1);
      } else if (d.life <= 0) {
        this.drops.splice(i, 1);
      }
    }
  }

  private computeInteractPrompt() {
    this.interactPrompt = null;
    this.interactTarget = null;
    const map = this.getActiveMap();
    const px = Math.floor(this.state.playerX / TILE_SIZE);
    const py = Math.floor(this.state.playerY / TILE_SIZE);

    // Check nearby NPCs first
    if (this.state.zone === 'town') {
      for (const n of Object.values(this.state.npcs)) {
        if (Math.hypot(n.x - this.state.playerX, n.y - this.state.playerY) < 46) {
          const def = NPC_DEFS[n.id];
          this.interactPrompt = `[E] Talk / Gift ${def?.name ?? n.id}`;
          this.interactTarget = { kind: 'npc', npcId: n.id, label: this.interactPrompt };
          return;
        }
      }
    }

    // Check nearby animals in manor
    if (this.state.zone === 'manor') {
      for (const a of this.state.animals) {
        if (Math.hypot(a.x - this.state.playerX, a.y - this.state.playerY) < 38) {
          this.interactPrompt = `[E] ${a.productReady ? 'Collect / Pet' : 'Pet'} ${a.name}`;
          this.interactTarget = { kind: 'animal', animalId: a.id, label: this.interactPrompt };
          return;
        }
      }
      // Check placed buildings
      for (const b of this.state.buildings) {
        const bx = (b.tx + b.w / 2) * TILE_SIZE;
        const by = (b.ty + b.h / 2) * TILE_SIZE;
        if (Math.hypot(bx - this.state.playerX, by - this.state.playerY) < b.w * 20 + 26) {
          const def = BUILDING_DEFS.find((d) => d.id === b.defId);
          if (def && ['well', 'wishing_fountain', 'melt_workshop', 'tea_workshop', 'dairy_workshop', 'cloth_workshop'].includes(b.defId)) {
            this.interactPrompt = b.processing?.ready ? `[E] Collect ${def.name}` : `[E] Use ${def.name}`;
            this.interactTarget = { kind: 'building', buildingId: b.id, label: this.interactPrompt };
            return;
          }
        }
      }
    }

    // Check surrounding tiles for interactables
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = map[py + dy]?.[px + dx];
        if (t?.interact) {
          this.interactPrompt = `[E] ${t.interact.label}`;
          this.interactTarget = { ...t.interact, tx: px + dx, ty: py + dy };
          return;
        }
      }
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.alpha = 1 - p.life / p.maxLife;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life += dt;
      f.y += f.vy * dt;
      f.vy *= 0.94;
      if (f.life >= f.maxLife) this.floatingTexts.splice(i, 1);
    }
  }

  private updateAmbient(dt: number) {
    for (const a of this.ambient) {
      a.y += a.speed * dt;
      a.x += Math.sin(this.time + a.size) * a.drift * dt;
      if (this.state.weather === 'Rainy' || this.state.weather === 'Stormy') {
        a.x -= 45 * dt;
        a.y += 220 * dt;
      }
      if (a.y > this.viewH + 20) {
        a.y = -20;
        a.x = Math.random() * this.viewW;
      }
      if (a.x < -20) a.x = this.viewW + 10;
      if (a.x > this.viewW + 20) a.x = -10;
    }
  }

  private render() {
    const ctx = this.ctx;
    ctx.fillStyle = this.state.zone === 'cave' ? '#171221' : this.state.zone === 'mine' ? '#1b1817' : '#24331f';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const shakeMag = this.trauma * this.trauma * 10;
    const sx = (Math.random() - 0.5) * 2 * shakeMag;
    const sy = (Math.random() - 0.5) * 2 * shakeMag;

    ctx.save();
    ctx.translate(Math.round(this.viewW / 2 + sx), Math.round(this.viewH / 2 + sy));
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

    const map = this.getActiveMap();
    const mapH = map.length;
    const mapW = map[0].length;
    const minTx = Math.max(0, Math.floor((this.camX - this.viewW / (2 * this.zoom)) / TILE_SIZE) - 1);
    const maxTx = Math.min(mapW - 1, Math.ceil((this.camX + this.viewW / (2 * this.zoom)) / TILE_SIZE) + 1);
    const minTy = Math.max(0, Math.floor((this.camY - this.viewH / (2 * this.zoom)) / TILE_SIZE) - 1);
    const maxTy = Math.min(mapH - 1, Math.ceil((this.camY + this.viewH / (2 * this.zoom)) / TILE_SIZE) + 1);

    // 1. Ground tiles
    for (let y = minTy; y <= maxTy; y++) {
      for (let x = minTx; x <= maxTx; x++) {
        const t = map[y][x];
        drawTile(ctx, t.ground, x, y, x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, this.state.season, this.time, t.tilled, t.watered, this.state.weather);
      }
    }

    // Waterfall rainbow after storm!
    if (this.state.zone === 'manor' && this.state.rainbowActive) {
      ctx.save();
      const colors = ['rgba(239,68,68,0.35)', 'rgba(245,158,11,0.35)', 'rgba(250,204,21,0.35)', 'rgba(34,197,94,0.35)', 'rgba(56,189,248,0.35)', 'rgba(168,85,247,0.35)'];
      colors.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(27.5 * TILE_SIZE, 3.8 * TILE_SIZE, 56 - i * 4, Math.PI, 0);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Cave floor danger telegraphs
    if (this.state.zone === 'cave') {
      for (const e of this.enemies) {
        if (e.state === 'windup') {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.telegraphX, e.telegraphY, e.telegraphRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Hover tile reticle / placement preview
    if (this.phase === 'playing' && this.mouseTile) {
      if (this.placingBuildingId) {
        const def = BUILDING_DEFS.find((b) => b.id === this.placingBuildingId);
        if (def) {
          ctx.fillStyle = 'rgba(74, 222, 128, 0.35)';
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 2;
          ctx.fillRect(this.mouseTile.tx * TILE_SIZE, this.mouseTile.ty * TILE_SIZE, def.w * TILE_SIZE, def.h * TILE_SIZE);
          ctx.strokeRect(this.mouseTile.tx * TILE_SIZE, this.mouseTile.ty * TILE_SIZE, def.w * TILE_SIZE, def.h * TILE_SIZE);
        }
      } else {
        const ft = this.getFacingTile();
        ctx.strokeStyle = 'rgba(255, 240, 175, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ft.tx * TILE_SIZE + 2, ft.ty * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      }
    }

    // Zone portal / interact markers
    for (let y = minTy; y <= maxTy; y++) {
      for (let x = minTx; x <= maxTx; x++) {
        const t = map[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        if (t.interact?.kind === 'ladder_down' || t.interact?.kind === 'ladder_up') {
          ctx.fillStyle = '#5c3a21';
          ctx.fillRect(px + 6, py + 4, 20, 24);
          ctx.fillStyle = t.interact.kind === 'ladder_up' ? '#fde047' : '#38bdf8';
          for (let r = 8; r < 26; r += 6) {
            ctx.fillRect(px + 8, py + r, 16, 2);
          }
        } else if (t.interact?.kind === 'elevator') {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(px + 2, py + 2, 28, 28);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(px + 8, py + 6, 16, 18);
        } else if (t.interact?.kind === 'chest') {
          ctx.fillStyle = '#92400e';
          ctx.fillRect(px + 4, py + 10, 24, 16);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(px + 4, py + 14, 24, 3);
          ctx.fillRect(px + 13, py + 15, 6, 6);
        } else if (t.decorId === 'tv') {
          ctx.fillStyle = '#334155';
          ctx.fillRect(px + 4, py + 6, 24, 20);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(px + 7, py + 9, 18, 12);
        } else if (t.decorId === 'shipping') {
          ctx.fillStyle = '#7c4522';
          ctx.fillRect(px + 3, py + 8, 26, 20);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(px + 10, py + 14, 12, 4);
        } else if (t.decorId === 'board') {
          ctx.fillStyle = '#6b4226';
          ctx.fillRect(px + 2, py + 4, 28, 22);
          ctx.fillStyle = '#f4ebd8';
          ctx.fillRect(px + 6, py + 8, 9, 10);
          ctx.fillRect(px + 17, py + 10, 9, 10);
        } else if (t.decorId === 'lantern') {
          drawPlacedBuilding(ctx, 'lantern', px, py, TILE_SIZE, TILE_SIZE, this.time);
        }
      }
    }

    // 2. Manor fixed Cottage & Town shops
    if (this.state.zone === 'manor') {
      drawCottage(ctx, 10 * TILE_SIZE, 4 * TILE_SIZE, this.state.cottageLevel, this.time);
      for (const b of this.state.buildings) {
        drawPlacedBuilding(
          ctx,
          b.defId,
          b.tx * TILE_SIZE,
          b.ty * TILE_SIZE,
          b.w * TILE_SIZE,
          b.h * TILE_SIZE,
          this.time,
          !!b.processing?.ready,
        );
      }
      // Signposts
      this.drawSign(ctx, 17 * TILE_SIZE, 1.5 * TILE_SIZE, '↑ Town');
      this.drawSign(ctx, 33.8 * TILE_SIZE, 10.7 * TILE_SIZE, '→ Mine / Cave');
    } else if (this.state.zone === 'town') {
      drawTownBuilding(ctx, 6 * TILE_SIZE, 4 * TILE_SIZE, 5 * TILE_SIZE, 3 * TILE_SIZE, 'Grocery Store', '#15803d', '#f5e7cb', '#166534');
      drawTownBuilding(ctx, 14 * TILE_SIZE, 4 * TILE_SIZE, 5 * TILE_SIZE, 3 * TILE_SIZE, 'Carpenter', '#b45309', '#f3dfc1', '#78350f');
      drawTownBuilding(ctx, 22 * TILE_SIZE, 4 * TILE_SIZE, 5 * TILE_SIZE, 3 * TILE_SIZE, 'Smithy', '#475569', '#d6d3d1', '#1e293b');
      drawTownBuilding(ctx, 6 * TILE_SIZE, 15 * TILE_SIZE, 5 * TILE_SIZE, 3 * TILE_SIZE, 'Ranch', '#991b1b', '#f5e1c8', '#7f1d1d');
      drawTownBuilding(ctx, 22 * TILE_SIZE, 15 * TILE_SIZE, 5 * TILE_SIZE, 3 * TILE_SIZE, 'Sauna Club', '#0369a1', '#e0f2fe', '#075985');
      drawPlacedBuilding(ctx, 'wishing_fountain', 16 * TILE_SIZE, 11 * TILE_SIZE, 64, 64, this.time);
      this.drawSign(ctx, 17 * TILE_SIZE, 22.3 * TILE_SIZE, '↓ Manor Farm');
    }

    // 3. Crops, Debris, Ore
    for (let y = minTy; y <= maxTy; y++) {
      for (let x = minTx; x <= maxTx; x++) {
        const t = map[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        if (t.crop) drawCrop(ctx, t.crop, px, py, this.time);
        if (t.debris) drawDebris(ctx, t.debris, px, py, TILE_SIZE, this.state.season, this.time);
        if (t.ore) drawOreNode(ctx, t.ore, px, py, TILE_SIZE);
      }
    }

    // 4. Drops
    for (const d of this.drops) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 3, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      drawItemSprite(ctx, d.itemId, d.x, d.y - d.z, 14);
    }

    // 5. Entities sorted by Y
    const drawables: { y: number; draw: () => void }[] = [];

    // Player
    drawables.push({
      y: this.state.playerY,
      draw: () => {
        if (this.playerFlashTimer > 0 && Math.floor(this.time * 30) % 2 === 0) return;
        drawCharacter(
          ctx,
          this.state.playerX,
          this.state.playerY,
          this.state.facing,
          this.walkPhase,
          this.state.avatar.skinColor,
          this.state.avatar.hairColor,
          this.state.avatar.outfitColor,
          {
            customKey: 'char_player',
            isPlayer: true,
            ridingHorse: this.state.ridingHorse && (this.state.zone === 'manor' || this.state.zone === 'town'),
            swingProgress: this.swingTimer > 0 ? this.swingTimer / 0.18 : 0,
          },
        );
      },
    });

    // Animals
    if (this.state.zone === 'manor') {
      for (const a of this.state.animals) {
        drawables.push({
          y: a.y,
          draw: () => drawAnimal(ctx, a.kind, a.x, a.y, this.time, a.productReady),
        });
      }
    }

    // NPCs
    if (this.state.zone === 'town') {
      for (const def of Object.values(NPC_DEFS)) {
        const n = this.state.npcs[def.id];
        if (!n) continue;
        drawables.push({
          y: n.y,
          draw: () =>
            drawCharacter(ctx, n.x, n.y, n.facing, 0, def.skinColor, def.hairColor, def.outfitColor, {
              customKey: `npc_${def.id}`,
              nameLabel: def.name.split(' ')[0],
            }),
        });
      }
    }

    // Enemies
    if (this.state.zone === 'cave') {
      for (const e of this.enemies) {
        drawables.push({
          y: e.y,
          draw: () => this.drawEnemy(ctx, e),
        });
      }
    }

    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // Fishing line & bobber
    if (this.fishing) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(this.state.playerX, this.state.playerY - 18);
      ctx.lineTo(this.fishing.bobberX, this.fishing.bobberY + Math.sin(this.time * 6) * 2);
      ctx.stroke();
      ctx.fillStyle = this.fishing.phase === 'bite' ? '#facc15' : '#ef4444';
      ctx.beginPath();
      ctx.arc(this.fishing.bobberX, this.fishing.bobberY + Math.sin(this.time * 6) * 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Pooled particles
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 7. Floating text popups
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    for (const f of this.floatingTexts) {
      const alpha = 1 - f.life / f.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(20,12,8,0.8)';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    ctx.restore();

    // 8. Screen-space seasonal ambient particles & day/night lighting tint
    this.renderWeatherAndLighting(ctx);
  }

  private drawSign(ctx: CanvasRenderingContext2D, cx: number, cy: number, text: string) {
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 10;
    ctx.fillStyle = 'rgba(44,30,22,0.82)';
    ctx.fillRect(cx - w / 2, cy - 10, w, 14);
    ctx.strokeStyle = '#c89b6e';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - w / 2, cy - 10, w, 14);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(text, cx, cy);
    ctx.textAlign = 'left';
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity) {
    const bob = Math.abs(Math.sin(this.time * 5 + e.id)) * 3;
    const scale = e.state === 'ko' ? Math.max(0.2, e.koTimer / 0.38) : 1;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4, e.radius * 0.9, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.flashTimer > 0) {
      ctx.fillStyle = '#ffffff';
    } else if (e.archetype === 'boss_slime') {
      ctx.fillStyle = e.enraged ? '#9333ea' : '#7e22ce';
    } else if (e.archetype === 'golem') {
      ctx.fillStyle = '#64748b';
    } else if (e.archetype === 'chubby') {
      ctx.fillStyle = '#f97316';
    } else {
      ctx.fillStyle = e.variant === 'Divided' ? '#38bdf8' : e.variant === 'Magic' ? '#c084fc' : '#4ade80';
    }

    ctx.beginPath();
    ctx.arc(0, -e.radius * 0.6 - bob, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e1b2e';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Eyes
    ctx.fillStyle = e.enraged ? '#ef4444' : '#0f172a';
    ctx.fillRect(-5, -e.radius * 0.8 - bob, 3, 4);
    ctx.fillRect(3, -e.radius * 0.8 - bob, 3, 4);

    // Shielded visual ring
    if (e.state === 'shielded') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, -e.radius * 0.6 - bob, e.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Stunned stars
    if (e.state === 'stunned') {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★ STUN ★', 0, -e.radius * 2 - 4);
    }

    // HP bar
    if (e.state !== 'ko') {
      const bw = e.archetype === 'boss_slime' ? 54 : 28;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(-bw / 2, -e.radius * 1.9 - 6, bw, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-bw / 2 + 1, -e.radius * 1.9 - 5, Math.floor((bw - 2) * (e.hp / e.maxHp)), 3);
    }
    ctx.restore();
  }

  private renderWeatherAndLighting(ctx: CanvasRenderingContext2D) {
    if (this.state.zone === 'manor' || this.state.zone === 'town') {
      // Seasonal tint
      ctx.fillStyle = SEASON_PALETTES[this.state.season].ambientTint;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Evening / night tint after 6 PM
      const hour = (this.state.minutes % 1440) / 60;
      if (hour >= 18 || hour < 5.5) {
        const darkness = hour >= 18 ? Math.min(0.45, (hour - 18) * 0.085) : 0.35;
        ctx.fillStyle = `rgba(18, 22, 48, ${darkness})`;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }

      // Weather particles
      for (const a of this.ambient) {
        if (this.state.weather === 'Rainy' || this.state.weather === 'Stormy') {
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(a.x - 4, a.y + 12);
          ctx.stroke();
        } else if (this.state.weather === 'Snowy') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.size * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else if (this.state.weather === 'Dandelion' || this.state.season === 'Spring') {
          ctx.fillStyle = this.state.weather === 'Dandelion' ? 'rgba(255, 255, 240, 0.75)' : SEASON_PALETTES[this.state.season].blossom;
          ctx.fillRect(a.x, a.y, a.size, a.size * 0.8);
        }
      }

      // Storm lightning flash
      if (this.state.weather === 'Stormy' && this.lightningTimer < 0 && this.lightningTimer > -0.14) {
        ctx.fillStyle = 'rgba(255, 255, 240, 0.38)';
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }
    } else if (this.state.zone === 'cave') {
      // Subtle atmospheric cave vignette
      const grad = ctx.createRadialGradient(this.viewW / 2, this.viewH / 2, this.viewH * 0.25, this.viewW / 2, this.viewH / 2, this.viewW * 0.65);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(18, 10, 28, 0.52)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private emitHud() {
    const zSize = ZONE_SIZES[this.state.zone];
    const qteBoss = this.enemies.find((e) => e.state === 'stun_qte');
    this.onHud({
      phase: this.phase,
      zone: this.state.zone,
      year: this.state.year,
      season: this.state.season,
      day: this.state.day,
      minutes: this.state.minutes,
      weather: this.state.weather,
      tomorrowWeather: this.state.tomorrowWeather,
      rainbowActive: this.state.rainbowActive,
      hp: Math.round(this.state.hp),
      maxHp: this.state.maxHp,
      vitality: Math.round(this.state.vitality),
      maxVitality: this.state.maxVitality,
      waterCanLevel: this.state.waterCanLevel,
      coins: Math.round(this.state.coins),
      diamonds: this.state.diamonds,
      harvestCoins: this.state.harvestCoins,
      manorLevel: this.state.manorLevel,
      prosperity: this.state.prosperity,
      cottageLevel: this.state.cottageLevel,
      selectedHotbar: this.state.selectedHotbar,
      hotbar: this.state.hotbar.map((h) => ({ ...h })),
      toolTiers: { ...this.state.toolTiers },
      inventory: this.state.inventory.map((i) => ({ ...i })),
      shippingCount: this.state.shippingBin.reduce((s, i) => s + i.qty, 0),
      mineFloor: this.state.mineFloor,
      maxMineFloor: this.state.maxMineFloor,
      caveFloor: this.state.caveFloor,
      maxCaveFloor: this.state.maxCaveFloor,
      caveEnemiesLeft: this.enemies.filter((e) => e.state !== 'ko').length,
      caveEnraged: this.state.zone === 'cave' && this.state.minutes >= 20 * 60,
      bossQte: qteBoss
        ? {
            name: qteBoss.name,
            hits: qteBoss.qteHits,
            target: qteBoss.qteTarget,
            timeLeft: Math.max(0, qteBoss.stateTimer),
          }
        : null,
      fishing: this.fishing ? { ...this.fishing } : null,
      interactPrompt: this.interactPrompt,
      muted: sfx.muted,
      showJoystick: this.showJoystick,
      controlMode: this.controlMode,
      hasSave: this.hasSave(),
      hasHorse: this.state.hasHorse,
      ridingHorse: this.state.ridingHorse,
      equippedWeaponId: this.state.equippedWeaponId,
      avatar: { ...this.state.avatar },
      playerNormX: this.state.playerX / (zSize.w * TILE_SIZE),
      playerNormY: this.state.playerY / (zSize.h * TILE_SIZE),
      npcMinimapDots:
        this.state.zone === 'town'
          ? Object.values(this.state.npcs).map((n) => ({
              x: n.x / (zSize.w * TILE_SIZE),
              y: n.y / (zSize.h * TILE_SIZE),
              name: NPC_DEFS[n.id]?.name ?? n.id,
            }))
          : [],
      skills: { ...this.state.skills },
      npcs: { ...this.state.npcs },
      orders: this.state.orders.map((o) => ({ ...o })),
      quests: this.state.quests.map((q) => ({ ...q })),
      animals: this.state.animals.map((a) => ({ ...a })),
      buildings: this.state.buildings.map((b) => ({ ...b })),
      toast: this.toastText,
      sleepSummary: this.sleepSummary,
      stats: { ...this.state.stats },
      activeNpcId: this.activeNpcId,
      activeWorkshopId: this.activeWorkshopId,
      placingBuildingId: this.placingBuildingId,
      dayOverReason: this.dayOverReason,
    });
  }
}
