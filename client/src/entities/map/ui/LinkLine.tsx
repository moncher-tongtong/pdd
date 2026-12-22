import { pathOf } from '../model/route';
import type { Point } from '../model/route';
import { LINKS } from '../model/spec';
import type { LinkSort } from '../model/spec';

const HEADS = { filled: 'M0,0 L-8,-4 L-8,4 z', open: 'M-7,-4 L0,0 L-7,4' };

/** 종류에 맞는 선과 화살촉이에요. 화살촉은 마지막 구간이 가는 쪽을 봐요. */
export function LinkLine({ points, kind }: { points: Point[]; kind: LinkSort }) {
  const { line, head } = LINKS[kind];
  const [before, end] = points.slice(-2);
  const angle = (Math.atan2(end.y - before.y, end.x - before.x) * 180) / Math.PI;
  return (
    <>
      <path className={`link-line l-${line}`} d={pathOf(points)} />
      <path
        className={`link-head h-${head}`}
        d={HEADS[head]}
        transform={`translate(${end.x},${end.y}) rotate(${angle})`}
      />
    </>
  );
}

/** 선의 종류를 설명하는 범례예요. */
export function LinkLegend({ kinds }: { kinds: readonly LinkSort[] }) {
  return kinds.map((kind) => (
    <span key={kind} className="fm-key">
      <svg viewBox="0 0 34 10">
        <LinkLine
          kind={kind}
          points={[
            { x: 1, y: 5 },
            { x: 33, y: 5 },
          ]}
        />
      </svg>
      {LINKS[kind].label}
    </span>
  ));
}
