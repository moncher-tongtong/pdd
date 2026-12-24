import type { OpenAPIObject } from '@nestjs/swagger';
import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import type { Seed } from '../src/dev/seed.js';
import { FeatureRequestService } from '../src/features/feature-request/feature-request.service.js';
import { IdeaRepository } from '../src/features/idea/interfaces/idea-repository.interface.js';
import { RequestBuildRepository } from '../src/features/request-build/interfaces/request-build-repository.interface.js';
import { RequestPrdRepository } from '../src/features/request-prd/interfaces/request-prd-repository.interface.js';
import { TaskRepository } from '../src/features/task/interfaces/task-repository.interface.js';
import { TeamRepository } from '../src/features/team/interfaces/team-repository.interface.js';
import { listening, PRD, projectAt, served, signedIn, told } from './server.js';
import type { Served } from './server.js';

type Method = 'get' | 'post' | 'put' | 'delete';

/** 주소에서 id 바로 앞에 오는 말마다 그 id예요. */
type Ids = Record<string, string>;

/** 문서가 글의 모양을 적는 칸 가운데 여기서 보는 것이에요. */
interface Schema {
  $ref?: string;
  allOf?: Schema[];
  enum?: string[];
  type?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
}

interface Call {
  method: Method;
  /** `/api/ideas/{id}`처럼 id의 자리를 비워 둔 주소예요. */
  path: string;
  body?: object;
}

/** 조직 하나를 혼자 관리하는 사람이에요. */
interface Party extends Seed {
  organization: string;
  /** 그 조직의 프로젝트가 붙은 주소예요. */
  at: string;
  Cookie: string;
}

/** 어디에도 없는 id예요. 의견의 번호가 될 수 있게 숫자로 적어요. */
const NONE = '999';

let on: Served;
let minji: Party;
let harin: Party;

beforeEach(async () => {
  on = await served();
  minji = { ...on, organization: '', Cookie: await signedIn(on, 'minji') };
  minji.organization = (await ask(minji, 'get', '/api/directory')).body.organizations[0].id;
  harin = { ...minji, Cookie: await signedIn(on, 'harin') };
  harin.person = (await ask(harin, 'get', '/api/session')).body.me.id;
  const { body } = await ask(harin, 'post', '/api/organizations', { name: '작업실' });
  [harin.organization, harin.workspace] = [body.id, body.workspace];
  harin.at = on.register('Room', harin);
});
afterEach(() => on.close());

const ask = ({ Cookie }: Party, method: Method, address: string, body?: object): request.Test =>
  request(on.server)[method](address).set({ Cookie }).send(body);

/** 그 사람의 조직과 프로젝트에 무엇이든 하나씩 두고 그 id를 돌려줘요. */
async function filled({ organization, workspace, person, at }: Party, id: string): Promise<Ids> {
  const app = await projectAt(on, at);
  const project = at.slice('/projects/'.length);
  const text = { label: id, author: person };

  const ideas = app.get<IdeaRepository>(IdeaRepository);
  ideas.add({ ...text, id, body: id, createdAt: 0 });
  ideas.addOpinion(id, { author: person, text: id, createdAt: 0 });

  const requests = app.get(FeatureRequestService);
  const direct = `${id}-direct`;
  requests.open({ ...text, id, idea: id, participants: [person], direct: false });
  requests.open({ ...text, id: direct, idea: id, participants: [person], direct: true });
  app.get<RequestPrdRepository>(RequestPrdRepository).add(id, PRD);
  const tasks = app.get<TaskRepository>(TaskRepository);
  tasks.save({ id, kind: 'prd', requestId: id, prdVersion: 1, createdAt: 0, state: 'waiting', votes: [] });

  const builds = app.get<RequestBuildRepository>(RequestBuildRepository);
  builds.wait(id, 1, false);
  const [build] = builds.waiting();
  builds.start(build.id, 1, {});
  builds.pass(build, {
    range: { base: id, head: id },
    files: [],
    shots: { [id]: new Uint8Array(1) },
  });
  builds.finish(build.id, { held: id, merged: false });

  const teams = app.get<TeamRepository>(TeamRepository);
  const policies = [{ id, label: id, when: id, needs: [{ role: id, count: 1 }] }];
  teams.add(project, { ...teams.latest(project), roles: [{ id, label: id }], policies }, person);

  return {
    organizations: organization,
    workspaces: workspace,
    projects: project,
    people: person,
    members: person,
    roles: id,
    policies: id,
    ideas: id,
    opinions: String(ideas.findAll().at(-1)!.opinions[0].id),
    requests: id,
    requestId: id,
    direct,
    tasks: id,
    shots: id,
    runners: on.macOf(person),
  };
}

