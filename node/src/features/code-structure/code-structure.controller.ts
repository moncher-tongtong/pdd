import { BadRequestException, Body, Controller, HttpCode, Put, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalGuard } from '../team/team.guard.js';
import { CodeStructureService } from './code-structure.service.js';
import { CodeStructureDto } from './dto/code-structure.dto.js';

@ApiTags('code-structure')
@Controller('api')
@UseGuards(LocalGuard)
export class CodeStructureController {
  constructor(private readonly codeStructureService: CodeStructureService) {}

  /** PUT /api/structure 로 스캐너가 읽은 코드 구조를 받아요. 약속한 모양이 아니면 400으로 틀린 곳을 알려요. */
  @Put('structure')
  @ApiOperation({ operationId: 'putStructure', summary: '스캐너가 코드에서 읽은 구조를 받아요.' })
  @ApiBody({ type: CodeStructureDto })
  @ApiBadRequestResponse({ description: '약속한 모양이 아니에요.' })
  @HttpCode(204)
  putStructure(@Body() body: unknown): void {
    const errors = this.codeStructureService.receive(body);
    if (errors.length) throw new BadRequestException(errors);
  }
}
