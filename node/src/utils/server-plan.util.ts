import { shapeErrors, text } from './shape.util.js';
import type { Field, Specs } from './shape.util.js';

/** 서버 하나의 크기예요. 메모리는 `least`부터 `most`까지 `step`씩 늘려요. 단위는 MB예요. */
const SIZES = {
  'shared-cpu-1x': { label: '공유 CPU 1개', kind: 'shared', cpus: 1, least: 256, most: 2048, step: 256 },
  'shared-cpu-2x': { label: '공유 CPU 2개', kind: 'shared', cpus: 2, least: 512, most: 4096, step: 256 },
  'shared-cpu-4x': { label: '공유 CPU 4개', kind: 'shared', cpus: 4, least: 1024, most: 8192, step: 256 },
  'performance-1x': {
    label: '전용 CPU 1개',
    kind: 'performance',
    cpus: 1,
    least: 2048,
    most: 8192,
    step: 1024,
  },
  'performance-2x': {
    label: '전용 CPU 2개',
    kind: 'performance',
    cpus: 2,
    least: 4096,
    most: 16_384,
    step: 1024,
  },
} as const;

/** 작은 것부터예요. `plan`은 Fly.io가 부르는 이름이고 `price`는 한 달에 내는 달러예요. */
const DATABASES = {
  developer: { label: 'Developer', plan: 'dev-256', price: 4 },
  basic: { label: 'Basic', plan: 'basic', price: 38 },
  starter: { label: 'Starter', plan: 'starter', price: 72 },
  launch: { label: 'Launch', plan: 'launch', price: 282 },
} as const;

/** Developer가 받는 연결은 20개이고 서버 하나가 8개까지 열어요. */
const DEVELOPER = { machines: 2, storageGb: 5 };

type DatabaseTier = keyof typeof DATABASES;

export interface ServerPlan {
  /** 이 구성으로 정한 까닭이에요. */
  why: string;
  /** 하루에 쓸 것으로 보는 사람의 수예요. */
  dailyUsers: number;
  size: keyof typeof SIZES;
  memoryMb: number;
  machines: number;
  database: DatabaseTier;
  /** 데이터베이스에 쌓일 것으로 보는 크기예요. */
  storageGb: number;
  /** 서버가 한 달에 내보낼 것으로 보는 크기예요. */
  trafficGb: number;
}

export interface ServerPlanChange {
  plan: ServerPlan;
  /** 이미 `main`에 있는 구성이에요. 처음 정하는 것이면 없어요. */
  before?: ServerPlan;
}

/** 사람이 보고 확정하는 구성이에요. */
export interface ServerPlanSheet {
  why: string;
  /** 한 달에 나올 것으로 보는 비용이에요. */
  monthly: string;
  /** 비용이 바뀌었으면 앞의 비용이에요. */
  monthlyBefore?: string;
  rows: ServerPlanRow[];
}

export interface ServerPlanRow {
  label: string;
  value: string;
  /** 바뀌었으면 앞의 값이에요. */
  before?: string;
}

const number: Field = { type: 'number', required: true };
const SPECS: Specs = {
  plan: {
    why: text,
    dailyUsers: number,
    size: { type: 'choice', required: true, choices: Object.keys(SIZES) },
    memoryMb: number,
    machines: number,
    database: { type: 'choice', required: true, choices: Object.keys(DATABASES) },
    storageGb: number,
    trafficGb: number,
  },
};

/** 앱에 적힌 구성을 읽어요. 적지 않았거나 틀렸으면 고칠 것을 `errors`로 돌려줘요. `null`은 파일이 없는 것이에요. */
export function readServerPlan(written: string | null): { plan?: ServerPlan; errors: string[] } {
  if (written === null) return { errors: ['파일이 없어요.'] };
  let plan: ServerPlan;
  try {
    plan = JSON.parse(written) as ServerPlan;
  } catch {
    return { errors: ['JSON으로 읽을 수 없어요.'] };
  }
  const shape = shapeErrors(plan, SPECS, 'plan', '$');
  const errors = shape.length ? shape : limitErrors(plan);
  return errors.length ? { errors } : { plan, errors };
}

function limitErrors({ size, memoryMb, machines, database, storageGb }: ServerPlan): string[] {
  const { least, most, step } = SIZES[size];
  const isDeveloper = database === 'developer';
  const errors: string[] = [];
  if (memoryMb < least || memoryMb > most || memoryMb % step)
    errors.push(`$.memoryMb: ${size}에서는 ${least}부터 ${most}까지 ${step}씩 늘려요`);
  if (isDeveloper && machines > DEVELOPER.machines)
    errors.push(`$.machines: developer에는 서버를 ${DEVELOPER.machines}대까지만 연결할 수 있어요`);
  if (isDeveloper && storageGb > DEVELOPER.storageGb)
    errors.push(`$.storageGb: developer는 ${DEVELOPER.storageGb}GB까지만 저장해요`);
  return errors;
}

/** 근거와 예상 사용자만 고쳐 적었으면 같은 구성이에요. */
export const isSamePlan = (a: ServerPlan, b: ServerPlan): boolean =>
  (['size', 'memoryMb', 'machines', 'database', 'storageGb', 'trafficGb'] as const).every(
    (key) => a[key] === b[key],
  );

