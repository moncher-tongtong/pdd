import type { CallKind, CallReport, Calls, TurnReport } from '../../../runner/runner.contract.js';
import {
  areTexts,
  isCommit,
  isText,
  isUuid,
  like,
  listOf,
  nullable,
  optional,
  recordOf,
  shaped,
} from '../../../utils/check.util.js';
import type { Check } from '../../../utils/check.util.js';
import { isObject, shapeErrors } from '../../../utils/shape.util.js';
import type { AgentModel, AgentOffer } from '../../agent/interfaces/agents.interface.js';
import { CODE_STRUCTURE_SPECS } from '../../code-structure/constants/code-structure.constant.js';
import { HOST_URL, SUBMISSIONS } from '../../release/constants/release.constant.js';
import type { StoreApp, StoreVersion } from '../../release/entities/release.entity.js';
import type { Inspected } from '../../release/interfaces/app-host.interface.js';
import { REMOTE_FLAG_STATES } from '../../remote-flag/constants/remote-flag.constant.js';
import { CHANGE_KINDS, PULL_URL, STEP_KINDS } from '../../request-build/constants/request-build.constant.js';
import type { FileChange, Made } from '../../request-build/entities/request-build.entity.js';
import type { MappedCopy } from '../../request-build/interfaces/app-workspace.interface.js';

const anything: Check = () => true;
/** 진행을 알리지 않는 일이에요. */
const nothing: Check = () => false;

const isCount: Check = (value) => Number.isInteger(value) && (value as number) >= 0;
const isMappedCopy = shaped<MappedCopy>({
  definition: anything,
  structure: (value) => !shapeErrors(value, CODE_STRUCTURE_SPECS, 'structure', '$').length,
  hosting: optional(nullable(isText)),
});
const hasProblem = shaped<{ problem: string }>({ problem: isText });

/**
 * Mac이 보낸 진행과 답의 모양이에요. Mac의 Nod는 고객의 컴퓨터에서 돌아서 약속한 모양인지 서버가 다시 봐요.
 *
 * 에이전트가 쓴 것은 모양을 그 일의 `schema`로 정해서, 시킨 기능이 봐요.
 */
export const ANSWERS: { [Kind in CallKind]: { answer: Check; told: Check } } = {
  'agent.offer': {
    answer: shaped<AgentOffer>({
      blocked: optional(isText),
      efforts: areTexts,
      models: listOf(shaped<AgentModel>({ id: isText, name: isText, efforts: areTexts })),
    }),
    told: nothing,
  },
  'idea.write': { answer: anything, told: nothing },
  'prd.write': { answer: anything, told: nothing },
  'chat.reply': {
    answer: shaped<Calls['chat.reply']['answer']>({ text: isText, session: isUuid }),
    told: isText,
  },
  'build.build': {
    answer: shaped<Calls['build.build']['answer']>({ outcome: anything, session: isUuid }),
    told: shaped<Calls['build.build']['told']>({
      kind: (value) => STEP_KINDS.some((kind) => kind === value),
      text: isText,
      detail: optional(isText),
    }),
  },
  'workspace.open': { answer: areTexts, told: nothing },
  'workspace.restore': { answer: areTexts, told: nothing },
  'workspace.commit': { answer: anything, told: nothing },
  'workspace.check': { answer: (value) => hasProblem(value) || isMappedCopy(value), told: nothing },
  'workspace.unseen': { answer: areTexts, told: nothing },
  'workspace.made': {
    answer: shaped<Omit<Made, 'shots'>>({
      range: shaped<Made['range']>({ base: isCommit, head: isCommit }),
      files: listOf(
        shaped<FileChange>({
          path: isText,
          was: optional(isText),
          kind: (value) => CHANGE_KINDS.some((kind) => kind === value),
          added: isCount,
          removed: isCount,
          patch: isText,
        }),
      ),
    }),
    told: nothing,
  },
  'workspace.shot': { answer: nullable(isText), told: nothing },
  'workspace.map': { answer: isMappedCopy, told: nothing },
  'workspace.propose': { answer: nullable(like(PULL_URL)), told: nothing },
  'workspace.merge': { answer: nullable(isCommit), told: nothing },
  'flags.read': {
    answer: nullable(recordOf((value) => REMOTE_FLAG_STATES.some((state) => state === value))),
    told: nothing,
  },
  'metrics.read': { answer: nullable(recordOf(recordOf(Number.isFinite))), told: nothing },
  'store.connect': { answer: anything, told: nothing },
  'store.apps': { answer: listOf(shaped<StoreApp>({ id: isText, name: isText })), told: nothing },
  'store.versions': {
    answer: listOf(shaped<StoreVersion>({ version: isText, state: isText })),
    told: nothing,
  },
  'store.upload': { answer: anything, told: nothing },
  'store.submit': {
    answer: (value) => SUBMISSIONS.some((submitted) => submitted === value),
    told: nothing,
  },
  'host.connect': { answer: anything, told: nothing },
  'host.inspect': {
    answer: shaped<Inspected>({
      api: isObject,
      changed: (value) => typeof value === 'boolean',
      hosting: nullable(isText),
    }),
    told: nothing,
  },
  'host.serve': { answer: like(HOST_URL), told: nothing },
};

export const isTurnReport = shaped<TurnReport>({
  projects: listOf(
    shaped<TurnReport['projects'][number]>({
      id: isText,
      problem: optional(isText),
      copies: areTexts,
      repository: optional(nullable(isText)),
    }),
  ),
  holding: areTexts,
});

export const isCallReport = shaped<CallReport>({
  from: isCount,
  told: Array.isArray,
  end: optional((value) => isObject(value) && ('answer' in value || hasProblem(value))),
});
