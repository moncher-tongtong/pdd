import {
  BadRequestException,
  Body,
  Controller,
  createParamDecorator,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import type { CallReport, Turn, TurnReport } from '../../runner/runner.contract.js';
import type { Check } from '../../utils/check.util.js';
import { isCallReport, isTurnReport } from './constants/runner-answer.constant.js';
import type { Runner } from './entities/runner.entity.js';
import { RunnerService } from './runner.service.js';

/** 열쇠로 알아본 Mac이에요. `RunnerMiddleware`가 적어 둬요. */
const Caller = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getResponse<Response>().locals.runner as Runner,
);

/** Mac의 Nod가 할 일을 묻고 한 일을 알리는 곳이에요. */
@ApiExcludeController()
@Controller('runner')
export class RunnerTurnController {
  constructor(private readonly runnerService: RunnerService) {}

  @Post('turns')
  @HttpCode(200)
  postTurn(@Caller() runner: Runner, @Body() body: unknown): Promise<Turn> {
    return this.runnerService.turn(runner, checked<TurnReport>(body, isTurnReport));
  }

  @Post('calls/:id')
  @HttpCode(204)
  postCall(@Caller() runner: Runner, @Param('id') id: string, @Body() body: unknown): void {
    this.runnerService.report(runner, id, checked<CallReport>(body, isCallReport));
  }

  @Put('projects/:id/definition')
  @HttpCode(204)
  putDefinition(@Caller() runner: Runner, @Param('id') id: string, @Body() body: unknown): Promise<void> {
    return this.runnerService.receiveDefinition(runner, id, body);
  }

  @Put('projects/:id/structure')
  @HttpCode(204)
  putStructure(@Caller() runner: Runner, @Param('id') id: string, @Body() body: unknown): Promise<void> {
    return this.runnerService.receiveStructure(runner, id, body);
  }
}

function checked<Report>(body: unknown, isReport: Check): Report {
  if (!isReport(body))
    throw new BadRequestException(
      'Mac이 보낸 데이터의 형식이 맞지 않아요. Nod를 최신 버전으로 업데이트해 주세요.',
    );
  return body as Report;
}
