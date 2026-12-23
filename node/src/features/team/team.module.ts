import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { TeamController } from './team.controller.js';
import { TeamService } from './team.service.js';

/** 사람과 역할, 누가 무엇을 결정하는지를 정해 둬요. */
@Module({
  imports: [SqliteModule],
  controllers: [TeamController],
  providers: [TeamService],
  exports: [TeamService],
})
export class TeamModule {}
