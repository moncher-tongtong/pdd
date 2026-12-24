import { Module } from '@nestjs/common';
import { MacModule } from '../../infrastructure/runner/mac.module.js';
import { CodeStructureModule } from '../code-structure/code-structure.module.js';
import { RemoteFlagController } from './remote-flag.controller.js';
import { RemoteFlagService } from './remote-flag.service.js';

/** 코드에 있는 플래그의 값을 원격 설정에서 읽어 내놓아요. */
@Module({
  imports: [CodeStructureModule, MacModule],
  controllers: [RemoteFlagController],
  providers: [RemoteFlagService],
})
export class RemoteFlagModule {}
