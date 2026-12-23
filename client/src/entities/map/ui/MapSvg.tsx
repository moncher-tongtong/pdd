import { UI } from '@/shared/config/ui';
import { pressable } from '@/shared/lib/pressable';
import { bondToken, keyOf, nodeToken } from '../model/lookup';
import { LINKS } from '../model/spec';
import type { BondLine, MapShape } from '../model/types';
import { Canvas } from './Canvas';
import { LinkLine } from './LinkLine';
import { NodeCard, Switch } from './NodeCard';
import { StateIcon } from './StateIcon';

interface Props {
  shape: MapShape;
  title: string;
  /** 지금 비추는 것이에요. 올려 둔 것이 없으면 고른 것이에요. */
  lit: string | null;
  picked: string | null;
  onLight: (token: string | null) => void;
  onPick: (token: string) => void;
}

function Tag({ kind, state, tag }: BondLine) {
  if (!tag) return null;
  const [center, middle] = [tag.x + tag.width / 2, tag.y + tag.height / 2];
  return (
    <g className="link-tag">
      <rect {...tag} />
      <text x={center - (state ? 7 : 0)} y={middle}>
        {LINKS[kind].label}
      </text>
      {state && <StateIcon state={state} x={tag.x + tag.width - 15} y={middle - 6} />}
    </g>
  );
}

/** 한 깊이의 맵이에요. 비추는 것과 결합으로 이어진 것만 또렷하게 보여요. */
export function MapSvg({ shape, title, lit, picked, onLight, onPick }: Props) {
  const key = keyOf(lit);
  const above = new Map(shape.nodes.map((node) => [node.card.key, node.above]));
  const touches = (node: string): boolean => node === key || (key !== null && above.get(node)!.includes(key));
  const bondOn = (bond: BondLine): boolean =>
    bondToken(bond) === lit || touches(bond.from) || touches(bond.to);
  const near = new Set(shape.bonds.filter(bondOn).flatMap((bond) => [bond.from, bond.to]));
  const marks = (token: string, on: boolean): string =>
    `${on ? ' on' : ''}${token === picked ? ' picked' : ''}`;
  const press = (token: string) =>
    pressable(
      (on) => onLight(on ? token : null),
      () => onPick(token),
    );

  return (
    <Canvas bounds={shape.bounds} className={`pm${lit ? ' pm-focus' : ''}`} role="img" aria-label={title}>
      {shape.boxes.map(({ card, head }) => {
        const token = nodeToken(card.key);
        const middle = head.y + head.height / 2;
        return (
          <g key={card.key} className={`pm-box${marks(token, false)}`} data-key={card.key} {...press(token)}>
            <rect x={card.x} y={card.y} width={card.width} height={card.height} rx={8} />
            <text x={head.x} y={middle}>
              <tspan className="node-sort">{card.sort}</tspan>
              <tspan className="node-label" dx={8}>
                {card.label}
              </tspan>
            </text>
            {card.switch && <Switch left={head.x + head.width - 17} middle={middle} />}
          </g>
        );
      })}
      {shape.bonds.map((bond) => (
        <g
          key={bondToken(bond)}
          className={`pm-bond${marks(bondToken(bond), bondOn(bond))}`}
          data-bonds={bond.indices.join(',')}
          data-from={bond.from}
          data-to={bond.to}
          {...press(bondToken(bond))}
        >
          <title>
            {LINKS[bond.kind].label}
            {bond.state && ` · ${UI.states[bond.state]}`}
          </title>
          <polyline className="pm-hit" points={bond.points.map(({ x, y }) => `${x},${y}`).join(' ')} />
          <LinkLine points={bond.points} kind={bond.kind} />
          <Tag {...bond} />
        </g>
      ))}
      {shape.nodes.map(({ card }) => {
        const token = nodeToken(card.key);
        const on = touches(card.key) || near.has(card.key);
        return (
          <g key={card.key} className={`pm-node${marks(token, on)}`} data-key={card.key} {...press(token)}>
            <NodeCard {...card} />
          </g>
        );
      })}
    </Canvas>
  );
}