/** 이은 Mac이 판단하지 않고 그대로 띄우는 구성이에요. */
export interface Hosting {
  size: string;
  memoryMb: number;
  machines: number;
  /** Fly.io가 Postgres의 요금제를 부르는 이름이에요. */
  postgres: string;
  /** `postgres`보다 작은 요금제예요. 지금 이 가운데 하나면 먼저 올려야 해요. */
  smaller: string[];
}

export function hostingOf({
  size,
  memoryMb,
  machines,
  database,
}: Pick<ServerPlan, 'size' | 'memoryMb' | 'machines' | 'database'>): Hosting {
  const plans: string[] = Object.values(DATABASES).map(({ plan }) => plan);
  const postgres = DATABASES[database].plan;
  return { size, memoryMb, machines, postgres, smaller: plans.slice(0, plans.indexOf(postgres)) };
}

/** 구성을 적기 전에 만든 앱을 띄우는 구성이에요. */
export const FIRST_HOSTING = hostingOf({
  size: 'shared-cpu-1x',
  memoryMb: 512,
  machines: 1,
  database: 'developer',
});

/** 2026년 12월의 Fly.io 요금표예요. 단위는 달러예요. 도쿄의 서버는 미국의 요금에 `tokyo`를 곱해요. */
const PRICES = {
  tokyo: 1.307692308,
  monthSeconds: 30 * 24 * 60 * 60,
  cpuSecond: { shared: 8.465e-7, performance: 1.2732e-5 },
  /** CPU 하나의 요금에 들어 있는 메모리예요. */
  includedGb: { shared: 0.25, performance: 2 },
  memoryGbSecond: 2.316e-6,
  storageGb: 0.28,
  trafficGb: 0.04,
};

function costOf({ size, memoryMb, machines, database, storageGb, trafficGb }: ServerPlan): number {
  const { kind, cpus } = SIZES[size];
  const extraGb = memoryMb / 1024 - cpus * PRICES.includedGb[kind];
  const second = cpus * PRICES.cpuSecond[kind] + extraGb * PRICES.memoryGbSecond;
  const servers = machines * second * PRICES.monthSeconds * PRICES.tokyo;
  const storage = database === 'developer' ? 0 : storageGb * PRICES.storageGb;
  return servers + DATABASES[database].price + storage + trafficGb * PRICES.trafficGb;
}

const monthly = (plan: ServerPlan): string => `월 약 $${costOf(plan).toFixed(2)}`;
const grouped = (count: number): string => count.toLocaleString('ko-KR');

const ROWS: { label: string; value: (plan: ServerPlan) => string }[] = [
  { label: '예상 사용자', value: ({ dailyUsers }) => `하루 ${grouped(dailyUsers)}명` },
  {
    label: '서버',
    value: ({ size, memoryMb, machines }) =>
      `${SIZES[size].label}, 메모리 ${grouped(memoryMb)}MB, ${machines}대`,
  },
  { label: '데이터베이스', value: ({ database }) => `Postgres ${DATABASES[database].label}` },
  { label: '저장 용량', value: ({ storageGb }) => `${grouped(storageGb)}GB` },
  { label: '데이터 전송량', value: ({ trafficGb }) => `한 달에 ${grouped(trafficGb)}GB` },
];

/** 비용은 에이전트의 말을 옮기지 않고 요금표로 계산해요. */
export function serverPlanSheet({ plan, before }: ServerPlanChange): ServerPlanSheet {
  const changed = (show: (plan: ServerPlan) => string): string | undefined =>
    before && show(before) !== show(plan) ? show(before) : undefined;
  return {
    why: plan.why,
    monthly: monthly(plan),
    monthlyBefore: changed(monthly),
    rows: ROWS.map(({ label, value }) => ({ label, value: value(plan), before: changed(value) })),
  };
}

const sizes = Object.entries(SIZES).map(([name, { least, most }]) => `\`${name}\`(${least}~${most})`);
const databases = Object.entries(DATABASES).map(([name, { price }]) => `\`${name}\`($${price})`);

/** 앱의 서버를 고친 에이전트가 구성을 어떻게 정하고 적을지예요. */
export const SERVER_PLAN_GUIDE = `\`Server/hosting.json\`에 이 앱의 서버를 배포할 구성을 적어요. 담당 역할이 비용과 함께 보고 확정하면 그 구성 그대로 배포돼요. 구성은 스스로 정하고 \`ask\`로 묻지 않아요.
  - 항목은 \`${Object.keys(SPECS.plan).join('`, `')}\`예요. 수는 모두 1 이상의 정수예요.
  - \`size\`와 거기에 맞는 \`memoryMb\`: ${sizes.join(', ')}
  - \`database\`와 한 달 요금: ${databases.join(', ')}. \`developer\`는 서버 ${DEVELOPER.machines}대와 ${DEVELOPER.storageGb}GB까지이고 하루 한 번 한 백업을 1일만 둬요. \`basic\`부터 원하는 시점으로 되돌릴 수 있어요. 한번 올리면 \`developer\`로 내리지 못해요.
  - \`storageGb\`에는 쌓일 데이터, \`trafficGb\`에는 서버가 한 달에 전송할 데이터를 어림해 적어요.
  - PRD를 보고 하루 사용자를 어림한 뒤, 그것을 감당하는 가장 작은 구성을 골라요. 이미 적혀 있으면 이번 기능 때문에 모자랄 때만 바꿔요.
  - \`why\`에는 사용자를 어떻게 어림했고 왜 이 크기면 되는지, 언제 키워야 하는지를 서너 문장으로 적어요.`;
