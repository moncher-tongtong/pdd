import type { Agent } from '../../features/agent/interfaces/agents.interface.js';
import { blocked } from '../agent/blocked.js';
import type { Folders } from '../agent/folders.js';
import { CodexBuildAgent } from './codex-build.agent.js';
import { CodexChatAgent } from './codex-chat.agent.js';
import { CodexIdeaWriter } from './codex-idea.writer.js';
import { CodexPrdWriter } from './codex-prd.writer.js';
import { codexCommand, MISSING } from './codex.command.js';

const SIGNED_OUT = '이 프로젝트를 맡은 Mac의 ChatGPT 앱이나 codex login 명령으로 Codex에 로그인해요.';

export const codexAgent = ({ app, reading, copies }: Folders) =>
  ({
    name: 'Codex',
    idea: new CodexIdeaWriter(reading),
    chat: new CodexChatAgent(reading),
    prd: new CodexPrdWriter(reading),
    build: new CodexBuildAgent(app, copies),
    blocked: () => blocked([codexCommand(), 'login', 'status'], { missing: MISSING, signedOut: SIGNED_OUT }),
  }) satisfies Agent;
