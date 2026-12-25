import { NEVER } from 'rxjs';
import { AccountService, acting } from '../src/features/account/account.service.js';
import type { Act } from '../src/features/admin/entities/admin.entity.js';
import type { AgentService } from '../src/features/agent/agent.service.js';
import type { AgentId, AgentJob } from '../src/features/agent/entities/agent.entity.js';
import type { Agent, AgentOptions, Assignment } from '../src/features/agent/interfaces/agents.interface.js';
import type { ProductDefinition } from '../src/features/product-definition/entities/product-definition.entity.js';
import type { ProductMap } from '../src/features/product-map/interfaces/product-map-response.interface.js';
import type { Link, Model, Node } from '../src/features/product-map/entities/product-map-model.entity.js';
import { abstract } from '../src/features/product-map/product-map-abstract.js';
import type { FeatureMap } from '../src/features/product-map/entities/feature-map.entity.js';
import { validate } from '../src/features/product-map/product-map-validate.js';
import type { Checked } from '../src/features/product-map/product-map-validate.js';
import type { Chief, Project, Workspace } from '../src/features/directory/entities/directory.entity.js';
import type { FeatureSwitchService } from '../src/features/feature-switch/feature-switch.service.js';
import type { Mac } from '../src/features/runner/interfaces/mac.interface.js';
import { CHIEFS } from '../src/features/team/constants/team.constant.js';
import { foundedBy, TeamService, withChiefs } from '../src/features/team/team.service.js';
import type { SharedDatabase } from '../src/infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../src/infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../src/infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteTeamRepository } from '../src/infrastructure/sqlite/sqlite-team.repository.js';
import { Place } from '../src/place.js';
import { Settings } from '../src/settings.js';
import { newId } from '../src/utils/id.util.js';
import { mapView } from '../src/features/product-map/product-map-view.js';
import type {
  LinkKind,
  CodeStructure,
} from '../src/features/code-structure/entities/code-structure.entity.js';

export const BASE: Model = {
  title: '맵',
  lines: [{ id: 'cam', label: '카메라', goal: 'g' }],
  products: [{ id: 'film', line: 'cam', label: '필름', problem: 'p' }],
  features: [
    { id: 'shoot', product: 'film', label: '촬영', can: 'c', hypothesis: 'h' },
    { id: 'style', product: 'film', label: '스타일', can: 'c', hypothesis: 'h' },
  ],
  nodes: [
    { id: 'icon', kind: 'entry', label: '아이콘', feature: 'shoot', summary: 's' },
    { id: 'camera', kind: 'screen', label: '카메라', feature: 'shoot', summary: 's' },
    { id: 'camera.shutter', kind: 'element', label: '셔터', parent: 'camera', summary: 's' },
    { id: 'develop', kind: 'process', label: '현상', feature: 'shoot', summary: 's' },
    { id: 'camera.dial', kind: 'element', label: '다이얼', parent: 'camera', feature: 'style', summary: 's' },
    { id: 'styles', kind: 'screen', label: '스타일 목록', feature: 'style', summary: 's' },
    { id: 'store', kind: 'store', label: '목록', feature: 'style', summary: 's' },
    { id: 'web', kind: 'external', label: '웹', summary: 's' },
  ],
  links: [
    { from: 'icon', to: 'camera', kind: 'navigate', label: '열기' },
    { from: 'camera.shutter', to: 'develop', kind: 'trigger', label: '찍기' },
    { from: 'camera.dial', to: 'styles', kind: 'navigate', label: '고르기' },
    { from: 'styles', to: 'store', kind: 'data', label: '저장' },
    { from: 'store', to: 'develop', kind: 'data', label: '고른 스타일' },
    { from: 'styles', to: 'web', kind: 'navigate', label: '만든 사람' },
  ],
  rules: [
    { id: 'keeps-order', text: '순서를 지켜요', targets: ['store'], tests: ['StoreTests/keeps order'] },
  ],
  decisions: [{ id: 1, label: '결정', text: '정해요', targets: ['styles'] }],
};

