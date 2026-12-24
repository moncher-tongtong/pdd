import { teamIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { Root } from '../../place.js';
import { OWNER } from './constants/account.constant.js';
import type { TeamService } from '../team/team.service.js';
import { AccountService, acting, actor } from './account.service.js';

const owner = { name: '민지', email: 'minji@example.com', password: 'correct horse' };
const guest = { name: '지민', email: 'jimin@example.com', password: 'battery staple' };

let team: TeamService;
let directory: SqliteDirectoryRepository;
let accounts: AccountService;
beforeEach(() => {
  const database = new SharedDatabase(':memory:');
  team = teamIn(database);
  directory = new SqliteDirectoryRepository(database);
  const teams = new SqliteTeamRepository(database);
  accounts = new AccountService(new SqliteAccountRepository(database), directory, teams, new Root('/data'));
});

const HERE = '127.0.0.1';
const PHONE = '192.168.0.7';

const login = ({ email, password }: typeof owner, address = PHONE): Promise<unknown> =>
  accounts.login({ email, password }, address);

/** 프로젝트에만 들어올 자리를 하나 더하고 그 자리의 초대 코드를 만들어요. */
function seat(name: string): { id: string; code: string } {
  const { id } = team.addMember({ name, roles: [], manages: false, guest: true });
  return { id, code: accounts.invite(id, OWNER).code };
}

/** 주인이 사람을 더하고 초대한 코드로 계정을 만들어요. */
async function joined(): Promise<{ id: string; code: string; token: string }> {
  await accounts.open(owner, HERE, true);
  const { id, code } = seat('새 사람');
  return { id, code, token: (await accounts.open({ ...guest, invite: code }, PHONE, false)).token };
}

describe('계정', () => {
  it('누가 시켰는지 모르는 일에서 사람을 찾으면 실패해요', () => {
    expect(actor()).toBe(OWNER);
    expect(() => acting.exit(actor)).toThrow('로그인해야 해요.');
    expect(() => acting.run({}, actor)).toThrow('로그인해야 해요.');
  });

  it('계정이 없으면 서버를 띄운 컴퓨터에서 연 사람만 로그인 없이 써요', async () => {
    expect(accounts.personOf(undefined, true)).toBe(OWNER);
    expect(accounts.personOf(undefined, false)).toBeUndefined();
    const { token } = await accounts.open(owner, HERE, true);
    expect(accounts.personOf(undefined, true)).toBeUndefined();
    expect(accounts.personOf(token, false)).toBe(OWNER);
  });

  it('초대받은 사람은 자기 이름으로 들어오고, 코드는 한 번만 쓸 수 있어요', async () => {
    const { id, code, token } = await joined();
    expect(accounts.personOf(token, false)).toBe(id);
    expect(team.find().members[1]).toMatchObject({ id, name: '지민', email: 'jimin@example.com' });
    const again = { ...guest, email: 'other@example.com', invite: code };
    await expect(accounts.open(again, PHONE, false)).rejects.toThrow('쓸 수 없는 초대 코드');
    await expect(accounts.open(guest, HERE, true)).rejects.toThrow('초대 코드가 있어야');
  });

  it('초대받은 사람이 서버를 띄운 사람보다 먼저 계정을 만들어도, 첫 계정은 그 컴퓨터에서 만들어요', async () => {
    const { code } = seat('새 사람');
    await accounts.open({ ...guest, invite: code }, PHONE, false);
    expect(accounts.personOf(undefined, true)).toBe(OWNER);
    await expect(accounts.open(owner, PHONE, false)).rejects.toThrow('초대 코드가 있어야');
    expect((await accounts.open(owner, HERE, true)).session).toMatchObject({ member: OWNER, name: '민지' });
  });

  it('누가 계정을 만들었고 누구의 초대가 아직 남았는지 알려요', async () => {
    const { id } = await joined();
    const late = team.addMember({ name: '하린', roles: [], manages: false }).id;
    const { expiresAt } = accounts.invite(late, OWNER);
    expect(team.people().people).toMatchObject([
      { id: OWNER, opened: true },
      { id, opened: true },
      { id: late, opened: false, invitedUntil: expiresAt },
    ]);
    vi.useFakeTimers({ now: Date.now() + 8 * 24 * 60 * 60 * 1000, toFake: ['Date'] });
    expect(team.people().people[2].invitedUntil).toBeUndefined();
    vi.useRealTimers();
  });

  it('이미 있는 계정의 비밀번호는 서버를 띄운 사람만 다시 정하게 해 줘요', async () => {
    const { id, token } = await joined();
    const { id: other } = seat('하린');
    expect(() => accounts.invite(id, other)).toThrow('서버를 띄운 사람만');
    expect(() => accounts.invite(OWNER, id)).toThrow('서버를 띄운 사람만');
    const { code } = accounts.invite(id, OWNER);
    const reset = { name: '남', email: 'else@example.com', password: 'new password', invite: code };
    const { session } = await accounts.open(reset, PHONE, false);
    expect(session).toMatchObject({ member: id, name: '지민', email: guest.email });
    expect(accounts.personOf(token, false)).toBeUndefined();
    await login({ ...guest, password: 'new password' });
  });

  it('이미 계정이 있는 사람이 초대받으면 새 계정을 만들지 않고 그 자리에 들어가요', async () => {
    const { id } = await joined();
    const developer = team.addRole({ label: '개발' }).roles[1].id;
    const { id: empty, code } = seat('지민');
    team.editMember(empty, { roles: [developer], manages: true });
    accounts.accept({ code }, id, PHONE);
    expect(team.find().members).toMatchObject([
      { id: OWNER },
      { id, name: '지민', roles: [developer], manages: true },
    ]);
    expect(() => accounts.accept({ code }, id, PHONE)).toThrow('쓸 수 없는 초대 코드');
    const reset = accounts.invite(id, OWNER).code;
    expect(() => accounts.accept({ code: reset }, id, PHONE)).toThrow('로그아웃한 뒤에 써요.');
  });

  it('자리를 이어받으면 워크스페이스에서도 더 높은 쪽을 따라요', async () => {
    const { id } = await joined();
    const { id: empty, code } = seat('지민');
    const [workspace] = directory.workspaces();
    const members = [...workspace.members, { id: empty, manages: true }, { id, manages: false }];
    directory.keepWorkspace({ ...workspace, members });
    accounts.accept({ code }, id, PHONE);
    expect(directory.workspaces()[0].members).toEqual([
      { id: OWNER, manages: true },
      { id, manages: true },
    ]);
  });

  it('남의 이메일을 적어서는 코드가 있어도 그 계정에 들어가지 못해요', async () => {
    await joined();
    const { id, code } = seat('새 사람');
    const same = { ...guest, name: '다른 사람', invite: code };
    await expect(accounts.open({ ...same, password: 'wrong password' }, PHONE, false)).rejects.toThrow(
      '이메일이나 비밀번호가 맞지 않아요.',
    );
    expect(team.find().members.map((member) => member.id)).toContain(id);
    const { session } = await accounts.open(same, PHONE, false);
    expect(session).toMatchObject({ name: '지민', email: guest.email });
    expect(team.find().members.map((member) => member.id)).not.toContain(id);
  });

  it('이름과 이메일을 바꾸고 돌아와도 같은 사람이라고 알려요', async () => {
    const { id } = await joined();
    accounts.introduce({ name: '민', email: 'min@example.com' }, OWNER);
    expect(await login({ ...owner, email: 'min@example.com' })).toMatchObject({
      session: { name: '민', member: OWNER },
    });
    expect(() => accounts.introduce({ name: '지민', email: 'MIN@example.com' }, id)).toThrow(
      '이메일이 같은 사람이 있어요.',
    );
  });

  it('비밀번호를 바꾸면 앞의 로그인이 풀리고 새 비밀번호로만 들어와요', async () => {
    const { token } = await accounts.open(owner, HERE, true);
    await expect(accounts.changePassword({ current: 'wrong', next: 'new password' }, OWNER)).rejects.toThrow(
      '지금 비밀번호가 맞지 않아요.',
    );
    const next = await accounts.changePassword({ current: owner.password, next: ' new password ' }, OWNER);
    expect(accounts.personOf(token, true)).toBeUndefined();
    expect(accounts.personOf(next.token, true)).toBe(OWNER);
    await expect(login(owner)).rejects.toThrow('맞지 않아요');
    await login({ ...owner, email: 'MINJI@example.com', password: ' new password ' });
  });

  it('같은 코드로 한꺼번에 만들어도 한 사람만 들어와요', async () => {
    const both = await Promise.allSettled([
      accounts.open(owner, HERE, true),
      accounts.open(guest, HERE, true),
    ]);
    expect(both.map(({ status }) => status).toSorted()).toEqual(['fulfilled', 'rejected']);
  });

  it('이어서 틀리면 맞는 비밀번호도 잠깐 받지 않아요', async () => {
    await accounts.open(owner, HERE, true);
    for (let left = 5; left; left--)
      await expect(login({ ...owner, password: 'wrong' })).rejects.toThrow('맞지 않아요');
    await expect(login(owner)).rejects.toThrow('여러 번 틀렸어요');
    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
    await login(owner);
    vi.useRealTimers();
  });

  it('한꺼번에 보내도 정해진 수보다 많이 맞춰 보지 못해요', async () => {
    await accounts.open(owner, HERE, true);
    const tries = Array.from({ length: 30 }, () => login({ ...owner, password: 'wrong' }));
    const reasons = (await Promise.allSettled(tries)).map((tried) => (tried as PromiseRejectedResult).reason);
    expect(reasons.filter((reason) => /맞지 않아요/.test(reason))).toHaveLength(5);
  });

  it('한 컴퓨터에서 이메일을 바꿔 가며 넣어 보면 그 컴퓨터만 잠깐 받지 않아요', async () => {
    await accounts.open(owner, HERE, true);
    for (let left = 20; left; left--)
      await expect(login({ ...guest, email: `${left}@example.com` })).rejects.toThrow('맞지 않아요');
    await expect(login(owner)).rejects.toThrow('여러 번 틀렸어요');
    await login(owner, '192.168.0.8');
  });

  it('초대 코드를 마구 넣어 보면 맞는 코드도 잠깐 받지 않아요', async () => {
    const { id } = await joined();
    const { code } = seat('새 사람');
    for (let left = 20; left; left--)
      await expect(accounts.open({ ...guest, invite: `wrong${left}` }, PHONE, false)).rejects.toThrow(
        '쓸 수 없는',
      );
    const right = { ...guest, invite: code };
    await expect(accounts.open(right, PHONE, false)).rejects.toThrow('여러 번 틀렸어요');
    expect(() => accounts.accept({ code }, id, PHONE)).toThrow('여러 번 틀렸어요');
    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
    await accounts.open(right, PHONE, false);
    vi.useRealTimers();
  });

  it('로그인한 채로도 지금 비밀번호를 마구 넣어 보지 못해요', async () => {
    await accounts.open(owner, HERE, true);
    const change = (current: string): Promise<unknown> =>
      accounts.changePassword({ current, next: 'new password' }, OWNER);
    for (let left = 5; left; left--) await expect(change('wrong')).rejects.toThrow('맞지 않아요');
    await expect(change(owner.password)).rejects.toThrow('여러 번 틀렸어요');
  });

  it('기한이 지난 로그인과 초대, 팀에서 빠진 사람의 초대는 받지 않아요', async () => {
    const { token } = await joined();
    const other = { ...guest, email: 'other@example.com' };
    const [late, gone] = [seat('하린'), seat('서연')];
    team.removeMember(gone.id);
    await expect(accounts.open({ ...other, invite: gone.code }, PHONE, false)).rejects.toThrow('쓸 수 없는');
    vi.useFakeTimers({ now: Date.now() + 91 * 24 * 60 * 60 * 1000, toFake: ['Date'] });
    expect(accounts.personOf(token, false)).toBeUndefined();
    await expect(accounts.open({ ...other, invite: late.code }, PHONE, false)).rejects.toThrow('쓸 수 없는');
    vi.useRealTimers();
  });
});
