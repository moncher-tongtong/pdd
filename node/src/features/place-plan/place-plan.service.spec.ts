import type { IdeaService } from '../idea/idea.service.js';
import type { RequestStatusService } from '../request-status/request-status.service.js';
import { PlacePlanService } from './place-plan.service.js';

/** 이런 아이디어와 요청이 있을 때 자리마다 붙은 것이에요. */
const planned = (ideas: object[], requests: object[] = []) =>
  new PlacePlanService(
    { list: () => ideas } as IdeaService,
    { groups: () => [{ label: '구현', requests }] } as RequestStatusService,
  ).list();

describe('맵의 자리에 붙은 것', () => {
  it('이름이 바뀌어도 같은 자리면 함께 묶고, 종류가 다르면 id가 같아도 가르고, 자리가 없으면 빼요', () => {
    const plans = planned([
      { id: 'a', label: '공유', stage: 'gathering', place: { kind: 'product', id: 'film', label: '필름' } },
      { id: 'b', label: '인쇄', stage: 'settled', place: { kind: 'product', id: 'film', label: '옛 필름' } },
      { id: 'c', label: '저장', stage: 'gathering', place: { kind: 'feature', id: 'film', label: '필름' } },
      { id: 'd', label: '검색', stage: 'gathering' },
    ]);
    expect(plans.map(({ kind, id, ideas }) => [kind, id, ideas.map((idea) => idea.id)])).toEqual([
      ['product', 'film', ['a', 'b']],
      ['feature', 'film', ['c']],
    ]);
  });

  it('작업은 바로 시작한 것만 지금 단계와 함께 붙이고, 아이디어에서 나온 것은 넣지 않아요', () => {
    const place = { kind: 'line', id: 'cam', label: '카메라' };
    const [plan] = planned(
      [{ id: 'a', label: '공유', stage: 'deciding', stageLabel: '확정 대기', place }],
      [
        { id: 'a', label: '공유', phase: 'deciding', direct: false, place },
        { id: 'w', label: '글꼴', phase: 'building', phaseLabel: '구현 중', direct: true, place },
      ],
    );
    expect(plan).toEqual({
      kind: 'line',
      id: 'cam',
      ideas: [{ id: 'a', label: '공유', stage: 'deciding', stageLabel: '확정 대기' }],
      works: [{ id: 'w', label: '글꼴', phase: 'building', phaseLabel: '구현 중' }],
    });
  });
});
