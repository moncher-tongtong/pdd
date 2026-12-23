import { Level, LinkLegend, MapSvg } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { useSelection } from '@/features/select-on-map';
import { UI } from '@/shared/config/ui';

const BOND_KINDS = ['flow', 'data'] as const;

/** 맵 한 장과 그 위의 도구예요. 깊이를 바꿔 가며 보고 누른 것을 골라요. */
export function MapBoard({ view }: { view: MapView }) {
  const { depth, shape, picked, lit, light, toggle, changeDepth } = useSelection(view);
  return (
    <>
      <div className="fm-head">
        <div className="fm-depth" id="fm-depth" role="group" aria-label={UI.depth}>
          {Object.values(Level).map((level) => (
            <button
              key={level}
              type="button"
              data-depth={level}
              aria-pressed={level === depth}
              onClick={() => changeDepth(level)}
            >
              {UI.sorts[level]}
            </button>
          ))}
        </div>
        <div className="fm-tools">
          <LinkLegend kinds={BOND_KINDS} />
        </div>
      </div>
      <div id="fm-board">
        <MapSvg shape={shape} title={view.title} lit={lit} picked={picked} onLight={light} onPick={toggle} />
      </div>
    </>
  );
}