/** 스캐너가 작은 앱에서 읽어 보낼 만한 구조예요. */
export const FOUND: CodeStructure = {
  nodes: [
    { anchor: 'ShopApp', kind: 'entry', name: 'ShopApp' },
    { anchor: 'HomeView', kind: 'screen', name: 'HomeView' },
    { anchor: 'HomeView>Button(Buy)', kind: 'element', name: 'Buy', parent: 'HomeView' },
    { anchor: 'HomeView>ErrorView', kind: 'element', name: 'ErrorView', parent: 'HomeView' },
    { anchor: 'HomeModel.buy', kind: 'process', name: 'HomeModel.buy' },
  ],
  links: [
    { from: 'ShopApp', to: 'HomeView', kind: 'navigate' },
    { from: 'HomeView>Button(Buy)', to: 'HomeModel.buy', kind: 'trigger', when: '누르면' },
  ],
  tests: [],
};

/** 테스트의 조직과 그 안의 모든 곳을 관리하는 사람이에요. 따로 정하지 않으면 이 사람이 시키는 일이에요. */
export const MANAGER = 'manager';

/** 관리자가 올린 아이디어에서 나온 요청이에요. */
export const FROM_IDEA = { author: MANAGER, participants: [MANAGER], direct: false };

/** 어느 프로젝트에도 연결한 Mac이 없어요. */
export const NO_MAC = {
  changes: NEVER,
  linked: () => undefined,
  away: () => undefined,
  call: async () => {
    throw new Error('연결한 Mac이 없어요.');
  },
} satisfies Mac;

/** 운영자가 꺼 둔 기능이 없어요. */
export const ALL_ON = { blocked: () => undefined } as unknown as FeatureSwitchService;

/**
 * 테스트에서 시키는 일만 할 줄 아는 에이전트를 골라 둬요. 부를 때마다 `chosen`으로 다시 골라요.
 *
 * 서버를 다시 띄우면 시작한 사람 없이 이어 가는 일이에요. 그때만 깨지는 코드를 잡게, 시작한 사람이 남아 있으면 실패해요.
 */
export const choosing = (
  chosen: (again?: AgentId) => { agent: AgentId; options?: AgentOptions } & Partial<Agent>,
): AgentService =>
  ({
    chosen: (job: AgentJob) => {
      if (acting.getStore()) throw new Error('에이전트에게 시키는 일에 시작한 사람이 남아 있어요.');
      const { agent, options = { guides: [] }, ...workers } = chosen();
      return { agent, options, worker: workers[job] };
    },
    again: (job: AgentJob, _person: string | undefined, { agent, options }: Assignment) => ({
      agent,
      options,
      worker: chosen(agent)[job],
    }),
  }) as unknown as AgentService;

export type Mutate = (model: Model) => void;

export const node = (model: Model, id: string): Node => model.nodes.find((found) => found.id === id)!;

export const link = (from: string, to: string, kind: LinkKind): Link => ({ from, to, kind, label: 'x' });

function mutated(mutate?: Mutate): Model {
  const model = structuredClone(BASE);
  mutate?.(model);
  return model;
}

export const checked = (mutate?: Mutate): Checked => validate(mutated(mutate));

export function featureMap(mutate?: Mutate): { model: Model; made: FeatureMap } {
  const model = mutated(mutate);
  return { model, made: abstract(model, validate(model).areas) };
}

export function view(mutate?: Mutate): ProductMap {
  const { model, made } = featureMap(mutate);
  return mapView(model, made);
}

