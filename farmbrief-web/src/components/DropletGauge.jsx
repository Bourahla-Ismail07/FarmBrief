import { useId } from 'react';

/**
 * DropletGauge — the one visual signature of FarmBrief.
 *
 * The whole product exists to answer one question: how much water today?
 * This renders that number as a droplet that fills according to irrigation_mm
 * against a practical daily ceiling (~12mm covers the vast majority of the
 * FAO-56 Kc table's daily demand for the crops in scope). Colour + fill are
 * driven by irrigation_status, not just the raw number, so "rain_covers_it"
 * reads as calm blue-green rather than an alarming empty gauge.
 */
const STATUS_COPY = {
  irrigate_now: { label: 'Water today', color: 'var(--color-water)' },
  hold: { label: 'Hold — no water needed', color: 'var(--color-leaf)' },
  rain_covers_it: { label: 'Rain covers it', color: 'var(--color-leaf-light)' },
  error: { label: "Couldn't reach today's data", color: 'var(--color-error)' },
};

export default function DropletGauge({ mm = 0, status = 'hold', size = 96 }) {
  const clipId = useId();
  const ceiling = 12; // mm — practical daily max for the fill visualization
  const fillRatio = status === 'error' ? 0 : Math.max(0.06, Math.min(1, mm / ceiling));
  const copy = STATUS_COPY[status] || STATUS_COPY.hold;

  // Droplet path in a 100x120 box; fill rises from the bottom using a clipped rect.
  const dropletPath = 'M50 6 C74 40 92 66 92 86 A42 42 0 1 1 8 86 C8 66 26 40 50 6 Z';
  const fillHeight = 110 * fillRatio;
  const fillY = 116 - fillHeight;

  return (
    <div className="inline-flex flex-col items-center gap-2" role="img" aria-label={`${copy.label}${status !== 'error' ? `, ${mm}mm` : ''}`}>
      <svg width={size} height={size * 1.2} viewBox="0 0 100 120">
        <defs>
          <clipPath id={clipId}>
            <path d={dropletPath} />
          </clipPath>
        </defs>
        <path d={dropletPath} fill="var(--color-wheat-dim)" stroke="var(--color-soil-light)" strokeWidth="1.5" />
        <g clipPath={`url(#${clipId})`}>
          <rect x="0" y={fillY} width="100" height={fillHeight} fill={copy.color}>
            {status !== 'error' && (
              <animate attributeName="y" from="120" to={fillY} dur="0.6s" fill="freeze" />
            )}
          </rect>
        </g>
        <path d={dropletPath} fill="none" stroke="var(--color-ink)" strokeOpacity="0.15" strokeWidth="1.5" />
      </svg>
      <div className="text-center">
        <p className="font-display font-extrabold text-lg leading-none" style={{ color: copy.color }}>
          {status === 'error' ? '—' : `${mm}mm`}
        </p>
        <p className="text-xs text-[var(--color-ink)]/70 mt-1 max-w-[9rem]">{copy.label}</p>
      </div>
    </div>
  );
}
