import { UI } from '@/shared/config/ui';
import { Working } from './Working';

/** 서버에서 처음 받는 동안 보여 줘요. 금방 받으면 깜빡이지 않게 조금 늦게 나와요. */
export const Loading = () => (
  <div className="loading">
    <Working>{UI.loading}</Working>
  </div>
);
