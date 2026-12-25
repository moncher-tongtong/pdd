import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PROJECT_MIGRATIONS, ProjectDatabase } from './project-database.js';
import { JOBS } from '../../features/agent/constants/agent.constant.js';
import { CHIEFS } from '../../features/team/constants/team.constant.js';
import { foundedBy } from '../../features/team/team.service.js';
import { SHARED_MIGRATIONS, SharedDatabase } from './shared-database.js';
import { migrate } from './sqlite-database.js';
import { SqliteAgentRepository } from './sqlite-agent.repository.js';
import { SqliteDirectoryRepository } from './sqlite-directory.repository.js';
import { SqliteRequestChatRepository } from './sqlite-request-chat.repository.js';
import { SqliteTeamRepository } from './sqlite-team.repository.js';

let root: string;
let path: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-sqlite-'));
  path = join(root, 'pdd.db');
});
afterEach(() => rmSync(root, { recursive: true }));

/** 파일을 열어 `work`를 하고 닫아요. */
function at<Result>(work: (connection: DatabaseSync) => Result): Result {
  using connection = new DatabaseSync(path);
  return work(connection);
}

it('이미 내보낸 표의 순서는 고칠 수 없어요', () => {
  const hashed = (migrations: readonly string[]): string[] =>
    migrations.map((sql) => createHash('sha256').update(sql).digest('hex'));
  // 표를 고칠 때는 SQL을 뒤에 더하고 그 해시도 여기에 더해요. 있던 해시는 바꾸지 않아요.
  expect(hashed(SHARED_MIGRATIONS)).toEqual([
    'a520d15933fb535218dddb2c0bdc7a7708124e7181d5a1439e7ed5f7281ea790',
    'a95b8310216c229253a8550ec7c2848397d37586d2103344b0f319fb8c9b410a',
    '03c3c4d20f699920c24c4e92f4b92bc07568cf33255cb3bef6166907aaff9f77',
    '405360fa173cf05562209324fea7b71dd09d38e38c823dd12beae79aa26f2257',
    '2f17d6c7c3e50709ed596eeaea2f9d0e9f11ca71f965c3f866066f57ac2ce379',
    'a87dd1f37e78f12aa86fa92eccc314ddbac1eb05bf6f58ca8048b13d7f313efd',
    'eefb7371a88b18a68c5f8d2264518696caef94b4c295302ecdb2419fcb4ad4aa',
  ]);
  expect(hashed(PROJECT_MIGRATIONS)).toEqual([
    '89a7ecc175b6f62bcfe8b421889c9d388866636e01cdb74cc3358ffa06928bf5',
    'd6733a0aab7f915e25ff0a19ea2d6988a63e29e7610a5127b688d41db492db00',
    '28d1f146060b04f7c95b0efea0f35f3b97e252fb53d4e0b451f71192e2b1e55f',
    'a2f59a2e3a66ceb6845e886db9159e1e3bb2d742cdc6767502e9ee7e3314d590',
    '93ad0d65105b23c09ca84ef5e78a5994422f4bb006186ddf27978d263426177f',
    'ef70b83bb4deb431ef9460d84c44cbf2ebbbf2b736ed39085b0536839804ac2b',
    'b4be9eda1932b9b9fa4b635d758877ce77c767d47fcf54f686801b47ded99b70',
    '0e2c756b653cb9406ccee22c20296307a022e09ba3e75a3888cd6b96eedee9a5',
  ]);
});

it('앞의 서버가 만든 파일은 적힌 것을 두고 아직 하지 않은 것만 해요', () => {
  const first = 'CREATE TABLE note (text TEXT NOT NULL) STRICT;';
  const second = "ALTER TABLE note ADD COLUMN author TEXT NOT NULL DEFAULT '민지';";
  at((connection) => {
    migrate(connection, [first]);
    connection.exec("INSERT INTO note (text) VALUES ('남겨요')");
  });
  for (let time = 0; time < 2; time++) at((connection) => migrate(connection, [first, second]));
  expect(at((connection) => connection.prepare('SELECT * FROM note').all())).toEqual([
    { text: '남겨요', author: '민지' },
  ]);
});

