import { useEffect, useRef } from 'react';
import { useNotices } from '@/entities/notice';
import type { Notice } from '@/entities/notice';
import { UI } from '@/shared/config/ui';
import { chatIn, ROUTES } from '@/shared/lib/route';
import { isOn } from './useSwitch';

const addressOf = ({ kind, requestId }: Notice): string =>
  kind === 'task' ? ROUTES.queue : ROUTES.chat(ROUTES.requests, requestId);

/** 이미 그 자리를 보고 있으면 화면이 바뀌는 것으로 충분해요. */
function isWatched({ kind, requestId }: Notice): boolean {
  if (!document.hasFocus()) return false;
  const { hash } = window.location;
  const talking = chatIn(hash);
  return kind === 'task' ? (talking?.page ?? hash) === ROUTES.queue : talking?.request === requestId;
}

/** 화면을 연 뒤에 새로 생긴 일을 브라우저 알림으로 띄워요. 알림을 누르면 그 자리가 열려요. */
export function useNotify(): void {
  const { data: notices } = useNotices();
  const seen = useRef<Set<string>>(undefined);
  useEffect(() => {
    if (!notices) return;
    const fresh = seen.current ? notices.filter(({ id }) => !seen.current!.has(id)) : [];
    seen.current = new Set([...(seen.current ?? []), ...notices.map(({ id }) => id)]);
    if (!isOn()) return;
    for (const notice of fresh.filter((item) => !isWatched(item))) {
      // 탭을 여럿 열어 두어도 tag가 같은 알림은 하나만 남아요.
      const shown = new Notification(notice.label, { body: UI.notify.kinds[notice.kind], tag: notice.id });
      shown.onclick = () => {
        window.focus();
        window.location.hash = addressOf(notice);
        shown.close();
      };
    }
  }, [notices]);
}
