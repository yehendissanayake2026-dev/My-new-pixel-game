import { ITEM_DEFS } from '../game/data';
import { ToolId, Weather } from '../game/types';

export function HarvestLogo() {
  return (
    <svg
      viewBox="0 0 420 128"
      className="w-[340px] sm:w-[420px] h-auto select-none"
      aria-label="Harvest Manor"
    >
      {/* Timber banner ribbon */}
      <path d="M26 28 L394 28 L408 64 L394 100 L26 100 L12 64 Z" fill="#3a2518" stroke="#c89b6e" strokeWidth="4" />
      <path d="M36 36 L384 36 L395 64 L384 92 L36 92 L25 64 Z" fill="#4f3321" stroke="#8b6546" strokeWidth="2" />
      {/* Golden wheat sprigs */}
      <g transform="translate(52,64)">
        <path d="M0 18 L0 -18" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="-6" cy="-10" rx="5" ry="3" fill="#fde047" transform="rotate(-35 -6 -10)" />
        <ellipse cx="6" cy="-10" rx="5" ry="3" fill="#fde047" transform="rotate(35 6 -10)" />
        <ellipse cx="-6" cy="0" rx="5" ry="3" fill="#eab308" transform="rotate(-35 -6 0)" />
        <ellipse cx="6" cy="0" rx="5" ry="3" fill="#eab308" transform="rotate(35 6 0)" />
      </g>
      <g transform="translate(368,64)">
        <path d="M0 18 L0 -18" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="-6" cy="-10" rx="5" ry="3" fill="#fde047" transform="rotate(-35 -6 -10)" />
        <ellipse cx="6" cy="-10" rx="5" ry="3" fill="#fde047" transform="rotate(35 6 -10)" />
        <ellipse cx="-6" cy="0" rx="5" ry="3" fill="#eab308" transform="rotate(-35 -6 0)" />
        <ellipse cx="6" cy="0" rx="5" ry="3" fill="#eab308" transform="rotate(35 6 0)" />
      </g>
      {/* Roof crest */}
      <path d="M180 28 L210 6 L240 28 Z" fill="#b45309" stroke="#facc15" strokeWidth="3" />
      <circle cx="210" cy="20" r="4" fill="#fef08a" />
      {/* Title text */}
      <text
        x="210"
        y="65"
        textAnchor="middle"
        fill="#fef3c7"
        stroke="#23150d"
        strokeWidth="5"
        paintOrder="stroke fill"
        style={{ fontFamily: 'Fraunces, Georgia, serif', fontSize: '38px', fontWeight: 700, letterSpacing: '1px' }}
      >
        Harvest
      </text>
      <text
        x="210"
        y="87"
        textAnchor="middle"
        fill="#fbbf24"
        stroke="#23150d"
        strokeWidth="3.5"
        paintOrder="stroke fill"
        style={{ fontFamily: 'DM Sans, sans-serif', fontSize: '18px', fontWeight: 700, letterSpacing: '6px' }}
      >
        MANOR
      </text>
    </svg>
  );
}

