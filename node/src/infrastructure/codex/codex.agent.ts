import type { Agent } from '../../features/agent/interfaces/agents.interface.js';
import { blocked } from '../agent/blocked.js';
import { CodexBuildAgent } from './codex-build.agent.js';
import { CodexChatAgent } from './codex-chat.agent.js';
import { CodexIdeaWriter } from './codex-idea.writer.js';
import { CodexPrdWriter } from './codex-prd.writer.js';
import { codexCommand, MISSING } from './codex.command.js';

const SIGNED_OUT = '서버를 띄운 컴퓨터의 ChatGPT 앱이나 codex login 명령으로 Codex에 로그인해요.';

export const codexAgent = (app: string, copies: string): Agent => ({
  name: 'Codex',
  idea: new CodexIdeaWriter(app),
  chat: new CodexChatAgent(app),
  prd: new CodexPrdWriter(app),
  build: new CodexBuildAgent(app, copies),
  blocked: () => blocked([codexCommand(), 'login', 'status'], { missing: MISSING, signedOut: SIGNED_OUT }),
});
