import type { DatabaseSync } from 'node:sqlite';
import { Subject } from 'rxjs';
import { migrate, SqliteDatabase } from './sqlite-database.js';

/**
 * 모든 프로젝트가 함께 쓰는 표를 만들고 고친 차례예요. 내보낸 것은 고치지 않고 뒤에 더해요.
 *
 * `team`에는 팀을 바꿀 때마다 한 줄씩 쌓고, 가장 나중 것이 지금의 팀이에요.
 *
 * `project_member`는 지금의 팀에 있는 사람이에요. 팀을 쌓을 때마다 다시 적어서, 사람으로 프로젝트를 바로 찾아요.
 *
 * `seat`은 사람이 다루거나, 워크스페이스나 프로젝트에 들어가 있는 조직이에요. 한 조직이 여러 번 나올 수 있어요.
 *
 * `audit`은 운영자가 바꾼 일이에요. 지운 것도 남아서 다른 표를 가리키지 않아요.
 *
 * `feature_switch`는 운영자가 끄고 켠 기능이에요. 조직이 비어 있는 줄은 따로 정하지 않은 모든 조직의 것이에요.
 *
 * 둘째는 역할과 결정을 처음 그대로 둔 팀에 CEO, CTO, CFO를 두고, 기획을 맡던 사람에게 셋을 모두 맡겨요.
 *
 * 셋째는 CEO, CTO, CFO를 조직의 것으로 옮겨요. 조직의 첫 관리자에게 셋을 모두 맡기고 조직의 모든 프로젝트에 들여요.
 */
