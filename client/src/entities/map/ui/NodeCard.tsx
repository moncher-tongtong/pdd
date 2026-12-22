import { UI } from '@/shared/config/ui';
import { textWidth } from '../model/measure';
import { NODE, NODES } from '../model/spec';
import type { NodeSort } from '../model/spec';
import type { State } from '../model/types';
import { StateIcon } from './StateIcon';

/** 상태의 아이콘과 그 뒤의 틈이에요. */
const STATE_ICON = 15;

export function Switch({ left, middle }: { left: number; middle: number }) {
  return (
    <g className="pm-switch">
      <title>{UI.switch}</title>
      <rect x={left} y={middle - 5} width={17} height={10} rx={5} />
      <circle cx={left + 12} cy={middle} r={3} />
    </g>
  );
}

/** 자리를 넘는 이름은 줄여요. 전체 이름은 올려 두거나 고르면 보여요. */
function fitted(label: string, room: number): string {
  if (textWidth(label, 14) <= room) return label;
  let text = label;
  while (textWidth(`${text}…`, 14) > room) text = text.slice(0, -1);
  return `${text}…`;
}

/** 맵의 모든 노드예요. 머리에 종류와 상태를, 몸에 이름을 적어요. */
export function NodeCard({
  x,
  y,
  sort,
  label,
  note,
  state,
  switched = false,
}: {
  x: number;
  y: number;
  sort: NodeSort;
  label: string;
  note?: string;
  state?: State;
  switched?: boolean;
}) {
  const [left, right] = [NODE.pad, NODE.width - NODE.pad];
  const [head, body] = [NODE.head / 2 + 0.5, (NODE.head + NODE.height) / 2];
  return (
    <g className={`node f-${NODES[sort].frame}`} transform={`translate(${x},${y})`}>
      <title>{label}</title>
      <rect className="node-frame" width={NODE.width} height={NODE.height} rx={6} />
      <line className="node-rule" x2={NODE.width} y1={NODE.head} y2={NODE.head} />
      <text className="node-sort" x={left} y={head}>
        {sort}
        {note && <tspan dx={8}>{note}</tspan>}
      </text>
      {state && (
        <>
          <StateIcon state={state} x={right - textWidth(UI.states[state], 11.5) - STATE_ICON} y={head - 6} />
          <text className={`node-state s-${state}`} x={right} y={head}>
            {UI.states[state]}
          </text>
        </>
      )}
      <text className="node-label" x={left} y={body}>
        {fitted(label, right - left - (switched ? 25 : 0))}
      </text>
      {switched && <Switch left={right - 17} middle={body} />}
    </g>
  );
}
