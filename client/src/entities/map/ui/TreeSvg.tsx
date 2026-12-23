import { pressable } from '@/shared/lib/pressable';
import type { TreeShape } from '../model/types';
import { Canvas } from './Canvas';
import { LinkLine } from './LinkLine';
import { NodeCard } from './NodeCard';
import { pathOf } from './path';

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
  const [root, ...parts] = shape.nodes;
  const touching = shape.links.filter((link) => link.from === lit || link.to === lit);
  const near = new Set([lit, ...touching.flatMap((link) => [link.from, link.to])]);
  return (
    <Canvas bounds={shape.bounds} className={`mm${lit ? ' mm-focus' : ''}`}>
      {shape.branches.map(({ key, points }) => (
        <path key={key} className="mm-branch" d={pathOf(points)} />
      ))}
      {shape.links.map((link) => (
        <g
          key={`${link.from} ${link.to} ${link.kind}`}
          className={`mm-link${touching.includes(link) ? ' on' : ''}`}
        >
          <LinkLine points={link.points} kind={link.kind} />
        </g>
      ))}
      <g className="mm-node root">
        <NodeCard {...root} />
      </g>
      {parts.map((card) => {
        const { key } = card;
        const marks = `${near.has(key) ? ' on' : ''}${key === picked ? ' picked' : ''}`;
        const press = pressable(
          (on) => onLight(on ? key : null),
          () => onPick(key),
        );
        return (
          <g key={key} className={`mm-node${marks}`} data-id={key} {...press}>
            <NodeCard {...card} />
          </g>
        );
      })}
    </Canvas>
  );
}
