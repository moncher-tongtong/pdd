import { Module } from '@nestjs/common';
import { SharedModule } from '../../infrastructure/sqlite/shared.module.js';
import { DirectoryController } from './directory.controller.js';
import { DirectoryService } from './directory.service.js';

/** 서버가 어떤 프로젝트를 맡고, 누가 어디에 들어가는지 정해요. */
@Module({
  imports: [SharedModule],
  controllers: [DirectoryController],
  providers: [DirectoryService],
  exports: [DirectoryService],
})
export class DirectoryModule {}
