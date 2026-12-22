import { UI } from '@/shared/config/ui';
import { pressable } from '@/shared/lib/pressable';
import { GROUP_HEAD, GROUP_PAD, keyOf, nodeToken, textWidth } from '../model/layout';
import type { MapShape } from '../model/layout';

interface Props {
  shape: MapShape;
  title: string;
  /** 지금 비추는 것이에요. 올려 둔 것이 없으면 고른 것이에요. */
  lit: string | null;
  picked: string | null;
  onLight: (token: string | null) => void;
  onPick: (token: string) => void;
}

function Switch({ left, middle }: { left: number; middle: number }) {
  return (
    <g className="pm-switch">
      <title>{UI.switch}</title>
      <rect x={left} y={middle - 5} width={17} height={10} rx={5} />
      <circle cx={left + 12} cy={middle} r={3} />
    </g>
  );
}

/** 한 깊이의 맵이에요. 비추는 것과 결합으로 이어진 것만 또렷하게 보여요. */
export function MapSvg({ shape, title, lit, picked, onLight, onPick }: Props) {
  const key = keyOf(lit);
  const above = new Map(shape.nodes.map((node) => [node.card.key, node.above]));
  const touches = (node: string): boolean => node === key || (key !== null && above.get(node)!.includes(key));
  const bondOn = (bond: MapShape['bonds'][number]): boolean =>
    bond.token === lit || touches(bond.from) || touches(bond.to);
  const near = new Set(shape.bonds.filter(bondOn).flatMap((bond) => [bond.from, bond.to]));
  const marks = (token: string, on: boolean): string =>
    `${on ? ' on' : ''}${token === picked ? ' picked' : ''}`;
  const press = (token: string) =>
    pressable(
      (on) => onLight(on ? token : null),
      () => onPick(token),
    );

  return (
    <svg
      className={`pm${lit ? ' pm-focus' : ''}`}
      viewBox={`-8 -8 ${shape.width.toFixed(0)} ${shape.height.toFixed(0)}`}
      style={{ maxWidth: `${shape.width.toFixed(0)}px` }}
      role="img"
      aria-label={title}
    >
      <defs>
        {(['flow', 'data'] as const).map((kind) => (
          <marker
            key={kind}
            id={`pm-arrow-${kind}`}
            viewBox="0 0 8 8"
            refX={7.5}
            refY={4}
            markerWidth={7}
            markerHeight={7}
            orient="auto"
          >
            <path className={`a-${kind}`} d="M0,0.5 L8,4 L0,7.5 z" />
          </marker>
        ))}
      </defs>
      {shape.boxes.map((card) => {
        const token = nodeToken(card.key);
        const head = card.y + GROUP_PAD / 2 + GROUP_HEAD / 2;
        const left = card.x + GROUP_PAD;
        return (
          <g
            key={card.key}
            className={`pm-${card.css}${marks(token, false)}`}
            data-key={card.key}
            {...press(token)}
          >
            <rect x={card.x} y={card.y} width={card.width} height={card.height} rx={16} />
            <text className="pm-label" x={left} y={head}>
              {card.label}
            </text>
            {card.switch && <Switch left={left + textWidth(card.label, 14) + 8} middle={head} />}
          </g>
        );
      })}
      {shape.bonds.map((bond) => (
        <g
          key={bond.token}
          className={`pm-bond b-${bond.kind}${marks(bond.token, bondOn(bond))}`}
          data-bonds={bond.indices.join(',')}
          data-from={bond.from}
          data-to={bond.to}
          {...press(bond.token)}
        >
          <title>{UI.bonds[bond.kind]}</title>
          <path className="pm-hit" d={bond.path} />
          <path className="pm-line" d={bond.path} markerEnd={`url(#pm-arrow-${bond.kind})`} />
          {bond.dot && (
            <circle className={`pm-dot s-${bond.dot.state}`} cx={bond.dot.x} cy={bond.dot.y} r={5} />
          )}
        </g>
      ))}
      {shape.nodes.map(({ card }) => {
        const token = nodeToken(card.key);
        const middle = card.y + card.height / 2;
        const on = touches(card.key) || near.has(card.key);
        return (
          <g
            key={card.key}
            className={`pm-node ${card.css}${marks(token, on)}`}
            data-key={card.key}
            {...press(token)}
          >
            <rect
              x={card.x}
              y={card.y}
              width={card.width}
              height={card.height}
              rx={card.note ? 12 : card.height / 2}
            />
            {card.note ? (
              <>
                <text className="pm-label" x={card.x + 14} y={card.y + 18}>
                  {card.label}
                </text>
                <text className="pm-note" x={card.x + 14} y={card.y + 35}>
                  {card.note}
                </text>
              </>
            ) : (
              <text x={card.x + 13} y={middle}>
                {card.label}
              </text>
            )}
            {card.switch && <Switch left={card.x + card.width - 31} middle={middle} />}
            {card.state && (
              <circle
                className={`s-${card.state}`}
                cx={card.x + 23 + textWidth(card.note, 11.5)}
                cy={card.y + 35}
                r={4}
              >
                <title>{UI.states[card.state]}</title>
              </circle>
            )}
          </g>
        );
      })}
    </svg>
  );
}
