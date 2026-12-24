import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { IdeaModule } from '../idea/idea.module.js';
import { ProductMapModule } from '../product-map/product-map.module.js';
import { RequestBuildModule } from '../request-build/request-build.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { RequestPrdModule } from '../request-prd/request-prd.module.js';
import { LiveService } from './live.service.js';

/** 이 프로젝트에서 무엇이 바뀌었는지 모아요. */
@Module({
  imports: [
    SqliteModule,
    ProductMapModule,
    IdeaModule,
    RequestChatModule,
    RequestPrdModule,
    RequestBuildModule,
  ],
  providers: [LiveService],
})
export class LiveModule {}
