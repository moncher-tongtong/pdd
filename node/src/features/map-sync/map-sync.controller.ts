import { Body, Controller, HttpCode, Param, Put } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { MapSyncService } from './map-sync.service.js';

/** 앱 저장소의 CI가 맵을 보내는 곳이에요. `MapSyncMiddleware`가 들여보낸 것만 와요. */
@ApiExcludeController()
@Controller('ci')
export class MapSyncController {
  constructor(private readonly mapSyncService: MapSyncService) {}

  @Put('projects/:id/map')
  @HttpCode(204)
  putMap(@Param('id') id: string, @Body() body: Record<string, unknown> = {}): Promise<void> {
    return this.mapSyncService.receive(id, body);
  }
}
