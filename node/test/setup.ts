import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { aroundEach } from 'vitest';
import { acting } from '../src/features/account/account.service.js';
import { MANAGER } from './base.js';

// 에이전트의 명령은 `HOME`에서 돌아요. 폴더가 없으면 명령이 없을 때와 똑같이 실패해요.
mkdirSync(homedir(), { recursive: true });

/** 테스트는 따로 정하지 않으면 모든 곳의 관리자가 시키는 일이에요. */
aroundEach((run) => acting.run({ member: MANAGER }, run));
