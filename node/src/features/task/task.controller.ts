import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { TaskService } from './task.service.js';
import { TaskDto, VoteFormDto } from './dto/task.dto.js';
import type { TaskResponse } from './interfaces/task-response.interface.js';

@ApiTags('task')
@Controller('api/tasks')
@UseGuards(TeamGuard)
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  /** GET /api/tasks?requestId= 로 그 요청에서 사람이 정해야 다음으로 가는 결정을 내줘요. */
  @Get()
  @ApiOperation({
    operationId: 'getTasks',
    summary: '요청 하나에서 사람이 정해야 다음으로 가는 결정을 내놓아요.',
  })
  @ApiQuery({ name: 'requestId', type: String })
  @ApiOkResponse({ type: [TaskDto] })
  getTasks(@Query('requestId') requestId: unknown): TaskResponse[] {
    return this.taskService.waitingIn(requestId);
  }

  /** GET /api/tasks/:id 로 결정 하나를 내줘요. */
  @Get(':id')
  @ApiOperation({
    operationId: 'getTask',
    summary: '결정 하나를 내놓아요. 내용이 바뀌어 거둔 것이면 새로 올라온 것을 내놓아요.',
  })
  @ApiOkResponse({ type: TaskDto })
  getTask(@Param('id') id: string): TaskResponse {
    return this.taskService.find(id);
  }

  /** POST /api/tasks/:id/votes 로 받아들이거나 고칠 것을 적어 돌려보내요. */
  @Post(':id/votes')
  @ApiOperation({ operationId: 'postVote', summary: '받아들이거나 고칠 것을 적어 돌려보내요.' })
  @ApiBody({ type: VoteFormDto })
  @ApiCreatedResponse({ type: TaskDto })
  postVote(@Param('id') id: string, @Body() body: unknown): TaskResponse {
    return this.taskService.decide(id, body);
  }
}
