import type { Point, Rect } from './interfaces/product-map-shape.interface.js';

export function textWidth(text: string, size: number): number {
  let width = 0;
  for (const char of text) width += size * (char === ' ' ? 0.3 : char.codePointAt(0)! > 0x2e80 ? 0.9 : 0.58);
  return width;
}

const MARGIN = 8;

/** 노드와 선이 모두 들어가는 자리예요. */
export function boundsOf(rects: Rect[], lines: Point[][]): Rect {
  const points = [
    ...rects.flatMap((rect) => [rect, { x: rect.x + rect.width, y: rect.y + rect.height }]),
    ...lines.flat(),
  ];
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [x, y] = [Math.min(...xs) - MARGIN, Math.min(...ys) - MARGIN];
  return { x, y, width: Math.max(...xs) + MARGIN - x, height: Math.max(...ys) + MARGIN - y };
}
