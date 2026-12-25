import type {
  Act,
  AdminOrganization,
  AdminPerson,
  AdminSwitch,
  Audit,
  AuditAction,
  Suspension,
} from '../../features/admin/entities/admin.entity.js';
import { AdminRepository } from '../../features/admin/interfaces/admin-repository.interface.js';
import type { SwitchId } from '../../features/feature-switch/entities/feature-switch.entity.js';
import type { SharedDatabase } from './shared-database.js';

type Row = ReturnType<SharedDatabase['all']>[number];

const now = (): number => Date.now() / 1000;

/** 지운 사람이 한 일을 볼 때 이름 대신 나와요. */
const LEFT = '나간 사람';

/** 사람을 지울 때 함께 지우는 것이에요. 모두 주인을 `person`에 적어요. */
const OWNED = ['session', 'sign_in', 'mute', 'member_agent', 'member_runner', 'runner'];

/** 자리만 만들어 두었거나 한 번도 쓰지 않고 지운, 어느 조직에도 없는 사람이에요. 쓴 적이 있으면 지운 뒤에도 쓴 때가 남아서 들지 않아요. */
const UNSEATED = 'github_id IS NULL AND seen_at IS NULL AND id NOT IN (SELECT person FROM seat)';

/** 고객이 이름을 적은 워크스페이스와 프로젝트는 세기만 해요. */
const ORGANIZATIONS = `
  SELECT id, name, created_at, suspended_at, suspended_reason,
    (SELECT count(*) FROM workspace WHERE organization_id = organization.id) AS workspaces,
    (SELECT count(*) FROM project JOIN workspace ON workspace.id = workspace_id
       WHERE organization_id = organization.id) AS projects,
    (SELECT count(DISTINCT person.id) FROM seat JOIN person ON person.id = person
       WHERE organization_id = organization.id AND github_id IS NOT NULL) AS people,
    (SELECT max(seen_at) FROM seat JOIN person ON person.id = person
       WHERE organization_id = organization.id) AS last_used_at,
    (SELECT json_group_array(login ORDER BY organization_manager.rowid)
       FROM organization_manager JOIN person ON person.id = person
       WHERE organization_id = organization.id AND login IS NOT NULL) AS managers
  FROM organization`;

const PEOPLE = `
  SELECT id, login, name, created_at, seen_at, suspended_at, suspended_reason,
    (SELECT json_group_array(json_object('id', organization.id, 'name', organization.name) ORDER BY created_at)
       FROM organization
       WHERE id IN (SELECT organization_id FROM seat WHERE person = person.id)) AS organizations
  FROM person WHERE github_id IS NOT NULL`;

const SET_SWITCH = 'INSERT OR REPLACE INTO feature_switch (id, organization_id, is_on) VALUES (?, ?, ?)';

export class SqliteAdminRepository extends AdminRepository {
  constructor(private readonly database: SharedDatabase) {
    super();
  }

  organizations(): AdminOrganization[] {
    return this.database.all(`${ORGANIZATIONS} ORDER BY created_at, rowid`).map(organizationIn);
  }

  organization(id: string): AdminOrganization | undefined {
    return this.database.all(`${ORGANIZATIONS} WHERE id = ?`, id).map(organizationIn).at(0);
  }

  projectsIn(organization: string): string[] {
    return this.database
      .all(
        'SELECT project.id FROM project JOIN workspace ON workspace.id = workspace_id WHERE organization_id = ?',
        organization,
      )
      .map(({ id }) => id as string);
  }

  people(): AdminPerson[] {
    return this.database.all(`${PEOPLE} ORDER BY created_at, rowid`).map(personIn);
  }

  person(id: string): AdminPerson | undefined {
    return this.database.all(`${PEOPLE} AND id = ?`, id).map(personIn).at(0);
  }

  switched(id: SwitchId): Pick<AdminSwitch, 'isOn' | 'overrides'> {
    const everyone = "SELECT is_on FROM feature_switch WHERE id = ? AND organization_id = ''";
    const overrides = `
      SELECT organization.id, name, is_on FROM feature_switch JOIN organization ON organization.id = organization_id
        WHERE feature_switch.id = ? ORDER BY created_at, organization.rowid`;
    return {
      isOn: this.database.all(everyone, id).every(({ is_on }) => is_on === 1),
      overrides: this.database.all(overrides, id).map((row) => ({
        organization: { id: row.id as string, name: row.name as string },
        isOn: row.is_on === 1,
      })),
    };
  }

  audits(count: number): Audit[] {
    return this.database.all('SELECT * FROM audit ORDER BY id DESC LIMIT ?', count).map((row) => ({
      id: row.id as number,
      at: row.at as number,
      operator: row.operator_login as string,
      action: row.action as AuditAction,
      target: row.target as string,
      label: row.label as string,
      reason: row.reason as string,
    }));
  }

  suspendOrganization(act: Act): void {
    this.acted('organization.suspend', act, () =>
      this.database.run(
        'UPDATE organization SET suspended_at = ?, suspended_reason = ? WHERE id = ?',
        now(),
        act.reason,
        act.target,
      ),
    );
    this.database.changes.next(act.target);
  }

  restoreOrganization(act: Act): void {
    this.acted('organization.restore', act, () =>
      this.database.run(
        'UPDATE organization SET suspended_at = NULL, suspended_reason = NULL WHERE id = ?',
        act.target,
      ),
    );
    this.database.changes.next(act.target);
  }

