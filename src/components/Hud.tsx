import React, { useRef } from 'react';
import {
  Backpack,
  BookOpen,
  Compass,
  Hammer,
  Moon,
  Pause,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ITEM_DEFS, TOOL_TIER_NAMES } from '../game/data';
import { formatClock } from '../game/rules';
import { ActivePanel, HudSnapshot, ToolId } from '../game/types';
import { ItemSvg, ToolSvg, WeatherSvg } from './Icons';

interface HudProps {
  hud: HudSnapshot;
  onSelectHotbar: (i: number) => void;
  onOpenPanel: (panel: ActivePanel) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onInteract: () => void;
  onSleep: () => void;
  onFishingPress: () => void;
  onQteHit: () => void;
  onCancelPlacing: () => void;
  onJoystickChange: (x: number, y: number) => void;
  onUseTool: () => void;
}

export function Hud({
  hud,
  onSelectHotbar,
  onOpenPanel,
  onToggleMute,
  onPause,
  onInteract,
  onSleep,
  onFishingPress,
  onQteHit,
  onCancelPlacing,
  onJoystickChange,
  onUseTool,
}: HudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const vitPct = Math.max(0, Math.min(100, (hud.vitality / hud.maxVitality) * 100));
  const pendingQuests = hud.quests.filter((q) => q.completed && !q.claimed).length;

  const zoneLabels: Record<HudSnapshot['zone'], string> = {
    manor: 'Manor Farm',
    town: 'Harvest Town',
    mine: `Ancient Mine F${hud.mineFloor}`,
    cave: `Occult Cave F${hud.caveFloor}`,
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* Top Perimeter */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: HP, Vitality & Manor Level */}
        <div className="hud-panel rounded-lg px-3 py-2 flex flex-col gap-1.5 min-w-[180px] sm:min-w-[210px] pointer-events-auto">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-200 whitespace-nowrap">Manor Lv.{hud.manorLevel}</span>
            <span className="font-mono-num text-[11px] text-amber-100/80 whitespace-nowrap">
              {hud.prosperity} Pros.
            </span>
          </div>

          {/* HP Bar */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-red-300 w-6">HP</span>
            <div className="flex-1 h-3 bg-stone-950 rounded-sm overflow-hidden border border-stone-700">
              <div
                className="h-full bg-gradient-to-b from-red-400 to-red-600 transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${hpPct / 100})` }}
              />
            </div>
            <span className="font-mono-num text-[10px] text-amber-50 w-12 text-right">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          {/* Vitality Bar */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-emerald-300 w-6">VIT</span>
            <div className="flex-1 h-3 bg-stone-950 rounded-sm overflow-hidden border border-stone-700">
              <div
                className="h-full bg-gradient-to-b from-emerald-400 to-green-600 transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${vitPct / 100})` }}
              />
            </div>
            <span className="font-mono-num text-[10px] text-amber-50 w-12 text-right">
              {hud.vitality}/{hud.maxVitality}
            </span>
          </div>

          {hud.zone === 'cave' && (
            <div className="flex items-center justify-between text-[10px] font-semibold pt-0.5 text-purple-200 border-t border-amber-900/50">
              <span>Foes: {hud.caveEnemiesLeft}</span>
              {hud.caveEnraged && <span className="text-red-300">Night Enraged!</span>}
            </div>
          )}
        </div>

        {/* Top-Right: Clock, Season/Weather, Currencies, Mini-Map & Utilities */}
        <div className="flex items-start gap-2 pointer-events-auto">
          <div className="hud-panel rounded-lg px-3 py-2 flex flex-col gap-1.5 items-end">
            <div className="flex items-center gap-2">
              <WeatherSvg weather={hud.weather} />
              <div className="text-right leading-tight">
                <div className="font-mono-num text-sm font-bold text-amber-100 whitespace-nowrap">
                  {formatClock(hud.minutes)}
                </div>
                <div className="text-[11px] text-amber-200/85 whitespace-nowrap">
                  {hud.season} {hud.day} · Y{hud.year}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono-num border-t border-amber-900/50 pt-1">
              <span className="text-amber-300 font-bold" title="Coins">
                {hud.coins.toLocaleString()}g
              </span>
              <span className="text-sky-300 font-semibold" title="Diamonds">
                ◆{hud.diamonds}
              </span>
              <span className="text-emerald-300 font-semibold hidden sm:inline" title="Harvest Coins">
                ✿{hud.harvestCoins}
              </span>
            </div>
          </div>

          {/* Clickable Mini-Map */}
          <button
            onClick={() => onOpenPanel('zones')}
            title="World Map & Fast Travel"
            aria-label="Open World Map"
            className="hidden sm:flex flex-col hud-panel rounded-lg p-1.5 w-[98px] cursor-pointer hover:border-amber-300 transition-colors"
          >
            <div className="relative w-full h-[58px] rounded bg-[#2d4a26] overflow-hidden border border-amber-900/70">
              {hud.zone === 'manor' && (
                <>
                  <div className="absolute right-0 top-0 bottom-0 w-[18%] bg-sky-600/80" />
                  <div className="absolute left-[26%] top-[14%] w-[18%] h-[16%] bg-amber-700 border border-amber-300/60" />
                  <div className="absolute left-[20%] top-[52%] w-[26%] h-[26%] bg-amber-900/75" />
                </>
              )}
              {hud.zone === 'town' && (
                <>
                  <div className="absolute left-[18%] top-[18%] right-[18%] h-[20%] bg-amber-600/60" />
                  <div className="absolute left-[42%] top-[36%] w-[16%] h-[18%] bg-sky-500/80 rounded-full" />
                  {hud.npcMinimapDots.map((d, i) => (
                    <div
                      key={i}
                      className="absolute w-1.5 h-1.5 rounded-full bg-pink-300"
                      style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%`, transform: 'translate(-50%,-50%)' }}
                    />
                  ))}
                </>
              )}
              {(hud.zone === 'mine' || hud.zone === 'cave') && (
                <div className={`absolute inset-0 ${hud.zone === 'cave' ? 'bg-purple-950' : 'bg-stone-800'}`} />
              )}
              <div
                className="absolute w-2.5 h-2.5 rounded-full bg-amber-300 border border-stone-950"
                style={{
                  left: `${Math.max(6, Math.min(94, hud.playerNormX * 100))}%`,
                  top: `${Math.max(6, Math.min(94, hud.playerNormY * 100))}%`,
                  transform: 'translate(-50%,-50%)',
                }}
              />
            </div>
            <span className="text-[10px] font-semibold text-amber-100 mt-1 truncate w-full text-center">
              {zoneLabels[hud.zone]}
            </span>
          </button>

          {/* Utility Buttons */}
          <div className="flex flex-col gap-1.5">
            <button
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="hud-btn w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-amber-200/70" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause game"
              className="hud-btn w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Overlays (Toast, Building Placement, Fishing, QTE) */}
      <div className="flex flex-col items-center justify-center gap-2 my-auto pointer-events-none">
        {hud.toast && (
          <div className="hud-panel px-4 py-1.5 rounded-md text-xs sm:text-sm font-semibold text-amber-100 max-w-md text-center">
            {hud.toast}
          </div>
        )}

        {hud.placingBuildingId && (
          <div className="hud-panel px-4 py-2 rounded-lg flex items-center gap-3 pointer-events-auto">
            <span className="text-xs font-semibold text-emerald-300">
              Click open farm tile to build
            </span>
            <button
              onClick={onCancelPlacing}
              className="hud-btn px-2.5 py-1 rounded text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {hud.bossQte && (
          <button
            onClick={onQteHit}
            className="hud-btn-primary px-6 py-3 rounded-xl flex flex-col items-center gap-1 pointer-events-auto cursor-pointer animate-bounce"
          >
            <span className="text-sm font-bold">STUN {hud.bossQte.name}!</span>
            <span className="font-mono-num text-xs">
              Press SPACE / Tap ({hud.bossQte.hits}/{hud.bossQte.target}) · {hud.bossQte.timeLeft.toFixed(1)}s
            </span>
          </button>
        )}

        {hud.fishing && (
          <div className="hud-panel rounded-xl px-5 py-3 flex flex-col items-center gap-2 pointer-events-auto min-w-[260px]">
            {hud.fishing.phase === 'waiting' && (
              <span className="text-xs font-semibold text-sky-200">Waiting for a bite...</span>
            )}
            {hud.fishing.phase === 'bite' && (
              <button
                onClick={onFishingPress}
                className="hud-btn-primary px-5 py-2 rounded-lg text-sm font-bold cursor-pointer"
              >
                BITE! Press SPACE / Tap
              </button>
            )}
            {hud.fishing.phase === 'minigame' && (
              <>
                <div className="text-xs font-bold text-sky-200">
                  Reel In! Press SPACE inside the green zone
                </div>
                <div className="relative w-full h-5 bg-stone-950 rounded border border-amber-700 overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-emerald-500/80"
                    style={{
                      left: `${hud.fishing.targetStart}%`,
                      width: `${hud.fishing.targetWidth}%`,
                    }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-2 bg-amber-300 shadow"
                    style={{ left: `${hud.fishing.cursor}%`, transform: 'translateX(-50%)' }}
                  />
                </div>
                <div className="w-full h-2.5 bg-stone-950 rounded overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-transform duration-100 origin-left"
                    style={{ transform: `scaleX(${hud.fishing.progress / 100})` }}
                  />
                </div>
                <button
                  onClick={onFishingPress}
                  className="hud-btn-primary px-6 py-1.5 rounded text-xs font-bold cursor-pointer"
                >
                  Reel!
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom Perimeter: Side Action Tabs + Contextual Prompt + 8-Slot Hotbar */}
      <div className="flex items-end justify-between gap-2">
        {/* Left: Compact Side Icon Triggers OR Virtual Joystick */}
        <div className="flex items-end gap-2 pointer-events-auto">
          {hud.showJoystick && (
            <VirtualJoystick onChange={onJoystickChange} />
          )}
          <div className="flex sm:flex-col gap-1.5">
            <SideIconButton label="Bag & Craft" onClick={() => onOpenPanel('bag')}>
              <Backpack className="w-4 h-4" />
            </SideIconButton>
            <SideIconButton label="Build" onClick={() => onOpenPanel('build_menu')}>
              <Hammer className="w-4 h-4" />
            </SideIconButton>
            <SideIconButton label="World Map" onClick={() => onOpenPanel('zones')}>
              <Compass className="w-4 h-4" />
            </SideIconButton>
          </div>
        </div>

        {/* Center: Contextual Interact Prompt + 8-Slot Hotbar */}
        <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
          {hud.interactPrompt && (
            <button
              onClick={onInteract}
              className="hud-btn-primary px-4 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {hud.interactPrompt}
            </button>
          )}

          <div className="hud-panel rounded-xl p-1.5 flex items-center gap-1">
            {hud.hotbar.map((slot, idx) => {
              const selected = idx === hud.selectedHotbar;
              const isTool = slot.kind === 'tool';
              const toolTier = isTool ? hud.toolTiers[slot.id as ToolId] : 0;
              const itemQty =
                slot.kind === 'item'
                  ? hud.inventory.filter((s) => s.itemId === slot.id).reduce((sum, s) => sum + s.qty, 0)
                  : 0;
              const label = isTool
                ? `${TOOL_TIER_NAMES[toolTier]} ${slot.id.replace('_', ' ')}`
                : ITEM_DEFS[slot.id]?.name ?? slot.id;
              return (
                <button
                  key={idx}
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectHotbar(idx);
                  }}
                  title={label}
                  aria-label={`Slot ${idx + 1}: ${label}`}
                  className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center border-2 transition-transform cursor-pointer ${
                    selected
                      ? 'bg-amber-800/90 border-amber-300 -translate-y-0.5'
                      : 'bg-stone-900/80 border-stone-700 hover:border-amber-600'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-amber-200/70">
                    {idx + 1}
                  </span>
                  {isTool ? (
                    <>
                      <ToolSvg id={slot.id as ToolId} tier={toolTier} />
                      {slot.id === 'watering_can' && (
                        <span className="absolute bottom-0.5 right-0.5 left-0.5 h-1 bg-stone-950 rounded-full overflow-hidden">
                          <span
                            className="block h-full bg-sky-400"
                            style={{ width: `${hud.waterCanLevel}%` }}
                          />
                        </span>
                      )}
                    </>
                  ) : slot.kind === 'item' ? (
                    <>
                      <ItemSvg itemId={slot.id} />
                      <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-amber-100 outline-text">
                        {itemQty}
                      </span>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Diary, Skills, Sleep & Touch Action */}
        <div className="flex sm:flex-col items-end gap-1.5 pointer-events-auto">
          {hud.showJoystick && (
            <button
              onClick={onUseTool}
              className="hud-btn-primary w-12 h-12 rounded-full text-xs font-bold cursor-pointer"
            >
              USE
            </button>
          )}
          <SideIconButton
            label="Diary & Orders"
            badge={pendingQuests > 0 ? pendingQuests : undefined}
            onClick={() => onOpenPanel('diary')}
          >
            <BookOpen className="w-4 h-4" />
          </SideIconButton>
          <SideIconButton label="Skills & Manor" onClick={() => onOpenPanel('skills')}>
            <Sparkles className="w-4 h-4" />
          </SideIconButton>
          <SideIconButton label="Sleep (Next Day)" onClick={onSleep}>
            <Moon className="w-4 h-4" />
          </SideIconButton>
        </div>
      </div>
    </div>
  );
}

function SideIconButton({
  label,
  badge,
  onClick,
  children,
}: {
  label: string;
  badge?: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      tabIndex={-1}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      title={label}
      aria-label={label}
      className="relative hud-btn w-10 h-10 rounded-lg flex items-center justify-center cursor-pointer"
    >
      {children}
      {badge !== undefined && (
        <span className="absolute -top-1 -right-1 bg-amber-400 text-stone-950 text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );
}

function VirtualJoystick({ onChange }: { onChange: (x: number, y: number) => void }) {
  const padRef = useRef<HTMLDivElement>(null);

  const handleMove = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 12;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0 ? (dx / dist) * (clamped / maxR) : 0;
    const ny = dist > 0 ? (dy / dist) * (clamped / maxR) : 0;
    onChange(nx, ny);
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        handleMove(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1) handleMove(e.clientX, e.clientY);
      }}
      onPointerUp={() => onChange(0, 0)}
      onPointerCancel={() => onChange(0, 0)}
      className="w-24 h-24 rounded-full bg-stone-900/55 border-2 border-amber-300/60 flex items-center justify-center touch-none cursor-grab"
      aria-label="Virtual movement joystick"
    >
      <div className="w-9 h-9 rounded-full bg-amber-300/80 border-2 border-amber-900" />
    </div>
  );
}
