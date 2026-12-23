import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { TaskService } from './task.service.js';
import { TaskDto, VoteFormDto } from './dto/task.dto.js';
import type { TaskResponse } from './interfaces/task-response.interface.js';

@ApiTags('task')
@Controller('api/tasks')
@UseGuards(TeamGuard)
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  /** GET /api/tasks 로 기다리는 결정과 끝난 결정을 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getTasks', summary: '기다리는 결정과 끝난 결정을 내놓아요.' })
  @ApiOkResponse({ type: [TaskDto] })
  getTasks(): TaskResponse[] {
    return this.taskService.list();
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
