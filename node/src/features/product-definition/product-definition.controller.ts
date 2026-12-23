import { Body, Controller, HttpCode, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalGuard } from '../team/team.guard.js';
import { ProductDefinitionDto } from './dto/product-definition.dto.js';
import { ProductDefinitionService } from './product-definition.service.js';

@ApiTags('product-definition')
@Controller('api')
@UseGuards(LocalGuard)
export class ProductDefinitionController {
  constructor(private readonly productDefinitionService: ProductDefinitionService) {}

  /** PUT /api/definition 으로 사람이 적은 제품 정의를 받아요. */
  @Put('definition')
  @ApiOperation({ operationId: 'putDefinition', summary: '사람이 적은 제품 정의를 받아요.' })
  @ApiBody({ type: ProductDefinitionDto })
  @HttpCode(204)
  putDefinition(@Body() body: unknown): void {
    this.productDefinitionService.receive(body);
  }
}