it('조직의 첫 관리자가 모든 프로젝트에서 CEO, CTO, CFO를 맡고, 결정은 처음 그대로 둔 팀만 바꿔요', () => {
  const needs = [{ role: 'planner', count: 1 }];
  const untouched = {
    roles: [{ id: 'planner', label: '기획' }],
    policies: [
      {
        id: 'business',
        label: '비즈니스',
        when: '돈을 받거나 쓰는 것, 계약이나 법에 걸리는 것, 이미 쓰는 사람에게 한 약속을 바꾸는 것',
        needs,
      },
      {
        id: 'tech',
        label: '기술',
        when: '나중에 되돌리기 어려운 저장 방식이나 구조, 새로 들이는 바깥 서비스, 보안과 개인 정보',
        needs,
      },
    ],
    ideaQuorum: 1,
    members: [
      { id: 'na', roles: ['planner'], manages: true },
      { id: 'minji', roles: [], manages: false },
    ],
  };
  const owner = { id: 'planner', label: '대표' };
  const touched = {
    ...untouched,
    roles: [owner],
    members: [{ id: 'minji', roles: ['planner'], manages: true }],
  };
  at((connection) => {
    migrate(connection, SHARED_MIGRATIONS.slice(0, 1));
    connection.exec(`
      INSERT INTO person (id, created_at, name) VALUES ('na', 1, '나'), ('minji', 1, '민지');
      INSERT INTO organization (id, created_at, name) VALUES ('o', 1, '조직');
      INSERT INTO organization_manager (organization_id, person) VALUES ('o', 'na'), ('o', 'minji');
      INSERT INTO workspace (id, organization_id, created_at, name) VALUES ('w', 'o', 1, '팀');
      INSERT INTO project (id, workspace_id, created_at, name, private)
        VALUES ('untouched', 'w', 1, '가', 0), ('touched', 'w', 1, '나', 0);
    `);
    const add = connection.prepare(
      "INSERT INTO team (project_id, created_at, author, body) VALUES (?, 1, 'na', ?)",
    );
    add.run('untouched', JSON.stringify(untouched));
    add.run('touched', JSON.stringify(untouched));
    add.run('touched', JSON.stringify(touched));
  });
  const database = new SharedDatabase(path);
  const teams = new SqliteTeamRepository(database);
  const directory = new SqliteDirectoryRepository(database);
  const chiefs = CHIEFS.map(({ id: role }) => ({ role, person: 'na' }));
  expect(directory.organization('o')!.chiefs).toEqual(chiefs);
  const founded = foundedBy({ id: 'na', name: '나' }, chiefs);
  const minji = { id: 'minji', name: '민지', roles: [], manages: false };
  expect(teams.latest('untouched')).toEqual({ ...founded, members: [...founded.members, minji] });
  expect(teams.latest('touched')).toEqual({
    ...touched,
    roles: [...CHIEFS, owner],
    policies: [
      touched.policies[0],
      {
        ...touched.policies[1],
        when: '나중에 되돌리기 어려운 저장 방식이나 구조, 새로 쓰는 외부 서비스, 보안과 개인 정보',
      },
    ],
    members: [
      { ...touched.members[0], name: '민지' },
      { id: 'na', name: '나', roles: ['ceo', 'cto', 'cfo'], manages: false },
    ],
  });
  expect(directory.projectsOf('na').map(({ id }) => id)).toEqual(['untouched', 'touched']);
});

it('앞에서 고른 에이전트는 프로젝트의 AI 설정으로 옮기고, 하던 대화도 이어 가요', () => {
  at((connection) => {
    migrate(connection, PROJECT_MIGRATIONS.slice(0, 6));
    connection.exec(`
      INSERT INTO agent_choice (created_at, author, agent) VALUES (1, 'na', 'claude'), (2, 'na', 'codex');
      INSERT INTO feature_request (id, created_at, label, idea, deploy_now, direct, author, participants)
        VALUES ('share', 1, '공유', '보내요.', 1, 0, 'na', '[]');
      INSERT INTO chat_session (request_id, agent, seat, session) VALUES ('share', 'codex', 'mac', 'thread');
    `);
  });
  const database = new ProjectDatabase(path);
  const shared = new SharedDatabase(join(root, 'shared.db'));
  const agents = new SqliteAgentRepository(database, shared, 'shop');
  expect(JOBS.map((job) => agents.latest(job))).toEqual(JOBS.map(() => ({ choice: { agent: 'codex' } })));
  const chat = new SqliteRequestChatRepository(database);
  expect(chat.session('share', { agent: 'codex', options: { guides: [] } }, 'mac')).toBe('thread');
});

it('하다가 실패한 것은 처음부터 다시 해요', () => {
  const [first, second] = ['CREATE TABLE a (id TEXT) STRICT;', 'CREATE TABLE b (id TEXT) STRICT;'];
  expect(() =>
    at((connection) => migrate(connection, [first, `${second} CREATE TABLE a (id TEXT);`])),
  ).toThrow('table a already exists');
  at((connection) => migrate(connection, [first, second]));
});

it('더 새로운 서버가 만든 파일은 열지 않아요', () => {
  at((connection) => connection.exec(`PRAGMA user_version = ${PROJECT_MIGRATIONS.length + 1}`));
  const database = new ProjectDatabase(path);
  // 한 번 받지 않은 파일을 다음에 부를 때도 받지 않아요.
  for (let time = 0; time < 2; time++)
    expect(() => database.all('SELECT 1')).toThrow('더 새로운 버전의 서버가 만든 파일');
});

it('버전을 적지 않던 서버가 만든 파일은 열지 않고 개발용 데이터를 지우라고 알려요', () => {
  at((connection) => connection.exec('CREATE TABLE idea (id TEXT)'));
  expect(() => new ProjectDatabase(path).all('SELECT 1')).toThrow('.build/dev를 지우고');
});
