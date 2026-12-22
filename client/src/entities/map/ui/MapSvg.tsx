import { UI } from '@/shared/config/ui';
import { pressable } from '@/shared/lib/pressable';
import { GROUP_PAD, headWidth } from '../model/cards';
import { keyOf, nodeToken, tagWidth } from '../model/map';
import type { BondLine, MapShape } from '../model/map';
import { LINKS } from '../model/spec';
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
  const width = tagWidth(kind, state);
  return (
    <g className="link-tag">
      <rect x={tag.x - width / 2} y={tag.y - 9} width={width} height={18} />
      <text x={tag.x - (state ? 7 : 0)} y={tag.y}>
        {LINKS[kind].label}
      </text>
      {state && <StateIcon state={state} x={tag.x + width / 2 - 15} y={tag.y - 6} />}
    </g>
  );
}

/** 한 깊이의 맵이에요. 비추는 것과 결합으로 이어진 것만 또렷하게 보여요. */
export function MapSvg({ shape, title, lit, picked, onLight, onPick }: Props) {
  const key = keyOf(lit);
  const above = new Map(shape.nodes.map((node) => [node.card.key, node.above]));
  const touches = (node: string): boolean => node === key || (key !== null && above.get(node)!.includes(key));
  const bondOn = (bond: BondLine): boolean => bond.token === lit || touches(bond.from) || touches(bond.to);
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
      {shape.boxes.map((card) => {
        const token = nodeToken(card.key);
        const [left, head] = [card.x + GROUP_PAD, card.y + 20];
        return (
          <g key={card.key} className={`pm-box${marks(token, false)}`} data-key={card.key} {...press(token)}>
            <rect x={card.x} y={card.y} width={card.width} height={card.height} rx={8} />
            <text x={left} y={head}>
              <tspan className="node-sort">{card.sort}</tspan>
              <tspan className="node-label" dx={8}>
                {card.label}
              </tspan>
            </text>
            {card.switch && <Switch left={left + headWidth(card) - 17} middle={head} />}
          </g>
        );
      })}
      {shape.bonds.map((bond) => (
        <g
          key={bond.token}
          className={`pm-bond${marks(bond.token, bondOn(bond))}`}
          data-bonds={bond.indices.join(',')}
          data-from={bond.from}
          data-to={bond.to}
          {...press(bond.token)}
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
      {shape.nodes.map(({ card: { key: id, switch: switched, ...card } }) => {
        const token = nodeToken(id);
        const on = touches(id) || near.has(id);
        return (
          <g key={id} className={`pm-node${marks(token, on)}`} data-key={id} {...press(token)}>
            <NodeCard {...card} switched={switched} />
          </g>
        );
      })}
    </Canvas>
  );
}
