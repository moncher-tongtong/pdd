import type { Point } from '../model/types';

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