/** 모델을 스캐너가 보낼 구조와 사람이 적을 정의로 갈라요. */
export function split(mutate?: Mutate): { definition: ProductDefinition; structure: CodeStructure } {
  const { nodes, links, ...rest } = mutated(mutate);
  const anchor = (id: string): string => `Code:${id}`;
  return {
    definition: {
      ...rest,
      nodes: nodes.map(({ id, label, summary, feature, details }) => ({
        id,
        code: anchor(id),
        label,
        summary,
        ...(feature ? { feature } : {}),
        ...(details ? { details } : {}),
      })),
      links: links.map(({ from, to, label }) => ({ from, to, label })),
    },
    structure: {
      nodes: nodes.map(({ id, kind, label, parent, flags, events }) => ({
        anchor: anchor(id),
        kind,
        name: label,
        ...(parent ? { parent: anchor(parent) } : {}),
        ...(flags ? { flags } : {}),
        ...(events ? { events } : {}),
      })),
      links: links.map(({ from, to, kind }) => ({ from: anchor(from), to: anchor(to), kind })),
      tests: ['StoreTests/keeps order'],
    },
  };
}

/** 로그인하지 않는 테스트에서 `data`를 데이터 폴더로 쓰는 설정이에요. */
export const settingsIn = (data: string): Settings =>
  new Settings(
    data,
    'http://127.0.0.1',
    { id: '', secret: '', web: '', api: '', actions: 'http://nowhere.invalid' },
    { url: 'http://127.0.0.1', operators: [] },
  );

/** 운영자가 이 조직이나 사람에게 하는 일이에요. */
export const act = (target: string): Act => ({
  operator: { id: 9, login: 'operator' },
  target,
  label: target,
  reason: '약관을 어겼어요',
});

/** 관리자가 CEO, CTO, CFO를 모두 맡아요. */
export const LEADING: Chief[] = CHIEFS.map(({ id: role }) => ({ role, person: MANAGER }));

/** 관리자가 혼자 있는 조직과, 아직 프로젝트가 없는 그 워크스페이스예요. */
export function founded(database: SharedDatabase): Workspace {
  new SqliteAccountRepository(database).add({ id: MANAGER, name: '나' });
  const directory = new SqliteDirectoryRepository(database);
  directory.addOrganization({ id: 'maker', name: '메이커', managers: [MANAGER], chiefs: LEADING });
  const members = [{ id: MANAGER, manages: true }];
  const workspace = { id: 'apps', organization: 'maker', name: '앱 팀', members };
  directory.addWorkspace(workspace);
  return workspace;
}

/** 관리자가 혼자 들어가 있고, 초대한 사람만 아는 프로젝트예요. */
export function projectIn(database: SharedDatabase, workspace: string, name: string, id = newId()): Project {
  const project = { id, workspace, name, private: true };
  new SqliteDirectoryRepository(database).addProject(project);
  new SqliteTeamRepository(database).add(id, foundedBy({ id: MANAGER, name: '나' }, LEADING), MANAGER);
  return project;
}

/** `teamIn`의 조직에서 CEO, CTO, CFO를 맡은 사람을 바꿔요. */
export function led(database: SharedDatabase, chiefs: Chief[]): void {
  const directory = new SqliteDirectoryRepository(database);
  const teams = new SqliteTeamRepository(database);
  directory.keepOrganization({ ...directory.organization('maker')!, chiefs });
  teams.add('shop', withChiefs(teams.latest('shop'), chiefs), MANAGER);
}

/** 관리자가 혼자 든 프로젝트의 팀이에요. 같은 파일로 다시 부르면 그 팀을 이어서 써요. */
export function teamIn(database: SharedDatabase): TeamService {
  const accounts = new SqliteAccountRepository(database);
  const directory = new SqliteDirectoryRepository(database);
  const teams = new SqliteTeamRepository(database);
  const place = new Place('shop', 'maker', '/data/projects/shop');
  if (!accounts.person(MANAGER)) projectIn(database, founded(database).id, 'Shop', place.id);
  const accountService = new AccountService(accounts, directory, teams);
  return new TeamService(teams, directory, accountService, place);
}
