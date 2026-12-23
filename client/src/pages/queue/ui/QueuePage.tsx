import { MessageCircle } from 'lucide-react';
import { useTasks } from '@/entities/task';
import type { Task } from '@/entities/task';
import { ChooseDeploy } from '@/features/choose-deploy';
import { Decide } from '@/features/decide';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { Loading } from '@/shared/ui/Loading';
import { PanelLink } from '@/shared/ui/PanelLink';
import { Working } from '@/shared/ui/Working';
import { ChatPanel } from '@/widgets/chat-panel';
import { BuildChip, BuildProgress } from '@/widgets/request-build';
import { PrdDocument } from '@/widgets/request-prd';

/** 사람이 결정해야 에이전트가 다음으로 가는 일을 모아 봐요. */
export function QueuePage({ talking }: { talking?: string }) {
  const { data: tasks, error, isPending } = useTasks();
  const waiting = tasks?.filter(({ state }) => state === 'waiting');
  const closed = tasks?.filter(({ state }) => state !== 'waiting') ?? [];
  return (
    <div className="req-page">
      <div className="req-main">
        <section aria-label={UI.queue.waiting}>
          {error instanceof Error && <p role="alert">{error.message}</p>}
          {isPending && <Loading />}
          {waiting?.length === 0 && <p className="fm-muted">{UI.queue.empty}</p>}
          {waiting?.map((task) => (
            <Waiting key={task.id} task={task} talking={task.requestId === talking} />
          ))}
          {closed.length > 0 && (
            <>
              <h2>{UI.queue.closed}</h2>
              {closed.map((task) => (
                <article key={task.id} className="req-card" aria-label={task.label}>
                  <Title task={task} />
                  {task.ask && <p>{task.ask.question}</p>}
                  <Votes task={task} />
                  {isBuilt(task) && <BuildProgress requestId={task.requestId} />}
                  {task.doing && <Working>{task.doing}</Working>}
                </article>
              ))}
            </>
          )}
        </section>
      </div>
      {talking && (
        <ChatPanel
          key={talking}
          requestId={talking}
          label={tasks?.find(({ requestId }) => requestId === talking)?.label}
          back={ROUTES.queue}
        />
      )}
    </div>
  );
}

/** 확정한 PRD는 바로 만들기 시작해서 어디까지 왔는지도 보여 줘요. */
const isBuilt = ({ kind, state }: Task): boolean => kind === 'prd' && state === 'approved';

function Title({ task }: { task: Task }) {
  const { requestId, topic, label, state, createdAt, needs } = task;
  return (
    <header>
      <h2>{label}</h2>
      <span className="chip">{topic}</span>
      {state === 'waiting' ? (
        needs.map((need) => (
          <span key={need.label} className={`chip ${need.done >= need.count ? 's-pass' : ''}`}>
            {UI.queue.need(need.label, need.done, need.count)}
          </span>
        ))
      ) : (
        <span className={`chip ${state === 'approved' ? 's-pass' : ''}`}>{UI.queue.states[state]}</span>
      )}
      {isBuilt(task) && <BuildChip requestId={requestId} />}
      <time className="fm-muted">{new Date(createdAt * 1000).toLocaleString('ko-KR')}</time>
    </header>
  );
}

function Votes({ task: { votes } }: { task: Task }) {
  return votes.map(({ member, name, roles, note }) => (
    <p key={member}>
      <strong>{name}</strong> <span className="fm-muted">{roles.join(', ')}</span>{' '}
      {note ?? UI.queue.states.approved}
    </p>
  ));
}

function Waiting({ task, talking }: { task: Task; talking: boolean }) {
  const { ask, prd } = task;
  return (
    <article className="req-card" aria-label={task.label}>
      <Title task={task} />
      {ask && (
        <>
          <strong>{ask.question}</strong>
          <p className="fm-muted">{ask.why}</p>
        </>
      )}
      <Votes task={task} />
      {prd &&
        (ask ? (
          <details className="prd">
            <summary>{UI.queue.seePrd}</summary>
            <PrdDocument prd={prd} />
          </details>
        ) : (
          <div className="prd">
            <PrdDocument prd={prd} />
            <ChooseDeploy requestId={task.requestId} />
          </div>
        ))}
      <Decide task={task}>
        <PanelLink
          icon={MessageCircle}
          label={UI.queue.ask}
          to={ROUTES.chat(ROUTES.queue, task.requestId)}
          back={ROUTES.queue}
          open={talking}
        />
      </Decide>
    </article>
  );
}
