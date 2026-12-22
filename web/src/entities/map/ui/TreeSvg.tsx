import { UI } from '@/shared/config/ui';
import { pressable } from '@/shared/lib/pressable';
import { PILL_HEIGHT } from '../model/layout';
import type { TreeShape } from '../model/layout';

interface Props {
  shape: TreeShape;
  /** 지금 비추는 구성요소예요. 올려 둔 것이 없으면 고른 것이에요. */
  lit: string | null;
  picked: string | null;
  onLight: (id: string | null) => void;
  onPick: (id: string) => void;
}

/** 기능 하나를 열어 구성요소를 가지로 보여 줘요. 비추는 구성요소와 이어진 연결만 또렷하게 보여요. */
export function TreeSvg({ shape, lit, picked, onLight, onPick }: Props) {
  const touching = shape.links.filter((link) => link.from === lit || link.to === lit);
  const near = new Set([lit, ...touching.flatMap((link) => [link.from, link.to])]);
  return (
    <svg
      className={`mm${lit ? ' mm-focus' : ''}`}
      viewBox={`-8 0 ${shape.width.toFixed(0)} ${shape.height.toFixed(0)}`}
      style={{ maxWidth: `${shape.width.toFixed(0)}px` }}
    >
      <g className="mm-links">
        {shape.links.map((link) => (
          <path
            key={link.path}
            className={`mm-link l-${link.kind}${touching.includes(link) ? ' on' : ''}`}
            d={link.path}
          />
        ))}
      </g>
      {shape.branches.map((path) => (
        <path key={path} className="mm-branch" d={path} />
      ))}
      {shape.nodes.map((branch) => {
        // 맨 왼쪽의 기능은 가지의 뿌리일 뿐이라 고를 수 없어요.
        const part = branch.key.startsWith('$') ? null : branch.key;
        const marks = `${part && near.has(part) ? ' on' : ''}${part && part === picked ? ' picked' : ''}`;
        const press =
          part &&
          pressable(
            (on) => onLight(on ? part : null),
            () => onPick(part),
          );
        return (
          <g
            key={branch.key}
            className={`mm-node ${branch.css}${marks}`}
            data-id={part ?? undefined}
            {...press}
          >
            <rect
              x={branch.x}
              y={branch.y - PILL_HEIGHT / 2}
              width={branch.width}
              height={PILL_HEIGHT}
              rx={PILL_HEIGHT / 2}
            />
            <text x={branch.x + 13} y={branch.y}>
              {branch.label}
            </text>
            {branch.state && (
              <circle className={`s-${branch.state}`} cx={branch.x + branch.width - 14} cy={branch.y} r={4}>
                <title>{UI.states[branch.state]}</title>
              </circle>
            )}
          </g>
        );
      })}
    </svg>
  );
}
