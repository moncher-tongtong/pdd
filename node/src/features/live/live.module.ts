import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { IdeaModule } from '../idea/idea.module.js';
import { ProductMapModule } from '../product-map/product-map.module.js';
import { RequestBuildModule } from '../request-build/request-build.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { RequestPrdModule } from '../request-prd/request-prd.module.js';
import { TeamModule } from '../team/team.module.js';
import { LiveController } from './live.controller.js';
import { LiveService } from './live.service.js';

/** 무엇이 바뀌었는지 열린 화면에 바로 알려요. */
@Module({
  imports: [
    SqliteModule,
    ProductMapModule,
    IdeaModule,
    RequestChatModule,
    RequestPrdModule,
    RequestBuildModule,
    TeamModule,
  ],
  controllers: [LiveController],
  providers: [LiveService],
})
export class LiveModule {}
