import { useEffect, useState } from 'react';
import { UI } from '@/shared/config/ui';

/** 시작한 뒤로 흐른 시간이에요. `since`는 1970년부터 센 초예요. */
export function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="elapsed">{UI.elapsed(Math.max(0, Math.floor(now / 1000 - since)))}</span>;
}
