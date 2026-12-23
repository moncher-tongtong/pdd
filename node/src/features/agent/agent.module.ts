import { Module } from '@nestjs/common';
import { AgentsModule } from '../../infrastructure/agent/agents.module.js';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { TeamModule } from '../team/team.module.js';
import { AgentController } from './agent.controller.js';
import { AgentService } from './agent.service.js';

/** 프로젝트의 일을 맡길 에이전트를 골라 둬요. */
@Module({
  imports: [TeamModule, SqliteModule, AgentsModule],
  controllers: [AgentController],
  providers: [AgentService],
  exports: [AgentService],
})
export class AgentModule {}
