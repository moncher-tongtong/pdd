import type { SuspensionDto } from './api/admin';
import type { Column } from './Listing';
import { timeText } from './time';

const words = (suspended?: SuspensionDto): string[] =>
  suspended ? ['멈춤', timeText(suspended.at), suspended.reason] : ['쓰는 중'];

/** 조직이나 사람을 멈췄는지와, 멈췄으면 언제 왜 멈췄는지예요. */
export const STATE: Column<{ suspended?: SuspensionDto }> = {
  title: '상태',
  text: ({ suspended }) => words(suspended).join(' '),
  cell: ({ suspended }) => {
    const [state, at, reason] = words(suspended);
    if (!suspended) return <span className="state">{state}</span>;
    return (
      <>
        <strong className="suspended">{state}</strong> <span className="time">{at}</span>
        <p>{reason}</p>
      </>
    );
  },
};
