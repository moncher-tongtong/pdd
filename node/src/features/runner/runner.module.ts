import { Global, Module } from '@nestjs/common';
import { SharedModule } from '../../infrastructure/sqlite/shared.module.js';
import { AccountModule } from '../account/account.module.js';
import { DirectoryModule } from '../directory/directory.module.js';
import { Mac } from './interfaces/mac.interface.js';
import { RunnerTurnController } from './runner-turn.controller.js';
import { RunnerController } from './runner.controller.js';
import { RunnerHub } from './runner.hub.js';
import { RunnerMiddleware } from './runner.middleware.js';
import { RunnerService } from './runner.service.js';

/** 프로젝트마다 이은 Mac에 일을 시키고 답을 받아요. */
@Global()
@Module({
  imports: [SharedModule, AccountModule, DirectoryModule],
  controllers: [RunnerController, RunnerTurnController],
  providers: [RunnerHub, { provide: Mac, useExisting: RunnerHub }, RunnerService, RunnerMiddleware],
  exports: [Mac],
})
export class RunnerModule {}