/** 꼭 적어야 하는 칸을 모두 채운 글이에요. 글이 모자라서가 아니라 id 때문에 받지 않는지 보게 해요. */
function sample(schema: Schema, schemas: Record<string, Schema>): unknown {
  const named = schema.$ref ? schemas[schema.$ref.split('/').at(-1)!] : schema.allOf?.[0];
  if (named) return sample(named, schemas);
  if (schema.enum) return schema.enum[0];
  if (schema.type === 'array') return [sample(schema.items!, schemas)];
  if (schema.type === 'object')
    return Object.fromEntries(
      (schema.required ?? []).map((name) => [name, sample(schema.properties![name], schemas)]),
    );
  return { string: 'x', number: 1, boolean: true }[schema.type!];
}

/** 문서에 적힌 모든 요청이에요. 주소 뒤에 꼭 붙여야 하는 값도 id로 봐요. */
const callsOf = ({ paths, components }: OpenAPIObject, at = ''): Call[] =>
  Object.entries(paths).flatMap(([path, { get, post, put, delete: remove }]) =>
    Object.entries({ get, post, put, delete: remove }).flatMap(([method, operation]) => {
      if (!operation) return [];
      const parameters = (operation.parameters ?? []) as { in: string; name: string; required?: boolean }[];
      const asked = parameters.filter((parameter) => parameter.in === 'query' && parameter.required);
      const form = operation.requestBody as { content: Record<string, { schema: Schema }> } | undefined;
      const schema = form?.content['application/json'].schema;
      return {
        method: method as Method,
        path: [at + path, ...asked.map(({ name }) => `${name}={${name}}`)].join('?'),
        body: schema && (sample(schema, components!.schemas as Record<string, Schema>) as object),
      };
    }),
  );

const everyCall = async (): Promise<Call[]> => [
  ...callsOf(describeApi(on.app)),
  ...callsOf(describeApi(await projectAt(on, on.at)), '/projects/{project}'),
];

/** 주소에 비워 둔 자리를 `ids`로 채워요. 몇 번째 자리냐에 따라 다른 것으로 채울 수 있어요. */
function addressed(path: string, ids: (index: number) => Ids): string {
  let index = 0;
  return path.replace(/(\w+)([/=])\{\w+\}/g, (_, before: string, sign: string) => {
    const known = ids(index++);
    expect(Object.keys(known), `${path}: ${before} 뒤에 오는 id를 filled에 더해요.`).toContain(before);
    return before + sign + known[before];
  });
}

/** 비워 둔 자리 가운데 한 군데 넘게 `foreign`으로, 나머지는 `mine`으로 채운 모든 주소예요. */
const mixed = (path: string, mine: Ids, foreign: Ids): string[] =>
  Array.from({ length: 2 ** (path.split('{').length - 1) - 1 }, (_, chosen) =>
    addressed(path, (index) => (((chosen + 1) >> index) & 1 ? foreign : mine)),
  );

