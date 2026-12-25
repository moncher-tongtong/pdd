import { hostingOf, readServerPlan, serverPlanSheet } from './server-plan.util.js';
import type { ServerPlan } from './server-plan.util.js';

const PLAN: ServerPlan = {
  why: '하루에 천 명쯤 써요.',
  dailyUsers: 1000,
  size: 'shared-cpu-1x',
  memoryMb: 512,
  machines: 1,
  database: 'developer',
  storageGb: 1,
  trafficGb: 1,
};
const errorsIn = (change: object): string[] => readServerPlan(JSON.stringify({ ...PLAN, ...change })).errors;

describe('앱의 서버 구성', () => {
  it('맞게 적은 것만 읽고, 틀렸으면 고칠 것을 알려요', () => {
    expect(readServerPlan(JSON.stringify(PLAN))).toEqual({ plan: PLAN, errors: [] });
    expect(readServerPlan(null).errors).toEqual(['파일이 없어요.']);
    expect(readServerPlan('{').errors).toEqual(['JSON으로 읽을 수 없어요.']);
    expect(errorsIn({ size: 'huge', trafficGb: 0 })).toHaveLength(2);
    expect(errorsIn({ memoryMb: 600 })).toEqual([
      '$.memoryMb: shared-cpu-1x에서는 256부터 2048까지 256씩 늘려요',
    ]);
    expect(errorsIn({ size: 'performance-1x' })).toHaveLength(1);
  });

  it('Developer 요금제가 받지 못하는 서버의 수와 데이터는 막아요', () => {
    expect(errorsIn({ machines: 2, storageGb: 5 })).toEqual([]);
    expect(errorsIn({ machines: 3, storageGb: 6 })).toHaveLength(2);
    expect(errorsIn({ machines: 3, storageGb: 6, database: 'basic' })).toEqual([]);
  });

  it('비용을 도쿄의 요금표로 계산해요', () => {
    const monthly = (change: Partial<ServerPlan>): string =>
      serverPlanSheet({ plan: { ...PLAN, ...change } }).monthly;
    // 서버 $4.83, Developer $4, 나가는 1GB $0.04예요.
    expect(monthly({})).toBe('월 약 $8.87');
    // 전용 CPU 하나의 서버 $43.15 두 대, Basic $38, 저장 10GB $2.80, 나가는 100GB $4예요.
    expect(
      monthly({
        size: 'performance-1x',
        memoryMb: 2048,
        machines: 2,
        database: 'basic',
        storageGb: 10,
        trafficGb: 100,
      }),
    ).toBe('월 약 $131.11');
  });

  it('바뀐 것에만 앞의 값을 붙여요', () => {
    const { monthlyBefore, rows } = serverPlanSheet({ plan: { ...PLAN, memoryMb: 1024 }, before: PLAN });
    expect(monthlyBefore).toBe('월 약 $8.87');
    expect(rows.filter(({ before }) => before)).toEqual([
      {
        label: '서버',
        value: '공유 CPU 1개, 메모리 1,024MB, 1대',
        before: '공유 CPU 1개, 메모리 512MB, 1대',
      },
    ]);
  });

  it('띄울 때는 정한 요금제와 그보다 작은 것을 Fly.io의 이름으로 넘겨요', () => {
    expect(hostingOf(PLAN)).toMatchObject({ postgres: 'dev-256', smaller: [] });
    expect(hostingOf({ ...PLAN, database: 'starter' })).toMatchObject({
      postgres: 'starter',
      smaller: ['dev-256', 'basic'],
    });
  });
});
