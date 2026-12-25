import type { Agent, AgentOffer, AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import type { Folders } from '../agent/folders.js';
import { offered } from '../agent/offer.js';
import { CodexBuildAgent } from './codex-build.agent.js';
import { CodexChatAgent } from './codex-chat.agent.js';
import { CodexIdeaWriter } from './codex-idea.writer.js';
import { CodexPrdWriter } from './codex-prd.writer.js';
import { codexCommand, MISSING } from './codex.command.js';
import { codexModels } from './codex.models.js';

const SIGNED_OUT = '이 프로젝트에 연결한 Mac의 ChatGPT 앱이나 codex login 명령으로 Codex에 로그인해 주세요.';

export const codexAgent = ({ app, reading, copies }: Folders, options: AgentOptions): Agent => ({
  idea: new CodexIdeaWriter(reading, options),
  chat: new CodexChatAgent(reading, options),
  prd: new CodexPrdWriter(reading, options),
  build: new CodexBuildAgent(app, copies, options),
});

export const codexOffer = (): Promise<AgentOffer> =>
  offered([codexCommand(), 'login', 'status'], { missing: MISSING, signedOut: SIGNED_OUT }, codexModels);
