import type { Agent } from '../../features/agent/interfaces/agents.interface.js';
import { blocked } from '../agent/blocked.js';
import type { Folders } from '../agent/folders.js';
import { ClaudeBuildAgent } from './claude-build.agent.js';
import { ClaudeChatAgent } from './claude-chat.agent.js';
import { ClaudeIdeaWriter } from './claude-idea.writer.js';
import { ClaudePrdWriter } from './claude-prd.writer.js';
import { MISSING } from './claude.process.js';

const SIGNED_OUT = '이 프로젝트에 연결한 Mac의 터미널에서 claude를 실행해 로그인해 주세요.';

export const claudeAgent = ({ app, reading, copies }: Folders) =>
  ({
    idea: new ClaudeIdeaWriter(reading),
    chat: new ClaudeChatAgent(reading),
    prd: new ClaudePrdWriter(reading),
    build: new ClaudeBuildAgent(app, copies),
    blocked: () => blocked(['claude', 'auth', 'status'], { missing: MISSING, signedOut: SIGNED_OUT }),
  }) satisfies Omit<Agent, 'name'>;
