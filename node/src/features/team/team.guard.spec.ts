import type { Request } from 'express';
import { isLocal } from './team.guard.js';

const from = (remoteAddress: string, host: string): Request =>
  ({ headers: { host }, socket: { remoteAddress } }) as Request;

describe('서버를 띄운 컴퓨터에서 부른 것', () => {
  it('이 컴퓨터에서 이 컴퓨터의 주소로 부른 것만 받아요', () => {
    expect(isLocal(from('127.0.0.1', 'localhost:3000'))).toBe(true);
    expect(isLocal(from('127.0.0.1', 'evil.example'))).toBe(false);
    expect(isLocal(from('10.0.0.2', 'localhost:3000'))).toBe(false);
  });
});
