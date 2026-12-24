import type { Agent } from '../../features/agent/interfaces/agents.interface.js';
import { blocked } from '../agent/blocked.js';
import { ClaudeBuildAgent } from './claude-build.agent.js';
import { ClaudeChatAgent } from './claude-chat.agent.js';
import { ClaudeIdeaWriter } from './claude-idea.writer.js';
import { ClaudePrdWriter } from './claude-prd.writer.js';
import { MISSING } from './claude.process.js';

const SIGNED_OUT = '서버를 띄운 컴퓨터의 터미널에서 claude를 켜고 로그인해요.';

export const claudeAgent = (app: string, copies: string): Agent => ({
  name: 'Claude Code',
  idea: new ClaudeIdeaWriter(app),
  chat: new ClaudeChatAgent(app),
  prd: new ClaudePrdWriter(app),
  build: new ClaudeBuildAgent(app, copies),
  blocked: () => blocked(['claude', 'auth', 'status'], { missing: MISSING, signedOut: SIGNED_OUT }),
});
