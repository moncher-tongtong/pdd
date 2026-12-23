import type { ComponentProps } from 'react';
import type { Rect } from '../model/types';

/** 맵을 그리는 판이에요. 자리가 모자라면 글자를 읽을 수 있을 만큼만 줄이고, 그보다 크면 옆으로 넘겨 봐요. */
export function Canvas({ bounds, ...rest }: { bounds: Rect } & ComponentProps<'svg'>) {
  const { x, y, width, height } = bounds;
  return (
    <div className="fm-canvas">
      <svg
        viewBox={`${x} ${y} ${width} ${height}`}
        style={{ width: `clamp(${Math.round(width * 0.75)}px, 100%, ${width}px)` }}
        {...rest}
      />
    </div>
  );
}