  deleteOrganization(act: Act): void {
    const { target } = act;
    const workspaces = 'SELECT id FROM workspace WHERE organization_id = ?';
    const projects = `SELECT id FROM project WHERE workspace_id IN (${workspaces})`;
    this.acted('organization.delete', act, () => {
      for (const table of ['mute', 'member_agent', 'member_runner', 'project_member', 'team'])
        this.database.run(`DELETE FROM ${table} WHERE project_id IN (${projects})`, target);
      for (const table of ['project', 'workspace_member'])
        this.database.run(`DELETE FROM ${table} WHERE workspace_id IN (${workspaces})`, target);
      for (const table of ['workspace', 'organization_manager', 'organization_chief', 'feature_switch'])
        this.database.run(`DELETE FROM ${table} WHERE organization_id = ?`, target);
      this.database.run('DELETE FROM organization WHERE id = ?', target);
      this.forgetUnseated();
    });
    this.database.clearLog();
    this.database.changes.next(target);
  }

  suspendPerson(act: Act): void {
    this.acted('person.suspend', act, () => {
      this.database.run(
        'UPDATE person SET suspended_at = ?, suspended_reason = ? WHERE id = ?',
        now(),
        act.reason,
        act.target,
      );
      this.database.run('DELETE FROM session WHERE person = ?', act.target);
      this.database.run('DELETE FROM sign_in WHERE person = ?', act.target);
      // 멈추기 전에 만들어 둔 초대로 다른 GitHub 계정이 들어오지 못하게 해요.
      this.database.run('DELETE FROM invite WHERE inviter = ?', act.target);
    });
    this.database.tellOrganizationsOf(act.target);
  }

  restorePerson(act: Act): void {
    this.acted('person.restore', act, () =>
      this.database.run(
        'UPDATE person SET suspended_at = NULL, suspended_reason = NULL WHERE id = ?',
        act.target,
      ),
    );
    this.database.tellOrganizationsOf(act.target);
  }

  deletePerson(act: Act): void {
    this.acted('person.delete', { ...act, label: '' }, () => {
      this.database.run(
        'UPDATE project SET runner_person = NULL, runner_id = NULL WHERE runner_person = ?',
        act.target,
      );
      for (const table of OWNED) this.database.run(`DELETE FROM ${table} WHERE person = ?`, act.target);
      this.database.run(
        `UPDATE person SET github_id = NULL, login = NULL, name = ?, suspended_at = NULL, suspended_reason = NULL
           WHERE id = ?`,
        LEFT,
        act.target,
      );
      this.database.run("UPDATE audit SET label = '' WHERE target = ?", act.target);
      // 초대할 때 적은 이름이 이 사람이 자리를 받은 뒤에도 남아 있어요.
      this.forgetUnseated();
    });
    this.database.clearLog();
  }

  setSwitch(act: Act, id: SwitchId, isOn: boolean): void {
    this.acted('switch.set', act, () => this.database.run(SET_SWITCH, id, '', Number(isOn)));
    const following =
      'SELECT id FROM organization WHERE id NOT IN (SELECT organization_id FROM feature_switch WHERE id = ?)';
    for (const organization of this.database.all(following, id))
      this.database.switches.next(organization.id as string);
  }

  setOrganizationSwitch(act: Act, id: SwitchId, isOn: boolean | null): void {
    this.acted('switch.set', act, () => {
      if (isOn === null)
        this.database.run('DELETE FROM feature_switch WHERE id = ? AND organization_id = ?', id, act.target);
      else this.database.run(SET_SWITCH, id, act.target, Number(isOn));
    });
    this.database.switches.next(act.target);
  }

  /** 바꾼 것과 기록이 따로 남지 않게 함께 적어요. */
  private acted(action: AuditAction, { operator, target, label, reason }: Act, change: () => void): void {
    this.database.atomically(() => {
      change();
      this.database.run(
        `INSERT INTO audit (at, operator_id, operator_login, action, target, label, reason)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        now(),
        operator.id,
        operator.login,
        action,
        target,
        label,
        reason,
      );
    });
  }

  private forgetUnseated(): void {
    this.database.run(`DELETE FROM invite WHERE person IN (SELECT id FROM person WHERE ${UNSEATED})`);
    this.database.run(`DELETE FROM person WHERE ${UNSEATED}`);
  }
}

const suspensionIn = ({ suspended_at, suspended_reason }: Row): Suspension | undefined =>
  suspended_at === null ? undefined : { at: suspended_at as number, reason: suspended_reason as string };

const organizationIn = (row: Row): AdminOrganization => ({
  id: row.id as string,
  name: row.name as string,
  createdAt: row.created_at as number,
  workspaces: row.workspaces as number,
  projects: row.projects as number,
  people: row.people as number,
  managers: JSON.parse(row.managers as string) as string[],
  lastUsedAt: (row.last_used_at as number | null) ?? undefined,
  suspended: suspensionIn(row),
});

const personIn = (row: Row): AdminPerson => ({
  id: row.id as string,
  login: row.login as string,
  name: row.name as string,
  createdAt: row.created_at as number,
  lastSeenAt: (row.seen_at as number | null) ?? undefined,
  organizations: JSON.parse(row.organizations as string) as AdminPerson['organizations'],
  suspended: suspensionIn(row),
});
