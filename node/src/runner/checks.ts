import { AGENTS, EFFORTS, MODEL } from '../features/agent/constants/agent.constant.js';
import type { AgentOptions } from '../features/agent/interfaces/agents.interface.js';
import { HOST_APP, HOST_URL, KEY_ID, ORG } from '../features/release/constants/release.constant.js';
import { areTexts, isCommit, isText, isUuid, like, listOf, optional, shaped } from '../utils/check.util.js';
import type { Check, Checks } from '../utils/check.util.js';
import { id, isObject, shapeErrors } from '../utils/shape.util.js';
import type { Call, CallKind, Calls } from './runner.contract.js';

const isAgent: Check = (value) => AGENTS.some((agent) => agent === value);
const areOptions = shaped<AgentOptions>({
  model: optional(like(MODEL)),
  effort: optional((value) => EFFORTS.some((effort) => effort === value)),
  guides: areTexts,
});

/** 요청의 id예요. 사본의 폴더와 브랜치의 이름이 돼요. */
export const isRequest = like(/^[0-9a-f]{8}$/);
/** 사본을 모아 두는 폴더의 이름이 돼요. */
export const isProject = like(/^[0-9a-f-]{8,36}$/);
/** App Store Connect의 주소가 돼요. */
const isStoreApp = like(/^\d+$/);
/** Fly.io가 서버의 크기와 요금제를 부르는 이름이에요. 서버의 설정 파일에도 적어요. */
const isTier = like(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const isPositive: Check = (value) => Number.isInteger(value) && (value as number) > 0;
const isVersion = like(/^\d+(\.\d+){0,2}$/);
/** git에 적는 때예요. */
const isTime: Check = (value) => Number.isFinite(value) && (value as number) >= 0;
/** 이미지 파일의 이름이 돼요. */
const isRule: Check = (value) => !shapeErrors({ rule: value }, { ask: { rule: id } }, 'ask', '$').length;

/**
 * 서버가 준 것 가운데 명령의 인자나 경로가 되는 것은 모양까지 봐요. 나머지는 에이전트에게 글로 건네거나 파일에 적기만 해요.
 *
 * `git diff --output=<파일>`은 파일을 쓰고 `claude --resume`은 빈 값도 받아서, 옵션처럼 생긴 값이 섞이면 시키지 않은 일을 해요.
 */
const CHECKS: { [Kind in CallKind]: Checks<Calls[Kind]['ask']> } = {
  'agent.offer': { agent: isAgent },
  'idea.write': { agent: isAgent, options: areOptions, source: isObject, schema: isObject },
  'prd.write': { agent: isAgent, options: areOptions, source: isObject, schema: isObject },
  'chat.reply': {
    agent: isAgent,
    options: areOptions,
    turn: shaped<Calls['chat.reply']['ask']['turn']>({
      request: isObject,
      messages: Array.isArray,
      session: optional(isUuid),
      prd: optional(isObject),
      left: areTexts,
      policies: Array.isArray,
    }),
  },
  'build.build': {
    agent: isAgent,
    options: areOptions,
    turn: shaped<Calls['build.build']['ask']['turn']>({
      request: isRequest,
      prd: isObject,
      policies: Array.isArray,
      serverPlan: isText,
      rework: optional(
        shaped<NonNullable<Calls['build.build']['ask']['turn']['rework']>>({
          session: optional(isUuid),
          problem: isText,
        }),
      ),
    }),
    schema: isObject,
  },
  'workspace.open': {
    request: isRequest,
    createdAt: isTime,
    removedAt: optional(isTime),
    prd: isObject,
    agent: isAgent,
    checked: optional(isCommit),
  },
  'workspace.restore': { request: isRequest },
  'workspace.commit': { request: isRequest, message: isText },
  'workspace.check': { request: isRequest },
  'workspace.unseen': { request: isRequest, rules: listOf(isRule) },
  'workspace.made': { request: isRequest },
  'workspace.shot': { request: isRequest, rule: isRule },
  'workspace.map': { request: isRequest, checked: isCommit },
  'workspace.propose': {
    request: isRequest,
    checked: isCommit,
    text: shaped<Calls['workspace.propose']['ask']['text']>({ title: isText, body: isText }),
  },
  'workspace.merge': { request: isRequest, checked: isCommit },
  'flags.read': {},
  'metrics.read': { keys: areTexts },
  'store.connect': { issuer: isUuid, key: like(KEY_ID), secret: isText },
  'store.apps': {},
  'store.versions': { app: isStoreApp },
  'store.upload': {
    app: isStoreApp,
    commit: isCommit,
    version: isVersion,
    build: isVersion,
    server: optional(like(HOST_URL)),
  },
  'store.submit': {
    app: isStoreApp,
    version: isVersion,
    build: isVersion,
    notes: isText,
    exempt: (value) => typeof value === 'boolean',
  },
  'host.connect': { org: like(ORG), token: isText },
  'host.inspect': { commit: isCommit, since: optional(isCommit) },
  'host.serve': {
    org: like(ORG),
    app: like(HOST_APP),
    commit: isCommit,
    hosting: shaped<Calls['host.serve']['ask']['hosting']>({
      size: isTier,
      memoryMb: isPositive,
      machines: isPositive,
      postgres: isTier,
      smaller: listOf(isTier),
    }),
  },
};

/** 시킨 일을 하지 않을 까닭이에요. */
export function refusal({ kind, ask }: Call): string | undefined {
  if (!Object.hasOwn(CHECKS, kind))
    return `연결한 Mac의 Nod가 오래돼서 이 작업을 할 수 없어요. 그 Mac의 Nod를 최신 버전으로 업데이트해 주세요: ${kind}`;
  const asked: Record<string, unknown> = isObject(ask) ? ask : {};
  const wrong = Object.entries<Check>(CHECKS[kind]).find(([field, check]) => !check(asked[field]));
  return wrong && `서버가 요청한 작업의 형식이 맞지 않아서 실행하지 않았어요: ${kind}의 ${wrong[0]}`;
}
