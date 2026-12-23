import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { ProductDefinitionModule } from '../product-definition/product-definition.module.js';
import { RequestBuildModule } from '../request-build/request-build.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { TaskModule } from '../task/task.module.js';
import { TeamModule } from '../team/team.module.js';
import { RequestIntakeController } from './request-intake.controller.js';
import { RequestIntakeService } from './request-intake.service.js';

/** 작업을 아이디어 없이 바로 시작하고, 시작한 것을 지워요. */
@Module({
  imports: [
    FeatureRequestModule,
    ProductDefinitionModule,
    RequestBuildModule,
    RequestChatModule,
    TaskModule,
    TeamModule,
    SqliteModule,
  ],
  controllers: [RequestIntakeController],
  providers: [RequestIntakeService],
})
export class RequestIntakeModule {}
