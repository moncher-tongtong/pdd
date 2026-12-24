import { aroundEach } from 'vitest';
import { acting } from '../src/features/account/account.service.js';
import { MANAGER } from './base.js';

/** 테스트는 따로 정하지 않으면 모든 곳의 관리자가 시키는 일이에요. */
aroundEach((run) => acting.run({ member: MANAGER }, run));
