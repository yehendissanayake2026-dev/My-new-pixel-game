import { HarvestLogo } from './Icons';

interface TitleScreenProps {
  hasSave: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onCustomize: () => void;
}

export function TitleScreen({ hasSave, onNewGame, onContinue, onCustomize }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between items-center pointer-events-none px-4 py-8 sm:py-12">
      {/* Upper calm negative space framing the live Manor farm pan */}
      <div className="flex flex-col items-center gap-4 mt-1 sm:mt-4 pointer-events-auto">
        <HarvestLogo />

        <div className="flex flex-col sm:flex-row items-center gap-3">
          {hasSave ? (
            <>
              <button
                data-start="true"
                onClick={onContinue}
                className="hud-btn-primary px-9 py-3 rounded-lg text-base font-bold tracking-wide whitespace-nowrap cursor-pointer"
              >
                Continue Manor
              </button>
              <button
                onClick={onNewGame}
                className="hud-btn px-6 py-3 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
              >
                New Game
              </button>
            </>
          ) : (
            <button
              data-start="true"
              onClick={onNewGame}
              className="hud-btn-primary px-10 py-3.5 rounded-lg text-lg font-bold tracking-wide whitespace-nowrap cursor-pointer"
            >
              Start Game
            </button>
          )}
          <button
            onClick={onCustomize}
            className="hud-btn px-5 py-3 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            Customize
          </button>
        </div>
      </div>

      {/* Single flat borderless control-hint line */}
      <p className="text-xs sm:text-sm font-semibold text-amber-50 outline-text tracking-wide text-center px-4 py-1 rounded bg-stone-950/35">
        WASD Move · Click / Space Use Tool · E Interact · 1–8 Hotbar · Esc Pause
      </p>
    </div>
  );
}
