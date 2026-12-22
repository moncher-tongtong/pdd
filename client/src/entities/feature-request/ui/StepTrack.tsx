import { Step } from '@/shared/api/generated/pdd.schemas';
import { UI } from '@/shared/config/ui';
import type { FeatureRequest } from '../model/types';

const STEPS = Object.values(Step);

/** 요청이 지나온 단계와 지금 단계예요. */
export function StepTrack({ request }: { request: FeatureRequest }) {
  const now = request.status === 'done' ? STEPS.length : STEPS.indexOf(request.step);
  return (
    <ol className="req-steps">
      {STEPS.map((step, i) => (
        <li
          key={step}
          className={i < now ? 'past' : i === now ? `now ${request.status}` : undefined}
          aria-current={i === now ? 'step' : undefined}
        >
          {UI.request.steps[step]}
        </li>
      ))}
    </ol>
  );
}
