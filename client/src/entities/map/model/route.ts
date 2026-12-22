export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point {
  width: number;
  height: number;
}

/** 이을 두 노드와, 선이 드나드는 자리예요. kind가 같고 한쪽 노드가 같은 선끼리는 한 줄로 모여도 돼요. */
interface Ride {
  from: Rect;
  to: Rect;
  kind: string;
  port: number;
}

const STUB = 12;
const LANES = [12, 24, 36];
const CLEAR = 6;
const BEND = 30;
const SHARE = 300;

/** 오른쪽, 아래, 왼쪽, 위예요. 반대쪽은 두 칸 떨어져 있어요. */
const STEPS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
const back = (side: number): number => (side + 2) % 4;

/** 왼쪽에서 오른쪽으로 읽히게, 나갈 때는 오른쪽 변을, 들어올 때는 왼쪽 변을 먼저 써요. */
const LEAVING = [0, 10, 60, 30];
const ENTERING = [60, 30, 0, 10];

interface Gate {
  edge: Point;
  stub: Point;
  side: number;
  cost: number;
}

function gates(rect: Rect, port: number, costs: number[]): Gate[] {
  const along = Math.round(rect.x + rect.width / 2 + port - rect.height / 2);
  const edges = [
    { x: rect.x + rect.width, y: rect.y + port },
    { x: along, y: rect.y + rect.height },
    { x: rect.x, y: rect.y + port },
    { x: along, y: rect.y },
  ];
  return edges.map((edge, side) => {
    const [dx, dy] = STEPS[side];
    return { edge, stub: { x: edge.x + dx * STUB, y: edge.y + dy * STUB }, side, cost: costs[side] };
  });
}

const ordered = (values: number[]): number[] => [...new Set(values)].sort((a, b) => a - b);

/** 꺾이는 점만 남겨요. */
function corners(points: Point[]): Point[] {
  return points.filter((point, index) => {
    const [before, after] = [points[index - 1], points[index + 1]];
    if (!before || !after) return true;
    return !((before.x === point.x && point.x === after.x) || (before.y === point.y && point.y === after.y));
  });
}

/**
 * 노드를 피해 가로와 세로로만 가는 길을 선마다 찾아요. 좌표는 모두 정수여야 해요.
 *
 * 노드 둘레의 빈 줄을 격자로 삼아 가장 싼 길을 골라요. 길고, 많이 꺾이고, 남의 선과 겹칠수록 비싸요.
 */