export function ToolSvg({ id, tier = 0 }: { id: ToolId; tier?: number }) {
  const headColors = ['#94a3b8', '#d97706', '#e2e8f0', '#facc15', '#818cf8'];
  const head = headColors[tier] ?? headColors[0];
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
      {id === 'hoe' && (
        <>
          <line x1="6" y1="20" x2="16" y2="6" stroke="#8b5e34" strokeWidth="3" strokeLinecap="round" />
          <path d="M12 4 L20 7 L19 11 L13 8 Z" fill={head} stroke="#23150d" strokeWidth="1.5" />
        </>
      )}
      {id === 'watering_can' && (
        <>
          <path d="M7 10 H16 V19 H7 Z" fill={head === '#94a3b8' ? '#38bdf8' : head} stroke="#23150d" strokeWidth="1.5" />
          <path d="M16 14 L21 10 L22 12 L16 16" fill="#0ea5e9" stroke="#23150d" strokeWidth="1.2" />
          <path d="M9 10 C9 6 14 6 14 10" fill="none" stroke="#23150d" strokeWidth="2" />
        </>
      )}
      {id === 'axe' && (
        <>
          <line x1="6" y1="20" x2="15" y2="7" stroke="#8b5e34" strokeWidth="3" strokeLinecap="round" />
          <path d="M13 4 L20 5 C21 9 19 12 14 12 Z" fill={head} stroke="#23150d" strokeWidth="1.5" />
        </>
      )}
      {id === 'pickaxe' && (
        <>
          <line x1="5" y1="20" x2="16" y2="7" stroke="#8b5e34" strokeWidth="3" strokeLinecap="round" />
          <path d="M9 4 Q16 5 21 12 L18 13 Q14 8 8 7 Z" fill={head} stroke="#23150d" strokeWidth="1.5" />
        </>
      )}
      {id === 'rod' && (
        <>
          <path d="M4 20 L17 4" stroke="#92400e" strokeWidth="3" strokeLinecap="round" />
          <path d="M17 4 Q20 10 18 16" fill="none" stroke="#e2e8f0" strokeWidth="1.3" />
          <circle cx="18" cy="17" r="2.2" fill="#ef4444" stroke="#23150d" strokeWidth="1" />
        </>
      )}
      {id === 'sword' && (
        <>
          <path d="M6 18 L18 5 L20 7 L8 20 Z" fill={head} stroke="#23150d" strokeWidth="1.4" />
          <path d="M5 14 L11 20" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function ItemSvg({ itemId }: { itemId: string }) {
  const def = ITEM_DEFS[itemId];
  const color = def?.color ?? '#fbbf24';
  const icon = def?.icon ?? 'orb';
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
      {icon === 'seed' && (
        <>
          <rect x="6" y="4" width="12" height="16" rx="2" fill="#e5d7bd" stroke="#23150d" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="4" fill={color} stroke="#23150d" strokeWidth="1" />
        </>
      )}
      {icon === 'tea' && (
        <path d="M5 15 C5 8 11 5 19 6 C19 14 14 19 5 15 Z" fill={color} stroke="#23150d" strokeWidth="1.5" />
      )}
      {icon === 'ingot' && (
        <path d="M4 16 L7 8 H17 L20 16 Z" fill={color} stroke="#23150d" strokeWidth="1.5" />
      )}
      {icon === 'fish' && (
        <>
          <ellipse cx="11" cy="12" rx="7" ry="4.5" fill={color} stroke="#23150d" strokeWidth="1.5" />
          <path d="M17 12 L22 8 V16 Z" fill={color} stroke="#23150d" strokeWidth="1.3" />
          <circle cx="8" cy="11" r="1" fill="#1e293b" />
        </>
      )}
      {icon === 'milk' && (
        <>
          <rect x="7" y="7" width="10" height="13" rx="2" fill="#f8fafc" stroke="#23150d" strokeWidth="1.5" />
          <rect x="8.5" y="4" width="7" height="3" fill="#38bdf8" stroke="#23150d" strokeWidth="1.2" />
          <rect x="7" y="12" width="10" height="3" fill="#38bdf8" opacity="0.6" />
        </>
      )}
      {icon === 'gem' && (
        <polygon points="12,3 20,10 12,21 4,10" fill={color} stroke="#23150d" strokeWidth="1.5" />
      )}
      {icon === 'bomb' && (
        <>
          <circle cx="12" cy="14" r="7" fill="#1e293b" stroke="#000" strokeWidth="1.5" />
          <path d="M12 7 L15 4" stroke="#f59e0b" strokeWidth="2" />
          <circle cx="16.5" cy="3.5" r="2" fill="#ef4444" />
        </>
      )}
      {icon === 'potion' && (
        <>
          <circle cx="12" cy="14" r="6" fill={color} stroke="#23150d" strokeWidth="1.5" />
          <rect x="9.5" y="4" width="5" height="5" fill="#e2e8f0" stroke="#23150d" strokeWidth="1.2" />
        </>
      )}
      {icon === 'sword' && (
        <>
          <path d="M6 18 L18 5 L20 7 L8 20 Z" fill={color} stroke="#23150d" strokeWidth="1.5" />
          <path d="M5 14 L11 20" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      {icon === 'wood' && (
        <rect x="4" y="8" width="16" height="8" rx="3" fill={color} stroke="#23150d" strokeWidth="1.5" />
      )}
      {!['seed', 'tea', 'ingot', 'fish', 'milk', 'gem', 'bomb', 'potion', 'sword', 'wood'].includes(icon) && (
        <>
          <circle cx="12" cy="12" r="7" fill={color} stroke="#23150d" strokeWidth="1.5" />
          <circle cx="9.5" cy="9.5" r="2" fill="rgba(255,255,255,0.45)" />
        </>
      )}
    </svg>
  );
}

export function WeatherSvg({ weather }: { weather: Weather }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      {weather === 'Sunny' && (
        <>
          <circle cx="12" cy="12" r="5" fill="#facc15" stroke="#92400e" strokeWidth="1.4" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="12" y1="3" x2="12" y2="5.5" stroke="#facc15" strokeWidth="2" transform={`rotate(${a} 12 12)`} />
          ))}
        </>
      )}
      {(weather === 'Rainy' || weather === 'Stormy') && (
        <>
          <path d="M6 14 H18 A4 4 0 0 0 17 6 A5 5 0 0 0 7 7 A4 4 0 0 0 6 14 Z" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.3" />
          {weather === 'Stormy' ? (
            <polygon points="12,13 9,19 12,19 10,23 16,17 13,17 15,13" fill="#facc15" />
          ) : (
            <>
              <line x1="8" y1="16" x2="7" y2="20" stroke="#38bdf8" strokeWidth="1.8" />
              <line x1="12" y1="16" x2="11" y2="20" stroke="#38bdf8" strokeWidth="1.8" />
              <line x1="16" y1="16" x2="15" y2="20" stroke="#38bdf8" strokeWidth="1.8" />
            </>
          )}
        </>
      )}
      {weather === 'Snowy' && (
        <>
          <circle cx="12" cy="12" r="6" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.3" />
          <text x="12" y="15.5" textAnchor="middle" fontSize="11" fill="#0284c7">*</text>
        </>
      )}
      {weather === 'Dandelion' && (
        <>
          <line x1="6" y1="20" x2="14" y2="9" stroke="#22c55e" strokeWidth="2" />
          <circle cx="15" cy="8" r="5" fill="#fef9c3" stroke="#ca8a04" strokeWidth="1" />
        </>
      )}
    </svg>
  );
}
