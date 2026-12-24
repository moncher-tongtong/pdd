import { Module } from '@nestjs/common';
import { Agents } from '../../features/agent/interfaces/agents.interface.js';
import { Place } from '../../place.js';
import { claudeAgent } from '../claude/claude.agent.js';
import { codexAgent } from '../codex/codex.agent.js';
import { copiesIn } from '../workspace/workspace.module.js';

/** 앱 저장소 안에서 에이전트를 돌려요. */
@Module({
  providers: [
    {
      provide: Agents,
      inject: [Place],
      useFactory: (place: Place): Agents => {
        const folders = { app: place.folder, reading: place.folder, copies: copiesIn(place) };
        return { claude: claudeAgent(folders), codex: codexAgent(folders) };
      },
    },
  ],
  exports: [Agents],
})
export class AgentsModule {}
