import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { WorkspaceModule } from '../../infrastructure/workspace/workspace.module.js';
import { CodeStructureController } from './code-structure.controller.js';
import { CodeStructureService } from './code-structure.service.js';

/** 스캐너가 보낸 코드 구조를 받아 두고 다른 기능에 내줘요. */
@Module({
  imports: [SqliteModule, WorkspaceModule],
  controllers: [CodeStructureController],
  providers: [CodeStructureService],
  exports: [CodeStructureService],
})
export class CodeStructureModule {}
