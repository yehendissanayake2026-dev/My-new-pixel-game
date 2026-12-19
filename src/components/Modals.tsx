import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CUSTOM_ASSET_SLOTS, assets } from '../game/assets';
import {
  BUILDING_DEFS,
  COTTAGE_UPGRADES,
  GROCERY_SHOP_IDS,
  ITEM_DEFS,
  MANOR_MILESTONE_CATALOG,
  NPC_DEFS,
  QUALITY_NAMES,
  RANCH_ANIMALS,
  RECIPES,
  SKILL_META,
  TOOL_NAMES,
  TOOL_TIER_NAMES,
  TOOL_UPGRADE_COSTS,
} from '../game/data';
import { countItem, getItemSellPrice, getXpForNextLevel } from '../game/rules';
import {
  ActivePanel,
  HudSnapshot,
  PlayerAvatar,
  QualityTier,
  SkillId,
  ToolId,
  ToolTier,
  ZoneId,
} from '../game/types';
import { ItemSvg, ToolSvg, WeatherSvg } from './Icons';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, wide, children }: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-stone-950/65"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={title}
        className={`hud-parchment rounded-xl w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} max-h-[86vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 bg-[#4a3324] text-amber-50 border-b-2 border-[#2b1d14]">
          <h2 className="font-display text-lg font-bold tracking-wide">{title}</h2>
          <button
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="w-8 h-8 rounded-md bg-stone-900/50 hover:bg-stone-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto custom-scroll flex-1">{children}</div>
      </div>
    </div>
  );
}

interface GameModalsProps {
  hud: HudSnapshot;
  activePanel: ActivePanel;
  onClosePanel: () => void;
  onOpenPanel: (panel: ActivePanel) => void;
  onResume: () => void;
  onSave: () => void;
  onReturnTitle: () => void;
  onNewGame: () => void;
  onToggleJoystick: () => void;
  onSetControlMode: (m: 'both' | 'wasd' | 'click') => void;
  onCloseSleepSummary: () => void;
  onRecoverFaint: () => void;
  onSetAvatar: (a: PlayerAvatar) => void;
  onBuyItem: (itemId: string, qty?: number) => void;
  onSellItem: (itemId: string, q: QualityTier, qty?: number) => void;
  onShipItem: (itemId: string, q: QualityTier) => void;
  onConsumeItem: (itemId: string, q: QualityTier) => void;
  onAssignHotbar: (slot: number, itemId: string) => void;
  onCraft: (recipeId: string) => void;
  onUpgradeTool: (toolId: ToolId) => void;
  onUpgradeCottage: () => void;
  onStartPlaceBuilding: (defId: string) => void;
  onBuyAnimal: (kind: 'chicken' | 'duck' | 'cow' | 'sheep' | 'pig') => void;
  onBuyHorse: () => void;
  onGiftNpc: (npcId: string, itemId: string) => void;
  onFulfillOrder: (orderId: string) => void;
  onClaimQuest: (questId: string) => void;
  onTravel: (zone: ZoneId, floor?: number) => void;
  onStartWorkshop: (buildingId: string, recipeId: string) => void;
  onCollectWorkshop: (buildingId: string) => void;
}

export function GameModals(props: GameModalsProps) {
  const { hud, activePanel, onClosePanel } = props;
  const [bagTab, setBagTab] = useState<'items' | 'craft' | 'cook'>('items');
  const [diaryTab, setDiaryTab] = useState<'quests' | 'orders'>('quests');
  const [carpenterTab, setCarpenterTab] = useState<'cottage' | 'buildings'>('cottage');
  const [, forceRefresh] = useState(0);

  // Sleep Day Summary
  if (hud.phase === 'sleep_summary' && hud.sleepSummary) {
    const s = hud.sleepSummary;
    return (
      <ModalShell title={`End of ${s.seasonFinished} ${s.dayFinished}`} onClose={props.onCloseSleepSummary}>
        <div className="flex flex-col gap-3">
          {s.passedOut && (
            <div className="rounded-lg bg-red-100 border border-red-400 px-3 py-2 text-xs text-red-900 font-semibold">
              Passed out past 3:00 AM! {s.lostItems.length > 0 ? `Lost: ${s.lostItems.join(', ')}` : 'Recovered with less Vitality.'}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 text-sm">
            <StatBox label="Shipping Earned" value={`${s.shippedCoins.toLocaleString()}g`} />
            <StatBox label="Crops Grown" value={`${s.cropsGrown}`} />
            <StatBox label="Auto-Watered" value={`${s.cropsWateredByRain}`} />
            <StatBox label="Animal Products" value={`${s.animalProducts}`} />
          </div>
          <div className="rounded-lg bg-[#e5d7bd] border border-[#b79d76] px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-[#6b5240]">New Morning</div>
              <div className="font-bold text-[#2b1d14]">
                {s.newSeason} {s.newDay}, Year {s.newYear} · {s.newWeather}
              </div>
              {s.rainbowActive && (
                <div className="text-xs font-semibold text-sky-800 mt-0.5">
                  A rainbow appeared over the manor waterfall!
                </div>
              )}
            </div>
            <WeatherSvg weather={s.newWeather} />
          </div>
          <button
            onClick={props.onCloseSleepSummary}
            className="hud-btn-primary w-full py-2.5 rounded-lg font-bold cursor-pointer mt-1"
          >
            Start Next Day
          </button>
        </div>
      </ModalShell>
    );
  }

  // Faint / Game Over
  if (hud.phase === 'gameover') {
    return (
      <ModalShell title="Exhausted in the Cave" onClose={props.onRecoverFaint}>
        <div className="flex flex-col gap-4 text-center">
          <p className="text-sm text-[#4a3324] font-medium">{hud.dayOverReason || 'You fainted during your expedition.'}</p>
          <div className="grid grid-cols-3 gap-2">
            <StatBox label="Cave Floor" value={`F${hud.caveFloor}`} />
            <StatBox label="Slain" value={`${hud.stats.monstersDefeated}`} />
            <StatBox label="Coins" value={`${hud.coins.toLocaleString()}g`} />
          </div>
          <button
            data-start="true"
            onClick={props.onRecoverFaint}
            className="hud-btn-primary w-full py-2.5 rounded-lg font-bold cursor-pointer"
          >
            Return to Manor
          </button>
        </div>
      </ModalShell>
    );
  }

  // Pause Menu
  if (hud.phase === 'paused' && !activePanel) {
    return (
      <ModalShell title="Paused" onClose={props.onResume}>
        <div className="flex flex-col gap-2.5">
          <button onClick={props.onResume} className="hud-btn-primary w-full py-2.5 rounded-lg font-bold cursor-pointer">
            Resume
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={props.onSave} className="hud-btn py-2 rounded-lg text-sm font-semibold cursor-pointer">
              Save Game
            </button>
            <button
              onClick={() => props.onOpenPanel('assets')}
              className="hud-btn py-2 rounded-lg text-sm font-semibold cursor-pointer"
            >
              Custom Assets
            </button>
          </div>
          <div className="rounded-lg bg-[#e5d7bd] p-3 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#2b1d14]">Control Mode</span>
              <div className="flex gap-1">
                {(['both', 'wasd', 'click'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => props.onSetControlMode(m)}
                    className={`px-2 py-1 rounded font-semibold cursor-pointer ${
                      hud.controlMode === m ? 'bg-[#4a3324] text-amber-100' : 'bg-[#f4ebd8] text-[#4a3324]'
                    }`}
                  >
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#2b1d14]">Virtual Joystick</span>
              <button
                onClick={props.onToggleJoystick}
                className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                  hud.showJoystick ? 'bg-emerald-700 text-white' : 'bg-[#f4ebd8] text-[#4a3324]'
                }`}
              >
                {hud.showJoystick ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button onClick={props.onReturnTitle} className="hud-btn py-2 rounded-lg text-sm font-semibold cursor-pointer">
              Title Screen
            </button>
            <button onClick={props.onNewGame} className="hud-btn py-2 rounded-lg text-sm font-semibold cursor-pointer">
              New Game
            </button>
          </div>
        </div>
      </ModalShell>
    );
  }

  if (!activePanel) return null;

  // Avatar Customizer
  if (activePanel === 'customize') {
    const hairs = ['#5b3a29', '#1e1b18', '#b45309', '#eab308', '#db2777', '#38bdf8'];
    const outfits = ['#2563eb', '#16a34a', '#dc2626', '#9333ea', '#d97706', '#0f766e'];
    const skins = ['#f8d8c0', '#f5cfa8', '#dfa980', '#a97149'];
    return (
      <ModalShell title="Customize Farmer" onClose={onClosePanel}>
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-xs font-bold text-[#4a3324]">
            Farmer Name
            <input
              type="text"
              maxLength={14}
              value={hud.avatar.name}
              onChange={(e) => props.onSetAvatar({ ...hud.avatar, name: e.target.value })}
              className="rounded-lg border-2 border-[#8b6546] bg-[#fffaf0] px-3 py-2 text-sm text-[#2b1d14]"
            />
          </label>
          <div className="flex items-center gap-2">
            {(['boy', 'girl'] as const).map((g) => (
              <button
                key={g}
                onClick={() => props.onSetAvatar({ ...hud.avatar, gender: g })}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  hud.avatar.gender === g ? 'bg-[#4a3324] text-amber-100' : 'bg-[#e5d7bd] text-[#4a3324]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
          <ColorPicker
            label="Hair Color"
            colors={hairs}
            value={hud.avatar.hairColor}
            onChange={(c) => props.onSetAvatar({ ...hud.avatar, hairColor: c })}
          />
          <ColorPicker
            label="Starter Outfit"
            colors={outfits}
            value={hud.avatar.outfitColor}
            onChange={(c) => props.onSetAvatar({ ...hud.avatar, outfitColor: c })}
          />
          <ColorPicker
            label="Skin Tone"
            colors={skins}
            value={hud.avatar.skinColor}
            onChange={(c) => props.onSetAvatar({ ...hud.avatar, skinColor: c })}
          />
          <button onClick={onClosePanel} className="hud-btn-primary py-2.5 rounded-lg font-bold cursor-pointer">
            Done
          </button>
        </div>
      </ModalShell>
    );
  }

  // Bag, Crafting & Cooking
  if (activePanel === 'bag') {
    const craftList = RECIPES.filter((r) => r.station === 'craft');
    const cookList = RECIPES.filter((r) => r.station === 'cook');
    return (
      <ModalShell title={`Bag & Crafting (${hud.shippingCount} in Shipping Bin)`} onClose={onClosePanel} wide>
        <div className="flex gap-1.5 mb-4">
          {([
            ['items', 'Inventory'],
            ['craft', 'Crafting'],
            ['cook', 'Cooking'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setBagTab(id)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                bagTab === id ? 'bg-[#4a3324] text-amber-100' : 'bg-[#e5d7bd] text-[#4a3324]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {bagTab === 'items' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {hud.inventory.length === 0 && (
              <div className="text-sm text-[#6b5240] py-6 col-span-2 text-center">Your bag is empty.</div>
            )}
            {hud.inventory.map((slot, idx) => {
              const def = ITEM_DEFS[slot.itemId];
              if (!def) return null;
              const isEquipped = hud.equippedWeaponId === slot.itemId;
              return (
                <div
                  key={`${slot.itemId}_${slot.quality}_${idx}`}
                  className="flex items-center justify-between gap-2 bg-[#fff9ec] border border-[#c8b28d] rounded-lg px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded bg-[#4a3324] flex items-center justify-center shrink-0">
                      <ItemSvg itemId={slot.itemId} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#2b1d14] truncate">
                        {def.name} ×{slot.qty}
                      </div>
                      <div className="text-[11px] text-[#6b5240]">
                        {slot.quality > 0 ? `${QUALITY_NAMES[slot.quality]} · ` : ''}
                        {def.category === 'weapon' ? `ATK ${def.atk}` : `${getItemSellPrice(slot.itemId, slot.quality)}g`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {(def.vitality || def.hp || def.category === 'weapon' || slot.itemId === 'weather_fruit') && (
                      <button
                        onClick={() => props.onConsumeItem(slot.itemId, slot.quality)}
                        className="px-2 py-1 rounded bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                      >
                        {isEquipped ? 'Armed' : def.category === 'weapon' ? 'Equip' : 'Use'}
                      </button>
                    )}
                    {(def.category === 'seed' || slot.itemId === 'scale_powder' || slot.itemId === 'small_bomb' || def.vitality) && (
                      <button
                        onClick={() => props.onAssignHotbar(7, slot.itemId)}
                        className="px-2 py-1 rounded bg-amber-700 text-white text-[10px] font-bold cursor-pointer"
                        title="Assign to Hotbar Slot 8"
                      >
                        Bar 8
                      </button>
                    )}
                    {def.category !== 'weapon' && (
                      <button
                        onClick={() => props.onShipItem(slot.itemId, slot.quality)}
                        className="px-2 py-1 rounded bg-[#4a3324] text-amber-100 text-[10px] font-bold cursor-pointer"
                      >
                        Ship
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {(bagTab === 'craft' || bagTab === 'cook') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(bagTab === 'craft' ? craftList : cookList).map((rec) => {
              const locked = !!rec.unlockCottage && hud.cottageLevel < rec.unlockCottage;
              const canMake =
                !locked &&
                rec.ingredients.every((ing) => countItem(hud.inventory, ing.itemId) >= ing.qty);
              return (
                <div key={rec.id} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded bg-[#4a3324] flex items-center justify-center shrink-0">
                      <ItemSvg itemId={rec.outputId} />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#2b1d14]">{rec.name}</div>
                      <div className="text-[11px] text-[#6b5240]">{rec.description}</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#4a3324]">
                    {rec.ingredients.map((i) => `${ITEM_DEFS[i.itemId]?.name} ${countItem(hud.inventory, i.itemId)}/${i.qty}`).join(' · ')}
                  </div>
                  <button
                    disabled={!canMake}
                    onClick={() => props.onCraft(rec.id)}
                    className="hud-btn-primary py-1.5 rounded text-xs font-bold cursor-pointer"
                  >
                    {locked ? `Requires Cottage Lv.${rec.unlockCottage}` : 'Craft'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </ModalShell>
    );
  }

  // Diary & Daily Orders
  if (activePanel === 'diary' || activePanel === 'board') {
    const showOrders = activePanel === 'board' || diaryTab === 'orders';
    return (
      <ModalShell title="Harvest Town Diary & Orders" onClose={onClosePanel} wide>
        {activePanel === 'diary' && (
          <div className="flex gap-1.5 mb-4">
            <button
              onClick={() => setDiaryTab('quests')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                !showOrders ? 'bg-[#4a3324] text-amber-100' : 'bg-[#e5d7bd] text-[#4a3324]'
              }`}
            >
              Story Quests
            </button>
            <button
              onClick={() => setDiaryTab('orders')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                showOrders ? 'bg-[#4a3324] text-amber-100' : 'bg-[#e5d7bd] text-[#4a3324]'
              }`}
            >
              Daily Orders
            </button>
          </div>
        )}

        {!showOrders ? (
          <div className="flex flex-col gap-2.5">
            {hud.quests.map((q) => (
              <div key={q.id} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#2b1d14]">{q.title}</div>
                  <div className="text-xs text-[#6b5240]">{q.description}</div>
                  <div className="text-[11px] font-mono-num font-semibold text-amber-800 mt-1">
                    Progress: {q.progress}/{q.goal} · Reward: {q.rewardCoins}g + {q.rewardProsperity} Prosperity
                  </div>
                </div>
                <button
                  disabled={!q.completed || q.claimed}
                  onClick={() => props.onClaimQuest(q.id)}
                  className="hud-btn-primary px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  {q.claimed ? 'Claimed' : q.completed ? 'Claim' : 'In Progress'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {hud.orders.map((o) => {
              const npc = NPC_DEFS[o.npcId];
              const item = ITEM_DEFS[o.itemId];
              const have = countItem(hud.inventory, o.itemId);
              return (
                <div key={o.id} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#2b1d14]">
                      {npc?.name}: {item?.name} ×{o.qty}
                    </div>
                    <div className="text-xs font-mono-num text-[#6b5240]">
                      Have: {have}/{o.qty} · Pays {o.rewardCoins}g + {o.rewardFondness} fondness
                    </div>
                  </div>
                  <button
                    disabled={o.completed || have < o.qty}
                    onClick={() => props.onFulfillOrder(o.id)}
                    className="hud-btn-primary px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer"
                  >
                    {o.completed ? 'Done' : 'Deliver'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </ModalShell>
    );
  }

  // Skills & Manor Milestones
  if (activePanel === 'skills') {
    return (
      <ModalShell title={`Skills (Cap Lv.50) · Manor Lv.${hud.manorLevel}`} onClose={onClosePanel} wide>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
          {(Object.keys(SKILL_META) as SkillId[]).map((sid) => {
            const meta = SKILL_META[sid];
            const prog = hud.skills[sid];
            const nextXp = getXpForNextLevel(prog.level);
            const pct = Math.min(100, Math.round((prog.xp / nextXp) * 100));
            return (
              <div key={sid} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#2b1d14]">{meta.name}</span>
                  <span className="font-mono-num text-xs font-bold text-amber-800">Lv.{prog.level}/50</span>
                </div>
                <div className="text-[11px] text-[#6b5240] mb-1.5">{meta.perk}</div>
                <div className="h-2 bg-[#d8c49e] rounded overflow-hidden">
                  <div className="h-full" style={{ width: `${pct}%`, background: meta.color }} />
                </div>
              </div>
            );
          })}
        </div>

        <h3 className="font-display font-bold text-sm text-[#2b1d14] mb-2">Manor Unlock Milestones</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
          {MANOR_MILESTONE_CATALOG.map((m) => (
            <div
              key={m.lv}
              className={`px-3 py-1.5 rounded border ${
                hud.manorLevel >= m.lv
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-950 font-semibold'
                  : 'bg-[#ebe0ca] border-[#c8b28d] text-[#6b5240]'
              }`}
            >
              Lv.{m.lv}: {m.label}
            </div>
          ))}
        </div>
      </ModalShell>
    );
  }

  // Grocery Store
  if (activePanel === 'shop_grocery') {
    return (
      <ModalShell title={`Grocery Store · Coins: ${hud.coins.toLocaleString()}g`} onClose={onClosePanel} wide>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {GROCERY_SHOP_IDS.map((id) => {
            const def = ITEM_DEFS[id];
            if (!def) return null;
            return (
              <div key={id} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded bg-[#4a3324] flex items-center justify-center shrink-0">
                    <ItemSvg itemId={id} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#2b1d14] truncate">{def.name}</div>
                    <div className="text-[11px] text-[#6b5240] truncate">{def.description}</div>
                  </div>
                </div>
                <button
                  onClick={() => props.onBuyItem(id, 1)}
                  className="hud-btn-primary px-3 py-1.5 rounded text-xs font-mono-num font-bold whitespace-nowrap cursor-pointer"
                >
                  {def.buyPrice}g
                </button>
              </div>
            );
          })}
        </div>
        <h3 className="font-display font-bold text-sm text-[#2b1d14] mt-5 mb-2">Quick Sell from Bag</h3>
        <div className="flex flex-wrap gap-2">
          {hud.inventory
            .filter((s) => ITEM_DEFS[s.itemId]?.category !== 'weapon')
            .map((s, i) => (
              <button
                key={`${s.itemId}_${i}`}
                onClick={() => props.onSellItem(s.itemId, s.quality, 1)}
                className="hud-btn px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer"
              >
                Sell {ITEM_DEFS[s.itemId]?.name} ({getItemSellPrice(s.itemId, s.quality)}g)
              </button>
            ))}
        </div>
      </ModalShell>
    );
  }

  // Carpenter's Shop & Build Menu
  if (activePanel === 'shop_carpenter' || activePanel === 'build_menu') {
    const nextCottage = COTTAGE_UPGRADES.find((u) => u.level === hud.cottageLevel + 1);
    const showBuildings = activePanel === 'build_menu' || carpenterTab === 'buildings';
    return (
      <ModalShell title={`Carpenter & Manor Buildings (${hud.coins.toLocaleString()}g)`} onClose={onClosePanel} wide>
        {activePanel === 'shop_carpenter' && (
          <div className="flex gap-1.5 mb-4">
            <button
              onClick={() => setCarpenterTab('cottage')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                !showBuildings ? 'bg-[#4a3324] text-amber-100' : 'bg-[#e5d7bd] text-[#4a3324]'
              }`}
            >
              Cottage Upgrade
            </button>
            <button
              onClick={() => setCarpenterTab('buildings')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                showBuildings ? 'bg-[#4a3324] text-amber-100' : 'bg-[#e5d7bd] text-[#4a3324]'
              }`}
            >
              Workshops & Decor
            </button>
          </div>
        )}

        {!showBuildings ? (
          <div className="flex flex-col gap-3">
            <div className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-4">
              <div className="text-sm font-bold text-[#2b1d14]">
                Current: Lv.{hud.cottageLevel} — {COTTAGE_UPGRADES[hud.cottageLevel - 1]?.name}
              </div>
              {nextCottage ? (
                <>
                  <div className="text-xs text-[#6b5240] mt-1">Next: {nextCottage.name} ({nextCottage.unlocks})</div>
                  <div className="text-xs font-mono-num text-[#4a3324] mt-2">
                    Cost: {nextCottage.coins.toLocaleString()}g ·{' '}
                    {nextCottage.materials.map((m) => `${ITEM_DEFS[m.itemId]?.name} ${countItem(hud.inventory, m.itemId)}/${m.qty}`).join(' · ')}
                  </div>
                  <button
                    onClick={props.onUpgradeCottage}
                    className="hud-btn-primary mt-3 px-5 py-2 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Upgrade to Lv.{nextCottage.level}
                  </button>
                </>
              ) : (
                <div className="text-xs text-emerald-800 font-semibold mt-2">Manor Cottage is fully restored!</div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {BUILDING_DEFS.map((b) => {
              const locked = hud.manorLevel < b.manorLevelReq;
              return (
                <div key={b.id} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#2b1d14]">{b.name}</span>
                    <span className="text-[11px] font-mono-num text-amber-800">+{b.prosperity} Pros.</span>
                  </div>
                  <div className="text-[11px] text-[#6b5240]">{b.description}</div>
                  <div className="text-[11px] font-mono-num text-[#4a3324]">
                    {b.costCoins}g · {b.materials.map((m) => `${ITEM_DEFS[m.itemId]?.name} ${m.qty}`).join(', ')}
                  </div>
                  <button
                    disabled={locked}
                    onClick={() => {
                      onClosePanel();
                      props.onStartPlaceBuilding(b.id);
                    }}
                    className="hud-btn-primary py-1.5 rounded text-xs font-bold cursor-pointer mt-1"
                  >
                    {locked ? `Requires Manor Lv.${b.manorLevelReq}` : 'Build & Place'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </ModalShell>
    );
  }

  // Smithy Tool Upgrades
  if (activePanel === 'shop_smithy') {
    const tools: ToolId[] = ['hoe', 'watering_can', 'axe', 'pickaxe', 'rod', 'sword'];
    return (
      <ModalShell title={`David's Smithy · Coins: ${hud.coins.toLocaleString()}g`} onClose={onClosePanel} wide>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {tools.map((tid) => {
            const tier = hud.toolTiers[tid];
            const nextTier = (tier + 1) as Exclude<ToolTier, 0>;
            const req = tier < 4 ? TOOL_UPGRADE_COSTS[nextTier] : null;
            return (
              <div key={tid} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3 flex flex-col gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded bg-[#4a3324] flex items-center justify-center">
                    <ToolSvg id={tid} tier={tier} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#2b1d14]">{TOOL_NAMES[tid]}</div>
                    <div className="text-[11px] text-[#6b5240]">Current: {TOOL_TIER_NAMES[tier]}</div>
                  </div>
                </div>
                {req ? (
                  <>
                    <div className="text-[11px] font-mono-num text-[#4a3324]">
                      Next ({TOOL_TIER_NAMES[nextTier]}): {req.coins.toLocaleString()}g ·{' '}
                      {req.ingots.map((ing) => `${ITEM_DEFS[ing.itemId]?.name} ${countItem(hud.inventory, ing.itemId)}/${ing.qty}`).join(', ')}
                    </div>
                    <button
                      onClick={() => props.onUpgradeTool(tid)}
                      className="hud-btn-primary py-1.5 rounded text-xs font-bold cursor-pointer"
                    >
                      Upgrade Tool
                    </button>
                  </>
                ) : (
                  <div className="text-xs font-bold text-indigo-800">Max Darkgold Tier!</div>
                )}
              </div>
            );
          })}
        </div>
      </ModalShell>
    );
  }

  // Ranch & Mounts
  if (activePanel === 'shop_ranch') {
    return (
      <ModalShell title={`Ranch & Horse Farm · Coins: ${hud.coins.toLocaleString()}g`} onClose={onClosePanel}>
        <div className="flex flex-col gap-2.5">
          {RANCH_ANIMALS.map((a) => (
            <div key={a.kind} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-[#2b1d14]">{a.name}</div>
                <div className="text-[11px] text-[#6b5240]">
                  Produces {a.product} · Requires {a.buildingReq === 'barn' ? 'Livestock Barn' : 'Poultry House'}
                </div>
              </div>
              <button
                onClick={() => props.onBuyAnimal(a.kind)}
                className="hud-btn-primary px-3.5 py-1.5 rounded text-xs font-mono-num font-bold cursor-pointer"
              >
                {a.cost}g
              </button>
            </div>
          ))}
          <div className="bg-[#fff9ec] border border-amber-500 rounded-lg p-3 flex items-center justify-between gap-2 mt-1">
            <div>
              <div className="text-sm font-bold text-[#2b1d14]">Riding Horse</div>
              <div className="text-[11px] text-[#6b5240]">Fast traversal across Manor & Town. Press H to mount.</div>
            </div>
            <button
              disabled={hud.hasHorse}
              onClick={props.onBuyHorse}
              className="hud-btn-primary px-3.5 py-1.5 rounded text-xs font-mono-num font-bold cursor-pointer"
            >
              {hud.hasHorse ? 'Owned' : '2,200g'}
            </button>
          </div>
        </div>
      </ModalShell>
    );
  }

  // NPC Dialogue & Gifting
  if (activePanel === 'npc' && hud.activeNpcId) {
    const def = NPC_DEFS[hud.activeNpcId];
    const st = hud.npcs[hud.activeNpcId];
    if (!def || !st) return null;
    const hearts = Math.floor(st.fondness / 100);
    const quote = def.dialogues[hud.day % def.dialogues.length];
    return (
      <ModalShell title={`${def.name} · ${def.role}`} onClose={onClosePanel}>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6b5240]">
            <span>
              ♥ {hearts}/{def.maxHearts} Hearts ({st.fondness} pts)
            </span>
            <span>Birthday: {def.birthday.season} {def.birthday.day}</span>
          </div>
          <p className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3.5 text-sm text-[#2b1d14] leading-relaxed">
            "{quote}"
          </p>
          {def.milestoneGift && (
            <div className="text-[11px] text-amber-900 bg-amber-100 rounded px-3 py-1.5 border border-amber-300">
              Milestone: Reach {def.milestoneGift.hearts} hearts to receive the {ITEM_DEFS[def.milestoneGift.itemId]?.name}!
            </div>
          )}
          <div className="text-xs font-bold text-[#4a3324] pt-1">
            {st.giftedToday ? 'Already gifted today.' : 'This is for you... (Give a Gift)'}
          </div>
          {!st.giftedToday && (
            <div className="flex flex-wrap gap-1.5">
              {hud.inventory
                .filter((s) => ITEM_DEFS[s.itemId]?.category !== 'weapon')
                .map((s, i) => (
                  <button
                    key={`${s.itemId}_${i}`}
                    onClick={() => props.onGiftNpc(def.id, s.itemId)}
                    className="hud-btn px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer flex items-center gap-1"
                  >
                    <span>{ITEM_DEFS[s.itemId]?.name}</span>
                  </button>
                ))}
            </div>
          )}
        </div>
      </ModalShell>
    );
  }

  // Workshop Processing
  if (activePanel === 'workshop' && hud.activeWorkshopId) {
    const b = hud.buildings.find((x) => x.id === hud.activeWorkshopId);
    const def = BUILDING_DEFS.find((d) => d.id === b?.defId);
    if (!b || !def) return null;
    const recs = RECIPES.filter((r) => r.workshopId === b.defId);
    return (
      <ModalShell title={def.name} onClose={onClosePanel}>
        {b.processing ? (
          <div className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-4 text-center flex flex-col gap-3">
            <div className="font-bold text-[#2b1d14]">
              {b.processing.ready
                ? `${ITEM_DEFS[b.processing.outputId]?.name} is ready!`
                : `Processing ${ITEM_DEFS[b.processing.outputId]?.name} (${b.processing.minutesLeft}m left)`}
            </div>
            {b.processing.ready && (
              <button
                onClick={() => props.onCollectWorkshop(b.id)}
                className="hud-btn-primary py-2 rounded-lg font-bold cursor-pointer"
              >
                Collect
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {recs.map((rec) => (
              <div key={rec.id} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[#2b1d14]">{rec.name}</div>
                  <div className="text-[11px] text-[#6b5240]">
                    {rec.ingredients.map((i) => `${ITEM_DEFS[i.itemId]?.name} ${countItem(hud.inventory, i.itemId)}/${i.qty}`).join(' · ')}
                  </div>
                </div>
                <button
                  onClick={() => props.onStartWorkshop(b.id, rec.id)}
                  className="hud-btn-primary px-3 py-1.5 rounded text-xs font-bold cursor-pointer"
                >
                  Start
                </button>
              </div>
            ))}
          </div>
        )}
      </ModalShell>
    );
  }

  // Weather TV Forecast
  if (activePanel === 'tv') {
    return (
      <ModalShell title="Farmhouse TV · Weather Forecast" onClose={onClosePanel}>
        <div className="flex items-center gap-4 bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-4">
          <WeatherSvg weather={hud.tomorrowWeather} />
          <div>
            <div className="text-xs font-semibold text-[#6b5240]">Tomorrow's Forecast</div>
            <div className="text-lg font-bold text-[#2b1d14]">{hud.tomorrowWeather}</div>
            <div className="text-xs text-[#4a3324] mt-0.5">
              {hud.tomorrowWeather === 'Stormy'
                ? 'Storms auto-water crops. Watch the waterfall the next Sunny morning for a rainbow!'
                : hud.tomorrowWeather === 'Rainy'
                  ? 'Rain will auto-water all tilled crops tomorrow!'
                  : hud.tomorrowWeather === 'Dandelion'
                    ? 'Floating spring dandelions across the valley.'
                    : 'Clear skies ahead. Great day for farming & fishing!'}
            </div>
          </div>
        </div>
      </ModalShell>
    );
  }

  // World Map / Fast Travel Zones
  if (activePanel === 'zones') {
    const zones: { id: ZoneId; name: string; desc: string; floor?: number }[] = [
      { id: 'manor', name: 'Manor Farm', desc: 'Cottage, crops, animals, workshops & river.' },
      { id: 'town', name: 'Harvest Town', desc: 'Shops, Order Board, Sauna Club & villagers.' },
      { id: 'mine', name: 'Ancient Mine', desc: `Coal, quartz, copper/silver/gold/darkgold (Max F${hud.maxMineFloor}).`, floor: 1 },
      { id: 'cave', name: 'Occult Cave', desc: `Action-RPG dungeon, bosses every 10F (Max F${hud.maxCaveFloor}).`, floor: 1 },
    ];
    return (
      <ModalShell title="World Map & Travel" onClose={onClosePanel}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {zones.map((z) => (
            <button
              key={z.id}
              onClick={() => {
                props.onTravel(z.id, z.floor);
                onClosePanel();
              }}
              className={`text-left p-3.5 rounded-lg border-2 cursor-pointer transition-colors ${
                hud.zone === z.id
                  ? 'bg-amber-100 border-amber-600'
                  : 'bg-[#fff9ec] border-[#c8b28d] hover:border-amber-600'
              }`}
            >
              <div className="text-sm font-bold text-[#2b1d14]">{z.name}</div>
              <div className="text-[11px] text-[#6b5240] mt-0.5">{z.desc}</div>
            </button>
          ))}
        </div>
        {hud.zone === 'mine' && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[1, 5, 10, 15, 20].map((f) => (
              <button
                key={f}
                onClick={() => {
                  props.onTravel('mine', f);
                  onClosePanel();
                }}
                className="hud-btn px-3 py-1.5 rounded text-xs font-mono-num font-bold cursor-pointer"
              >
                Mine F{f}
              </button>
            ))}
          </div>
        )}
        {hud.zone === 'cave' && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[1, 9, 10, 19, 20].map((f) => (
              <button
                key={f}
                onClick={() => {
                  props.onTravel('cave', f);
                  onClosePanel();
                }}
                className="hud-btn px-3 py-1.5 rounded text-xs font-mono-num font-bold cursor-pointer"
              >
                Cave F{f}{f % 10 === 9 ? ' (Boss)' : ''}
              </button>
            ))}
          </div>
        )}
      </ModalShell>
    );
  }

  // Custom Asset Swapper (so the user can drop in their own art anytime!)
  if (activePanel === 'assets') {
    const handleFile = (key: string, file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          assets.setOverride(key, reader.result);
          forceRefresh((n) => n + 1);
        }
      };
      reader.readAsDataURL(file);
    };
    return (
      <ModalShell title="Custom Asset Pack (Replace Any Sprite)" onClose={onClosePanel} wide>
        <p className="text-xs text-[#6b5240] mb-3">
          Upload your own PNG/JPG sprites for any slot below to replace the built-in pixel art live. Changes save automatically in your browser.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CUSTOM_ASSET_SLOTS.map((slot) => {
            const url = assets.getOverrideUrl(slot.key);
            return (
              <div key={slot.key} className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg p-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded bg-[#4a3324] flex items-center justify-center overflow-hidden shrink-0">
                    {url ? (
                      <img src={url} alt={slot.label} className="w-full h-full object-contain pixelated" />
                    ) : (
                      <span className="text-[10px] text-amber-200/70">Default</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#2b1d14] truncate">{slot.label}</div>
                    <div className="text-[10px] text-[#6b5240]">{slot.group} · {slot.hint}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <label className="hud-btn px-2 py-1 rounded text-[10px] font-bold cursor-pointer">
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFile(slot.key, f);
                      }}
                    />
                  </label>
                  {url && (
                    <button
                      onClick={() => {
                        assets.removeOverride(slot.key);
                        forceRefresh((n) => n + 1);
                      }}
                      className="px-2 py-1 rounded bg-red-700 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex justify-end">
          <button
            onClick={() => {
              assets.clearAll();
              forceRefresh((n) => n + 1);
            }}
            className="hud-btn px-4 py-1.5 rounded text-xs font-bold cursor-pointer"
          >
            Reset All to Default Pixel Art
          </button>
        </div>
      </ModalShell>
    );
  }

  return null;
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[#fff9ec] border border-[#c8b28d] rounded-lg px-3 py-2 text-center">
      <div className="text-[10px] font-semibold text-[#6b5240] uppercase tracking-wide">{label}</div>
      <div className="font-mono-num text-base font-bold text-[#2b1d14]">{value}</div>
    </div>
  );
}

function ColorPicker({
  label,
  colors,
  value,
  onChange,
}: {
  label: string;
  colors: string[];
  value: string;
  onChange: (c: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-[#4a3324]">{label}</span>
      <div className="flex gap-2">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            aria-label={`${label} ${c}`}
            className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
              value === c ? 'border-[#2b1d14] scale-110' : 'border-transparent'
            }`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}