export function route(rides: Ride[], walls: Rect[]): Point[][] {
  const plans = rides.map((ride) => ({
    ride,
    starts: gates(ride.from, ride.port, LEAVING),
    ends: gates(ride.to, ride.port, ENTERING),
  }));
  const stubs = plans.flatMap(({ starts, ends }) => [...starts, ...ends].map((gate) => gate.stub));
  const lanes = (start: number, end: number): number[] => LANES.flatMap((lane) => [start - lane, end + lane]);
  const xs = ordered([...stubs.map(({ x }) => x), ...walls.flatMap((w) => lanes(w.x, w.x + w.width))]);
  const ys = ordered([...stubs.map(({ y }) => y), ...walls.flatMap((w) => lanes(w.y, w.y + w.height))]);
  const columnOf = new Map(xs.map((x, index) => [x, index]));
  const rowOf = new Map(ys.map((y, index) => [y, index]));
  const cells = xs.length * ys.length;
  const cellOf = ({ x, y }: Point): number => rowOf.get(y)! * xs.length + columnOf.get(x)!;
  const pointOf = (cell: number): Point => ({
    x: xs[cell % xs.length],
    y: ys[Math.floor(cell / xs.length)],
  });

  // 칸마다 오른쪽으로 가는 길과 아래로 가는 길이 막혔는지예요.
  const blocked = [new Uint8Array(cells), new Uint8Array(cells)];
  for (let cell = 0; cell < cells; cell += 1) {
    const { x, y } = pointOf(cell);
    const right = xs[(cell % xs.length) + 1] ?? Infinity;
    const down = ys[Math.floor(cell / xs.length) + 1] ?? Infinity;
    for (const wall of walls) {
      const [left, top] = [wall.x - CLEAR, wall.y - CLEAR];
      const [end, bottom] = [wall.x + wall.width + CLEAR, wall.y + wall.height + CLEAR];
      if (y > top && y < bottom && x < end && right > left) blocked[0][cell] = 1;
      if (x > left && x < end && y < bottom && down > top) blocked[1][cell] = 1;
    }
  }

  const taken = new Map<number, Ride[]>();
  const busy = new Map<number, Ride[]>();
  const hop = (cell: number, side: number): [next: number, road: number] => {
    const [dx, dy] = STEPS[side];
    const next = cell + dx + dy * xs.length;
    return [next, Math.min(cell, next) * 2 + (side % 2)];
  };
  const open = (cell: number, side: number): boolean => {
    const column = cell % xs.length;
    if ((side === 0 && column === xs.length - 1) || (side === 2 && column === 0)) return false;
    const [next] = hop(cell, side);
    return next >= 0 && next < cells && !blocked[side % 2][Math.min(cell, next)];
  };

  return plans.map(({ ride, starts, ends }) => {
    const stranger = (other: Ride): boolean =>
      other.kind !== ride.kind || (other.from !== ride.from && other.to !== ride.to);
    // 칸과 들어온 방향을 묶어 한 상태로 세고, 도착 자리는 그 뒤에 붙여요.
    const best = new Float64Array(cells * 4 + ends.length).fill(Infinity);
    const from = new Int32Array(best.length).fill(-1);
    const buckets: number[][] = [];
    const push = (state: number, cost: number, previous: number): void => {
      if (cost >= best[state]) return;
      best[state] = cost;
      from[state] = previous;
      (buckets[cost] ??= []).push(state);
    };
    const costOf = ({ stub, cost }: Gate): number =>
      cost + (busy.get(cellOf(stub))?.some(stranger) ? SHARE : 0);
    for (const gate of starts) push(cellOf(gate.stub) * 4 + gate.side, costOf(gate), -1);
    const goals = new Map<number, number[]>();
    ends.forEach((gate, index) => {
      const cell = cellOf(gate.stub);
      goals.set(cell, [...(goals.get(cell) ?? []), index]);
    });

    let state = -1;
    for (let cost = 0; state < cells * 4; cost += 1) {
      for (const found of buckets[cost] ?? []) {
        if (best[found] !== cost) continue;
        state = found;
        if (state >= cells * 4) break;
        const [cell, heading] = [Math.floor(state / 4), state % 4];
        for (const index of goals.get(cell) ?? []) {
          const turn = heading === back(ends[index].side) ? 0 : BEND;
          push(cells * 4 + index, cost + costOf(ends[index]) + turn, state);
        }
        for (let side = 0; side < 4; side += 1) {
          if (side === back(heading) || !open(cell, side)) continue;
          const [next, road] = hop(cell, side);
          const [here, there] = [pointOf(cell), pointOf(next)];
          const length = Math.abs(there.x - here.x) + Math.abs(there.y - here.y);
          const shared = taken.get(road)?.some(stranger) ? SHARE : 0;
          push(next * 4 + side, cost + length + shared + (side === heading ? 0 : BEND), state);
        }
      }
    }

    const end = ends[state - cells * 4];
    const points = [end.edge];
    let start = 0;
    for (let step = from[state]; step >= 0; step = from[step]) {
      points.unshift(pointOf(Math.floor(step / 4)));
      if (from[step] >= 0) {
        const [, road] = hop(Math.floor(step / 4), back(step % 4));
        taken.set(road, [...(taken.get(road) ?? []), ride]);
      }
      start = step;
    }
    const out = starts.find((gate) => cellOf(gate.stub) * 4 + gate.side === start)!;
    for (const cell of [cellOf(out.stub), cellOf(end.stub)]) {
      busy.set(cell, [...(busy.get(cell) ?? []), ride]);
    }
    return corners([out.edge, ...points]);
  });
}

const CORNER = 8;

/** 꺾이는 곳을 둥글린 SVG 경로예요. */
export function pathOf(points: Point[]): string {
  const toward = (from: Point, to: Point, distance: number): string => {
    const length = Math.abs(to.x - from.x) + Math.abs(to.y - from.y);
    const part = Math.min(distance, length / 2) / length;
    return `${from.x + (to.x - from.x) * part},${from.y + (to.y - from.y) * part}`;
  };
  return points
    .map((point, index) => {
      const [before, after] = [points[index - 1], points[index + 1]];
      if (!before) return `M${point.x},${point.y}`;
      if (!after) return `L${point.x},${point.y}`;
      return `L${toward(point, before, CORNER)} Q${point.x},${point.y} ${toward(point, after, CORNER)}`;
    })
    .join(' ');
}
