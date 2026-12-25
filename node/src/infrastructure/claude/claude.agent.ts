import type { Agent, AgentOffer, AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import type { Folders } from '../agent/folders.js';
import { offered } from '../agent/offer.js';
import { ClaudeBuildAgent } from './claude-build.agent.js';
import { ClaudeChatAgent } from './claude-chat.agent.js';
import { ClaudeIdeaWriter } from './claude-idea.writer.js';
import { ClaudePrdWriter } from './claude-prd.writer.js';
import { claudeModels } from './claude.models.js';
import { MISSING } from './claude.process.js';

const SIGNED_OUT = '이 프로젝트에 연결한 Mac의 터미널에서 claude를 실행해 로그인해 주세요.';

export const claudeAgent = ({ app, reading, copies }: Folders, options: AgentOptions): Agent => ({
  idea: new ClaudeIdeaWriter(reading, options),
  chat: new ClaudeChatAgent(reading, options),
  prd: new ClaudePrdWriter(reading, options),
  build: new ClaudeBuildAgent(app, copies, options),
});

export const claudeOffer = (): Promise<AgentOffer> =>
  offered(['claude', 'auth', 'status'], { missing: MISSING, signedOut: SIGNED_OUT }, claudeModels);
