import { Module } from '@nestjs/common';
import { Agents } from '../../features/agent/interfaces/agents.interface.js';
import { claudeAgent } from '../claude/claude.agent.js';
import { codexAgent } from '../codex/codex.agent.js';

/** 서버를 띄운 폴더를 앱 저장소로 보고 그 안에서 에이전트를 돌려요. */
@Module({
  providers: [
    {
      provide: Agents,
      useFactory: (): Agents => ({ claude: claudeAgent(process.cwd()), codex: codexAgent(process.cwd()) }),
    },
  ],
  exports: [Agents],
})
export class AgentsModule {}
