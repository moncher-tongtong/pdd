import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDatabase } from '../../infrastructure/sqlite/sqlite-database.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { OWNER } from '../team/constants/team.constant.js';
import { acting, TeamService } from '../team/team.service.js';
import { Place } from '../../place.js';
import { AccountService } from './account.service.js';

const owner = { name: '민지', email: 'minji@example.com', password: 'correct horse' };
const guest = { name: '지민', email: 'jimin@example.com', password: 'battery staple' };

let team: TeamService;
let accounts: AccountService;
beforeEach(() => {
  const database = new SqliteDatabase(':memory:');
  team = new TeamService(new SqliteTeamRepository(database));
  accounts = new AccountService(new SqliteAccountRepository(database), team, new Place('/Shop', '/data'));
});

const as = <Result>(member: string, work: () => Result): Result => acting.run({ member }, work);

const HERE = '127.0.0.1';
const PHONE = '192.168.0.7';

const login = ({ email, password }: typeof owner, address = PHONE): Promise<unknown> =>
  accounts.login({ email, password }, address);

/** 주인이 사람을 더하고 초대한 코드로 계정을 만들어요. */
async function joined(): Promise<{ id: string; code: string; token: string }> {
  await accounts.open(owner, HERE, true);
  const { id } = team.addMember({ name: '새 사람', roles: [] }).members[1];
  const { code } = accounts.invite(id);
  return { id, code, token: (await accounts.open({ ...guest, invite: code }, PHONE, false)).token };
}

describe('계정', () => {
  it('계정이 없으면 서버를 띄운 컴퓨터에서 연 사람만 로그인 없이 써요', async () => {
    expect(accounts.memberOf(undefined, true)).toBe(OWNER);
    expect(accounts.memberOf(undefined, false)).toBeUndefined();
    const { token } = await accounts.open(owner, HERE, true);
    expect(accounts.memberOf(undefined, true)).toBeUndefined();
    expect(accounts.memberOf(token, false)).toBe(OWNER);
  });

  it('초대받은 사람은 자기 이름으로 들어오고, 코드는 한 번만 쓸 수 있어요', async () => {
    const { id, code, token } = await joined();
    expect(accounts.memberOf(token, false)).toBe(id);
    expect(team.find().members[1]).toMatchObject({ id, name: '지민', email: 'jimin@example.com' });
    await expect(accounts.open({ ...guest, invite: code }, PHONE, false)).rejects.toThrow(
      '쓸 수 없는 초대 코드',
    );
    await expect(accounts.open(guest, HERE, true)).rejects.toThrow('초대 코드가 있어야');
  });

  it('누가 계정을 만들었고 누구의 초대가 아직 남았는지 알려요', async () => {
    const { id } = await joined();
    const late = team.addMember({ name: '하린', roles: [] }).members[2].id;
    const { expiresAt } = accounts.invite(late);
    expect(accounts.list()).toEqual([
      { member: OWNER, opened: true },
      { member: id, opened: true },
      { member: late, opened: false, invitedUntil: expiresAt },
    ]);
    vi.useFakeTimers({ now: Date.now() + 8 * 24 * 60 * 60 * 1000, toFake: ['Date'] });
    expect(accounts.list()[2]).toEqual({ member: late, opened: false });
    vi.useRealTimers();
  });

  it('초대와 팀은 주인만 바꿔요', async () => {
    const { id } = await joined();
    expect(() => as(id, () => accounts.invite(OWNER))).toThrow('민지 님만 팀을 바꿀 수 있어요.');
    expect(() => as(id, () => team.addRole({ label: '개발' }))).toThrow('민지 님만 팀을 바꿀 수 있어요.');
    expect(as(id, () => team.find().locked)).toBeDefined();
  });

  it('팀에서 빠진 사람의 로그인은 바로 풀려요', async () => {
    const { id, token } = await joined();
    team.removeMember(id);
    expect(accounts.memberOf(token, false)).toBeUndefined();
    await expect(login(guest)).rejects.toThrow('이메일이나 비밀번호가 맞지 않아요.');
  });

  it('이름과 이메일을 바꾸고 돌아와도 같은 사람이라고 알려요', async () => {
    const { session } = await accounts.open(owner, HERE, true);
    team.introduce(OWNER, { name: '민', email: 'min@example.com' });
    const back = await login({ ...owner, email: 'min@example.com' });
    expect(session.member).toBe(OWNER);
    expect(back).toMatchObject({ session: { name: '민', member: OWNER } });
  });

  it('비밀번호를 바꾸면 앞의 로그인이 풀리고 새 비밀번호로만 들어와요', async () => {
    const { token } = await accounts.open(owner, HERE, true);
    await expect(accounts.changePassword({ current: 'wrong', next: 'new password' })).rejects.toThrow(
      '지금 비밀번호가 맞지 않아요.',
    );
    const next = await accounts.changePassword({ current: owner.password, next: ' new password ' });
    expect(accounts.memberOf(token, true)).toBeUndefined();
    expect(accounts.memberOf(next.token, true)).toBe(OWNER);
    await expect(login(owner)).rejects.toThrow('맞지 않아요');
    await login({ ...owner, email: 'MINJI@example.com', password: ' new password ' });
  });

  it('다른 사람의 이메일로는 계정을 만들 수 없어요', async () => {
    await accounts.open(owner, HERE, true);
    const { id } = team.addMember({ name: '새 사람', roles: [] }).members[1];
    const { code } = accounts.invite(id);
    const same = { ...guest, email: owner.email, invite: code };
    await expect(accounts.open(same, PHONE, false)).rejects.toThrow('이메일이 같은 사람');
    await login(owner);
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
    await accounts.open(owner, HERE, true);
    const { code } = accounts.invite(team.addMember({ name: '새 사람', roles: [] }).members[1].id);
    for (let left = 20; left; left--)
      await expect(accounts.open({ ...guest, invite: `wrong${left}` }, PHONE, false)).rejects.toThrow(
        '쓸 수 없는',
      );
    const right = { ...guest, invite: code };
    await expect(accounts.open(right, PHONE, false)).rejects.toThrow('여러 번 틀렸어요');
    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
    await accounts.open(right, PHONE, false);
    vi.useRealTimers();
  });

  it('로그인한 채로도 지금 비밀번호를 마구 넣어 보지 못해요', async () => {
    await accounts.open(owner, HERE, true);
    const change = (current: string): Promise<unknown> =>
      accounts.changePassword({ current, next: 'new password' });
    for (let left = 5; left; left--) await expect(change('wrong')).rejects.toThrow('맞지 않아요');
    await expect(change(owner.password)).rejects.toThrow('여러 번 틀렸어요');
  });

  it('로그인하지 않은 요청을 주인이 부른 것으로 보지 않아요', () => {
    expect(() => acting.run({}, () => team.addRole({ label: '개발' }))).toThrow('로그인해야 해요.');
  });

  it('기한이 지난 로그인과 초대는 받지 않아요', async () => {
    const { id, token } = await joined();
    const { code } = accounts.invite(id);
    vi.useFakeTimers({ now: Date.now() + 91 * 24 * 60 * 60 * 1000, toFake: ['Date'] });
    expect(accounts.memberOf(token, false)).toBeUndefined();
    await expect(accounts.open({ ...guest, invite: code }, PHONE, false)).rejects.toThrow(
      '쓸 수 없는 초대 코드',
    );
    vi.useRealTimers();
  });
});
