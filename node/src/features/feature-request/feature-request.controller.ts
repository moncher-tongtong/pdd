import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Sse,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiExcludeEndpoint,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { map } from 'rxjs';
import type { Observable } from 'rxjs';
import { FeatureProposalDto, FeatureRequestDto, RevisionDto } from './dto/feature-request.dto.js';
import type { FeatureProposal, FeatureRequest } from './entities/feature-request.entity.js';
import { FeatureRequestGuard } from './feature-request.guard.js';
import { FeatureRequestService } from './feature-request.service.js';

@ApiTags('feature-request')
@Controller('api/requests')
@UseGuards(FeatureRequestGuard)
export class FeatureRequestController {
  constructor(private readonly featureRequestService: FeatureRequestService) {}

  /** GET /api/requests 로 기능 요청을 받은 순서대로 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getRequests', summary: '기능 요청을 받은 순서대로 내놓아요.' })
  @ApiOkResponse({ type: [FeatureRequestDto] })
  getRequests(): FeatureRequest[] {
    return this.featureRequestService.list();
  }

  /** POST /api/requests 로 새 기능을 요청해요. */
  @Post()
  @ApiOperation({ operationId: 'postRequest', summary: '새 기능을 요청해요.' })
  @ApiBody({ type: FeatureProposalDto })
  @ApiCreatedResponse({ type: FeatureRequestDto })
  postRequest(@Body() body: unknown): FeatureRequest {
    const errors = this.featureRequestService.errors(body);
    if (errors.length) throw new BadRequestException(errors);
    return this.featureRequestService.propose(body as FeatureProposal);
  }

  /** GET /api/requests/events 로 요청이 바뀔 때마다 알려요. */
  // 알리는 흐름이라 요청과 응답으로 적을 수 없어서 OpenAPI에서는 빼요.
  @Sse('events')
  @ApiExcludeEndpoint()
  streamChanges(): Observable<MessageEvent> {
    return this.featureRequestService.changes.pipe(map(() => ({ data: 'changed' })));
  }

  /** GET /api/requests/:id/screenshots/:rule 로 규칙을 확인한 화면을 내줘요. */
  // 화면이 그림의 주소로 바로 써서 OpenAPI에서는 빼요.
  @Get(':id/screenshots/:rule')
  @Header('Cache-Control', 'no-store')
  @ApiExcludeEndpoint()
  getScreenshot(@Param('id') id: string, @Param('rule', ParseIntPipe) rule: number): StreamableFile {
    const image = this.featureRequestService.screenshot(id, rule);
    if (!image) throw new NotFoundException();
    return new StreamableFile(image, { type: 'image/png' });
  }

  /** POST /api/requests/:id/approval 로 QA를 마친 요청의 배포를 승인해요. */
  @Post(':id/approval')
  @ApiOperation({ operationId: 'approveRequest', summary: 'QA를 마친 요청의 배포를 승인해요.' })
  @HttpCode(204)
  approveRequest(@Param('id') id: string): void {
    this.featureRequestService.approve(id);
  }

  /** POST /api/requests/:id/retry 로 멈춘 단계를 다시 해요. */
  @Post(':id/retry')
  @ApiOperation({ operationId: 'retryRequest', summary: '멈춘 단계를 다시 해요.' })
  @HttpCode(204)
  retryRequest(@Param('id') id: string): void {
    this.featureRequestService.retry(id);
  }

  /** POST /api/requests/:id/revision 으로 고칠 것을 적어 다시 구현하게 해요. */
  @Post(':id/revision')
  @ApiOperation({ operationId: 'reviseRequest', summary: '고칠 것을 적어 다시 구현하게 해요.' })
  @ApiBody({ type: RevisionDto })
  @HttpCode(204)
  reviseRequest(@Param('id') id: string, @Body() body?: { feedback?: unknown }): void {
    const feedback = body?.feedback;
    if (typeof feedback !== 'string' || !feedback.trim()) {
      throw new BadRequestException('고칠 것을 적어야 해요');
    }
    this.featureRequestService.revise(id, feedback);
  }

  /** DELETE /api/requests/:id 로 하던 일을 멈추고 요청을 지워요. */
  @Delete(':id')
  @ApiOperation({ operationId: 'deleteRequest', summary: '하던 일을 멈추고 요청을 지워요.' })
  @HttpCode(204)
  deleteRequest(@Param('id') id: string): Promise<void> {
    return this.featureRequestService.discard(id);
  }
}
