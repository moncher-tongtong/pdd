import { isOlder } from './version.util.js';

describe('판 견주기', () => {
  it('앱과 러너가 판을 적는 모양이 달라도 앞에서부터 숫자로 견줘요', () => {
    for (const version of ['0.0.3', '0.0', '0'])
      expect([version, isOlder(version, '0.0.4')]).toEqual([version, true]);
    for (const version of ['0.0.4', '0.0.10', '0.1', '1.0', '1.0.1'])
      expect([version, isOlder(version, '0.0.4')]).toEqual([version, false]);
    expect(isOlder('1.0', '1.0.0')).toBe(false);
  });
});
