import { Bell, BellOff } from 'lucide-react';
import { useState } from 'react';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { useSwitch } from '../model/useSwitch';

/** 켜면 바로 하나를 띄워서 컴퓨터가 알림을 막고 있지 않은지 보게 해요. */
export function NotifyButton() {
  const [on, set] = useSwitch();
  const [denied, setDenied] = useState(false);
  const turnOn = async (): Promise<void> => {
    const permission = await Notification.requestPermission();
    setDenied(permission === 'denied');
    if (permission !== 'granted') return;
    set(true);
    new Notification(UI.notify.turnedOn, { body: UI.notify.promise });
  };
  return (
    <>
      {denied && (
        <span role="alert" className="fm-muted">
          {UI.notify.denied}
        </span>
      )}
      <IconButton
        icon={on ? Bell : BellOff}
        label={UI.notify.title}
        pressed={on}
        onClick={() => (on ? set(false) : void turnOn())}
      />
    </>
  );
}
