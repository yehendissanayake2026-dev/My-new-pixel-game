import { useEffect, useRef, useState } from 'react';
import { Hud } from './components/Hud';
import { GameModals } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { HarvestEngine } from './game/engine';
import { ActivePanel, HudSnapshot } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HarvestEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new HarvestEngine(canvas, (snap) => {
      setHud(snap);
    });
    engine.setPanelOpener((panel) => {
      setActivePanel(panel as ActivePanel);
    });
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'b') setActivePanel((p) => (p === 'bag' ? null : 'bag'));
      else if (k === 'q') setActivePanel((p) => (p === 'diary' ? null : 'diary'));
      else if (k === 'k') setActivePanel((p) => (p === 'skills' ? null : 'skills'));
      else if (k === 'escape') setActivePanel(null);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const eng = engineRef.current;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1b2219]">
      {/* Isolated 60fps Canvas mount */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        data-testid="game-canvas"
        className="block w-full h-full outline-none pixelated cursor-crosshair"
      />

      {/* Title Screen */}
      {hud?.phase === 'title' && !activePanel && (
        <TitleScreen
          hasSave={hud.hasSave}
          onNewGame={() => eng?.startGame(false)}
          onContinue={() => eng?.startGame(true)}
          onCustomize={() => setActivePanel('customize')}
        />
      )}

      {/* Active HUD */}
      {hud && hud.phase === 'playing' && (
        <Hud
          hud={hud}
          onSelectHotbar={(i) => eng?.selectHotbar(i)}
          onOpenPanel={(panel) => setActivePanel(panel)}
          onToggleMute={() => eng?.toggleMute()}
          onPause={() => eng?.setPhase('paused')}
          onInteract={() => eng?.triggerInteract()}
          onSleep={() => eng?.triggerSleep(false)}
          onFishingPress={() => eng?.handleFishingPress()}
          onQteHit={() => eng?.triggerQteHit()}
          onCancelPlacing={() => eng?.cancelPlacingBuilding()}
          onJoystickChange={(x, y) => eng?.setJoystickVector(x, y)}
          onUseTool={() => eng?.useActiveTool()}
        />
      )}

      {/* All Game Modals & Drawers */}
      {hud && (
        <GameModals
          hud={hud}
          activePanel={activePanel}
          onClosePanel={() => setActivePanel(null)}
          onOpenPanel={(p) => setActivePanel(p)}
          onResume={() => {
            setActivePanel(null);
            eng?.setPhase('playing');
          }}
          onSave={() => eng?.saveGame()}
          onReturnTitle={() => {
            setActivePanel(null);
            eng?.setPhase('title');
          }}
          onNewGame={() => {
            setActivePanel(null);
            eng?.startGame(false);
          }}
          onToggleJoystick={() => eng?.toggleJoystick()}
          onSetControlMode={(m) => eng?.setControlMode(m)}
          onCloseSleepSummary={() => eng?.closeSleepSummary()}
          onRecoverFaint={() => eng?.recoverFromFaint()}
          onSetAvatar={(a) => eng?.setAvatar(a)}
          onBuyItem={(id, qty) => eng?.buyItem(id, qty)}
          onSellItem={(id, q, qty) => eng?.sellItem(id, q, qty)}
          onShipItem={(id, q) => eng?.shipItem(id, q)}
          onConsumeItem={(id, q) => eng?.consumeItem(id, q)}
          onAssignHotbar={(slot, itemId) => eng?.assignHotbarItem(slot, itemId)}
          onCraft={(recId) => eng?.craftRecipe(recId)}
          onUpgradeTool={(tid) => eng?.upgradeTool(tid)}
          onUpgradeCottage={() => eng?.upgradeCottage()}
          onStartPlaceBuilding={(defId) => eng?.startPlacingBuilding(defId)}
          onBuyAnimal={(kind) => eng?.buyAnimal(kind)}
          onBuyHorse={() => eng?.buyHorse()}
          onGiftNpc={(npcId, itemId) => eng?.giftNpc(npcId, itemId)}
          onFulfillOrder={(orderId) => eng?.fulfillOrder(orderId)}
          onClaimQuest={(qId) => eng?.claimQuest(qId)}
          onTravel={(zone, floor) => eng?.travelToZone(zone, floor)}
          onStartWorkshop={(bId, recId) => eng?.startWorkshopRecipe(bId, recId)}
          onCollectWorkshop={(bId) => eng?.collectWorkshop(bId)}
        />
      )}
    </div>
  );
}