export const SHARED_MIGRATIONS = [
  `
  CREATE TABLE person (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    github_id INTEGER UNIQUE,
    login TEXT,
    name TEXT NOT NULL,
    seen_at REAL,
    suspended_at REAL,
    suspended_reason TEXT,
    CHECK ((github_id IS NULL) = (login IS NULL)),
    CHECK ((suspended_at IS NULL) = (suspended_reason IS NULL))
  ) STRICT;
  CREATE TABLE sign_in (
    hash TEXT PRIMARY KEY,
    person TEXT NOT NULL REFERENCES person (id),
    challenge TEXT NOT NULL,
    expires_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE session (
    hash TEXT PRIMARY KEY,
    person TEXT NOT NULL REFERENCES person (id),
    expires_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE invite (
    person TEXT PRIMARY KEY REFERENCES person (id),
    hash TEXT NOT NULL UNIQUE,
    inviter TEXT NOT NULL REFERENCES person (id),
    expires_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE organization (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    name TEXT NOT NULL,
    suspended_at REAL,
    suspended_reason TEXT,
    CHECK ((suspended_at IS NULL) = (suspended_reason IS NULL))
  ) STRICT;
  CREATE TABLE organization_manager (
    organization_id TEXT NOT NULL REFERENCES organization (id),
    person TEXT NOT NULL REFERENCES person (id),
    PRIMARY KEY (organization_id, person)
  ) STRICT;
  CREATE TABLE workspace (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL REFERENCES organization (id),
    created_at REAL NOT NULL,
    name TEXT NOT NULL
  ) STRICT;
  CREATE TABLE workspace_member (
    workspace_id TEXT NOT NULL REFERENCES workspace (id),
    person TEXT NOT NULL REFERENCES person (id),
    manages INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, person)
  ) STRICT;
  CREATE TABLE runner (
    person TEXT NOT NULL REFERENCES person (id),
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    session_hash TEXT REFERENCES session (hash) ON DELETE SET NULL,
    PRIMARY KEY (person, id)
  ) STRICT;
  CREATE TABLE project (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace (id),
    created_at REAL NOT NULL,
    name TEXT NOT NULL,
    private INTEGER NOT NULL,
    archived_at REAL,
    runner_person TEXT,
    runner_id TEXT,
    unlinked_at REAL,
    FOREIGN KEY (runner_person, runner_id) REFERENCES runner (person, id)
  ) STRICT;
  CREATE TABLE team (
    id INTEGER PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES project (id),
    created_at REAL NOT NULL,
    author TEXT NOT NULL REFERENCES person (id),
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE project_member (
    project_id TEXT NOT NULL REFERENCES project (id),
    person TEXT NOT NULL REFERENCES person (id),
    PRIMARY KEY (project_id, person)
  ) STRICT;
  CREATE TABLE mute (
    project_id TEXT NOT NULL REFERENCES project (id),
    person TEXT NOT NULL REFERENCES person (id),
    removed_at REAL,
    PRIMARY KEY (project_id, person)
  ) STRICT;
  CREATE TABLE audit (
    id INTEGER PRIMARY KEY,
    at REAL NOT NULL,
    operator_id INTEGER NOT NULL,
    operator_login TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL,
    label TEXT NOT NULL,
    reason TEXT NOT NULL
  ) STRICT;
  CREATE TABLE feature_switch (
    id TEXT NOT NULL,
    organization_id TEXT NOT NULL DEFAULT '',
    is_on INTEGER NOT NULL,
    PRIMARY KEY (id, organization_id)
  ) STRICT;
  CREATE VIEW seat AS
    SELECT organization_id, person FROM organization_manager
    UNION ALL SELECT organization_id, person FROM workspace JOIN workspace_member ON workspace_id = workspace.id
    UNION ALL SELECT organization_id, person FROM workspace JOIN project ON workspace_id = workspace.id
      JOIN project_member ON project_id = project.id;
  CREATE INDEX team_project ON team (project_id);
  CREATE INDEX session_person ON session (person);
  CREATE INDEX workspace_organization ON workspace (organization_id);
  CREATE INDEX project_workspace ON project (workspace_id);
  CREATE INDEX project_runner ON project (runner_person, runner_id);
  CREATE INDEX runner_session ON runner (session_hash);
  CREATE INDEX workspace_member_person ON workspace_member (person);
  CREATE INDEX project_member_person ON project_member (person);
  CREATE INDEX organization_manager_person ON organization_manager (person);
`,
  `
  INSERT INTO team (project_id, created_at, author, body)
  SELECT project_id, unixepoch('subsec'), author, json_set(
    body,
    '$.roles', json('[{"id":"ceo","label":"CEO"},{"id":"cto","label":"CTO"},{"id":"cfo","label":"CFO"}]'),
    '$.policies', json('[
      {"id":"business","label":"비즈니스","when":"제품이 누구를 위한 것인지 바꾸는 것, 계약이나 법에 걸리는 것, 이미 쓰는 사람에게 한 약속을 바꾸는 것","needs":[{"role":"ceo","count":1}]},
      {"id":"tech","label":"기술","when":"나중에 되돌리기 어려운 저장 방식이나 구조, 새로 들이는 바깥 서비스, 보안과 개인 정보","needs":[{"role":"cto","count":1}]},
      {"id":"finance","label":"재무","when":"사용자에게 돈을 받을지와 그 값, 다달이 나가거나 한 번에 크게 쓰는 돈","needs":[{"role":"cfo","count":1}]}
    ]'),
    '$.members', json((
      SELECT json_group_array(json_set(
        value, '$.roles', json(iif(value -> '$.roles' = '[]', '[]', '["ceo","cto","cfo"]'))
      )) FROM json_each(body, '$.members')
    ))
  )
  FROM team
  WHERE id IN (SELECT MAX(id) FROM team GROUP BY project_id)
    AND body -> '$.roles' = '[{"id":"planner","label":"기획"}]'
    AND body -> '$.policies' = '[{"id":"business","label":"비즈니스","when":"돈을 받거나 쓰는 것, 계약이나 법에 걸리는 것, 이미 쓰는 사람에게 한 약속을 바꾸는 것","needs":[{"role":"planner","count":1}]},{"id":"tech","label":"기술","when":"나중에 되돌리기 어려운 저장 방식이나 구조, 새로 들이는 바깥 서비스, 보안과 개인 정보","needs":[{"role":"planner","count":1}]}]';
`,
  `
  CREATE TABLE organization_chief (
    organization_id TEXT NOT NULL REFERENCES organization (id),
    role TEXT NOT NULL,
    person TEXT NOT NULL REFERENCES person (id),
    PRIMARY KEY (organization_id, role, person)
  ) STRICT;
  CREATE INDEX organization_chief_person ON organization_chief (person);
  INSERT INTO organization_chief (organization_id, role, person)
    SELECT organization_id, value, person FROM organization_manager JOIN json_each('["ceo","cto","cfo"]')
      WHERE organization_manager.rowid IN (SELECT MIN(rowid) FROM organization_manager GROUP BY organization_id);
  INSERT INTO team (project_id, created_at, author, body)
  SELECT project_id, unixepoch('subsec'), chief.person, json_set(
    body,
    '$.roles', json((
      SELECT json_group_array(json(role)) FROM (
        SELECT value AS role FROM json_each('[{"id":"ceo","label":"CEO"},{"id":"cto","label":"CTO"},{"id":"cfo","label":"CFO"}]')
        UNION ALL
        SELECT value FROM json_each(body, '$.roles') WHERE value ->> '$.id' NOT IN ('ceo', 'cto', 'cfo')
      )
    )),
    '$.members', json((
      SELECT json_group_array(json(member)) FROM (
        SELECT json_set(value, '$.roles', json((
          SELECT json_group_array(id) FROM (
            SELECT value AS id FROM json_each('["ceo","cto","cfo"]') WHERE seat.value ->> '$.id' = chief.person
            UNION ALL
            SELECT value FROM json_each(seat.value, '$.roles') WHERE value NOT IN ('ceo', 'cto', 'cfo')
          )
        ))) AS member FROM json_each(body, '$.members') AS seat
        UNION ALL
        SELECT json_object('id', chief.person, 'roles', json('["ceo","cto","cfo"]'), 'manages', json('false'))
          WHERE NOT EXISTS (SELECT 1 FROM json_each(body, '$.members') WHERE value ->> '$.id' = chief.person)
      )
    ))
  )
  FROM team
  JOIN project ON project.id = project_id
  JOIN workspace ON workspace.id = workspace_id
  JOIN organization_chief AS chief ON chief.organization_id = workspace.organization_id AND chief.role = 'ceo'
  WHERE team.id IN (SELECT MAX(id) FROM team GROUP BY project_id);
  INSERT OR IGNORE INTO project_member (project_id, person)
    SELECT project.id, person FROM project
      JOIN workspace ON workspace.id = workspace_id
      JOIN organization_chief USING (organization_id);
`,
  `
  ALTER TABLE project ADD COLUMN repository TEXT;
  CREATE TABLE member_runner (
    project_id TEXT NOT NULL REFERENCES project (id),
    person TEXT NOT NULL,
    runner_id TEXT NOT NULL,
    PRIMARY KEY (project_id, person),
    FOREIGN KEY (person, runner_id) REFERENCES runner (person, id)
  ) STRICT;
  CREATE INDEX member_runner_runner ON member_runner (person, runner_id);
`,
  `
  UPDATE team SET body = replace(replace(replace(body,
    '"제품이 누구를 위한 것인지 바꾸는 것, 계약이나 법에 걸리는 것, 이미 쓰는 사람에게 한 약속을 바꾸는 것"',
    '"제품이 누구를 위한 것인지 바꾸는 것, 계약이나 법과 관련된 것, 이미 쓰는 사람에게 한 약속을 바꾸는 것"'),
    '"나중에 되돌리기 어려운 저장 방식이나 구조, 새로 들이는 바깥 서비스, 보안과 개인 정보"',
    '"나중에 되돌리기 어려운 저장 방식이나 구조, 새로 쓰는 외부 서비스, 보안과 개인 정보"'),
    '"사용자에게 돈을 받을지와 그 값, 다달이 나가거나 한 번에 크게 쓰는 돈"',
    '"사용자에게 돈을 받을지와 그 가격, 매달 나가거나 한 번에 크게 쓰는 비용"');
`,
  `
  CREATE TABLE member_agent (
    project_id TEXT NOT NULL REFERENCES project (id),
    person TEXT NOT NULL REFERENCES person (id),
    job TEXT NOT NULL,
    body TEXT NOT NULL,
    PRIMARY KEY (project_id, person, job)
  ) STRICT;
`,
  'ALTER TABLE project ADD COLUMN map_synced_at REAL;',
];