describe('서로 볼 수 없는 조직', () => {
  it('남의 조직에 있는 것은 어느 주소로 불러도 없는 것과 똑같이 답해요', async () => {
    const mine = await filled(harin, 'mine');
    // 의견의 번호는 프로젝트마다 1부터 세요. 민지의 것이 하린의 것과 겹치지 않게 하나를 먼저 둬요.
    await filled(minji, 'before');
    const theirs = await filled(minji, 'theirs');
    const none = Object.fromEntries(Object.keys(mine).map((before) => [before, NONE]));

    for (const { method, path, body } of await everyCall()) {
      // Mac의 id는 앱이 만들고 사람마다 따로 세요. 다음 테스트에서 따로 봐요.
      if (path === '/api/runners/{id}') continue;
      const answers = (foreign: Ids): Promise<string[]> =>
        Promise.all(
          mixed(path, mine, foreign).map(async (address) => {
            const { status, text } = await ask(harin, method, address, body);
            return `${status} ${text}`;
          }),
        );
      const hidden = await answers(theirs);
      expect([method, path, hidden]).toEqual([method, path, await answers(none)]);
      for (const answer of hidden) expect(answer, `${method} ${path}`).toMatch(/^40[349] /);
      const own = addressed(path, () => theirs);
      if (method === 'get' && own !== path) await ask(minji, method, own).expect(200);
    }
  });

  it('남의 Mac과 같은 id로 알리면 내 Mac이 따로 생기고, 그 사람의 Mac은 그대로예요', async () => {
    const id = on.macOf(minji.person);
    const theirs = `/api${minji.at}/runner`;
    const runners = `/api/runners/${id}`;
    const { body: pass } = await ask(minji, 'put', runners, { name: '민지의 Mac' }).expect(200);
    await ask(harin, 'put', runners, { name: '하린의 Mac' }).expect(200);
    await ask(harin, 'put', theirs, { runner: id }).expect(404);
    await request(on.server)
      .put(`/runner${minji.at}/definition`)
      .set({ Authorization: `Bearer ${pass.token}` })
      .send({})
      .expect(204);
    const { body } = await ask(minji, 'get', '/api/directory').expect(200);
    expect(body.organizations[0].workspaces[0].projects).toMatchObject([
      { mac: { id, name: '민지의 Mac', mine: true } },
    ]);
  });

  it('글에 남의 조직이나 워크스페이스, Mac을 적어도 없는 것과 똑같이 답해요', async () => {
    const project = harin.at.slice('/projects/'.length);
    const made = (organization: string) =>
      ask(harin, 'post', '/api/workspaces', { organization, name: '새 팀' }).expect(404);
    expect((await made(minji.organization)).text).toBe((await made(NONE)).text);
    const moved = (workspace: string) =>
      ask(harin, 'post', `/api/projects/${project}/move`, { workspace }).expect(403);
    expect((await moved(minji.workspace)).text).toBe((await moved(NONE)).text);

    const [mine, theirs] = [on.macOf(harin.person), on.macOf(minji.person)];
    const started = (workspace: string, runner: string) =>
      ask(harin, 'post', '/api/projects', { workspace, name: '새 앱', runner }).expect(404);
    expect((await started(minji.workspace, mine)).text).toBe((await started(NONE, mine)).text);
    expect((await started(harin.workspace, theirs)).text).toBe((await started(harin.workspace, NONE)).text);
    const linked = (runner: string) =>
      ask(harin, 'put', `/api/projects/${project}/runner`, { runner }).expect(404);
    expect((await linked(theirs)).text).toBe((await linked(NONE)).text);
  });

  it('초대 코드로 한 조직에 모여도 저마다의 다른 조직은 보이지 않아요', async () => {
    const people = `/api/workspaces/${harin.workspace}/people`;
    const { body: added } = await ask(harin, 'post', people, { name: '민지' }).expect(201);
    const { body: invite } = await ask(harin, 'post', `${people}/${added.id}/invite`).expect(201);
    await ask(minji, 'post', '/api/invites/accept', { code: invite.code }).expect(200);
    const { body } = await ask(minji, 'get', '/api/directory').expect(200);
    const titles = body.organizations.map(({ title }: { title: string }) => title);
    expect(titles).toEqual(['민지네', '작업실']);

    const mine = await filled(harin, 'mine');
    const theirs = await filled(minji, 'theirs');
    const secrets = [...Object.values(theirs), '민지네', 'Shop'].filter(
      (each) => ![minji.person, theirs.opinions].includes(each),
    );
    for (const { method, path } of await everyCall()) {
      // 이어서 알리는 것은 끝나지 않아요. 다음 테스트에서 따로 봐요.
      if (method !== 'get' || path === '/api/live') continue;
      const address = addressed(path, () => mine);
      const { body: answer } = await ask(harin, method, address).expect(200);
      const leaked = secrets.filter((secret) => JSON.stringify(answer).includes(secret));
      expect([path, leaked]).toEqual([path, []]);
    }
  });

  it('프로젝트의 관리자는 제가 만든 초대 코드로 나중에 조직이나 워크스페이스의 관리자가 된 자리에 들어가지 못해요', async () => {
    const members = `${minji.at}/api/team/members`;
    const invited = async (by: Party, name: string): Promise<{ id: string; code: string }> => {
      const seat = { name, roles: [], manages: true, guest: true };
      const { id } = (await ask(by, 'post', members, seat).expect(201)).body;
      const { code } = (await ask(by, 'post', `${members}/${id}/invite`).expect(201)).body;
      return { id, code };
    };
    const { code: entry } = await invited(minji, '하린');
    await ask(harin, 'post', '/api/invites/accept', { code: entry }).expect(200);
    for (const place of [`organizations/${minji.organization}`, `workspaces/${minji.workspace}`]) {
      const { id, code } = await invited(harin, '지민');
      await ask(minji, 'put', `/api/${place}/people/${id}`, { manages: true }).expect(200);
      await ask(harin, 'post', '/api/invites/accept', { code }).expect(403);
    }
    const { body } = await ask(harin, 'get', '/api/directory').expect(200);
    expect(body.organizations[0]).toMatchObject({ manages: false, workspaces: [{ guest: true }] });
  });

  it('남의 조직에서 바뀐 것은 알리지 않고, 내 조직에서 바뀐 것은 알려요', async () => {
    const url = await listening(on);
    const [mine, theirs] = await Promise.all(
      [harin, minji].map(async ({ Cookie }) => told(await fetch(`${url}/api/live`, { headers: { Cookie } }))),
    );
    await ask(minji, 'put', `/api/organizations/${minji.organization}`, { name: '민지네 회사' }).expect(200);
    await expect(theirs.next()).resolves.toMatchObject({ value: { topic: 'directory' } });
    const before = await filled(minji, 'theirs');
    await expect(theirs.next()).resolves.toMatchObject({
      value: { project: before.projects, topic: 'idea' },
    });
    const { projects: project } = await filled(harin, 'mine');
    await expect(mine.next()).resolves.toMatchObject({ value: { project, topic: 'idea' } });
  });
});
