import { Controller, Get, Sse, UseGuards } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import { ApiExcludeEndpoint, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { map } from 'rxjs';
import type { Observable } from 'rxjs';
import { TeamGuard } from '../team/team.guard.js';
import { ChartedDto } from './dto/product-map.dto.js';
import type { ProductMapResponse } from './interfaces/product-map-response.interface.js';
import { ProductMapService } from './product-map.service.js';

@ApiTags('product-map')
@Controller('api')
@UseGuards(TeamGuard)
export class ProductMapController {
  constructor(private readonly productMapService: ProductMapService) {}

  /** GET /api/map 으로 마지막으로 받은 것으로 계산한 제품 맵과 문제 목록을 내줘요. */
  @Get('map')
  @ApiOperation({
    operationId: 'getMap',
    summary: '마지막으로 받은 것으로 계산한 맵과 문제 목록을 내놓아요.',
  })
  @ApiOkResponse({ type: ChartedDto })
  getMap(): ProductMapResponse {
    return this.productMapService.charted();
  }

  /** GET /api/events 로 제품 맵이 바뀔 때마다 알려요. */
  // 알리는 흐름이라 요청과 응답으로 적을 수 없어서 OpenAPI에서는 빼요.
  @Sse('events')
  @ApiExcludeEndpoint()
  streamChanges(): Observable<MessageEvent> {
    return this.productMapService.changes.pipe(map(() => ({ data: 'changed' })));
  }
}
