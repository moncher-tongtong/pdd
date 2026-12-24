import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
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
}
