import { aroundEach } from 'vitest';
import { acting } from '../src/features/account/account.service.js';

/** 테스트는 따로 정하지 않으면 서버를 띄운 사람이 시키는 일이에요. */
aroundEach((run) => acting.run({ member: 'owner' }, run));
