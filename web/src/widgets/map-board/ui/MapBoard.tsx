import { LEVELS, MapSvg } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { useSelection } from '@/features/select-on-map';
import { ThemeButton } from '@/features/switch-theme';
import { UI } from '@/shared/config/ui';

const BOND_KINDS = ['flow', 'data'] as const;

function ranAt(seconds: number): string {
  const time = new Date(seconds * 1000);
  const two = (value: number): string => String(value).padStart(2, '0');
  const day = `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`;
  return `${day} ${two(time.getHours())}:${two(time.getMinutes())}`;
}

/** 맵 한 장과 그 위의 도구예요. 깊이를 바꿔 가며 보고 누른 것을 골라요. */
export function MapBoard({ view }: { view: MapView }) {
  const { depth, shape, picked, lit, light, toggle, changeDepth } = useSelection(view);
  return (
    <>
      <header className="fm-head">
        <strong className="fm-title">{view.title}</strong>
        <div className="fm-tools">
          <span className="fm-run">{view.ranAt === undefined ? UI.noRun : UI.ranAt(ranAt(view.ranAt))}</span>
          <ThemeButton />
        </div>
      </header>
      <div className="fm-head">
        <div className="fm-depth" id="fm-depth" role="group" aria-label={UI.depth}>
          {LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              data-depth={level}
              aria-pressed={level === depth}
              onClick={() => changeDepth(level)}
            >
              {UI.levels[level]}
            </button>
          ))}
        </div>
        <div className="fm-tools">
          {BOND_KINDS.map((kind) => (
            <span key={kind} className={`fm-key b-${kind}`}>
              <svg viewBox="0 0 26 8">
                <path className="pm-line" d="M1,4 H25" />
              </svg>
              {UI.bonds[kind]}
            </span>
          ))}
        </div>
      </div>
      <div id="fm-board">
        <MapSvg shape={shape} title={view.title} lit={lit} picked={picked} onLight={light} onPick={toggle} />
      </div>
    </>
  );
}