/** 이 서버를 쓰는 사람과, 조직부터 프로젝트까지 누가 어디에 들어가는지를 두는 파일이에요. */
export class SharedDatabase extends SqliteDatabase {
  /** 거기 있는 사람이 보는 것이 바뀐 조직의 id예요. */
  readonly changes = new Subject<string>();
  /** 알림을 끄거나 켠 사람의 id예요. */
  readonly mutes = new Subject<string>();
  /** 쓸 수 있는 기능이 바뀐 조직의 id예요. */
  readonly switches = new Subject<string>();

  /** 이 사람이 다루거나, 워크스페이스나 프로젝트에 들어가 있는 조직의 id예요. */
  organizationsOf(person: string): string[] {
    return this.all(
      `SELECT id FROM organization WHERE id IN (SELECT organization_id FROM seat WHERE person = ?)
         ORDER BY created_at, rowid`,
      person,
    ).map(({ id }) => id as string);
  }

  /** 이 프로젝트가 있는 조직에 알려요. */
  tellOrganizationOf(project: string): void {
    const [{ organization_id }] = this.all(
      'SELECT organization_id FROM workspace JOIN project ON workspace_id = workspace.id WHERE project.id = ?',
      project,
    );
    this.changes.next(organization_id as string);
  }

  /** 이 사람이 있는 조직마다 알려요. */
  tellOrganizationsOf(person: string): void {
    for (const organization of this.organizationsOf(person)) this.changes.next(organization);
  }

  /** 지우기 전의 것이 로그(WAL)에 남아 있어요. 지운 사람과 조직의 이름이 파일에 남지 않게 비워요. */
  clearLog(): void {
    this.all('PRAGMA wal_checkpoint(TRUNCATE)');
  }

  protected prepare(connection: DatabaseSync): void {
    // 지운 자리를 0으로 덮어써요.
    connection.exec('PRAGMA secure_delete = ON');
    migrate(connection, SHARED_MIGRATIONS);
  }
}
