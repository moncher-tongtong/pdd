import { Module } from '@nestjs/common';
import { GitHubModule } from '../../infrastructure/github/github.module.js';
import { DirectoryModule } from '../directory/directory.module.js';
import { MapSyncController } from './map-sync.controller.js';
import { MapSyncMiddleware } from './map-sync.middleware.js';
import { MapSyncService } from './map-sync.service.js';

/** 앱 저장소의 CI가 보낸 기능 맵을 받아요. */
@Module({
  imports: [GitHubModule, DirectoryModule],
  controllers: [MapSyncController],
  providers: [MapSyncService, MapSyncMiddleware],
})
export class MapSyncModule {}
