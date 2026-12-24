import { Module } from '@nestjs/common';
import { Agents } from '../../features/agent/interfaces/agents.interface.js';
import { Place } from '../../place.js';
import { claudeAgent } from '../claude/claude.agent.js';
import { codexAgent } from '../codex/codex.agent.js';

/** 앱 저장소 안에서 에이전트를 돌려요. */
@Module({
  providers: [
    {
      provide: Agents,
      inject: [Place],
      useFactory: ({ folder }: Place): Agents => ({ claude: claudeAgent(folder), codex: codexAgent(folder) }),
    },
  ],
  exports: [Agents],
})
export class AgentsModule {}
