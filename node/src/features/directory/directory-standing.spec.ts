import { entersAs, knows, moves, settles } from './directory-standing.js';
import type { Grade } from './entities/directory.entity.js';

type Place = Grade | undefined;
const [manager, member, none] = ['manager', 'member', undefined] as const;

/** 워크스페이스에서, 프로젝트에서, 초대한 사람만 아는지 / 있는 줄 아는지, 들어가면 무엇이 되는지, 이름을 바꾸고 보관하는지예요. */
const TABLE: [Place, Place, boolean, boolean, Place, boolean][] = [
  [manager, manager, true, true, none, true],
  [manager, manager, false, true, none, true],
  [manager, member, true, true, manager, true],
  [manager, member, false, true, manager, true],
  [manager, none, true, true, manager, true],
  [manager, none, false, true, manager, true],
  [member, manager, true, true, none, true],
  [member, manager, false, true, none, true],
  [member, member, true, true, none, false],
  [member, member, false, true, none, false],
  [member, none, true, false, none, false],
  [member, none, false, true, member, false],
  [none, manager, true, true, none, true],
  [none, manager, false, true, none, true],
  [none, member, true, true, none, false],
  [none, member, false, true, none, false],
  [none, none, true, false, none, false],
  [none, none, false, false, none, false],
];

it.each(TABLE)(
  '워크스페이스에서 %s, 프로젝트에서 %s, 초대한 사람만 %s',
  (workspace, project, closed, known, enters, settled) => {
    const standing = { workspace, project };
    expect([
      knows(standing, { private: closed }),
      entersAs(standing, { private: closed }),
      settles(standing),
    ]).toEqual([known, enters, settled]);
  },
);

/** 지금 있는 워크스페이스에서, 옮길 워크스페이스에서, 옮기는지예요. 프로젝트의 관리자인지는 보지 않아요. */
const MOVES: [Place, Place, boolean][] = [
  [manager, manager, true],
  [manager, member, false],
  [manager, none, false],
  [member, manager, false],
  [member, member, false],
  [member, none, false],
  [none, manager, false],
  [none, member, false],
  [none, none, false],
];

it.each(MOVES)('지금 있는 곳에서 %s, 옮길 곳에서 %s이면 옮기는지: %s', (from, to, moved) => {
  expect(moves({ workspace: from, project: manager }, { workspace: to, project: manager })).toBe(moved);
  expect(moves({ workspace: from }, { workspace: to })).toBe(moved);
});
