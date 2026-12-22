import { useState } from 'react';
import type { FeatureRequest } from '@/entities/feature-request';
import {
  useApproveRequest,
  useDeleteRequest,
  useRetryRequest,
  useReviseRequest,
} from '@/shared/api/generated/feature-request/feature-request';
import { UI } from '@/shared/config/ui';

/** 지금 상태에서 사람이 할 수 있는 일만 보여요. 지우기는 만들던 것이 사라져서 두 번 눌러야 해요. */
export function RequestActions({ request: { id, status, step } }: { request: FeatureRequest }) {
  const approve = useApproveRequest();
  const retry = useRetryRequest();
  const revise = useReviseRequest();
  const discard = useDeleteRequest();
  const [feedback, setFeedback] = useState('');
  const [sure, setSure] = useState(false);
  const decidable = status === 'waiting' || status === 'failed';
  const deploying = step === 'deploy' && status === 'running';
  return (
    <div className="req-actions">
      {decidable && (
        <label>
          {UI.request.feedback}
          <textarea rows={2} value={feedback} onChange={(event) => setFeedback(event.target.value)} />
        </label>
      )}
      <div>
        {status === 'waiting' && (
          <button type="button" className="req-primary" onClick={() => approve.mutate({ id })}>
            {UI.request.approve}
          </button>
        )}
        {status === 'failed' && (
          <button type="button" onClick={() => retry.mutate({ id })}>
            {UI.request.retry}
          </button>
        )}
        {decidable && (
          <button
            type="button"
            disabled={!feedback.trim()}
            onClick={() => revise.mutate({ id, data: { feedback } }, { onSuccess: () => setFeedback('') })}
          >
            {UI.request.revise}
          </button>
        )}
        {!deploying && (
          <button type="button" onClick={() => (sure ? discard.mutate({ id }) : setSure(true))}>
            {sure ? UI.request.confirmDiscard : UI.request.discard}
          </button>
        )}
      </div>
      {[approve, retry, revise, discard].some(({ isError }) => isError) && (
        <p role="alert">{UI.request.failed}</p>
      )}
    </div>
  );
}
